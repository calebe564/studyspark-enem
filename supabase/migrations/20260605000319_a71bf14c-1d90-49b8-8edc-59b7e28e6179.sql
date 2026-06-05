
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS selected_avatar text NOT NULL DEFAULT 'animais-01';

CREATE TABLE IF NOT EXISTS public.avatar_favorites (
  user_id uuid NOT NULL,
  avatar_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, avatar_id)
);

GRANT SELECT, INSERT, DELETE ON public.avatar_favorites TO authenticated;
GRANT ALL ON public.avatar_favorites TO service_role;

ALTER TABLE public.avatar_favorites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users read own avatar favorites"
  ON public.avatar_favorites FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "users insert own avatar favorites"
  ON public.avatar_favorites FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "users delete own avatar favorites"
  ON public.avatar_favorites FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
