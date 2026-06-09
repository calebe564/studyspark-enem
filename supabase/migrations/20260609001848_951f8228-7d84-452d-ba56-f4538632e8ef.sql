
-- ============================================================
-- SEASON EVENTS
-- ============================================================
CREATE TABLE public.season_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  description text,
  theme text NOT NULL DEFAULT 'enem',
  banner_emoji text NOT NULL DEFAULT '🔥',
  accent_color text NOT NULL DEFAULT '#a78bfa',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  reward_xp int NOT NULL DEFAULT 500,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.season_events TO authenticated;
GRANT ALL ON public.season_events TO service_role;
ALTER TABLE public.season_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "events readable to authenticated" ON public.season_events
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins manage events" ON public.season_events
  FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin','super_admin']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','super_admin']::app_role[]));

CREATE TRIGGER trg_season_events_touch
  BEFORE UPDATE ON public.season_events
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============================================================
-- EVENT MISSIONS (per-user, AI-generated)
-- ============================================================
CREATE TABLE public.event_missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.season_events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  difficulty text NOT NULL DEFAULT 'normal',
  category text NOT NULL DEFAULT 'estudo',
  target int NOT NULL DEFAULT 1,
  progress int NOT NULL DEFAULT 0,
  xp_reward int NOT NULL DEFAULT 50,
  status text NOT NULL DEFAULT 'pending',
  ai_meta jsonb,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_missions TO authenticated;
GRANT ALL ON public.event_missions TO service_role;
ALTER TABLE public.event_missions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users see own missions" ON public.event_missions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "users insert own missions" ON public.event_missions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users update own missions" ON public.event_missions
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users delete own missions" ON public.event_missions
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "admins view all missions" ON public.event_missions
  FOR SELECT TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['admin','super_admin']::app_role[]));

CREATE INDEX idx_event_missions_user_event ON public.event_missions(user_id, event_id);

-- ============================================================
-- EVENT PARTICIPANTS (ranking)
-- ============================================================
CREATE TABLE public.event_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.season_events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  score int NOT NULL DEFAULT 0,
  missions_done int NOT NULL DEFAULT 0,
  streak_in_event int NOT NULL DEFAULT 0,
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(event_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_participants TO authenticated;
GRANT ALL ON public.event_participants TO service_role;
ALTER TABLE public.event_participants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ranking readable to authenticated" ON public.event_participants
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "users join events" ON public.event_participants
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users update own participation" ON public.event_participants
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users leave events" ON public.event_participants
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX idx_event_participants_event_score ON public.event_participants(event_id, score DESC);

-- ============================================================
-- SEED — 1 evento ativo (Maratona ENEM 2026)
-- ============================================================
INSERT INTO public.season_events (slug, title, description, theme, banner_emoji, accent_color, starts_at, ends_at, reward_xp)
VALUES (
  'maratona-enem-2026',
  'Maratona ENEM 2026',
  'Duas semanas de missões diárias personalizadas pela Lume IA. Suba no ranking, ganhe XP em dobro e prove que você é elite.',
  'enem',
  '🔥',
  '#f97316',
  now(),
  now() + interval '14 days',
  1500
);
