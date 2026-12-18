-- 1. Granular per-user permissions on profiles
alter table public.profiles
  add column if not exists permissions jsonb not null default '{}'::jsonb;

create or replace function public.has_perm(p_section text, p_action text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
    or exists (
      select 1 from public.profiles
      where id = auth.uid()
        and coalesce((permissions -> p_section ->> p_action)::boolean, false) = true
    );
$$;

-- 2. Workshop / Room completion certificates
alter table public.live_rooms
  add column if not exists has_certificate boolean not null default false,
  add column if not exists certificate_fee_egp numeric(10, 2) not null default 0;

-- 3. Instructor / TA digital products (PDFs, notes, etc.) with platform commission
alter table public.products
  add column if not exists seller_id uuid references public.profiles(id) on delete set null,
  add column if not exists academy_fee_percent numeric(5, 2) not null default 0,
  add column if not exists approval_status text not null default 'approved'
    check (approval_status in ('pending', 'approved', 'rejected'));

-- 4. Monthly / Seasonal VIP Subscription Plans
create table if not exists public.vip_plans (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null,
  description_ar text not null default '',
  price_egp numeric(10, 2) not null check (price_egp >= 0),
  duration_days integer not null default 30,
  cert_discount_percent numeric(5, 2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.vip_subscriptions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.vip_plans(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  amount_egp numeric(10, 2) not null,
  method text not null check (method in ('bank_transfer', 'cash', 'vodafone_cash', 'instapay')),
  sender_number text not null default '',
  receipt_path text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  starts_at timestamptz,
  ends_at timestamptz,
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.vip_plans enable row level security;
alter table public.vip_subscriptions enable row level security;

create policy "vip_plans_select_active_or_admin"
  on public.vip_plans for select
  using (is_active = true or public.is_admin());

create policy "vip_plans_manage_admin"
  on public.vip_plans for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "vip_subs_select_own_or_admin"
  on public.vip_subscriptions for select
  using (auth.uid() = student_id or public.is_admin());

create policy "vip_subs_insert_student"
  on public.vip_subscriptions for insert
  with check (auth.uid() = student_id and status = 'pending');

create policy "vip_subs_update_admin"
  on public.vip_subscriptions for update
  using (public.is_admin())
  with check (public.is_admin());

notify pgrst, 'reload schema';
