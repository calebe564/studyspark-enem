
CREATE TABLE public.premium_alert_settings (
  id BOOLEAN PRIMARY KEY DEFAULT true,
  window_minutes INT NOT NULL DEFAULT 10 CHECK (window_minutes BETWEEN 1 AND 240),
  cooldown_minutes INT NOT NULL DEFAULT 30 CHECK (cooldown_minutes BETWEEN 1 AND 1440),
  resource_threshold INT NOT NULL DEFAULT 15 CHECK (resource_threshold BETWEEN 1 AND 10000),
  ip_threshold INT NOT NULL DEFAULT 10 CHECK (ip_threshold BETWEEN 1 AND 10000),
  escalation_alerts INT NOT NULL DEFAULT 3 CHECK (escalation_alerts BETWEEN 1 AND 100),
  escalation_window_min INT NOT NULL DEFAULT 60 CHECK (escalation_window_min BETWEEN 1 AND 1440),
  auto_block_ttl_min_ip INT NOT NULL DEFAULT 60 CHECK (auto_block_ttl_min_ip BETWEEN 1 AND 10080),
  auto_block_ttl_min_resource INT NOT NULL DEFAULT 30 CHECK (auto_block_ttl_min_resource BETWEEN 1 AND 10080),
  updated_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT premium_alert_settings_singleton CHECK (id = true)
);

GRANT SELECT, INSERT, UPDATE ON public.premium_alert_settings TO authenticated;
GRANT ALL ON public.premium_alert_settings TO service_role;

ALTER TABLE public.premium_alert_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read premium alert settings"
  ON public.premium_alert_settings
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert premium alert settings"
  ON public.premium_alert_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update premium alert settings"
  ON public.premium_alert_settings
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER premium_alert_settings_updated_at
  BEFORE UPDATE ON public.premium_alert_settings
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.premium_alert_settings (id) VALUES (true)
  ON CONFLICT (id) DO NOTHING;
