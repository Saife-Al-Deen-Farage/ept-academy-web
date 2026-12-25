-- Migration 0054: Google Play +50 points install claims (admin-reviewed) & Live Lucky Wheel draws for Cloud AI giveaway.

-- 1. Google Play install screenshot claims (+50 pts once per student, approved by Admin)
CREATE TABLE IF NOT EXISTS public.app_install_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  screenshot_path text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  points_awarded integer NOT NULL DEFAULT 50,
  decision_reason text NULL,
  decided_by uuid NULL REFERENCES public.profiles(id),
  decided_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_app_install_claims_active
  ON public.app_install_claims(student_id)
  WHERE status IN ('pending', 'approved');

ALTER TABLE public.app_install_claims ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "app_install_claims_select_own_or_admin" ON public.app_install_claims;
CREATE POLICY "app_install_claims_select_own_or_admin"
  ON public.app_install_claims FOR SELECT
  TO authenticated
  USING (auth.uid() = student_id OR public.is_admin());

DROP POLICY IF EXISTS "app_install_claims_insert_student" ON public.app_install_claims;
CREATE POLICY "app_install_claims_insert_student"
  ON public.app_install_claims FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = student_id AND status = 'pending');

DROP POLICY IF EXISTS "app_install_claims_update_admin" ON public.app_install_claims;
CREATE POLICY "app_install_claims_update_admin"
  ON public.app_install_claims FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE OR REPLACE FUNCTION public.award_points_on_app_install_approve()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'approved' AND COALESCE(OLD.status, 'pending') <> 'approved' THEN
    PERFORM public.award_points(
      NEW.student_id,
      NEW.points_awarded,
      'تثبيت تطبيق الأكاديمية من متجر Google Play (+50 نقطة للسحب)',
      'play_install:' || NEW.student_id::text
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS app_install_claims_award_points ON public.app_install_claims;
CREATE TRIGGER app_install_claims_award_points
  AFTER UPDATE ON public.app_install_claims
  FOR EACH ROW EXECUTE FUNCTION public.award_points_on_app_install_approve();

-- 2. Live Lucky Wheel Draws (visible to everyone, admin-controlled winner or weighted random + custom spin duration)
CREATE TABLE IF NOT EXISTS public.lucky_wheel_draws (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_ar text NOT NULL DEFAULT 'السحب المباشر على حساب Cloud AI',
  prize_ar text NOT NULL DEFAULT 'حساب Cloud AI / ChatGPT Plus',
  participants jsonb NOT NULL DEFAULT '[]'::jsonb,
  winner_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  winner_name text NOT NULL DEFAULT '',
  spin_duration_seconds integer NOT NULL DEFAULT 60,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'spinning' CHECK (status IN ('spinning', 'finished', 'cancelled')),
  created_by uuid NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.lucky_wheel_draws ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lucky_wheel_draws_select_all" ON public.lucky_wheel_draws;
CREATE POLICY "lucky_wheel_draws_select_all"
  ON public.lucky_wheel_draws FOR SELECT
  TO anon, authenticated
  USING (status IN ('spinning', 'finished'));

DROP POLICY IF EXISTS "lucky_wheel_draws_admin_all" ON public.lucky_wheel_draws;
CREATE POLICY "lucky_wheel_draws_admin_all"
  ON public.lucky_wheel_draws FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
