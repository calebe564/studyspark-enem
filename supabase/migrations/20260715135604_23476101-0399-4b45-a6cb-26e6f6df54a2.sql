ALTER TABLE public.lessons_live
  ADD COLUMN IF NOT EXISTS meeting_url text,
  ADD COLUMN IF NOT EXISTS duration_minutes integer;