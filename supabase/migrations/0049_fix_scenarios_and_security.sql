-- Migration 0049: Fix payment->enrollment sync (strictly after admin approval),
-- harden certificate self-issue RLS, and add leads table for landing page capture.

-- 1. Automatically approve/create course enrollment ONLY after admin approves the payment receipt
CREATE OR REPLACE FUNCTION public.approve_course_enrollment_on_payment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'approved'
     AND COALESCE(OLD.status, 'pending') <> 'approved'
     AND NEW.purpose = 'course'
     AND NEW.course_id IS NOT NULL
     AND NEW.student_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.enrollments
      WHERE student_id = NEW.student_id AND course_id = NEW.course_id
    ) THEN
      UPDATE public.enrollments
      SET status = 'approved',
          decided_by = COALESCE(NEW.decided_by, decided_by),
          decided_at = COALESCE(NEW.decided_at, now())
      WHERE student_id = NEW.student_id AND course_id = NEW.course_id;
    ELSE
      INSERT INTO public.enrollments (student_id, course_id, status, decided_by, decided_at, note)
      VALUES (
        NEW.student_id,
        NEW.course_id,
        'approved',
        NEW.decided_by,
        COALESCE(NEW.decided_at, now()),
        'تم الاعتماد تلقائياً بعد مراجعة الأدمن لإيصال الدفع'
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS payments_approve_course_enrollment ON public.payments;
CREATE TRIGGER payments_approve_course_enrollment
  AFTER UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.approve_course_enrollment_on_payment();

-- 2. Harden certificate student insert: free auto-issue requires a real passing exam_attempt
DROP POLICY IF EXISTS "certificates_insert_student" ON public.certificates;
CREATE POLICY "certificates_insert_student"
  ON public.certificates FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = student_id
    AND (
      status IN ('pending_fee', 'pending_review')
      OR (
        status = 'issued'
        AND fee_egp = 0
        AND fee_paid = true
        AND exam_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.exam_attempts ea
          WHERE ea.student_id = auth.uid()
            AND ea.exam_id = certificates.exam_id
            AND ea.passed = true
        )
      )
    )
  );

-- 3. Landing page leads capture table (e.g. /kids-coding parent inquiries)
CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL DEFAULT 'kids-coding',
  parent_name text NOT NULL,
  phone text NOT NULL,
  child_age integer NULL,
  has_device boolean NOT NULL DEFAULT true,
  selected_plan text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'converted', 'archived')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "leads_insert_anyone" ON public.leads;
CREATE POLICY "leads_insert_anyone"
  ON public.leads FOR INSERT
  TO anon, authenticated
  WITH CHECK (char_length(trim(parent_name)) > 0 AND char_length(trim(phone)) >= 8);

DROP POLICY IF EXISTS "leads_select_admin" ON public.leads;
CREATE POLICY "leads_select_admin"
  ON public.leads FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "leads_update_admin" ON public.leads;
CREATE POLICY "leads_update_admin"
  ON public.leads FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
