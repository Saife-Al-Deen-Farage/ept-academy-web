-- Allow instructors to send & manage student notices for specific courses

drop policy if exists "student_notices_select_targeted_or_admin" on public.student_notices;
create policy "student_notices_select_targeted_or_admin"
  on public.student_notices for select
  using (
    public.is_admin()
    or (public.is_instructor_or_admin() and created_by = auth.uid())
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

drop policy if exists "student_notices_insert_admin" on public.student_notices;
create policy "student_notices_insert_admin_or_instructor"
  on public.student_notices for insert
  with check (
    public.is_admin()
    or (
      public.is_instructor_or_admin()
      and created_by = auth.uid()
      and target_kind = 'course'
      and target_course_id is not null
    )
  );

drop policy if exists "student_notices_delete_admin" on public.student_notices;
create policy "student_notices_delete_admin_or_own_instructor"
  on public.student_notices for delete
  using (
    public.is_admin()
    or (public.is_instructor_or_admin() and created_by = auth.uid())
  );

notify pgrst, 'reload schema';
