-- EPT Academy Phase 2 Schema
-- 0003_phase2.sql
--
-- Additive only: this file adds tables, columns, policies and buckets.
-- It never drops a table or a column created in 0001 / 0002.
--
-- Contents
--   A. Profiles: avatar, occupation, school / university data, terms acceptance
--   B. Shared trigger helpers
--   C. Comprehensive scholarship (programs, items, enrollments with installments)
--   D. Payments: generalized for courses + scholarship installments
--   E. Digital products + product orders (guest checkout by email)
--   F. Public content: announcements (top bar / offers / events), honors, partners
--   G. Revenue view for the admin dashboard
--   H. Storage buckets: receipts (guest folder), public-media, avatars

-- =====================================================================
-- A. Profiles
-- =====================================================================

alter table public.profiles
  add column if not exists avatar_path text,
  add column if not exists occupation text not null default 'other',
  add column if not exists institution_name text not null default '',
  add column if not exists education_stage text,
  add column if not exists grade_level smallint,
  add column if not exists birth_date date,
  add column if not exists terms_accepted_at timestamptz;

alter table public.profiles
  add constraint profiles_occupation_check
    check (occupation in ('school_student', 'university_student', 'teacher', 'graduate', 'other')),
  add constraint profiles_education_stage_check
    check (education_stage is null or education_stage in ('primary', 'preparatory', 'secondary')),
  add constraint profiles_grade_level_check
    check (grade_level is null or grade_level between 1 and 7);

create index if not exists idx_profiles_occupation on public.profiles(occupation);
create index if not exists idx_profiles_education_stage on public.profiles(education_stage);

-- Signup trigger now also copies the school / occupation data sent from the signup form.
-- Every value is validated so a bad value can never make signup fail.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_occupation text := v_meta ->> 'occupation';
  v_stage text := v_meta ->> 'education_stage';
  v_grade smallint := null;
  v_birth date := null;
begin
  if v_occupation is null
     or v_occupation not in ('school_student', 'university_student', 'teacher', 'graduate', 'other') then
    v_occupation := 'other';
  end if;

  if v_stage is null or v_stage not in ('primary', 'preparatory', 'secondary') then
    v_stage := null;
  end if;

  if coalesce(v_meta ->> 'grade_level', '') ~ '^[1-7]$' then
    v_grade := (v_meta ->> 'grade_level')::smallint;
  end if;

  begin
    if coalesce(v_meta ->> 'birth_date', '') ~ '^\d{4}-\d{2}-\d{2}$' then
      v_birth := (v_meta ->> 'birth_date')::date;
    end if;
  exception when others then
    v_birth := null;
  end;

  insert into public.profiles (
    id, full_name, phone, role,
    occupation, institution_name, education_stage, grade_level, birth_date, terms_accepted_at
  )
  values (
    new.id,
    left(coalesce(v_meta ->> 'full_name', ''), 120),
    left(coalesce(v_meta ->> 'phone', ''), 30),
    'student',
    v_occupation,
    left(coalesce(v_meta ->> 'institution_name', ''), 160),
    v_stage,
    v_grade,
    v_birth,
    case when v_meta ->> 'terms_accepted' = 'true' then now() else null end
  );
  return new;
end;
$$;

-- =====================================================================
-- B. Shared trigger helpers
-- =====================================================================

-- Non-admins can only create requests in the "pending" state, and can never
-- pre-fill the admin decision fields.
create or replace function public.enforce_pending_on_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    new.status := 'pending';
    new.decided_by := null;
    new.decided_at := null;
    new.decision_reason := null;
  end if;
  return new;
end;
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Admin rejection reason, separate from the student's own note.
alter table public.enrollments add column if not exists decision_reason text;

create trigger enrollments_enforce_pending
  before insert on public.enrollments
  for each row execute function public.enforce_pending_on_insert();

-- =====================================================================
-- C. Comprehensive scholarship
-- =====================================================================

create table public.scholarship_programs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  title_ar text not null,
  tagline_ar text not null default '',
  description_ar text not null default '',
  summary_ar text not null default '',
  age_min smallint not null default 10 check (age_min >= 0),
  age_max smallint not null default 23,
  total_hours integer not null default 0 check (total_hours >= 0),
  total_price_egp numeric(10, 2) not null default 0 check (total_price_egp >= 0),
  installment_options smallint[] not null default '{3,4}',
  requirements text[] not null default '{}',
  benefits text[] not null default '{}',
  offers_ar text not null default '',
  cover_path text,
  is_published boolean not null default false,
  is_featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint scholarship_programs_age_range_check check (age_max >= age_min),
  constraint scholarship_programs_installments_check check (
    cardinality(installment_options) > 0
    and 1 <= all(installment_options)
    and 12 >= all(installment_options)
  )
);

create trigger scholarship_programs_set_updated_at
  before update on public.scholarship_programs
  for each row execute function public.set_updated_at();

create table public.scholarship_items (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.scholarship_programs(id) on delete cascade,
  kind text not null check (kind in ('subject', 'skill')),
  name_ar text not null,
  description_ar text not null default '',
  image_path text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.scholarship_enrollments (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.scholarship_programs(id) on delete restrict,
  student_id uuid not null references public.profiles(id) on delete cascade,
  installments_count smallint not null check (installments_count between 1 and 12),
  total_price_egp numeric(10, 2) not null default 0 check (total_price_egp >= 0),
  student_birth_date date,
  guardian_name text not null default '',
  guardian_phone text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'cancelled', 'completed')),
  note text,
  decision_reason text,
  requested_at timestamptz not null default now(),
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz
);

create index idx_scholarship_items_program_id on public.scholarship_items(program_id);
create index idx_scholarship_enrollments_program_id on public.scholarship_enrollments(program_id);
create index idx_scholarship_enrollments_student_id on public.scholarship_enrollments(student_id);
create index idx_scholarship_enrollments_decided_by on public.scholarship_enrollments(decided_by);
create index idx_scholarship_enrollments_status on public.scholarship_enrollments(status);

-- A student can have only one open (pending / approved) enrollment per program.
create unique index uq_scholarship_enrollments_open
  on public.scholarship_enrollments(student_id, program_id)
  where status in ('pending', 'approved');

-- Validate the plan and snapshot the price at request time
-- (so changing the price later never changes what an enrolled student owes).
create or replace function public.prepare_scholarship_enrollment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_program public.scholarship_programs%rowtype;
begin
  select * into v_program from public.scholarship_programs where id = new.program_id;
  if not found then
    raise exception 'Scholarship program not found';
  end if;

  if not public.is_admin() then
    if not v_program.is_published then
      raise exception 'Scholarship program is not open for enrollment';
    end if;
    if not (new.installments_count = any (v_program.installment_options)) then
      raise exception 'Invalid number of installments for this program';
    end if;
    new.total_price_egp := v_program.total_price_egp;
  end if;
  return new;
end;
$$;

create trigger scholarship_enrollments_prepare
  before insert on public.scholarship_enrollments
  for each row execute function public.prepare_scholarship_enrollment();

create trigger scholarship_enrollments_enforce_pending
  before insert on public.scholarship_enrollments
  for each row execute function public.enforce_pending_on_insert();

-- Gold membership = an approved (or completed) comprehensive scholarship enrollment.
create or replace function public.is_gold_member(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.scholarship_enrollments
    where student_id = p_user
      and status in ('approved', 'completed')
  );
$$;

alter table public.scholarship_programs enable row level security;
alter table public.scholarship_items enable row level security;
alter table public.scholarship_enrollments enable row level security;

-- scholarship_programs
create policy "scholarship_programs_select_published_or_admin"
  on public.scholarship_programs for select
  using (is_published = true or public.is_admin());

create policy "scholarship_programs_insert_admin"
  on public.scholarship_programs for insert
  with check (public.is_admin());

create policy "scholarship_programs_update_admin"
  on public.scholarship_programs for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "scholarship_programs_delete_admin"
  on public.scholarship_programs for delete
  using (public.is_admin());

-- scholarship_items
create policy "scholarship_items_select_published_or_admin"
  on public.scholarship_items for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.scholarship_programs sp
      where sp.id = scholarship_items.program_id
        and sp.is_published = true
    )
  );

create policy "scholarship_items_insert_admin"
  on public.scholarship_items for insert
  with check (public.is_admin());

create policy "scholarship_items_update_admin"
  on public.scholarship_items for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "scholarship_items_delete_admin"
  on public.scholarship_items for delete
  using (public.is_admin());

-- scholarship_enrollments
create policy "scholarship_enrollments_select_own_or_admin"
  on public.scholarship_enrollments for select
  using (auth.uid() = student_id or public.is_admin());

create policy "scholarship_enrollments_insert_own"
  on public.scholarship_enrollments for insert
  with check (auth.uid() = student_id and status = 'pending');

create policy "scholarship_enrollments_update_admin_or_student_cancel"
  on public.scholarship_enrollments for update
  using (public.is_admin() or (auth.uid() = student_id and status = 'pending'))
  with check (public.is_admin() or (auth.uid() = student_id and status = 'cancelled'));

create policy "scholarship_enrollments_delete_admin"
  on public.scholarship_enrollments for delete
  using (public.is_admin());

-- =====================================================================
-- D. Payments: courses + scholarship installments
-- =====================================================================

alter table public.payments
  alter column course_id drop not null,
  add column if not exists purpose text not null default 'course',
  add column if not exists scholarship_enrollment_id uuid
    references public.scholarship_enrollments(id) on delete cascade,
  add column if not exists installment_number smallint,
  add column if not exists sender_number text not null default '',
  add column if not exists transferred_at timestamptz,
  add column if not exists decision_reason text;

alter table public.payments
  add constraint payments_purpose_check
    check (purpose in ('course', 'scholarship')),
  add constraint payments_installment_number_check
    check (installment_number is null or installment_number between 1 and 12),
  add constraint payments_purpose_target_check
    check (
      (purpose = 'course' and course_id is not null and scholarship_enrollment_id is null)
      or (purpose = 'scholarship' and scholarship_enrollment_id is not null and installment_number is not null)
    );

-- Allow e-wallet methods in addition to bank transfer and cash.
alter table public.payments drop constraint if exists payments_method_check;
alter table public.payments
  add constraint payments_method_check
    check (method in ('bank_transfer', 'cash', 'vodafone_cash', 'instapay'));

create index if not exists idx_payments_scholarship_enrollment_id on public.payments(scholarship_enrollment_id);
create index if not exists idx_payments_purpose on public.payments(purpose);

-- One open payment per installment (prevents paying the same installment twice).
create unique index if not exists uq_payments_open_installment
  on public.payments(scholarship_enrollment_id, installment_number)
  where status in ('pending', 'approved');

create trigger payments_enforce_pending
  before insert on public.payments
  for each row execute function public.enforce_pending_on_insert();

-- Replace the student insert policy so a student can only pay installments
-- of their own open scholarship enrollment.
drop policy if exists "payments_insert_student" on public.payments;

create policy "payments_insert_student"
  on public.payments for insert
  with check (
    auth.uid() = student_id
    and status = 'pending'
    and (
      purpose = 'course'
      or (
        purpose = 'scholarship'
        and exists (
          select 1
          from public.scholarship_enrollments se
          where se.id = payments.scholarship_enrollment_id
            and se.student_id = auth.uid()
            and se.status in ('pending', 'approved')
            and payments.installment_number <= se.installments_count
        )
      )
    )
  );

-- =====================================================================
-- E. Digital products + orders (guest checkout by email)
-- =====================================================================

create table public.products (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null,
  description_ar text not null default '',
  price_egp numeric(10, 2) not null default 0 check (price_egp >= 0),
  compare_at_price_egp numeric(10, 2) check (compare_at_price_egp is null or compare_at_price_egp >= 0),
  delivery_note_ar text not null default '',
  cover_path text,
  is_published boolean not null default false,
  is_featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.product_orders (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  student_id uuid references public.profiles(id) on delete set null,
  buyer_name text not null check (char_length(buyer_name) between 2 and 120),
  buyer_email text not null check (buyer_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  buyer_phone text not null default '',
  amount_egp numeric(10, 2) not null check (amount_egp > 0),
  method text not null check (method in ('bank_transfer', 'cash', 'vodafone_cash', 'instapay')),
  sender_number text not null default '',
  transferred_at timestamptz,
  receipt_path text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text,
  decision_reason text,
  submitted_at timestamptz not null default now(),
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  fulfilled_at timestamptz
);

create index idx_product_orders_product_id on public.product_orders(product_id);
create index idx_product_orders_student_id on public.product_orders(student_id);
create index idx_product_orders_decided_by on public.product_orders(decided_by);
create index idx_product_orders_status on public.product_orders(status);

create trigger product_orders_enforce_pending
  before insert on public.product_orders
  for each row execute function public.enforce_pending_on_insert();

create or replace function public.enforce_product_order_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    new.fulfilled_at := null;
    new.buyer_email := lower(trim(new.buyer_email));
  end if;
  return new;
end;
$$;

create trigger product_orders_enforce_insert
  before insert on public.product_orders
  for each row execute function public.enforce_product_order_insert();

alter table public.products enable row level security;
alter table public.product_orders enable row level security;

-- products
create policy "products_select_published_or_admin"
  on public.products for select
  using (is_published = true or public.is_admin());

create policy "products_insert_admin"
  on public.products for insert
  with check (public.is_admin());

create policy "products_update_admin"
  on public.products for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "products_delete_admin"
  on public.products for delete
  using (public.is_admin());

-- product_orders: anyone (even without an account) may place an order for a published product.
create policy "product_orders_select_own_or_admin"
  on public.product_orders for select
  using ((student_id is not null and auth.uid() = student_id) or public.is_admin());

create policy "product_orders_insert_anyone"
  on public.product_orders for insert
  with check (
    status = 'pending'
    and (student_id is null or student_id = auth.uid())
    and exists (
      select 1 from public.products p
      where p.id = product_orders.product_id
        and p.is_published = true
    )
  );

create policy "product_orders_update_admin"
  on public.product_orders for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "product_orders_delete_admin"
  on public.product_orders for delete
  using (public.is_admin());

-- =====================================================================
-- F. Public content: announcements, honors, partners
-- =====================================================================

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  placement text not null check (placement in ('top_bar', 'offer', 'event')),
  title_ar text not null,
  body_ar text not null default '',
  image_path text,
  cta_label text not null default '',
  cta_url text not null default '',
  price_egp numeric(10, 2) check (price_egp is null or price_egp >= 0),
  compare_at_price_egp numeric(10, 2) check (compare_at_price_egp is null or compare_at_price_egp >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  show_countdown boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint announcements_time_window_check
    check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create index idx_announcements_placement on public.announcements(placement);

-- Honors wall. Public data is denormalized on purpose: only the name and photo
-- chosen by the admin are stored here. Phone numbers are never copied.
create table public.honors (
  id uuid primary key default gen_random_uuid(),
  person_kind text not null check (person_kind in ('student', 'instructor')),
  profile_id uuid references public.profiles(id) on delete set null,
  display_name text not null,
  title_ar text not null default '',
  description_ar text not null default '',
  photo_url text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index idx_honors_profile_id on public.honors(profile_id);

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('partner', 'accreditation')),
  name_ar text not null,
  description_ar text not null default '',
  logo_path text,
  website_url text not null default '',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.announcements enable row level security;
alter table public.honors enable row level security;
alter table public.partners enable row level security;

-- announcements: visitors only see active items inside their time window.
create policy "announcements_select_live_or_admin"
  on public.announcements for select
  using (
    public.is_admin()
    or (
      is_active = true
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at > now())
    )
  );

create policy "announcements_insert_admin"
  on public.announcements for insert
  with check (public.is_admin());

create policy "announcements_update_admin"
  on public.announcements for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "announcements_delete_admin"
  on public.announcements for delete
  using (public.is_admin());

-- honors
create policy "honors_select_active_or_admin"
  on public.honors for select
  using (is_active = true or public.is_admin());

create policy "honors_insert_admin"
  on public.honors for insert
  with check (public.is_admin());

create policy "honors_update_admin"
  on public.honors for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "honors_delete_admin"
  on public.honors for delete
  using (public.is_admin());

-- partners
create policy "partners_select_active_or_admin"
  on public.partners for select
  using (is_active = true or public.is_admin());

create policy "partners_insert_admin"
  on public.partners for insert
  with check (public.is_admin());

create policy "partners_update_admin"
  on public.partners for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "partners_delete_admin"
  on public.partners for delete
  using (public.is_admin());

-- =====================================================================
-- G. Revenue view (approved money only)
-- security_invoker = true -> the caller's RLS applies, so only admins see everything.
-- =====================================================================

create or replace view public.revenue_entries
with (security_invoker = true)
as
select
  p.id,
  p.purpose as source,
  coalesce(c.title_ar, sp.title_ar, '') as item_title,
  p.amount_egp,
  p.method,
  p.sender_number,
  p.transferred_at,
  p.submitted_at,
  p.decided_at,
  pr.full_name as payer_name,
  pr.phone as payer_phone,
  null::text as payer_email,
  p.installment_number
from public.payments p
join public.profiles pr on pr.id = p.student_id
left join public.courses c on c.id = p.course_id
left join public.scholarship_enrollments se on se.id = p.scholarship_enrollment_id
left join public.scholarship_programs sp on sp.id = se.program_id
where p.status = 'approved'

union all

select
  o.id,
  'product' as source,
  pd.title_ar as item_title,
  o.amount_egp,
  o.method,
  o.sender_number,
  o.transferred_at,
  o.submitted_at,
  o.decided_at,
  o.buyer_name as payer_name,
  o.buyer_phone as payer_phone,
  o.buyer_email as payer_email,
  null::smallint as installment_number
from public.product_orders o
join public.products pd on pd.id = o.product_id
where o.status = 'approved';

-- =====================================================================
-- H. Storage
-- =====================================================================

-- Receipts (private): limit size and type, and allow guests to upload into "guest/".
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']
where id = 'receipts';

create policy "receipts_insert_guest"
  on storage.objects for insert
  with check (
    bucket_id = 'receipts'
    and auth.uid() is null
    and (storage.foldername(name))[1] = 'guest'
  );

-- Public media (course covers, scholarship images, products, announcements, partners, honors).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'public-media', 'public-media', true, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/gif']
)
on conflict (id) do nothing;

create policy "public_media_select_all"
  on storage.objects for select
  using (bucket_id = 'public-media');

create policy "public_media_insert_admin"
  on storage.objects for insert
  with check (bucket_id = 'public-media' and public.is_admin());

create policy "public_media_update_admin"
  on storage.objects for update
  using (bucket_id = 'public-media' and public.is_admin())
  with check (bucket_id = 'public-media' and public.is_admin());

create policy "public_media_delete_admin"
  on storage.objects for delete
  using (bucket_id = 'public-media' and public.is_admin());

-- Avatars (public read). Each user writes only inside their own folder; admins can remove any.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars', 'avatars', true, 2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy "avatars_select_all"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "avatars_insert_own"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_update_own"
  on storage.objects for update
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars_delete_own_or_admin"
  on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );
