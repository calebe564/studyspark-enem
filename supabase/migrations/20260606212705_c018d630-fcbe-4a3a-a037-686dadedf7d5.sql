
-- Upload: dono da aula (lesson_id é a primeira pasta)
CREATE POLICY "lesson recordings - owner upload"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'lesson-recordings'
  AND public.is_lesson_owner(auth.uid(), ((storage.foldername(name))[1])::uuid)
);

CREATE POLICY "lesson recordings - owner update"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'lesson-recordings'
  AND public.is_lesson_owner(auth.uid(), ((storage.foldername(name))[1])::uuid)
);

CREATE POLICY "lesson recordings - owner delete"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'lesson-recordings'
  AND public.is_lesson_owner(auth.uid(), ((storage.foldername(name))[1])::uuid)
);

CREATE POLICY "lesson recordings - participants read"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'lesson-recordings'
  AND public.can_access_lesson(auth.uid(), ((storage.foldername(name))[1])::uuid)
);
