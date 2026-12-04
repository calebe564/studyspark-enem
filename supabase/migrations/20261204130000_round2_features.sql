-- Segunda rodada de correções Provas Pro (2026-12-04).
--
-- 1) Progresso de aulas (course_lesson_progress) e certificados de curso
--    (course_certificates): o player passa a registrar conclusão por aula,
--    retomada e certificado ao concluir 100% do curso.
-- 2) Callback Cakto (cakto_callbacks): token opaco gerado no checkout liga a
--    compra ao usuário — o webhook passa a liberar o acesso por esse token,
--    mesmo que o e-mail do pagamento difira do e-mail da conta.
-- 3) Automações (automations + automation_runs): a configuração das
--    automações sai do localStorage do navegador do admin e passa a viver no
--    banco, com histórico de execuções reais.

-- ============ 1) Progresso de aulas ============
CREATE TABLE IF NOT EXISTS public.course_lesson_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.course_lessons(id) ON DELETE CASCADE,
  completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, lesson_id)
);
CREATE INDEX IF NOT EXISTS idx_course_lesson_progress_course
  ON public.course_lesson_progress(course_id, user_id);
CREATE INDEX IF NOT EXISTS idx_course_lesson_progress_user
  ON public.course_lesson_progress(user_id, course_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_lesson_progress TO authenticated;
GRANT ALL ON public.course_lesson_progress TO service_role;
ALTER TABLE public.course_lesson_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own lesson progress" ON public.course_lesson_progress;
CREATE POLICY "Users manage own lesson progress" ON public.course_lesson_progress
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Teachers and admins read lesson progress" ON public.course_lesson_progress;
CREATE POLICY "Teachers and admins read lesson progress" ON public.course_lesson_progress
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.teacher_id = auth.uid())
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'super_admin'::app_role)
  );

DROP TRIGGER IF EXISTS trg_course_lesson_progress_touch ON public.course_lesson_progress;
CREATE TRIGGER trg_course_lesson_progress_touch BEFORE UPDATE ON public.course_lesson_progress
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============ 1b) Certificados de curso ============
CREATE TABLE IF NOT EXISTS public.course_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  certificate_code text NOT NULL UNIQUE,
  issued_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, course_id)
);
CREATE INDEX IF NOT EXISTS idx_course_certificates_user
  ON public.course_certificates(user_id);

-- Leitura pelo dono e por professor/admin; emissão só via service_role
-- (server function, após validar 100% de conclusão).
GRANT SELECT ON public.course_certificates TO authenticated;
GRANT ALL ON public.course_certificates TO service_role;
ALTER TABLE public.course_certificates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own certificates" ON public.course_certificates;
CREATE POLICY "Users read own certificates" ON public.course_certificates
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Teachers and admins read certificates" ON public.course_certificates;
CREATE POLICY "Teachers and admins read certificates" ON public.course_certificates
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.teacher_id = auth.uid())
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'super_admin'::app_role)
  );

-- ============ 2) Callback Cakto ============
-- Token opaco (sem dado pessoal) gerado no checkout e devolvido pela Cakto
-- no redirect e no webhook. Só service_role acessa: nenhuma policy para
-- authenticated, para o token nunca vazar via PostgREST.
CREATE TABLE IF NOT EXISTS public.cakto_callbacks (
  token text PRIMARY KEY,
  user_id uuid NOT NULL,
  plan text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  used_at timestamptz,
  used_event_key text
);
CREATE INDEX IF NOT EXISTS idx_cakto_callbacks_user ON public.cakto_callbacks(user_id);
GRANT ALL ON public.cakto_callbacks TO service_role;
ALTER TABLE public.cakto_callbacks ENABLE ROW LEVEL SECURITY;

-- ============ 3) Automações ============
CREATE TABLE IF NOT EXISTS public.automations (
  id text PRIMARY KEY,
  name text NOT NULL,
  trigger text NOT NULL,
  channel text NOT NULL DEFAULT 'email',
  segment text NOT NULL DEFAULT 'Todos os alunos',
  delay text NOT NULL DEFAULT '',
  subject text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.automations TO service_role;
ALTER TABLE public.automations ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_automations_touch ON public.automations;
CREATE TRIGGER trg_automations_touch BEFORE UPDATE ON public.automations
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE IF NOT EXISTS public.automation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  automation_id text NOT NULL REFERENCES public.automations(id) ON DELETE CASCADE,
  run_by uuid,
  status text NOT NULL DEFAULT 'completed',
  recipients_count integer NOT NULL DEFAULT 0,
  sent_count integer NOT NULL DEFAULT 0,
  skipped_whatsapp integer NOT NULL DEFAULT 0,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_automation_runs_automation
  ON public.automation_runs(automation_id, created_at DESC);
GRANT ALL ON public.automation_runs TO service_role;
ALTER TABLE public.automation_runs ENABLE ROW LEVEL SECURITY;

-- Seed: as 5 automações que já existiam só no navegador do admin.
INSERT INTO public.automations (id, name, trigger, channel, segment, delay, subject, body, enabled)
VALUES
  ('a1', 'Volte para os estudos', 'abandono', 'both', 'Free inativos (7+ dias)', '7 dias sem login',
   '{{nome}}, seu plano de estudos está te esperando',
   'Oi {{nome}}! Notamos que você ficou {{dias}} dias longe. Que tal voltar com 1 bloco de 25 minutos? Preparei {{questoes_pendentes}} questões personalizadas para hoje.',
   true),
  ('a2', 'Revisão do dia', 'revisao', 'whatsapp', 'Premium ativos', 'Diariamente às 19h',
   '{{cards}} cards de revisão hoje',
   '{{nome}}, você tem {{cards}} cards prontos para revisão. Faça em 12 minutos e mantenha sua memória afiada.',
   true),
  ('a3', 'Salve seu streak', 'streak', 'whatsapp', 'Todos os alunos', '21h se 0 questões',
   'Seu streak de {{streak}} dias vai quebrar!',
   'Faltam {{horas}}h para perder seu streak de {{streak}} dias, {{nome}}. Faça 5 questões e mantenha a chama acesa.',
   true),
  ('a4', 'Upgrade Premium - 30% OFF', 'upgrade', 'email', 'Free engajados (>3 dias)', 'Após 3 dias seguidos',
   '{{nome}}, você está pronto para o próximo nível',
   'Vimos que você está com {{streak}} dias seguidos. Liberamos 30% OFF no Premium por 48h: simulados ilimitados, IA tutor e correções de redação. Garanta o seu.',
   false),
  ('a5', 'Motivação de segunda', 'motivacao', 'email', 'Todos os alunos', 'Toda segunda 7h',
   'Sua semana começa agora',
   'Bom dia, {{nome}}! Esta semana sua meta é {{meta_semanal}} questões. Lembre-se: constância vence intensidade. Vamos juntos.',
   true)
ON CONFLICT (id) DO NOTHING;
