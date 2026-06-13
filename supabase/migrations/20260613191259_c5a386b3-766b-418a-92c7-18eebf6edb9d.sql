
-- Extend teacher_applications with new required fields for full registration form
ALTER TABLE public.teacher_applications
  ADD COLUMN IF NOT EXISTS birth_date DATE,
  ADD COLUMN IF NOT EXISTS sex TEXT CHECK (sex IN ('masculino','feminino','outro','prefiro_nao_dizer')),
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS bank_info JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Expand allowed kinds in teacher_application_files (resume, video, id_front, id_back)
ALTER TABLE public.teacher_application_files
  DROP CONSTRAINT IF EXISTS teacher_application_files_kind_check;

ALTER TABLE public.teacher_application_files
  ADD CONSTRAINT teacher_application_files_kind_check
  CHECK (kind IN ('resume','video','id_front','id_back'));
