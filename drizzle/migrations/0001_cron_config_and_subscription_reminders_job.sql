CREATE TABLE public.cron_config (
  key text PRIMARY KEY,
  value text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.cron_config TO service_role;

ALTER TABLE public.cron_config ENABLE ROW LEVEL SECURITY;

-- Token aleatório que só o service role lê; o job diário usa no cabeçalho.
INSERT INTO public.cron_config (key, value)
VALUES ('subscription_reminders', gen_random_uuid()::text || gen_random_uuid()::text);

CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule(
  'subscription-expiry-reminders',
  '0 12 * * *',
  $$
  SELECT net.http_post(
    url := 'https://provazpro.com/api/public/cron/subscription-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT value FROM public.cron_config WHERE key = 'subscription_reminders')
    ),
    body := '{}'::jsonb
  );
  $$
);