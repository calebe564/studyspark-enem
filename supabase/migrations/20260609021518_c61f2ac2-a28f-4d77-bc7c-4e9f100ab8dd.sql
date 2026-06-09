
CREATE TABLE public.premium_access_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key_type text NOT NULL CHECK (key_type IN ('ip','resource')),
  key text NOT NULL,
  reason text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_by_alert_id uuid REFERENCES public.premium_access_alerts(id) ON DELETE SET NULL,
  created_by_user uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  revoked_at timestamptz,
  revoked_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_premium_blocks_active_lookup
  ON public.premium_access_blocks (key_type, key, expires_at DESC)
  WHERE revoked_at IS NULL;

CREATE INDEX idx_premium_blocks_created_at
  ON public.premium_access_blocks (created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.premium_access_blocks TO authenticated;
GRANT ALL ON public.premium_access_blocks TO service_role;

ALTER TABLE public.premium_access_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read premium blocks"
  ON public.premium_access_blocks FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can create premium blocks"
  ON public.premium_access_blocks FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can revoke premium blocks"
  ON public.premium_access_blocks FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Service role manages premium blocks"
  ON public.premium_access_blocks FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
