DROP POLICY IF EXISTS "Students read published announcements from their courses" ON public.teacher_announcements;

CREATE POLICY "Students read published announcements from their courses"
ON public.teacher_announcements
FOR SELECT
TO authenticated
USING (
  status = 'published'
  AND (
    (
      course_id IS NULL
      AND EXISTS (
        SELECT 1
        FROM public.classes c
        JOIN public.class_members cm ON cm.class_id = c.id
        WHERE cm.user_id = auth.uid()
          AND c.owner_id = teacher_announcements.teacher_id
      )
    )
    OR (
      course_id IS NOT NULL
      AND (
        EXISTS (
          SELECT 1
          FROM public.classes c
          JOIN public.class_members cm ON cm.class_id = c.id
          WHERE cm.user_id = auth.uid()
            AND c.course_id = teacher_announcements.course_id
        )
        OR EXISTS (
          SELECT 1
          FROM public.teacher_sales s
          WHERE s.course_id = teacher_announcements.course_id
            AND s.student_id = auth.uid()
            AND s.status = 'paid'
        )
      )
    )
  )
);