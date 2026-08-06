ALTER TABLE public.teacher_questions
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS competency text,
  ADD COLUMN IF NOT EXISTS skill text,
  ADD COLUMN IF NOT EXISTS year integer,
  ADD COLUMN IF NOT EXISTS area text,
  ADD COLUMN IF NOT EXISTS source text;

CREATE INDEX IF NOT EXISTS idx_teacher_questions_year ON public.teacher_questions (year);
CREATE INDEX IF NOT EXISTS idx_teacher_questions_subject ON public.teacher_questions (subject);
CREATE INDEX IF NOT EXISTS idx_teacher_questions_competency ON public.teacher_questions (competency);
CREATE INDEX IF NOT EXISTS idx_teacher_questions_area ON public.teacher_questions (area);