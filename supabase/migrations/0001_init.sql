-- EPT Academy Phase 1 Schema
-- 0001_init.sql

-- 1. Extensions
create extension if not exists "pgcrypto";

-- 2. Tables
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  role text not null default 'student' check (role in ('student', 'instructor', 'admin')),
  created_at timestamptz not null default now()
);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug in ('english', 'technology')),
  name_ar text not null,
  name_en text not null,
  sort_order integer not null default 0
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete restrict,
  title_ar text not null,
  title_en text,
  description_ar text not null default '',
  price_egp numeric(10, 2) not null default 0 check (price_egp >= 0),
  duration_text text not null default '',
  cover_path text,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  requested_at timestamptz not null default now(),
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  note text
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  amount_egp numeric(10, 2) not null check (amount_egp > 0),
  method text not null check (method in ('bank_transfer', 'cash')),
  receipt_path text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  submitted_at timestamptz not null default now(),
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  note text
);

create table public.settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb
);

-- 3. Indexes on foreign keys and status columns
create index idx_courses_department_id on public.courses(department_id);
create index idx_enrollments_student_id on public.enrollments(student_id);
create index idx_enrollments_course_id on public.enrollments(course_id);
create index idx_enrollments_decided_by on public.enrollments(decided_by);
create index idx_enrollments_status on public.enrollments(status);
create index idx_payments_student_id on public.payments(student_id);
create index idx_payments_course_id on public.payments(course_id);
create index idx_payments_decided_by on public.payments(decided_by);
create index idx_payments_status on public.payments(status);

-- 4. Helper functions
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

create or replace function public.is_instructor_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('admin', 'instructor')
  );
$$;

-- Auto-create profile on signup with role = 'student'
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    'student'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Prevent non-admin users from changing their own role
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Only admins can change user roles';
  end if;
  return new;
end;
$$;

create trigger check_profile_role_change
  before update on public.profiles
  for each row execute function public.prevent_role_escalation();

-- 5. Enable Row Level Security on every table
alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.courses enable row level security;
alter table public.enrollments enable row level security;
alter table public.payments enable row level security;
alter table public.settings enable row level security;

-- 6. RLS Policies

-- profiles
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id and role = 'student');

create policy "profiles_update_own_or_admin"
  on public.profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

create policy "profiles_delete_admin"
  on public.profiles for delete
  using (public.is_admin());

-- departments
create policy "departments_select_all"
  on public.departments for select
  using (true);

create policy "departments_insert_admin"
  on public.departments for insert
  with check (public.is_admin());

create policy "departments_update_admin"
  on public.departments for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "departments_delete_admin"
  on public.departments for delete
  using (public.is_admin());

-- courses
create policy "courses_select_published_or_staff"
  on public.courses for select
  using (is_published = true or public.is_instructor_or_admin());

create policy "courses_insert_staff"
  on public.courses for insert
  with check (public.is_instructor_or_admin());

create policy "courses_update_staff"
  on public.courses for update
  using (public.is_instructor_or_admin())
  with check (public.is_instructor_or_admin());

create policy "courses_delete_admin"
  on public.courses for delete
  using (public.is_admin());

-- enrollments
create policy "enrollments_select_own_or_admin"
  on public.enrollments for select
  using (auth.uid() = student_id or public.is_admin());

create policy "enrollments_insert_student"
  on public.enrollments for insert
  with check (auth.uid() = student_id and status = 'pending');

create policy "enrollments_update_admin_or_student_cancel"
  on public.enrollments for update
  using (public.is_admin() or (auth.uid() = student_id and status = 'pending'))
  with check (public.is_admin() or (auth.uid() = student_id and status = 'cancelled'));

create policy "enrollments_delete_admin"
  on public.enrollments for delete
  using (public.is_admin());

-- payments
create policy "payments_select_own_or_admin"
  on public.payments for select
  using (auth.uid() = student_id or public.is_admin());

create policy "payments_insert_student"
  on public.payments for insert
  with check (auth.uid() = student_id and status = 'pending');

create policy "payments_update_admin"
  on public.payments for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "payments_delete_admin"
  on public.payments for delete
  using (public.is_admin());

-- settings
create policy "settings_select_all"
  on public.settings for select
  using (true);

create policy "settings_insert_admin"
  on public.settings for insert
  with check (public.is_admin());

create policy "settings_update_admin"
  on public.settings for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "settings_delete_admin"
  on public.settings for delete
  using (public.is_admin());

-- 7. Private Storage bucket for payment receipts
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

create policy "receipts_select_own_or_admin"
  on storage.objects for select
  using (
    bucket_id = 'receipts'
    and (
      public.is_admin()
      or (storage.foldername(name))[1] = auth.uid()::text
    )
  );

create policy "receipts_insert_own"
  on storage.objects for insert
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "receipts_delete_admin"
  on storage.objects for delete
  using (
    bucket_id = 'receipts'
    and public.is_admin()
  );
