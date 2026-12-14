-- Add exam duration timer in minutes (0 = no time limit)
ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS duration_minutes integer NOT NULL DEFAULT 0;
