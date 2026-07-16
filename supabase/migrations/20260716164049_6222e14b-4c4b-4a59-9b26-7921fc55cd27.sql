
CREATE TABLE public.teacher_files (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  folder TEXT NOT NULL DEFAULT 'geral',
  title TEXT NOT NULL,
  description TEXT,
  kind TEXT NOT NULL DEFAULT 'file',
  file_url TEXT,
  external_url TEXT,
  mime_type TEXT,
  size_bytes BIGINT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX teacher_files_teacher_id_idx ON public.teacher_files(teacher_id);
CREATE INDEX teacher_files_folder_idx ON public.teacher_files(teacher_id, folder);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_files TO authenticated;
GRANT ALL ON public.teacher_files TO service_role;

ALTER TABLE public.teacher_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teachers manage own files"
ON public.teacher_files FOR ALL
TO authenticated
USING (teacher_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['admin','super_admin']::app_role[]))
WITH CHECK (teacher_id = auth.uid() OR public.has_any_role(auth.uid(), ARRAY['admin','super_admin']::app_role[]));

CREATE TRIGGER teacher_files_updated_at
BEFORE UPDATE ON public.teacher_files
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
