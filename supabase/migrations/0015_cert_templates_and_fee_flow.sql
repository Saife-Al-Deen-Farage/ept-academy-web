-- 1. Certificate Templates (named designs with uploaded background + dynamic field coordinates)
CREATE TABLE IF NOT EXISTS public.certificate_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar text NOT NULL,
  bg_image_path text,
  bg_color text NOT NULL DEFAULT '#0B2C71',
  accent_color text NOT NULL DEFAULT '#F6BC33',
  layout jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.certificate_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "certificate_templates_select_all" ON public.certificate_templates;
CREATE POLICY "certificate_templates_select_all"
  ON public.certificate_templates FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "certificate_templates_admin_all" ON public.certificate_templates;
CREATE POLICY "certificate_templates_admin_all"
  ON public.certificate_templates FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS template_id uuid REFERENCES public.certificate_templates(id) ON DELETE SET NULL;

ALTER TABLE public.certificates
  ADD COLUMN IF NOT EXISTS template_id uuid REFERENCES public.certificate_templates(id) ON DELETE SET NULL;

-- 2. Certificate Fee Payment integration (payments + certificates sync)
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS certificate_id uuid REFERENCES public.certificates(id) ON DELETE SET NULL;

ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_purpose_check;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_purpose_check
    CHECK (purpose IN ('course', 'scholarship', 'certificate'));

ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_purpose_target_check;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_purpose_target_check
    CHECK (
      (purpose = 'course' AND course_id IS NOT NULL AND scholarship_enrollment_id IS NULL)
      OR (purpose = 'scholarship' AND scholarship_enrollment_id IS NOT NULL AND installment_number IS NOT NULL)
      OR (purpose = 'certificate' AND certificate_id IS NOT NULL)
    );

CREATE OR REPLACE FUNCTION public.submit_certificate_fee_payment(
  p_certificate_id uuid,
  p_amount_egp numeric,
  p_method text,
  p_sender_number text,
  p_transferred_at timestamptz DEFAULT NULL,
  p_receipt_path text,
  p_note text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cert public.certificates;
  v_payment_id uuid;
BEGIN
  SELECT * INTO v_cert
  FROM public.certificates
  WHERE id = p_certificate_id
    AND student_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'الشهادة غير موجودة أو لا تخص حسابك';
  END IF;

  INSERT INTO public.payments (
    student_id,
    purpose,
    certificate_id,
    amount_egp,
    method,
    sender_number,
    transferred_at,
    receipt_path,
    note,
    status
  )
  VALUES (
    auth.uid(),
    'certificate',
    p_certificate_id,
    p_amount_egp,
    p_method,
    COALESCE(p_sender_number, ''),
    p_transferred_at,
    p_receipt_path,
    COALESCE(NULLIF(trim(p_note), ''), 'رسوم شهادة: ' || v_cert.title_ar),
    'pending'
  )
  RETURNING id INTO v_payment_id;

  UPDATE public.certificates
  SET
    external_proof_path = p_receipt_path,
    status = 'pending_review'
  WHERE id = p_certificate_id;

  RETURN v_payment_id;
END;
$$;
