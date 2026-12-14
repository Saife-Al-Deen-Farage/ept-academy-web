-- 0005_fix_role_trigger.sql
-- Allow role updates from SQL Editor / Postgres admin (where auth.uid() is null),
-- while still blocking any signed-in non-admin user from escalating their role via API.

create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null
     and not public.is_admin() then
    raise exception 'Only admins can change user roles';
  end if;
  return new;
end;
$$;
