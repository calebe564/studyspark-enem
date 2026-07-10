-- Simulados do professor: montagem a partir do banco de questões
CREATE TABLE public.teacher_exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id uuid REFERENCES public.courses(id) ON DELETE SET NULL,
  lesson_id uuid REFERENCES public.course_lessons(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  instructions text,
  duration_minutes integer NOT NULL DEFAULT 60 CHECK (duration_minutes BETWEEN 1 AND 600),
  shuffle_questions boolean NOT NULL DEFAULT false,
  shuffle_choices boolean NOT NULL DEFAULT false,
  passing_score numeric(5,2),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  opens_at timestamptz,
  closes_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.teacher_exam_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.teacher_exams(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.teacher_questions(id) ON DELETE CASCADE,
  order_index integer NOT NULL DEFAULT 0,
  points numeric(5,2) NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (exam_id, question_id)
);

CREATE INDEX teacher_exams_teacher_idx ON public.teacher_exams(teacher_id);
CREATE INDEX teacher_exam_questions_exam_idx ON public.teacher_exam_questions(exam_id, order_index);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_exams TO authenticated;
GRANT ALL ON public.teacher_exams TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_exam_questions TO authenticated;
GRANT ALL ON public.teacher_exam_questions TO service_role;

ALTER TABLE public.teacher_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_exam_questions ENABLE ROW LEVEL SECURITY;

-- teacher_exams policies
CREATE POLICY "Teachers manage own exams"
  ON public.teacher_exams FOR ALL
  TO authenticated
  USING (teacher_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['admin','super_admin']::app_role[]))
  WITH CHECK (teacher_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['admin','super_admin']::app_role[]));

CREATE POLICY "Students read published exams"
  ON public.teacher_exams FOR SELECT
  TO authenticated
  USING (status = 'published');

-- teacher_exam_questions policies
CREATE POLICY "Teachers manage own exam questions"
  ON public.teacher_exam_questions FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_exams e WHERE e.id = exam_id AND (e.teacher_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['admin','super_admin']::app_role[]))))
  WITH CHECK (EXISTS (SELECT 1 FROM public.teacher_exams e WHERE e.id = exam_id AND (e.teacher_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['admin','super_admin']::app_role[]))));

CREATE POLICY "Students read questions of published exams"
  ON public.teacher_exam_questions FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_exams e WHERE e.id = exam_id AND e.status = 'published'));

CREATE TRIGGER teacher_exams_touch_updated_at
  BEFORE UPDATE ON public.teacher_exams
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();