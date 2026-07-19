
CREATE TABLE public.teacher_certificate_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  signature_name TEXT NOT NULL DEFAULT '',
  signature_title TEXT NOT NULL DEFAULT 'Professor(a)',
  primary_color TEXT NOT NULL DEFAULT '#2E3EE8',
  secondary_color TEXT NOT NULL DEFAULT '#5B2AE8',
  body_text TEXT NOT NULL DEFAULT 'Certificamos que {aluno} concluiu com aproveitamento o curso {curso}.',
  logo_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_certificate_templates TO authenticated;
GRANT ALL ON public.teacher_certificate_templates TO service_role;
ALTER TABLE public.teacher_certificate_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Teachers manage own templates"
  ON public.teacher_certificate_templates FOR ALL
  USING (auth.uid() = teacher_id) WITH CHECK (auth.uid() = teacher_id);

CREATE TABLE public.teacher_certificates_issued (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  template_id UUID REFERENCES public.teacher_certificate_templates(id) ON DELETE SET NULL,
  student_name TEXT NOT NULL,
  course_title TEXT NOT NULL,
  final_score NUMERIC(5,2),
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verification_code TEXT NOT NULL UNIQUE DEFAULT upper(substring(replace(gen_random_uuid()::text,'-',''),1,12)),
  status TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued','revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_certificates_issued TO authenticated;
GRANT ALL ON public.teacher_certificates_issued TO service_role;
ALTER TABLE public.teacher_certificates_issued ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teachers manage own certificates"
  ON public.teacher_certificates_issued FOR ALL
  USING (auth.uid() = teacher_id) WITH CHECK (auth.uid() = teacher_id);

CREATE POLICY "Students read own certificates"
  ON public.teacher_certificates_issued FOR SELECT
  USING (auth.uid() = student_id);

CREATE INDEX idx_tct_templates_teacher ON public.teacher_certificate_templates(teacher_id);
CREATE INDEX idx_tci_teacher ON public.teacher_certificates_issued(teacher_id);
CREATE INDEX idx_tci_student ON public.teacher_certificates_issued(student_id);
CREATE INDEX idx_tci_code ON public.teacher_certificates_issued(verification_code);

CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_tct_templates_updated
  BEFORE UPDATE ON public.teacher_certificate_templates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_tci_updated
  BEFORE UPDATE ON public.teacher_certificates_issued
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
