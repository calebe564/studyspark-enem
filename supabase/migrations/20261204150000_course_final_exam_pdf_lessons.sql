-- Parte A Provas Pro (2026-12-04): modelo PDF por aula + prova final +
-- avaliação por IA + certificado só após aprovação.
--
-- 1) Aula em PDF: course_lessons ganha content_type ('video' | 'pdf') e
--    pdf_path (caminho no bucket privado "course-materials", mesmo bucket
--    dos materiais/vídeos do Estúdio). Aulas em PDF entram no progresso e
--    na contagem total_lessons exatamente como as de vídeo: o trigger
--    trg_course_lessons_total (migration 20261204140001) conta aulas
--    publicadas sem filtrar por tipo, então nenhum ajuste é necessário.
-- 2) Prova final: teacher_exams.is_final_exam marca o simulado do
--    professor que é a prova final de um curso (no máximo 1 por curso).
-- 3) Tentativas: course_final_attempts guarda respostas, nota, aprovado/
--    reprovado e o feedback da IA (jsonb) de cada tentativa.
-- 4) Certificado: course_certificates ganha final_attempt_id + score_percent
--    e só é emitido após aprovação na prova final (a emissão automática ao
--    concluir 100% das aulas foi removida do servidor).
-- Nenhum preço de assinatura é tocado aqui.

-- ============ 1) Aula em PDF ============
ALTER TABLE public.course_lessons
  ADD COLUMN IF NOT EXISTS content_type text NOT NULL DEFAULT 'video'
    CHECK (content_type IN ('video', 'pdf')),
  ADD COLUMN IF NOT EXISTS pdf_path text,
  ADD COLUMN IF NOT EXISTS pdf_page_count integer CHECK (pdf_page_count IS NULL OR pdf_page_count > 0);

-- PDF sem arquivo não vale como aula em PDF (vídeo continua podendo ter
-- video_url nulo — aula textual/ao vivo sem vídeo, comportamento antigo).
-- A checagem é feita na aplicação (updateMyLesson/createMyLesson), não por
-- CHECK, para não quebrar a criação em dois passos (cria aula -> sobe PDF).

-- ============ 2) Prova final por curso ============
ALTER TABLE public.teacher_exams
  ADD COLUMN IF NOT EXISTS is_final_exam boolean NOT NULL DEFAULT false;

-- No máximo uma prova final por curso.
CREATE UNIQUE INDEX IF NOT EXISTS idx_teacher_exams_one_final_per_course
  ON public.teacher_exams (course_id)
  WHERE is_final_exam = true AND course_id IS NOT NULL;

-- ============ 3) Tentativas da prova final ============
CREATE TABLE IF NOT EXISTS public.course_final_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES public.teacher_exams(id) ON DELETE CASCADE,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  total_points numeric(10,2) NOT NULL DEFAULT 0,
  earned_points numeric(10,2) NOT NULL DEFAULT 0,
  score_percent numeric(5,2) NOT NULL DEFAULT 0,
  passing_score numeric(5,2) NOT NULL DEFAULT 70,
  passed boolean NOT NULL DEFAULT false,
  -- Feedback estruturado da IA: { summary, per_question: [{question_id,
  -- topic, correct, feedback}], per_topic: [{topic, correct, total,
  -- feedback}], study_recommendations: string[], ai_verdict: boolean }
  ai_feedback jsonb,
  -- 'ok' = IA respondeu; 'fallback' = IA indisponível, feedback
  -- determinístico (nota continua valendo); 'divergent' = veredicto da IA
  -- divergiu da nota objetiva (vale a nota objetiva, registrada aqui).
  ai_status text NOT NULL DEFAULT 'ok' CHECK (ai_status IN ('ok', 'fallback', 'divergent')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_course_final_attempts_user_course
  ON public.course_final_attempts (user_id, course_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_course_final_attempts_course
  ON public.course_final_attempts (course_id, created_at DESC);

GRANT SELECT ON public.course_final_attempts TO authenticated;
GRANT ALL ON public.course_final_attempts TO service_role;
ALTER TABLE public.course_final_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own final attempts" ON public.course_final_attempts;
CREATE POLICY "Users read own final attempts" ON public.course_final_attempts
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Teachers and admins read final attempts" ON public.course_final_attempts;
CREATE POLICY "Teachers and admins read final attempts" ON public.course_final_attempts
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.teacher_id = auth.uid())
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'super_admin'::app_role)
  );

-- ============ 4) Certificado vinculado à aprovação ============
ALTER TABLE public.course_certificates
  ADD COLUMN IF NOT EXISTS final_attempt_id uuid REFERENCES public.course_final_attempts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS score_percent numeric(5,2);
