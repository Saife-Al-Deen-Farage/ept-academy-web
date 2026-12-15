-- Limited-time promotional pricing & countdown timer on exam certificates
ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS promo_fee_egp numeric,
  ADD COLUMN IF NOT EXISTS promo_label_ar text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS promo_starts_at timestamptz,
  ADD COLUMN IF NOT EXISTS promo_ends_at timestamptz;
