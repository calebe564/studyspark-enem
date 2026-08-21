-- Monitoramento de erro em produção: registra erros não tratados do frontend
-- (window.onerror, unhandledrejection, React ErrorBoundary) sem depender de
-- um serviço externo (ex: Sentry). Qualquer visitante pode inserir um log de
-- erro (mesmo deslogado, já que erros acontecem antes do login também), mas
-- só admins podem ler.

CREATE TABLE IF NOT EXISTS public.app_error_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message text NOT NULL,
  stack text NULL,
  source text NOT NULL DEFAULT 'window',
  url text NULL,
  user_agent text NULL,
  user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_app_error_logs_created_at ON public.app_error_logs(created_at DESC);

ALTER TABLE public.app_error_logs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON public.app_error_logs TO anon, authenticated;
GRANT ALL ON public.app_error_logs TO service_role;

CREATE POLICY "Anyone can log an error"
  ON public.app_error_logs
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    length(message) <= 2000
    AND (stack IS NULL OR length(stack) <= 8000)
    AND (url IS NULL OR length(url) <= 500)
    AND (user_agent IS NULL OR length(user_agent) <= 500)
  );

CREATE POLICY "Only admins read error logs"
  ON public.app_error_logs
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));
