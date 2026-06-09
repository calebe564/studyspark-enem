
CREATE TABLE public.teacher_application_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.teacher_applications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('resume','video')),
  path TEXT NOT NULL,
  filename TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX teacher_application_files_app_kind_idx
  ON public.teacher_application_files (application_id, kind, created_at DESC);

GRANT SELECT, INSERT ON public.teacher_application_files TO authenticated;
GRANT ALL ON public.teacher_application_files TO service_role;

ALTER TABLE public.teacher_application_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can read own application files"
  ON public.teacher_application_files
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Owner can insert own application files"
  ON public.teacher_application_files
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());
