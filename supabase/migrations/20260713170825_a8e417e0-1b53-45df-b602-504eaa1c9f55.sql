
CREATE TABLE public.teacher_announcements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
  lesson_id UUID REFERENCES public.course_lessons(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal',
  status TEXT NOT NULL DEFAULT 'draft',
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_teacher_announcements_teacher ON public.teacher_announcements(teacher_id);
CREATE INDEX idx_teacher_announcements_course ON public.teacher_announcements(course_id);
CREATE INDEX idx_teacher_announcements_lesson ON public.teacher_announcements(lesson_id);
CREATE INDEX idx_teacher_announcements_status ON public.teacher_announcements(status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_announcements TO authenticated;
GRANT ALL ON public.teacher_announcements TO service_role;

ALTER TABLE public.teacher_announcements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teachers manage own announcements"
  ON public.teacher_announcements FOR ALL
  USING (auth.uid() = teacher_id OR public.has_any_role(auth.uid(), ARRAY['super_admin','admin']::app_role[]))
  WITH CHECK (auth.uid() = teacher_id OR public.has_any_role(auth.uid(), ARRAY['super_admin','admin']::app_role[]));

CREATE POLICY "Students read published announcements from their courses"
  ON public.teacher_announcements FOR SELECT
  USING (
    status = 'published'
    AND (
      course_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.classes c
        JOIN public.class_members cm ON cm.class_id = c.id
        WHERE cm.user_id = auth.uid()
      )
    )
  );

CREATE TRIGGER update_teacher_announcements_updated_at
  BEFORE UPDATE ON public.teacher_announcements
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
