DROP POLICY IF EXISTS "Students read published announcements from their courses" ON public.teacher_announcements;

CREATE POLICY "Students read published announcements from their courses"
ON public.teacher_announcements
FOR SELECT
TO authenticated
USING (
  status = 'published'
  AND (
    -- aviso ligado a um curso
    (
      course_id IS NOT NULL
      AND (
        EXISTS (
          SELECT 1 FROM public.classes c
          JOIN public.class_members cm ON cm.class_id = c.id
          WHERE cm.user_id = auth.uid()
            AND c.course_id = teacher_announcements.course_id
        )
        OR EXISTS (
          SELECT 1 FROM public.teacher_sales s
          WHERE s.course_id = teacher_announcements.course_id
            AND s.student_id = auth.uid()
            AND s.status = 'paid'
        )
      )
    )
    -- aviso ligado apenas a uma aula: usa o curso da aula
    OR (
      course_id IS NULL AND lesson_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.course_lessons l
        WHERE l.id = teacher_announcements.lesson_id
          AND (
            EXISTS (
              SELECT 1 FROM public.classes c
              JOIN public.class_members cm ON cm.class_id = c.id
              WHERE cm.user_id = auth.uid() AND c.course_id = l.course_id
            )
            OR EXISTS (
              SELECT 1 FROM public.teacher_sales s
              WHERE s.course_id = l.course_id
                AND s.student_id = auth.uid()
                AND s.status = 'paid'
            )
          )
      )
    )
    -- aviso geral: só para alunos matriculados em algum curso do próprio professor
    OR (
      course_id IS NULL AND lesson_id IS NULL
      AND (
        EXISTS (
          SELECT 1 FROM public.classes c
          JOIN public.class_members cm ON cm.class_id = c.id
          JOIN public.courses co ON co.id = c.course_id
          WHERE cm.user_id = auth.uid()
            AND co.teacher_id = teacher_announcements.teacher_id
        )
        OR EXISTS (
          SELECT 1 FROM public.teacher_sales s
          JOIN public.courses co ON co.id = s.course_id
          WHERE s.student_id = auth.uid()
            AND s.status = 'paid'
            AND co.teacher_id = teacher_announcements.teacher_id
        )
      )
    )
  )
);