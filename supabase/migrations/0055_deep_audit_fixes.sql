-- Migration 0055: Deep A-to-Z Audit Fixes (RLS hardening, triggers, RPC signatures, and schema alignment)

-- 1. Harden profiles update: block non-admin tampering with points, permissions, referrals, or role
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Only admins can change user roles';
    END IF;
    NEW.points := OLD.points;
    NEW.permissions := OLD.permissions;
    NEW.referral_code := OLD.referral_code;
    NEW.referred_by := OLD.referred_by;
  END IF;
  RETURN NEW;
END;
$$;

-- 2. Harden app_install_claims insert: students cannot self-set arbitrary points_awarded or status
CREATE OR REPLACE FUNCTION public.guard_app_install_claim_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    NEW.points_awarded := 50;
    NEW.status := 'pending';
    NEW.decided_by := NULL;
    NEW.decided_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS app_install_claims_guard_insert ON public.app_install_claims;
CREATE TRIGGER app_install_claims_guard_insert
  BEFORE INSERT ON public.app_install_claims
  FOR EACH ROW EXECUTE FUNCTION public.guard_app_install_claim_insert();

-- 3. Harden support_messages update: students may only mark is_read_by_student
CREATE OR REPLACE FUNCTION public.guard_support_message_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    NEW.student_id := OLD.student_id;
    NEW.sender_id := OLD.sender_id;
    NEW.sender_role := OLD.sender_role;
    NEW.student_email := OLD.student_email;
    NEW.body := OLD.body;
    NEW.is_read_by_admin := OLD.is_read_by_admin;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS support_messages_guard_update ON public.support_messages;
CREATE TRIGGER support_messages_guard_update
  BEFORE UPDATE ON public.support_messages
  FOR EACH ROW EXECUTE FUNCTION public.guard_support_message_update();

-- 4. Harden live_rooms update & room_messages/registrations RLS
CREATE OR REPLACE FUNCTION public.guard_live_room_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    NEW.price_status := OLD.price_status;
    NEW.approved_price_egp := OLD.approved_price_egp;
    NEW.academy_fee_percent := OLD.academy_fee_percent;
    NEW.is_active := OLD.is_active;
    NEW.certificate_approved := OLD.certificate_approved;
    NEW.certificate_template_id := OLD.certificate_template_id;
    NEW.certificate_title_ar := OLD.certificate_title_ar;
    NEW.certificate_rights_ar := OLD.certificate_rights_ar;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS live_rooms_guard_update ON public.live_rooms;
CREATE TRIGGER live_rooms_guard_update
  BEFORE UPDATE ON public.live_rooms
  FOR EACH ROW EXECUTE FUNCTION public.guard_live_room_update();

DROP POLICY IF EXISTS "room_registrations_insert_signed_in" ON public.room_registrations;
CREATE POLICY "room_registrations_insert_signed_in"
  ON public.room_registrations FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = student_id
    AND EXISTS (
      SELECT 1 FROM public.live_rooms r
      WHERE r.id = room_registrations.room_id
        AND (
          public.is_admin()
          OR r.instructor_id = auth.uid()
          OR (
            r.is_active = true
            AND (NOT r.is_members_only OR auth.uid() = ANY(r.allowed_member_ids))
            AND (
              NOT r.is_paid
              OR EXISTS (
                SELECT 1 FROM public.room_tickets rt
                WHERE rt.room_id = r.id AND rt.student_id = auth.uid() AND rt.status = 'approved'
              )
            )
          )
        )
    )
  );

DROP POLICY IF EXISTS "room_messages_select_signed_in" ON public.room_messages;
CREATE POLICY "room_messages_select_signed_in"
  ON public.room_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.live_rooms r
      WHERE r.id = room_messages.room_id
        AND (
          public.is_admin()
          OR r.instructor_id = auth.uid()
          OR (
            r.is_active = true
            AND (NOT r.is_members_only OR auth.uid() = ANY(r.allowed_member_ids))
            AND (
              NOT r.is_paid
              OR EXISTS (
                SELECT 1 FROM public.room_tickets rt
                WHERE rt.room_id = r.id AND rt.student_id = auth.uid() AND rt.status = 'approved'
              )
            )
          )
        )
    )
  );

DROP POLICY IF EXISTS "room_messages_insert_signed_in" ON public.room_messages;
CREATE POLICY "room_messages_insert_signed_in"
  ON public.room_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (
      SELECT 1 FROM public.live_rooms r
      WHERE r.id = room_messages.room_id
        AND (
          public.is_admin()
          OR r.instructor_id = auth.uid()
          OR (
            r.is_active = true
            AND (NOT r.is_members_only OR auth.uid() = ANY(r.allowed_member_ids))
            AND (
              NOT r.is_paid
              OR EXISTS (
                SELECT 1 FROM public.room_tickets rt
                WHERE rt.room_id = r.id AND rt.student_id = auth.uid() AND rt.status = 'approved'
              )
            )
          )
        )
    )
  );

-- 5. Fix certificates room_id & RLS (support free room certificates while blocking fee bypass)
ALTER TABLE public.certificates
  ADD COLUMN IF NOT EXISTS room_id uuid NULL REFERENCES public.live_rooms(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS "certificates_insert_student" ON public.certificates;
CREATE POLICY "certificates_insert_student"
  ON public.certificates FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = student_id
    AND (
      (
        status IN ('pending_fee', 'pending_review')
        AND fee_paid = false
      )
      OR (
        status = 'issued'
        AND fee_egp = 0
        AND fee_paid = true
        AND (
          (
            exam_id IS NOT NULL
            AND EXISTS (
              SELECT 1 FROM public.exam_attempts ea
              WHERE ea.student_id = auth.uid()
                AND ea.exam_id = certificates.exam_id
                AND ea.passed = true
            )
          )
          OR (
            exam_id IS NULL
            AND room_id IS NOT NULL
            AND EXISTS (
              SELECT 1 FROM public.live_rooms r
              WHERE r.id = certificates.room_id
                AND r.is_active = true
                AND r.has_certificate = true
                AND r.certificate_approved = true
                AND r.certificate_fee_egp <= 0
            )
          )
        )
      )
    )
  );

-- 6. Fix payments.certificate_id delete cascade & fix submit_certificate_fee_payment (valid Postgres defaults + VIP discount + keep external_proof_path)
ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_certificate_id_fkey;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_certificate_id_fkey
  FOREIGN KEY (certificate_id) REFERENCES public.certificates(id) ON DELETE CASCADE;

DROP FUNCTION IF EXISTS public.submit_certificate_fee_payment(uuid, numeric, text, text, timestamptz, text, text);
DROP FUNCTION IF EXISTS public.submit_certificate_fee_payment(uuid, numeric, text, text, text, timestamptz, text);

CREATE OR REPLACE FUNCTION public.submit_certificate_fee_payment(
  p_certificate_id uuid,
  p_amount_egp numeric,
  p_method text,
  p_sender_number text,
  p_receipt_path text,
  p_transferred_at timestamptz DEFAULT NULL,
  p_note text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cert public.certificates;
  v_vip_discount numeric := 0;
  v_expected_fee numeric := 0;
  v_payment_id uuid;
BEGIN
  IF p_receipt_path IS NULL OR trim(p_receipt_path) = '' THEN
    RAISE EXCEPTION 'يرجى إرفاق صورة إيصال التحويل';
  END IF;

  SELECT * INTO v_cert
  FROM public.certificates
  WHERE id = p_certificate_id
    AND student_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'الشهادة غير موجودة أو لا تخص حسابك';
  END IF;

  IF v_cert.status <> 'pending_fee' THEN
    RAISE EXCEPTION 'لا يمكن سداد رسوم هذه الشهادة في حالتها الحالية';
  END IF;

  SELECT COALESCE(MAX(vp.cert_discount_percent), 0) INTO v_vip_discount
  FROM public.vip_subscriptions vs
  JOIN public.vip_plans vp ON vp.id = vs.plan_id
  WHERE vs.student_id = auth.uid()
    AND vs.status = 'approved'
    AND (vs.ends_at IS NULL OR vs.ends_at > now());

  v_expected_fee := GREATEST(0, ROUND(v_cert.fee_egp * (100 - LEAST(100, GREATEST(0, v_vip_discount))) / 100.0, 2));

  IF p_amount_egp IS NULL OR p_amount_egp < v_expected_fee OR p_amount_egp <= 0 THEN
    RAISE EXCEPTION 'المبلغ المدفوع (%) أقل من الرسوم المطلوبة (%)', p_amount_egp, v_expected_fee;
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

  -- Preserve external_proof_path if international cert proof was already uploaded!
  UPDATE public.certificates
  SET status = 'pending_review'
  WHERE id = p_certificate_id;

  RETURN v_payment_id;
END;
$$;

-- 7. Safe exam access code verification RPC (so client does not depend solely on local string check)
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
        trim(coalesce(access_code, '')) = ''
        OR lower(trim(access_code)) = lower(trim(coalesce(p_code, '')))
      )
  );
$$;

-- 8. Fix approve_course_enrollment_on_payment: do not resurrect cancelled/rejected rows if new enrollment needed
CREATE OR REPLACE FUNCTION public.approve_course_enrollment_on_payment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_id uuid;
BEGIN
  IF NEW.status = 'approved'
     AND COALESCE(OLD.status, 'pending') <> 'approved'
     AND NEW.purpose = 'course'
     AND NEW.course_id IS NOT NULL
     AND NEW.student_id IS NOT NULL THEN
    SELECT id INTO v_existing_id
    FROM public.enrollments
    WHERE student_id = NEW.student_id
      AND course_id = NEW.course_id
      AND status IN ('pending', 'approved')
    ORDER BY requested_at DESC
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
      UPDATE public.enrollments
      SET status = 'approved',
          decided_by = COALESCE(NEW.decided_by, decided_by),
          decided_at = COALESCE(NEW.decided_at, now())
      WHERE id = v_existing_id;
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

-- 9. Leads RLS: enforce status='new' on public insert + allow admins to delete leads
DROP POLICY IF EXISTS "leads_insert_anyone" ON public.leads;
CREATE POLICY "leads_insert_anyone"
  ON public.leads FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    char_length(trim(parent_name)) > 0
    AND char_length(trim(phone)) >= 8
    AND status = 'new'
  );

DROP POLICY IF EXISTS "leads_delete_admin" ON public.leads;
CREATE POLICY "leads_delete_admin"
  ON public.leads FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 10. Allow instructors & admins on course_lessons and public-media bucket uploads
DROP POLICY IF EXISTS "admins_manage_course_lessons" ON public.course_lessons;
CREATE POLICY "admins_manage_course_lessons"
  ON public.course_lessons FOR ALL
  USING (public.is_instructor_or_admin())
  WITH CHECK (public.is_instructor_or_admin());

DROP POLICY IF EXISTS "public_media_insert_admin" ON storage.objects;
CREATE POLICY "public_media_insert_admin"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'public-media' AND public.is_instructor_or_admin());

NOTIFY pgrst, 'reload schema';

SELECT
  to_regprocedure('public.submit_certificate_fee_payment(uuid,numeric,text,text,text,timestamptz,text)') IS NOT NULL AS fee_rpc_ok,
  to_regprocedure('public.verify_exam_access_code(uuid,text)') IS NOT NULL AS code_rpc_ok;
