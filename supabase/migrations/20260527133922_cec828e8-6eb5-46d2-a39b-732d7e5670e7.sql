-- Premium denied-access spike alerts
CREATE TABLE public.premium_access_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_type text NOT NULL CHECK (alert_type IN ('resource_spike','ip_spike')),
  alert_key text NOT NULL,
  denied_count integer NOT NULL,
  unique_users integer NOT NULL DEFAULT 0,
  window_minutes integer NOT NULL,
  threshold integer NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  acknowledged_at timestamptz,
  acknowledged_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_premium_alerts_created_at ON public.premium_access_alerts (created_at DESC);
CREATE INDEX idx_premium_alerts_type_key_created ON public.premium_access_alerts (alert_type, alert_key, created_at DESC);
CREATE INDEX idx_premium_alerts_unack ON public.premium_access_alerts (created_at DESC) WHERE acknowledged_at IS NULL;

-- Helper index for the detector's aggregation over recent denied attempts
CREATE INDEX IF NOT EXISTS idx_premium_logs_outcome_created
  ON public.premium_access_logs (outcome, created_at DESC);

GRANT SELECT, UPDATE ON public.premium_access_alerts TO authenticated;
GRANT ALL ON public.premium_access_alerts TO service_role;

ALTER TABLE public.premium_access_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read premium alerts"
  ON public.premium_access_alerts FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can acknowledge premium alerts"
  ON public.premium_access_alerts FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Service role manages premium alerts"
  ON public.premium_access_alerts FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');