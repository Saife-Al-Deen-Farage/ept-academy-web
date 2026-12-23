-- Migration 0052: Allow admins (and instructors for their own notices) to UPDATE student_notices
-- so duration / pin / unpin / extend controls work seamlessly.

DROP POLICY IF EXISTS "student_notices_update_admin_or_own_instructor" ON public.student_notices;
CREATE POLICY "student_notices_update_admin_or_own_instructor"
  ON public.student_notices FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    OR (public.is_instructor_or_admin() AND created_by = auth.uid())
  )
  WITH CHECK (
    public.is_admin()
    OR (public.is_instructor_or_admin() AND created_by = auth.uid())
  );
