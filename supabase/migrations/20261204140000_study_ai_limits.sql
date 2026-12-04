-- Terceira rodada Provas Pro (2026-12-04).
--
-- Limite diário da Zuri (study-ai) para o plano gratuito.
-- Decisão: a IA exige login; assinante ativo, admin ou professor tem uso
-- ilimitado; demais usuários autenticados têm 20 mensagens/dia, contadas
-- aqui (uma linha por usuário+dia, incrementada pela Edge Function).
-- Sem policies para anon/authenticated: só o service_role (Edge Function)
-- lê e escreve. Se esta tabela não existir, a função libera a mensagem e
-- registra o erro (fail-open); o bloqueio de anônimo não depende dela.
CREATE TABLE IF NOT EXISTS public.study_ai_daily_usage (
  user_id uuid NOT NULL,
  day date NOT NULL,
  message_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day)
);
CREATE INDEX IF NOT EXISTS idx_study_ai_daily_usage_day
  ON public.study_ai_daily_usage(day);

GRANT ALL ON public.study_ai_daily_usage TO service_role;
ALTER TABLE public.study_ai_daily_usage ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_study_ai_daily_usage_touch ON public.study_ai_daily_usage;
CREATE TRIGGER trg_study_ai_daily_usage_touch BEFORE UPDATE ON public.study_ai_daily_usage
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
