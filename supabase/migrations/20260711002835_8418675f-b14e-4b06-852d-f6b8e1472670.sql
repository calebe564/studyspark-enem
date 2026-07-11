
-- Prompts (propostas) criadas pelo professor
CREATE TABLE public.teacher_essay_prompts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  lesson_id UUID REFERENCES public.course_lessons(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  theme TEXT NOT NULL,
  motivational_text TEXT,
  criteria TEXT,
  min_words INT NOT NULL DEFAULT 150,
  max_words INT NOT NULL DEFAULT 400,
  due_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','publicado','arquivado')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_essay_prompts TO authenticated;
GRANT ALL ON public.teacher_essay_prompts TO service_role;

ALTER TABLE public.teacher_essay_prompts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "teacher manages own prompts"
  ON public.teacher_essay_prompts FOR ALL TO authenticated
  USING (auth.uid() = owner_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (auth.uid() = owner_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "students read published prompts"
  ON public.teacher_essay_prompts FOR SELECT TO authenticated
  USING (status = 'publicado');

CREATE INDEX idx_essay_prompts_owner ON public.teacher_essay_prompts(owner_id);
CREATE INDEX idx_essay_prompts_status ON public.teacher_essay_prompts(status);

CREATE TRIGGER trg_essay_prompts_updated
  BEFORE UPDATE ON public.teacher_essay_prompts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Submissions (envios) dos alunos
CREATE TABLE public.teacher_essay_submissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  prompt_id UUID NOT NULL REFERENCES public.teacher_essay_prompts(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  word_count INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'enviada' CHECK (status IN ('rascunho','enviada','em_correcao','corrigida','devolvida')),
  submitted_at TIMESTAMPTZ,
  corrected_at TIMESTAMPTZ,
  c1_score INT CHECK (c1_score BETWEEN 0 AND 200),
  c2_score INT CHECK (c2_score BETWEEN 0 AND 200),
  c3_score INT CHECK (c3_score BETWEEN 0 AND 200),
  c4_score INT CHECK (c4_score BETWEEN 0 AND 200),
  c5_score INT CHECK (c5_score BETWEEN 0 AND 200),
  total_score INT CHECK (total_score BETWEEN 0 AND 1000),
  general_comment TEXT,
  next_steps TEXT,
  annotations JSONB NOT NULL DEFAULT '[]'::jsonb,
  feedback_media_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (prompt_id, student_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_essay_submissions TO authenticated;
GRANT ALL ON public.teacher_essay_submissions TO service_role;

ALTER TABLE public.teacher_essay_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "student manages own submission"
  ON public.teacher_essay_submissions FOR ALL TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

CREATE POLICY "teacher manages submissions for own prompts"
  ON public.teacher_essay_submissions FOR ALL TO authenticated
  USING (auth.uid() = teacher_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (auth.uid() = teacher_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE INDEX idx_essay_subs_prompt ON public.teacher_essay_submissions(prompt_id);
CREATE INDEX idx_essay_subs_student ON public.teacher_essay_submissions(student_id);
CREATE INDEX idx_essay_subs_teacher ON public.teacher_essay_submissions(teacher_id);
CREATE INDEX idx_essay_subs_status ON public.teacher_essay_submissions(status);

CREATE TRIGGER trg_essay_subs_updated
  BEFORE UPDATE ON public.teacher_essay_submissions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
