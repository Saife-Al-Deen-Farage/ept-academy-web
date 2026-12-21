-- 0039_notice_timer_and_public_counter.sql
-- 1. Add optional countdown end timestamp on student_notices
alter table public.student_notices
  add column if not exists ends_at timestamptz null;

-- 2. Public safe member counts RPC (exposes only aggregate counts, never PII)
create or replace function public.get_public_member_counts()
returns table (
  students_count bigint,
  instructors_count bigint,
  total_count bigint
)
language sql
security definer
set search_path = public
as $$
  select
    count(*) filter (where role = 'student')::bigint as students_count,
    count(*) filter (where role = 'instructor')::bigint as instructors_count,
    count(*)::bigint as total_count
  from public.profiles;
$$;

grant execute on function public.get_public_member_counts() to anon, authenticated;

-- 3. Default member_counter setting (disabled or real count by default; admin can customize anytime)
insert into public.settings (key, value)
values (
  'member_counter',
  '{"enabled": true, "mode": "real", "scope": "total", "base_offset": 0, "label_ar": "طالب ومستخدم مسجل بالأكاديمية"}'::jsonb
)
on conflict (key) do nothing;

notify pgrst, 'reload schema';
