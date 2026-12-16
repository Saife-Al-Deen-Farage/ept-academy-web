-- Direct Student <-> Admin support chat / inbox

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_role text not null check (sender_role in ('student', 'admin')),
  student_email text not null default '',
  body text not null,
  is_read_by_admin boolean not null default false,
  is_read_by_student boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_support_messages_student_created
  on public.support_messages(student_id, created_at desc);

create index if not exists idx_support_messages_unread_admin
  on public.support_messages(is_read_by_admin)
  where is_read_by_admin = false;

alter table public.support_messages enable row level security;

create policy "support_messages_select_own_or_admin"
  on public.support_messages for select
  using (auth.uid() = student_id or public.is_admin());

create policy "support_messages_insert_student_or_admin"
  on public.support_messages for insert
  with check (
    (auth.uid() = student_id and auth.uid() = sender_id and sender_role = 'student')
    or (public.is_admin() and auth.uid() = sender_id and sender_role = 'admin')
  );

create policy "support_messages_update_read_flags"
  on public.support_messages for update
  using (auth.uid() = student_id or public.is_admin())
  with check (auth.uid() = student_id or public.is_admin());

create or replace function public.get_admin_support_inbox()
returns table (
  id uuid,
  student_id uuid,
  sender_id uuid,
  sender_role text,
  body text,
  is_read_by_admin boolean,
  is_read_by_student boolean,
  created_at timestamptz,
  student_name text,
  student_phone text,
  student_email text
)
language sql
security definer
set search_path = public
as $$
  select
    m.id,
    m.student_id,
    m.sender_id,
    m.sender_role,
    m.body,
    m.is_read_by_admin,
    m.is_read_by_student,
    m.created_at,
    coalesce(p.full_name, 'طالب') as student_name,
    coalesce(p.phone, '') as student_phone,
    coalesce(nullif(u.email, ''), m.student_email, '') as student_email
  from public.support_messages m
  left join public.profiles p on p.id = m.student_id
  left join auth.users u on u.id = m.student_id
  where public.is_admin()
  order by m.created_at asc;
$$;

grant execute on function public.get_admin_support_inbox() to authenticated;

notify pgrst, 'reload schema';
