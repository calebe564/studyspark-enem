
-- ============ REFERRAL CODES ============
CREATE TABLE public.referral_codes (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.referral_codes TO anon, authenticated;
GRANT INSERT, UPDATE ON public.referral_codes TO authenticated;
GRANT ALL ON public.referral_codes TO service_role;

ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anyone can read codes for invite landing"
  ON public.referral_codes FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "user manages own code"
  ON public.referral_codes FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ============ REFERRALS ============
CREATE TABLE public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  invited_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  invited_email text,
  code text NOT NULL,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','convertido','fraude','expirado')),
  ip_address text,
  device_hash text,
  user_agent text,
  xp_awarded int NOT NULL DEFAULT 0,
  rewards jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  converted_at timestamptz,
  UNIQUE (invited_user_id)
);

CREATE INDEX idx_referrals_referrer ON public.referrals(referrer_id);
CREATE INDEX idx_referrals_code ON public.referrals(code);
CREATE INDEX idx_referrals_status ON public.referrals(status);
CREATE INDEX idx_referrals_created ON public.referrals(created_at DESC);

GRANT SELECT ON public.referrals TO authenticated;
GRANT ALL ON public.referrals TO service_role;

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user sees own referrals (as referrer)"
  ON public.referrals FOR SELECT
  TO authenticated
  USING (referrer_id = auth.uid() OR invited_user_id = auth.uid());

-- ============ REFERRAL STATS (agregado para ranking) ============
CREATE TABLE public.referral_stats (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  total_invites int NOT NULL DEFAULT 0,
  total_converted int NOT NULL DEFAULT 0,
  total_xp int NOT NULL DEFAULT 0,
  current_streak_days int NOT NULL DEFAULT 0,
  last_conversion_at timestamptz,
  weekly_converted int NOT NULL DEFAULT 0,
  week_anchor date NOT NULL DEFAULT (now() AT TIME ZONE 'America/Sao_Paulo')::date,
  badges jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_referral_stats_weekly ON public.referral_stats(weekly_converted DESC);
CREATE INDEX idx_referral_stats_total ON public.referral_stats(total_converted DESC);

GRANT SELECT ON public.referral_stats TO anon, authenticated;
GRANT ALL ON public.referral_stats TO service_role;

ALTER TABLE public.referral_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ranking is public"
  ON public.referral_stats FOR SELECT
  TO anon, authenticated
  USING (true);

-- ============ FUNCTIONS ============

-- Gera código único 8 chars
CREATE OR REPLACE FUNCTION public.ensure_referral_code(_user_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  existing text;
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  new_code text;
  attempt int := 0;
BEGIN
  SELECT code INTO existing FROM public.referral_codes WHERE user_id = _user_id;
  IF existing IS NOT NULL THEN RETURN existing; END IF;

  LOOP
    new_code := '';
    FOR i IN 1..8 LOOP
      new_code := new_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.referral_codes WHERE code = new_code);
    attempt := attempt + 1;
    IF attempt > 20 THEN RAISE EXCEPTION 'Could not generate unique code'; END IF;
  END LOOP;

  INSERT INTO public.referral_codes (user_id, code) VALUES (_user_id, new_code)
  ON CONFLICT (user_id) DO UPDATE SET code = EXCLUDED.code
  RETURNING code INTO new_code;

  RETURN new_code;
END $$;

-- Registra pending referral quando convidado se cadastra
CREATE OR REPLACE FUNCTION public.register_referral(_code text, _invited_user uuid, _ip text, _device text, _ua text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _referrer uuid;
  _id uuid;
  _recent_count int;
BEGIN
  SELECT user_id INTO _referrer FROM public.referral_codes WHERE code = _code;
  IF _referrer IS NULL OR _referrer = _invited_user THEN RETURN NULL; END IF;

  -- já existe?
  SELECT id INTO _id FROM public.referrals WHERE invited_user_id = _invited_user;
  IF _id IS NOT NULL THEN RETURN _id; END IF;

  -- anti-fraude: limite 20/dia por referrer
  SELECT count(*) INTO _recent_count FROM public.referrals
    WHERE referrer_id = _referrer AND created_at > now() - interval '1 day';
  IF _recent_count >= 20 THEN
    INSERT INTO public.referrals (referrer_id, invited_user_id, code, status, ip_address, device_hash, user_agent)
    VALUES (_referrer, _invited_user, _code, 'fraude', _ip, _device, _ua)
    RETURNING id INTO _id;
    RETURN _id;
  END IF;

  -- anti-fraude: mesmo IP nas últimas 24h
  IF _ip IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.referrals
    WHERE referrer_id = _referrer AND ip_address = _ip AND created_at > now() - interval '1 day'
  ) THEN
    INSERT INTO public.referrals (referrer_id, invited_user_id, code, status, ip_address, device_hash, user_agent)
    VALUES (_referrer, _invited_user, _code, 'fraude', _ip, _device, _ua)
    RETURNING id INTO _id;
    RETURN _id;
  END IF;

  INSERT INTO public.referrals (referrer_id, invited_user_id, code, status, ip_address, device_hash, user_agent)
  VALUES (_referrer, _invited_user, _code, 'pendente', _ip, _device, _ua)
  RETURNING id INTO _id;

  -- update stats (total_invites)
  INSERT INTO public.referral_stats (user_id, total_invites)
  VALUES (_referrer, 1)
  ON CONFLICT (user_id) DO UPDATE SET
    total_invites = referral_stats.total_invites + 1,
    updated_at = now();

  RETURN _id;
END $$;

-- Converte referral após onboarding completo
CREATE OR REPLACE FUNCTION public.convert_referral(_invited_user uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _ref public.referrals%ROWTYPE;
  _xp int := 100;
  _bonus int := 0;
  _count int;
  _today date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  _stats public.referral_stats%ROWTYPE;
  _new_badges jsonb := '[]'::jsonb;
BEGIN
  SELECT * INTO _ref FROM public.referrals
    WHERE invited_user_id = _invited_user AND status = 'pendente';
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found_or_already'); END IF;

  -- bônus por múltiplas conversões hoje
  SELECT count(*) INTO _count FROM public.referrals
    WHERE referrer_id = _ref.referrer_id AND status = 'convertido'
      AND converted_at::date = _today;
  IF _count >= 3 THEN _bonus := 50; END IF;
  IF _count >= 9 THEN _bonus := 150; END IF;

  UPDATE public.referrals SET
    status = 'convertido',
    converted_at = now(),
    xp_awarded = _xp + _bonus,
    rewards = jsonb_build_array(
      jsonb_build_object('type','xp','amount', _xp + _bonus),
      jsonb_build_object('type','coins','amount', 50)
    )
  WHERE id = _ref.id;

  -- XP global
  INSERT INTO public.xp_events (user_id, xp, source, metadata)
  VALUES (_ref.referrer_id, _xp + _bonus, 'referral',
    jsonb_build_object('invited_user', _invited_user, 'bonus', _bonus));

  -- update stats + streak + week
  SELECT * INTO _stats FROM public.referral_stats WHERE user_id = _ref.referrer_id;

  IF _stats.user_id IS NULL THEN
    INSERT INTO public.referral_stats (user_id, total_invites, total_converted, total_xp,
      current_streak_days, last_conversion_at, weekly_converted, week_anchor)
    VALUES (_ref.referrer_id, 1, 1, _xp + _bonus, 1, now(), 1, _today);
  ELSE
    DECLARE
      _new_streak int;
      _new_weekly int;
      _new_week date := _stats.week_anchor;
    BEGIN
      IF _stats.last_conversion_at IS NULL THEN _new_streak := 1;
      ELSIF _stats.last_conversion_at::date = _today THEN _new_streak := GREATEST(_stats.current_streak_days, 1);
      ELSIF _stats.last_conversion_at::date = _today - 1 THEN _new_streak := _stats.current_streak_days + 1;
      ELSE _new_streak := 1;
      END IF;

      IF _today - _stats.week_anchor >= 7 THEN
        _new_weekly := 1;
        _new_week := _today;
      ELSE
        _new_weekly := _stats.weekly_converted + 1;
      END IF;

      UPDATE public.referral_stats SET
        total_converted = total_converted + 1,
        total_xp = total_xp + _xp + _bonus,
        current_streak_days = _new_streak,
        last_conversion_at = now(),
        weekly_converted = _new_weekly,
        week_anchor = _new_week,
        updated_at = now()
      WHERE user_id = _ref.referrer_id;
    END;
  END IF;

  -- Badges automáticas
  SELECT * INTO _stats FROM public.referral_stats WHERE user_id = _ref.referrer_id;
  _new_badges := _stats.badges;
  IF _stats.total_converted >= 1 AND NOT (_new_badges @> '["recrutador"]'::jsonb) THEN
    _new_badges := _new_badges || '["recrutador"]'::jsonb;
  END IF;
  IF _stats.total_converted >= 5 AND NOT (_new_badges @> '["embaixador"]'::jsonb) THEN
    _new_badges := _new_badges || '["embaixador"]'::jsonb;
  END IF;
  IF _stats.total_converted >= 10 AND NOT (_new_badges @> '["influencer_enem"]'::jsonb) THEN
    _new_badges := _new_badges || '["influencer_enem"]'::jsonb;
  END IF;
  IF _stats.total_converted >= 25 AND NOT (_new_badges @> '["elite_convites"]'::jsonb) THEN
    _new_badges := _new_badges || '["elite_convites"]'::jsonb;
  END IF;
  UPDATE public.referral_stats SET badges = _new_badges WHERE user_id = _ref.referrer_id;

  RETURN jsonb_build_object('ok', true, 'xp', _xp + _bonus, 'bonus', _bonus);
END $$;

-- Auto-cria referral_code quando profile é criado
CREATE OR REPLACE FUNCTION public.auto_create_referral_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.ensure_referral_code(NEW.id);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_auto_referral_code ON public.profiles;
CREATE TRIGGER trg_auto_referral_code
  AFTER INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.auto_create_referral_code();
