-- EPT Academy Phases 3, 4 & 5 Schema
-- 0008_phase3_to_5.sql
--
-- Additive only: adds promo codes, referrals, group notices, exams,
-- certificates (with public QR verification), instructor applications,
-- live lecture rooms + attendance, points ledger, and prize wheel.

-- =====================================================================
-- 1. Profiles: referral code + points balance
-- =====================================================================

alter table public.profiles
  add column if not exists referral_code text unique,
  add column if not exists referred_by uuid references public.profiles(id) on delete set null,
  add column if not exists points integer not null default 0 check (points >= 0);

-- Backfill referral codes for existing users
update public.profiles
set referral_code = upper(substr(replace(id::text, '-', ''), 1, 8))
where referral_code is null;

alter table public.profiles
  alter column referral_code set default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

create index if not exists idx_profiles_referral_code on public.profiles(referral_code);
create index if not exists idx_profiles_points on public.profiles(points desc);

-- =====================================================================
-- 2. Promo codes & affiliate tracking (Phase 3)
-- =====================================================================

create table public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(trim(code)) and char_length(code) between 3 and 32),
  affiliate_name text not null default '',
  affiliate_phone text not null default '',
  commission_percent numeric(5, 2) not null default 0 check (commission_percent between 0 and 100),
  discount_type text not null default 'percent' check (discount_type in ('percent', 'fixed')),
  discount_value numeric(10, 2) not null default 0 check (discount_value >= 0),
  applies_to text not null default 'all' check (applies_to in ('all', 'course', 'product', 'scholarship')),
  max_uses integer check (max_uses is null or max_uses > 0),
  uses_count integer not null default 0 check (uses_count >= 0),
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.payments
  add column if not exists promo_code_id uuid references public.promo_codes(id) on delete set null,
  add column if not exists discount_egp numeric(10, 2) not null default 0 check (discount_egp >= 0);

alter table public.product_orders
  add column if not exists promo_code_id uuid references public.promo_codes(id) on delete set null,
  add column if not exists discount_egp numeric(10, 2) not null default 0 check (discount_egp >= 0);

create index if not exists idx_payments_promo_code_id on public.payments(promo_code_id);
create index if not exists idx_product_orders_promo_code_id on public.product_orders(promo_code_id);

-- Increment promo_codes.uses_count when a payment or product order is approved
create or replace function public.increment_promo_on_approve()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' and new.promo_code_id is not null then
    update public.promo_codes
    set uses_count = uses_count + 1
    where id = new.promo_code_id;
  end if;
  return new;
end;
$$;

create trigger payments_promo_approve
  after update on public.payments
  for each row execute function public.increment_promo_on_approve();

create trigger product_orders_promo_approve
  after update on public.product_orders
  for each row execute function public.increment_promo_on_approve();

alter table public.promo_codes enable row level security;

create policy "promo_codes_select_active_or_admin"
  on public.promo_codes for select
  using (
    public.is_admin()
    or (is_active = true and (expires_at is null or expires_at > now()))
  );

create policy "promo_codes_insert_admin"
  on public.promo_codes for insert
  with check (public.is_admin());

create policy "promo_codes_update_admin"
  on public.promo_codes for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "promo_codes_delete_admin"
  on public.promo_codes for delete
  using (public.is_admin());

-- =====================================================================
-- 3. Targeted student notices & WhatsApp group links (Phase 3)
-- =====================================================================

create table public.student_notices (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null,
  body_ar text not null default '',
  whatsapp_group_url text not null default '',
  target_kind text not null default 'all' check (target_kind in ('all', 'course', 'scholarship', 'occupation')),
  target_course_id uuid references public.courses(id) on delete cascade,
  target_occupation text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index idx_student_notices_target_course on public.student_notices(target_course_id);

alter table public.student_notices enable row level security;

create policy "student_notices_select_targeted_or_admin"
  on public.student_notices for select
  using (
    public.is_admin()
    or (
      auth.uid() is not null
      and (
        target_kind = 'all'
        or (
          target_kind = 'course'
          and exists (
            select 1 from public.enrollments e
            where e.student_id = auth.uid()
              and e.course_id = student_notices.target_course_id
              and e.status = 'approved'
          )
        )
        or (
          target_kind = 'scholarship'
          and public.is_gold_member(auth.uid())
        )
        or (
          target_kind = 'occupation'
          and exists (
            select 1 from public.profiles p
            where p.id = auth.uid()
              and p.occupation = student_notices.target_occupation
          )
        )
      )
    )
  );

create policy "student_notices_insert_admin"
  on public.student_notices for insert
  with check (public.is_admin());

create policy "student_notices_delete_admin"
  on public.student_notices for delete
  using (public.is_admin());

-- =====================================================================
-- 4. Points ledger & referral reward (Phase 3 & 5)
-- =====================================================================

create table public.point_transactions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  points integer not null,
  reason text not null,
  ref_key text,
  created_at timestamptz not null default now()
);

create index idx_point_transactions_student on public.point_transactions(student_id);
create unique index uq_point_transactions_ref on public.point_transactions(student_id, ref_key) where ref_key is not null;

create or replace function public.award_points(p_student uuid, p_points integer, p_reason text, p_ref_key text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_points = 0 then return; end if;
  insert into public.point_transactions (student_id, points, reason, ref_key)
  values (p_student, p_points, p_reason, p_ref_key)
  on conflict do nothing;

  if found then
    update public.profiles
    set points = greatest(0, points + p_points)
    where id = p_student;
  end if;
end;
$$;

-- Update handle_new_user to generate referral_code and reward both referrer & new student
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
  v_ref_code text := upper(trim(coalesce(v_meta ->> 'referral_code', '')));
  v_referrer_id uuid := null;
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

  if v_ref_code <> '' then
    select id into v_referrer_id from public.profiles where referral_code = v_ref_code limit 1;
  end if;

  insert into public.profiles (
    id, full_name, phone, role,
    occupation, institution_name, education_stage, grade_level, birth_date, terms_accepted_at,
    referred_by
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
    case when v_meta ->> 'terms_accepted' = 'true' then now() else null end,
    v_referrer_id
  );

  if v_referrer_id is not null and v_referrer_id <> new.id then
    perform public.award_points(v_referrer_id, 50, 'دعوة طالب جديد', 'ref:' || new.id::text);
    perform public.award_points(new.id, 25, 'مكافأة التسجيل عبر دعوة', 'ref_welcome:' || new.id::text);
  end if;

  return new;
end;
$$;

alter table public.point_transactions enable row level security;

create policy "point_transactions_select_own_or_admin"
  on public.point_transactions for select
  using (auth.uid() = student_id or public.is_admin());

create policy "point_transactions_insert_admin"
  on public.point_transactions for insert
  with check (public.is_admin());

-- =====================================================================
-- 5. Exams, questions, attempts & certificates (Phase 4)
-- =====================================================================

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null,
  description_ar text not null default '',
  course_id uuid references public.courses(id) on delete set null,
  exam_kind text not null default 'academy' check (exam_kind in ('academy', 'international_prep', 'quiz')),
  external_provider text not null default '',
  external_url text not null default '',
  certificate_title_ar text not null default '',
  certificate_fee_egp numeric(10, 2) not null default 0 check (certificate_fee_egp >= 0),
  certificate_rights_ar text not null default 'تخضع هذه الشهادة لحقوق الملكية الفكرية لأكاديمية EPT ويمكن التحقق من صحتها عبر رمز QR.',
  certificate_sample_path text,
  passing_score smallint not null default 60 check (passing_score between 1 and 100),
  points_reward integer not null default 30 check (points_reward >= 0),
  is_published boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.exam_questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  question_ar text not null,
  options jsonb not null default '[]'::jsonb,
  correct_index smallint not null check (correct_index >= 0),
  sort_order integer not null default 0
);

create table public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  score smallint not null check (score between 0 and 100),
  passed boolean not null default false,
  submitted_at timestamptz not null default now()
);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  cert_code text not null unique default ('EPT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  student_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid references public.exams(id) on delete set null,
  title_ar text not null,
  holder_name text not null,
  provider_name text not null default 'أكاديمية EPT',
  external_proof_path text,
  fee_egp numeric(10, 2) not null default 0 check (fee_egp >= 0),
  fee_paid boolean not null default false,
  status text not null default 'pending_fee' check (status in ('pending_fee', 'pending_review', 'issued', 'rejected')),
  rights_text text not null default '',
  template_bg_color text not null default '#0B2C71',
  template_accent_color text not null default '#F6BC33',
  issued_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_exams_course_id on public.exams(course_id);
create index idx_exam_questions_exam_id on public.exam_questions(exam_id);
create index idx_exam_attempts_exam_id on public.exam_attempts(exam_id);
create index idx_exam_attempts_student_id on public.exam_attempts(student_id);
create index idx_certificates_student_id on public.certificates(student_id);
create index idx_certificates_cert_code on public.certificates(cert_code);
create index idx_certificates_status on public.certificates(status);

-- Safe exam submission RPC: grades answers on the server & awards points once
create or replace function public.submit_exam_attempt(p_exam_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_exam public.exams%rowtype;
  v_total integer := 0;
  v_correct integer := 0;
  v_score smallint := 0;
  v_passed boolean := false;
  v_q record;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_exam from public.exams where id = p_exam_id and is_published = true;
  if not found then
    raise exception 'Exam not found or not published';
  end if;

  for v_q in select id, correct_index from public.exam_questions where exam_id = p_exam_id loop
    v_total := v_total + 1;
    if (p_answers ->> v_q.id::text) is not null
       and (p_answers ->> v_q.id::text) ~ '^\d+$'
       and (p_answers ->> v_q.id::text)::smallint = v_q.correct_index then
      v_correct := v_correct + 1;
    end if;
  end loop;

  if v_total = 0 then
    raise exception 'Exam has no questions';
  end if;

  v_score := round((v_correct::numeric / v_total::numeric) * 100)::smallint;
  v_passed := v_score >= v_exam.passing_score;

  insert into public.exam_attempts (exam_id, student_id, score, passed)
  values (p_exam_id, v_uid, v_score, v_passed);

  if v_passed and v_exam.points_reward > 0 then
    perform public.award_points(v_uid, v_exam.points_reward, 'اجتياز اختبار: ' || v_exam.title_ar, 'exam:' || p_exam_id::text);
  end if;

  return jsonb_build_object('score', v_score, 'passed', v_passed, 'correct', v_correct, 'total', v_total);
end;
$$;

alter table public.exams enable row level security;
alter table public.exam_questions enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.certificates enable row level security;

-- exams
create policy "exams_select_signed_in_or_staff"
  on public.exams for select
  using ((auth.uid() is not null and is_published = true) or public.is_instructor_or_admin());

create policy "exams_insert_staff"
  on public.exams for insert
  with check (public.is_instructor_or_admin());

create policy "exams_update_staff"
  on public.exams for update
  using (public.is_instructor_or_admin())
  with check (public.is_instructor_or_admin());

create policy "exams_delete_admin"
  on public.exams for delete
  using (public.is_admin());

-- exam_questions
create policy "exam_questions_select_signed_in_or_staff"
  on public.exam_questions for select
  using (
    public.is_instructor_or_admin()
    or (auth.uid() is not null and exists (select 1 from public.exams e where e.id = exam_questions.exam_id and e.is_published = true))
  );

create policy "exam_questions_insert_staff"
  on public.exam_questions for insert
  with check (public.is_instructor_or_admin());

create policy "exam_questions_update_staff"
  on public.exam_questions for update
  using (public.is_instructor_or_admin())
  with check (public.is_instructor_or_admin());

create policy "exam_questions_delete_staff"
  on public.exam_questions for delete
  using (public.is_instructor_or_admin());

-- exam_attempts
create policy "exam_attempts_select_own_or_staff"
  on public.exam_attempts for select
  using (auth.uid() = student_id or public.is_instructor_or_admin());

-- certificates: issued certificates are publicly verifiable by QR code
create policy "certificates_select_issued_own_or_admin"
  on public.certificates for select
  using (status = 'issued' or auth.uid() = student_id or public.is_admin());

create policy "certificates_insert_student"
  on public.certificates for insert
  with check (auth.uid() = student_id and status in ('pending_fee', 'pending_review'));

create policy "certificates_update_admin"
  on public.certificates for update
  using (public.is_admin())
  with check (public.is_admin());

-- =====================================================================
-- 6. Instructor applications & Live lecture rooms (Phase 5)
-- =====================================================================

create table public.instructor_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  full_name text not null,
  phone text not null,
  department_id uuid references public.departments(id) on delete set null,
  bio_ar text not null default '',
  specialty_ar text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decision_reason text,
  submitted_at timestamptz not null default now(),
  decided_at timestamptz
);

create table public.live_rooms (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.profiles(id) on delete cascade,
  department_id uuid references public.departments(id) on delete set null,
  title_ar text not null,
  description_ar text not null default '',
  cover_path text,
  meeting_url text not null default '',
  scheduled_at timestamptz,
  is_paid boolean not null default false,
  requested_price_egp numeric(10, 2) not null default 0 check (requested_price_egp >= 0),
  approved_price_egp numeric(10, 2) not null default 0 check (approved_price_egp >= 0),
  academy_fee_percent numeric(5, 2) not null default 0 check (academy_fee_percent between 0 and 100),
  price_status text not null default 'approved' check (price_status in ('pending', 'approved', 'rejected')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.room_registrations (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  student_id uuid references public.profiles(id) on delete set null,
  attendee_name text not null,
  attendee_phone text not null,
  attended_at timestamptz not null default now(),
  unique (room_id, attendee_phone)
);

create table public.room_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create index idx_live_rooms_instructor on public.live_rooms(instructor_id);
create index idx_room_registrations_room on public.room_registrations(room_id);
create index idx_room_messages_room on public.room_messages(room_id);

alter table public.instructor_applications enable row level security;
alter table public.live_rooms enable row level security;
alter table public.room_registrations enable row level security;
alter table public.room_messages enable row level security;

create policy "instructor_apps_select_own_or_admin"
  on public.instructor_applications for select
  using (auth.uid() = user_id or public.is_admin());

create policy "instructor_apps_insert_own"
  on public.instructor_applications for insert
  with check (auth.uid() = user_id and status = 'pending');

create policy "instructor_apps_update_admin"
  on public.instructor_applications for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "live_rooms_select_active_or_staff"
  on public.live_rooms for select
  using (is_active = true or auth.uid() = instructor_id or public.is_admin());

create policy "live_rooms_insert_staff"
  on public.live_rooms for insert
  with check (public.is_instructor_or_admin() and auth.uid() = instructor_id);

create policy "live_rooms_update_owner_or_admin"
  on public.live_rooms for update
  using (auth.uid() = instructor_id or public.is_admin())
  with check (auth.uid() = instructor_id or public.is_admin());

create policy "room_registrations_select_staff_or_own"
  on public.room_registrations for select
  using (
    auth.uid() = student_id
    or public.is_admin()
    or exists (select 1 from public.live_rooms r where r.id = room_registrations.room_id and r.instructor_id = auth.uid())
  );

create policy "room_registrations_insert_signed_in"
  on public.room_registrations for insert
  with check (auth.uid() is not null);

create policy "room_messages_select_signed_in"
  on public.room_messages for select
  using (auth.uid() is not null);

create policy "room_messages_insert_signed_in"
  on public.room_messages for insert
  with check (auth.uid() = sender_id);

-- =====================================================================
-- 7. Leaderboard view (Gold membership visible, no phones exposed)
-- =====================================================================

create or replace view public.leaderboard_entries
with (security_invoker = false)
as
select
  p.id,
  p.full_name,
  p.points,
  public.is_gold_member(p.id) as is_gold
from public.profiles p
where p.role = 'student'
order by p.points desc, p.created_at asc
limit 50;

-- =====================================================================
-- 8. Prize wheel (Phase 5)
-- =====================================================================

create table public.wheel_prizes (
  id uuid primary key default gen_random_uuid(),
  label_ar text not null,
  points_bonus integer not null default 0 check (points_bonus >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0
);

insert into public.wheel_prizes (label_ar, points_bonus, sort_order)
values
  ('10 نقاط إضافية', 10, 1),
  ('25 نقطة إضافية', 25, 2),
  ('50 نقطة ذهبية', 50, 3),
  ('حظ أوفر المرة القادمة', 0, 4),
  ('خصم 10% على دورة', 15, 5),
  ('100 نقطة كبرى', 100, 6);

alter table public.wheel_prizes enable row level security;

create policy "wheel_prizes_select_all"
  on public.wheel_prizes for select
  using (is_active = true or public.is_admin());

create policy "wheel_prizes_admin_all"
  on public.wheel_prizes for all
  using (public.is_admin())
  with check (public.is_admin());
