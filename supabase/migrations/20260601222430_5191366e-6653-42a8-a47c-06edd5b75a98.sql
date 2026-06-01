
-- Enum status
DO $$ BEGIN
  CREATE TYPE public.teacher_application_status AS ENUM ('em_analise','aprovado','rejeitado','suspenso');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Table
CREATE TABLE IF NOT EXISTS public.teacher_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  full_name text NOT NULL,
  specialty text NOT NULL,
  experience_years integer NOT NULL DEFAULT 0,
  experience_summary text NOT NULL,
  education text NOT NULL,
  resume_url text,
  video_url text,
  links jsonb NOT NULL DEFAULT '{}'::jsonb,
  status public.teacher_application_status NOT NULL DEFAULT 'em_analise',
  review_notes text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.teacher_applications TO authenticated;
GRANT ALL ON public.teacher_applications TO service_role;

ALTER TABLE public.teacher_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can read own application"
  ON public.teacher_applications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can read all applications"
  ON public.teacher_applications FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Owner can create own application"
  ON public.teacher_applications FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Owner can update while em_analise"
  ON public.teacher_applications FOR UPDATE
  USING (auth.uid() = user_id AND status = 'em_analise')
  WITH CHECK (auth.uid() = user_id AND status = 'em_analise');

CREATE POLICY "Admins can update applications"
  ON public.teacher_applications FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_teacher_applications_updated_at
  BEFORE UPDATE ON public.teacher_applications
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Sync teacher role based on application status
CREATE OR REPLACE FUNCTION public.sync_teacher_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'aprovado' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.user_id, 'teacher')
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSIF NEW.status IN ('rejeitado','suspenso') THEN
    DELETE FROM public.user_roles
    WHERE user_id = NEW.user_id AND role = 'teacher';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sync_teacher_role
  AFTER INSERT OR UPDATE OF status ON public.teacher_applications
  FOR EACH ROW EXECUTE FUNCTION public.sync_teacher_role();

-- Storage bucket (private)
INSERT INTO storage.buckets (id, name, public)
VALUES ('teacher-applications', 'teacher-applications', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies: owner reads/writes own folder; admins read all
CREATE POLICY "Owner read teacher application files"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'teacher-applications'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Owner upload teacher application files"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'teacher-applications'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Owner update teacher application files"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'teacher-applications'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Admins read teacher application files"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'teacher-applications'
    AND public.has_role(auth.uid(), 'admin')
  );
