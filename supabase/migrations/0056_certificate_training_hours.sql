-- 0056_certificate_training_hours.sql
-- Add optional training_hours to courses, exams, and certificates (100% backward-compatible)
-- Plus allow Admin to manually issue individual certificates directly.

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS training_hours integer NULL
  CHECK (training_hours IS NULL OR training_hours >= 0);

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS training_hours integer NULL
  CHECK (training_hours IS NULL OR training_hours >= 0);

ALTER TABLE public.certificates
  ADD COLUMN IF NOT EXISTS training_hours integer NULL
  CHECK (training_hours IS NULL OR training_hours >= 0);

-- Allow admins to manually issue individual certificates for any student
DROP POLICY IF EXISTS "certificates_insert_admin" ON public.certificates;
CREATE POLICY "certificates_insert_admin"
  ON public.certificates FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());
