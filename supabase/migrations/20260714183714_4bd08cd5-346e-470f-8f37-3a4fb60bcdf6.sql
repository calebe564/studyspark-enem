
ALTER TABLE public.classes
  ADD COLUMN IF NOT EXISTS course_id uuid REFERENCES public.courses(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS lesson_id uuid REFERENCES public.course_lessons(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_classes_course_id ON public.classes(course_id);
CREATE INDEX IF NOT EXISTS idx_classes_lesson_id ON public.classes(lesson_id);
