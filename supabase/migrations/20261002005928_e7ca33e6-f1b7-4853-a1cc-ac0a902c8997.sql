DROP POLICY IF EXISTS "events readable to authenticated" ON public.season_events;
CREATE POLICY "active events readable to authenticated" ON public.season_events
FOR SELECT TO authenticated
USING (
  (is_active = true AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at >= now()))
  OR public.has_any_role(auth.uid(), ARRAY['admin'::app_role,'super_admin'::app_role])
);

DROP POLICY IF EXISTS "Signed-in can read published course materials" ON storage.objects;
CREATE POLICY "Course members can read published course materials" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'course-materials' AND EXISTS (
    SELECT 1 FROM public.course_materials m
    JOIN public.courses c ON c.id = m.course_id
    WHERE m.file_url = objects.name
      AND m.is_published = true
      AND c.status = 'published'
      AND (
        c.is_free = true
        OR c.teacher_id = auth.uid()
        OR public.has_active_subscription(auth.uid())
        OR EXISTS (
          SELECT 1 FROM public.teacher_sales s
          WHERE s.course_id = c.id AND s.student_id = auth.uid()
            AND s.status IN ('paid','approved','completed')
        )
      )
  )
);