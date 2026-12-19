-- Web Push (VAPID) subscriptions so notifications arrive even when the app is closed

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_id_idx on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "users_manage_own_push_subscriptions" on public.push_subscriptions;
create policy "users_manage_own_push_subscriptions"
  on public.push_subscriptions
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "admins_read_push_subscriptions" on public.push_subscriptions;
create policy "admins_read_push_subscriptions"
  on public.push_subscriptions
  for select
  using (public.is_admin());

notify pgrst, 'reload schema';
