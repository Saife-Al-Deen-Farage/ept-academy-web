-- Add admin block/rejection reason message to certificates
ALTER TABLE public.certificates
  ADD COLUMN IF NOT EXISTS block_reason text NOT NULL DEFAULT '';
