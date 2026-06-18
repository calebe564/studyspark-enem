
-- RLS para o bucket course-materials
-- Estrutura de path esperada: {teacher_id}/{course_id}/{filename}

CREATE POLICY "Teachers upload to own folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'course-materials'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Teachers manage own folder" ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'course-materials'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'course-materials'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Admins manage all course materials" ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'course-materials'
    AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role))
  )
  WITH CHECK (
    bucket_id = 'course-materials'
    AND (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role))
  );

CREATE POLICY "Signed-in can read published course materials" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'course-materials'
    AND EXISTS (
      SELECT 1 FROM public.course_materials m
      JOIN public.courses c ON c.id = m.course_id
      WHERE m.file_url = name
        AND m.is_published = true
        AND c.status = 'published'
    )
  );
