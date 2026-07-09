
-- Question Bank tables for teachers
CREATE TABLE public.teacher_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id uuid REFERENCES public.courses(id) ON DELETE SET NULL,
  lesson_id uuid REFERENCES public.course_lessons(id) ON DELETE SET NULL,
  subject text,
  topic text,
  difficulty text NOT NULL DEFAULT 'media' CHECK (difficulty IN ('facil','media','dificil')),
  type text NOT NULL DEFAULT 'multiple_choice' CHECK (type IN ('multiple_choice','true_false','discursive')),
  statement text NOT NULL,
  explanation text,
  choices jsonb NOT NULL DEFAULT '[]'::jsonb,
  correct_answer text,
  tags text[] NOT NULL DEFAULT ARRAY[]::text[],
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  points integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_teacher_questions_teacher ON public.teacher_questions(teacher_id);
CREATE INDEX idx_teacher_questions_course ON public.teacher_questions(course_id);
CREATE INDEX idx_teacher_questions_lesson ON public.teacher_questions(lesson_id);
CREATE INDEX idx_teacher_questions_status ON public.teacher_questions(status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_questions TO authenticated;
GRANT ALL ON public.teacher_questions TO service_role;

ALTER TABLE public.teacher_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teachers manage own questions"
  ON public.teacher_questions FOR ALL
  USING (auth.uid() = teacher_id OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (auth.uid() = teacher_id OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE POLICY "Students read published questions"
  ON public.teacher_questions FOR SELECT
  TO authenticated
  USING (status = 'published');

CREATE TRIGGER trg_teacher_questions_updated
  BEFORE UPDATE ON public.teacher_questions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
