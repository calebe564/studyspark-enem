
-- 1) RESET total
UPDATE public.diagnostic_attempts SET xp = 0, user_level = 1;

-- 2) xp_events
CREATE TABLE public.xp_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  source text NOT NULL CHECK (source IN ('mission','streak','simulado','challenge','study')),
  area text CHECK (area IN ('matematica','linguagens','humanas','natureza')),
  xp integer NOT NULL CHECK (xp > 0 AND xp <= 10000),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.xp_events TO authenticated;
GRANT ALL ON public.xp_events TO service_role;
ALTER TABLE public.xp_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users read own xp events" ON public.xp_events
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "users insert own xp events" ON public.xp_events
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE INDEX xp_events_user_created_idx ON public.xp_events(user_id, created_at DESC);
CREATE INDEX xp_events_created_idx ON public.xp_events(created_at DESC);
CREATE INDEX xp_events_area_created_idx ON public.xp_events(area, created_at DESC) WHERE area IS NOT NULL;

-- 3) user_progress (agregado)
CREATE TABLE public.user_progress (
  user_id uuid PRIMARY KEY,
  xp_total integer NOT NULL DEFAULT 0,
  level integer NOT NULL DEFAULT 1,
  streak_days integer NOT NULL DEFAULT 0,
  last_xp_date date,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.user_progress TO authenticated;
GRANT ALL ON public.user_progress TO service_role;
ALTER TABLE public.user_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users read own progress" ON public.user_progress
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- 4) Trigger que aplica XP no agregado + streak
CREATE OR REPLACE FUNCTION public.apply_xp_event() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  prev_date date;
  cur_streak int;
  new_streak int;
  today date := (NEW.created_at AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  SELECT last_xp_date, streak_days INTO prev_date, cur_streak
  FROM public.user_progress WHERE user_id = NEW.user_id;

  IF prev_date IS NULL THEN
    new_streak := 1;
  ELSIF prev_date = today THEN
    new_streak := COALESCE(cur_streak, 1);
  ELSIF prev_date = today - 1 THEN
    new_streak := COALESCE(cur_streak, 0) + 1;
  ELSE
    new_streak := 1;
  END IF;

  INSERT INTO public.user_progress AS up (user_id, xp_total, level, streak_days, last_xp_date, updated_at)
  VALUES (NEW.user_id, NEW.xp, 1 + (NEW.xp / 500), new_streak, today, now())
  ON CONFLICT (user_id) DO UPDATE
  SET xp_total = up.xp_total + EXCLUDED.xp_total,
      level = 1 + ((up.xp_total + EXCLUDED.xp_total) / 500),
      streak_days = new_streak,
      last_xp_date = today,
      updated_at = now();
  RETURN NEW;
END $$;

CREATE TRIGGER xp_events_apply AFTER INSERT ON public.xp_events
FOR EACH ROW EXECUTE FUNCTION public.apply_xp_event();
