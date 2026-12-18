-- Paid live room tickets & platform/instructor revenue split

create table if not exists public.room_tickets (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.live_rooms(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  amount_egp numeric(10, 2) not null check (amount_egp >= 0),
  academy_fee_egp numeric(10, 2) not null default 0,
  instructor_net_egp numeric(10, 2) not null default 0,
  method text not null check (method in ('bank_transfer', 'cash', 'vodafone_cash', 'instapay')),
  sender_number text not null default '',
  receipt_path text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  decision_reason text,
  created_at timestamptz not null default now()
);

create index if not exists idx_room_tickets_room on public.room_tickets(room_id);
create index if not exists idx_room_tickets_student on public.room_tickets(student_id);
create index if not exists idx_room_tickets_status on public.room_tickets(status);

alter table public.room_tickets enable row level security;

create policy "room_tickets_select_own_instructor_or_admin"
  on public.room_tickets for select
  using (
    auth.uid() = student_id
    or public.is_admin()
    or exists (
      select 1 from public.live_rooms r
      where r.id = room_tickets.room_id and r.instructor_id = auth.uid()
    )
  );

create policy "room_tickets_insert_student"
  on public.room_tickets for insert
  with check (auth.uid() = student_id and status = 'pending');

create policy "room_tickets_update_admin"
  on public.room_tickets for update
  using (public.is_admin())
  with check (public.is_admin());

notify pgrst, 'reload schema';
