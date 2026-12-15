-- Allow students and instructors to auto-issue free (0 EGP) academy certificates on pass
DROP POLICY IF EXISTS "certificates_insert_student" ON public.certificates;
CREATE POLICY "certificates_insert_student"
  ON public.certificates FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = student_id
    AND (
      status IN ('pending_fee', 'pending_review')
      OR (status = 'issued' AND fee_egp = 0 AND fee_paid = true)
    )
  );
