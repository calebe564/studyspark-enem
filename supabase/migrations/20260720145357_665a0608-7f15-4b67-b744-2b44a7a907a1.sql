ALTER TABLE public.teacher_profiles
  ADD COLUMN IF NOT EXISTS preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS payout jsonb NOT NULL DEFAULT '{}'::jsonb;