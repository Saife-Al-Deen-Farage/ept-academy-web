-- 0009_targeted_visibility.sql
-- Targeted visibility for announcements, digital products, and WhatsApp notices
-- by audience (all, instructors, school_student, university_student, teacher, graduate),
-- school stage (primary, preparatory, secondary), and specific grade (1..7).

alter table public.announcements
  add column if not exists target_audience text not null default 'all'
    check (target_audience in ('all', 'instructors', 'school_student', 'university_student', 'teacher', 'graduate')),
  add column if not exists target_stage text
    check (target_stage is null or target_stage in ('primary', 'preparatory', 'secondary')),
  add column if not exists target_grade smallint
    check (target_grade is null or target_grade between 1 and 7);

alter table public.products
  add column if not exists target_audience text not null default 'all'
    check (target_audience in ('all', 'instructors', 'school_student', 'university_student', 'teacher', 'graduate')),
  add column if not exists target_stage text
    check (target_stage is null or target_stage in ('primary', 'preparatory', 'secondary')),
  add column if not exists target_grade smallint
    check (target_grade is null or target_grade between 1 and 7);

alter table public.student_notices
  add column if not exists target_stage text
    check (target_stage is null or target_stage in ('primary', 'preparatory', 'secondary')),
  add column if not exists target_grade smallint
    check (target_grade is null or target_grade between 1 and 7);

-- Helper: checks whether the current visitor/user matches a target filter
create or replace function public.matches_target_audience(
  p_audience text,
  p_stage text,
  p_grade smallint
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    p_audience = 'all'
    or (
      auth.uid() is not null
      and exists (
        select 1
        from public.profiles pr
        where pr.id = auth.uid()
          and (
            (p_audience = 'instructors' and pr.role in ('instructor', 'admin'))
            or (
              p_audience <> 'instructors'
              and pr.occupation = p_audience
              and (p_stage is null or pr.education_stage = p_stage)
              and (p_grade is null or pr.grade_level = p_grade)
            )
          )
      )
    );
$$;

-- Update RLS policies on announcements & products to enforce targeting
drop policy if exists "announcements_select_live_or_admin" on public.announcements;
create policy "announcements_select_live_or_admin"
  on public.announcements for select
  using (
    public.is_admin()
    or (
      is_active = true
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at > now())
      and public.matches_target_audience(target_audience, target_stage, target_grade)
    )
  );

drop policy if exists "products_select_published_or_admin" on public.products;
create policy "products_select_published_or_admin"
  on public.products for select
  using (
    public.is_admin()
    or (
      is_published = true
      and public.matches_target_audience(target_audience, target_stage, target_grade)
    )
  );

-- Update student_notices RLS to also respect optional stage & grade when targeting occupation
drop policy if exists "student_notices_select_targeted_or_admin" on public.student_notices;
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
              and (student_notices.target_stage is null or p.education_stage = student_notices.target_stage)
              and (student_notices.target_grade is null or p.grade_level = student_notices.target_grade)
          )
        )
      )
    )
  );
