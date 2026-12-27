-- 0057_course_cert_access_mode.sql
-- Add explicit 3-mode exam/certificate eligibility policy (`access_mode`) on public.exams:
--   1. 'course_completed_only' : must be enrolled (approved), paid, and have completed course lessons (if any)
--   2. 'open'                  : open to all signed-in users even if not enrolled in the course
--   3. 'code_or_proof'         : enrolled+paid course students enter directly; non-enrolled users must enter access_code OR upload completion proof (reviewed by admin)

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS access_mode text NOT NULL DEFAULT 'course_completed_only'
  CHECK (access_mode IN ('course_completed_only', 'open', 'code_or_proof'));

-- Backfill existing standalone/event/international exams (no linked course) to 'open'
UPDATE public.exams
SET access_mode = 'open'
WHERE course_id IS NULL
  AND access_mode = 'course_completed_only';

-- Keep verify_exam_access_code strict when access_mode = 'code_or_proof' (empty code must NOT unlock)
CREATE OR REPLACE FUNCTION public.verify_exam_access_code(p_exam_id uuid, p_code text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.exams
    WHERE id = p_exam_id
      AND is_published = true
      AND (
        (
          access_mode <> 'code_or_proof'
          AND trim(coalesce(access_code, '')) = ''
        )
        OR (
          trim(coalesce(access_code, '')) <> ''
          AND lower(trim(access_code)) = lower(trim(coalesce(p_code, '')))
        )
      )
  );
$$;

NOTIFY pgrst, 'reload schema';
