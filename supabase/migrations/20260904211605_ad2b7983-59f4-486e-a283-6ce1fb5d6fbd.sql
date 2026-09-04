DROP POLICY IF EXISTS "students read published prompts" ON public.teacher_essay_prompts;
CREATE POLICY "students read published prompts" ON public.teacher_essay_prompts
FOR SELECT TO authenticated
USING (
  status = 'publicado' AND (
    (class_id IS NOT NULL AND (
      public.is_class_member(auth.uid(), class_id)
      OR public.is_class_teacher(auth.uid(), class_id)
    ))
    OR (course_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.teacher_sales s
      WHERE s.course_id = teacher_essay_prompts.course_id
        AND s.student_id = auth.uid()
        AND s.status = 'paid'
    ))
  )
);

DROP POLICY IF EXISTS "Students read published exams" ON public.teacher_exams;
CREATE POLICY "Students read published exams" ON public.teacher_exams
FOR SELECT TO authenticated
USING (
  status = 'published' AND (
    (class_id IS NOT NULL AND (
      public.is_class_member(auth.uid(), class_id)
      OR public.is_class_teacher(auth.uid(), class_id)
    ))
    OR (course_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.teacher_sales s
      WHERE s.course_id = teacher_exams.course_id
        AND s.student_id = auth.uid()
        AND s.status = 'paid'
    ))
  )
);