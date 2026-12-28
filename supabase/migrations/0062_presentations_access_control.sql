-- 0062_presentations_access_control.sql
-- Interactive HTML5 Presentations Access Control System (EPT Academy)
-- Supports 5 access modes: admin_only | public | enrolled_only | password_open | password_approval
-- Plus download/print permissions, course linkage, and admin-only password secrets.

-- 1. Public-safe metadata table (never stores access password!)
create table if not exists public.presentations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  course_id uuid references public.courses(id) on delete set null,
  title_ar text not null,
  subtitle_ar text not null default '',
  session_label text not null default '',
  hub_path text not null,
  items jsonb not null default '[]'::jsonb,
  access_mode text not null default 'password_approval'
    check (access_mode in ('admin_only', 'public', 'enrolled_only', 'password_open', 'password_approval')),
  allow_download boolean not null default false,
  is_published boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_presentations_course_id
  on public.presentations (course_id)
  where course_id is not null;

-- 2. Admin-only secrets table (password never exposed to anon/students)
create table if not exists public.presentation_secrets (
  presentation_id uuid primary key references public.presentations(id) on delete cascade,
  access_password text not null default '',
  updated_at timestamptz not null default now()
);

-- 3. Email access requests & approvals table
create table if not exists public.presentation_access_requests (
  id uuid primary key default gen_random_uuid(),
  presentation_id uuid not null references public.presentations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  email text not null,
  full_name text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  password_verified boolean not null default false,
  admin_note text,
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_pres_requests_unique_email
  on public.presentation_access_requests (presentation_id, lower(email));

create index if not exists idx_pres_requests_status
  on public.presentation_access_requests (presentation_id, status);

-- Enable RLS on all 3 tables
alter table public.presentations enable row level security;
alter table public.presentation_secrets enable row level security;
alter table public.presentation_access_requests enable row level security;

-- Explicit table grants
grant select on public.presentations to anon, authenticated;
grant insert, update, delete on public.presentations to authenticated;
grant select, insert, update, delete on public.presentation_secrets to authenticated;
grant select, insert, update, delete on public.presentation_access_requests to authenticated;

-- RLS: public.presentations
drop policy if exists "presentations_select_public_or_admin" on public.presentations;
create policy "presentations_select_public_or_admin"
  on public.presentations for select
  to anon, authenticated
  using (is_published = true or public.is_admin());

drop policy if exists "presentations_admin_insert" on public.presentations;
create policy "presentations_admin_insert"
  on public.presentations for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "presentations_admin_update" on public.presentations;
create policy "presentations_admin_update"
  on public.presentations for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "presentations_admin_delete" on public.presentations;
create policy "presentations_admin_delete"
  on public.presentations for delete
  to authenticated
  using (public.is_admin());

-- RLS: public.presentation_secrets (Admin ONLY)
drop policy if exists "presentation_secrets_admin_select" on public.presentation_secrets;
create policy "presentation_secrets_admin_select"
  on public.presentation_secrets for select
  to authenticated
  using (public.is_admin());

drop policy if exists "presentation_secrets_admin_insert" on public.presentation_secrets;
create policy "presentation_secrets_admin_insert"
  on public.presentation_secrets for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "presentation_secrets_admin_update" on public.presentation_secrets;
create policy "presentation_secrets_admin_update"
  on public.presentation_secrets for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "presentation_secrets_admin_delete" on public.presentation_secrets;
create policy "presentation_secrets_admin_delete"
  on public.presentation_secrets for delete
  to authenticated
  using (public.is_admin());

-- RLS: public.presentation_access_requests
drop policy if exists "pres_requests_select_admin_or_owner" on public.presentation_access_requests;
create policy "pres_requests_select_admin_or_owner"
  on public.presentation_access_requests for select
  to authenticated
  using (public.is_admin() or (select auth.uid()) = user_id);

drop policy if exists "pres_requests_admin_insert" on public.presentation_access_requests;
create policy "pres_requests_admin_insert"
  on public.presentation_access_requests for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "pres_requests_admin_update" on public.presentation_access_requests;
create policy "pres_requests_admin_update"
  on public.presentation_access_requests for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "pres_requests_admin_delete" on public.presentation_access_requests;
create policy "pres_requests_admin_delete"
  on public.presentation_access_requests for delete
  to authenticated
  using (public.is_admin());

-- 4. Server-side RPC: Check current access state without leaking secrets
create or replace function public.check_presentation_access(
  p_presentation_id uuid,
  p_email text default null
)
returns jsonb
language plpgsql
security definer
set search_path = 'public'
as $$
declare
  v_uid uuid := auth.uid();
  v_pres record;
  v_email text;
  v_req_id uuid := null;
  v_req_status text := null;
  v_enrolled boolean := false;
begin
  if public.is_admin() then
    return jsonb_build_object(
      'granted', true,
      'status', 'admin',
      'allow_download', true,
      'is_admin', true
    );
  end if;

  select id, course_id, access_mode, allow_download, is_published
    into v_pres
  from public.presentations
  where id = p_presentation_id and is_published = true
  limit 1;

  if v_pres.id is null then
    return jsonb_build_object(
      'granted', false,
      'status', 'not_found',
      'allow_download', false,
      'is_admin', false
    );
  end if;

  if v_pres.access_mode = 'admin_only' then
    return jsonb_build_object(
      'granted', false,
      'status', 'admin_only',
      'allow_download', false,
      'is_admin', false
    );
  end if;

  if v_pres.access_mode = 'public' then
    return jsonb_build_object(
      'granted', true,
      'status', 'granted',
      'allow_download', v_pres.allow_download,
      'is_admin', false
    );
  end if;

  if v_pres.access_mode = 'enrolled_only' then
    if v_uid is not null and v_pres.course_id is not null then
      select exists (
        select 1 from public.enrollments e
        where e.course_id = v_pres.course_id
          and e.student_id = v_uid
          and e.status = 'approved'
      ) into v_enrolled;
    end if;

    if v_enrolled then
      return jsonb_build_object(
        'granted', true,
        'status', 'granted',
        'allow_download', v_pres.allow_download,
        'is_admin', false
      );
    else
      return jsonb_build_object(
        'granted', false,
        'status', 'enrollment_required',
        'allow_download', false,
        'is_admin', false
      );
    end if;
  end if;

  -- password_open or password_approval
  v_email := lower(trim(coalesce(nullif(p_email, ''), '')));
  if v_email = '' and v_uid is not null then
    select lower(trim(coalesce(email, ''))) into v_email
    from auth.users
    where id = v_uid
    limit 1;
  end if;

  if v_email <> '' or v_uid is not null then
    select r.id, r.status
      into v_req_id, v_req_status
    from public.presentation_access_requests r
    where r.presentation_id = v_pres.id
      and (
        (v_email <> '' and lower(r.email) = v_email)
        or (v_uid is not null and r.user_id = v_uid)
      )
    order by case r.status when 'approved' then 1 when 'pending' then 2 else 3 end, r.created_at desc
    limit 1;
  end if;

  if v_req_id is not null then
    if v_req_status = 'approved' then
      return jsonb_build_object(
        'granted', true,
        'status', 'granted',
        'allow_download', v_pres.allow_download,
        'is_admin', false
      );
    elsif v_req_status = 'pending' then
      return jsonb_build_object(
        'granted', false,
        'status', 'pending',
        'allow_download', false,
        'is_admin', false
      );
    else
      return jsonb_build_object(
        'granted', false,
        'status', 'rejected',
        'allow_download', false,
        'is_admin', false
      );
    end if;
  end if;

  return jsonb_build_object(
    'granted', false,
    'status', 'password_required',
    'allow_download', false,
    'is_admin', false
  );
end;
$$;

-- 5. Server-side RPC: Submit email + password to unlock or request approval
create or replace function public.request_presentation_access(
  p_presentation_id uuid,
  p_email text,
  p_full_name text default '',
  p_password text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = 'public'
as $$
declare
  v_uid uuid := auth.uid();
  v_pres record;
  v_secret text := '';
  v_email text;
  v_name text;
  v_req record;
  v_enrolled boolean := false;
begin
  if public.is_admin() then
    return jsonb_build_object(
      'granted', true,
      'status', 'admin',
      'allow_download', true,
      'is_admin', true
    );
  end if;

  select id, course_id, access_mode, allow_download, is_published
    into v_pres
  from public.presentations
  where id = p_presentation_id and is_published = true
  limit 1;

  if v_pres.id is null then
    return jsonb_build_object(
      'granted', false,
      'status', 'not_found',
      'allow_download', false,
      'is_admin', false
    );
  end if;

  if v_pres.access_mode = 'admin_only' then
    return jsonb_build_object(
      'granted', false,
      'status', 'admin_only',
      'allow_download', false,
      'is_admin', false
    );
  end if;

  if v_pres.access_mode = 'public' then
    return jsonb_build_object(
      'granted', true,
      'status', 'granted',
      'allow_download', v_pres.allow_download,
      'is_admin', false
    );
  end if;

  if v_pres.access_mode = 'enrolled_only' then
    if v_uid is not null and v_pres.course_id is not null then
      select exists (
        select 1 from public.enrollments e
        where e.course_id = v_pres.course_id
          and e.student_id = v_uid
          and e.status = 'approved'
      ) into v_enrolled;
    end if;

    if v_enrolled then
      return jsonb_build_object(
        'granted', true,
        'status', 'granted',
        'allow_download', v_pres.allow_download,
        'is_admin', false
      );
    else
      return jsonb_build_object(
        'granted', false,
        'status', 'enrollment_required',
        'allow_download', false,
        'is_admin', false
      );
    end if;
  end if;

  v_email := lower(trim(coalesce(p_email, '')));
  if v_email = '' and v_uid is not null then
    select lower(trim(coalesce(email, ''))) into v_email
    from auth.users
    where id = v_uid
    limit 1;
  end if;

  if v_email = '' or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return jsonb_build_object(
      'granted', false,
      'status', 'email_required',
      'allow_download', false,
      'is_admin', false
    );
  end if;

  v_name := trim(coalesce(p_full_name, ''));
  if v_name = '' and v_uid is not null then
    select trim(coalesce(full_name, '')) into v_name
    from public.profiles
    where id = v_uid
    limit 1;
  end if;

  select coalesce(access_password, '') into v_secret
  from public.presentation_secrets
  where presentation_id = v_pres.id
  limit 1;

  select id, status
    into v_req
  from public.presentation_access_requests
  where presentation_id = v_pres.id
    and lower(email) = v_email
  limit 1;

  if v_req.id is not null and v_req.status = 'rejected' then
    return jsonb_build_object(
      'granted', false,
      'status', 'rejected',
      'allow_download', false,
      'is_admin', false
    );
  end if;

  if v_req.id is not null and v_req.status = 'approved' then
    if trim(coalesce(v_secret, '')) = '' or trim(coalesce(p_password, '')) = trim(v_secret) then
      return jsonb_build_object(
        'granted', true,
        'status', 'granted',
        'allow_download', v_pres.allow_download,
        'is_admin', false
      );
    end if;
  end if;

  -- Check password strictly on the server
  if trim(coalesce(v_secret, '')) <> '' and trim(coalesce(p_password, '')) <> trim(v_secret) then
    return jsonb_build_object(
      'granted', false,
      'status', 'wrong_password',
      'allow_download', false,
      'is_admin', false
    );
  end if;

  if v_pres.access_mode = 'password_open' then
    insert into public.presentation_access_requests (
      presentation_id, user_id, email, full_name, status, password_verified, decided_at
    ) values (
      v_pres.id, v_uid, v_email, v_name, 'approved', true, now()
    )
    on conflict (presentation_id, (lower(email))) do update
      set user_id = coalesce(excluded.user_id, public.presentation_access_requests.user_id),
          full_name = case when excluded.full_name <> '' then excluded.full_name else public.presentation_access_requests.full_name end,
          status = 'approved',
          password_verified = true,
          decided_at = now();

    return jsonb_build_object(
      'granted', true,
      'status', 'granted',
      'allow_download', v_pres.allow_download,
      'is_admin', false
    );
  else
    -- password_approval
    insert into public.presentation_access_requests (
      presentation_id, user_id, email, full_name, status, password_verified
    ) values (
      v_pres.id, v_uid, v_email, v_name, 'pending', true
    )
    on conflict (presentation_id, (lower(email))) do update
      set user_id = coalesce(excluded.user_id, public.presentation_access_requests.user_id),
          full_name = case when excluded.full_name <> '' then excluded.full_name else public.presentation_access_requests.full_name end,
          password_verified = true;

    return jsonb_build_object(
      'granted', false,
      'status', 'pending',
      'allow_download', false,
      'is_admin', false
    );
  end if;
end;
$$;

grant execute on function public.check_presentation_access(uuid, text) to anon, authenticated;
grant execute on function public.request_presentation_access(uuid, text, text, text) to anon, authenticated;

-- 6. Seed EPT Academy Intensive Diploma Presentation linked to special event course
insert into public.presentations (
  slug,
  course_id,
  title_ar,
  subtitle_ar,
  session_label,
  hub_path,
  items,
  access_mode,
  allow_download,
  is_published
)
values (
  'intensive-diploma',
  '98e31344-753e-46bc-a902-b1b31d0aad31',
  'العرض التقديمي والمذكرة — الدبلومة المكثفة (Canva + AI + البيزنس)',
  'محاضرتان مكثفتان تفاعليتان (44 شريحة) + المذكرة الدراسية الشاملة A4 — إعداد وتقديم Eng. Seif El-Din',
  'محاضرتان + مذكرة شاملة',
  '/presentations/intensive-diploma/index.html',
  '[
    {
      "key": "session-1",
      "title_ar": "المحاضرة الأولى: EPT، Canva و AI",
      "description_ar": "22 شريحة تفاعلية (منصة EPT، الاعتمادات، Canva، ChatGPT، NotebookLM)",
      "path": "/presentations/intensive-diploma/session-1.html",
      "kind": "slides",
      "slides_count": 22
    },
    {
      "key": "session-2",
      "title_ar": "المحاضرة الثانية: المنتجات، البيزنس والعمل الحر",
      "description_ar": "22 شريحة تفاعلية (المنتجات الرقمية، التسويق، التسعير، العمل الحر وخطة 14 يوم)",
      "path": "/presentations/intensive-diploma/session-2.html",
      "kind": "slides",
      "slides_count": 22
    },
    {
      "key": "handout",
      "title_ar": "المذكرة الدراسية الشاملة (A4 / PDF)",
      "description_ar": "دليل الطالب الكامل + 6 قوالب Prompts + ورقة العميل المثالي + قالب العرض",
      "path": "/presentations/intensive-diploma/student-handout.html",
      "kind": "handout"
    }
  ]'::jsonb,
  'password_approval',
  false,
  true
)
on conflict (slug) do nothing;

insert into public.presentation_secrets (presentation_id, access_password)
select p.id, 'EPT2026'
from public.presentations p
where p.slug = 'intensive-diploma'
on conflict (presentation_id) do nothing;

notify pgrst, 'reload schema';
