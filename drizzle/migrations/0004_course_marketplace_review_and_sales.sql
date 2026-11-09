ALTER TABLE public.courses DROP CONSTRAINT IF EXISTS courses_status_check;
ALTER TABLE public.courses ADD CONSTRAINT courses_status_check CHECK (status = ANY (ARRAY['draft','pending_review','published','rejected','archived']));
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS review_notes text;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS submitted_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS teacher_sales_external_ref_key ON public.teacher_sales(external_ref) WHERE external_ref IS NOT NULL;

CREATE OR REPLACE FUNCTION public.guard_course_publication()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'published') THEN
    IF auth.uid() IS NOT NULL AND NOT public.has_any_role(auth.uid(), ARRAY['admin','super_admin']::app_role[]) THEN
      RAISE EXCEPTION 'Somente a equipe pode publicar cursos.';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.guard_course_publication() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_guard_course_publication ON public.courses;
CREATE TRIGGER trg_guard_course_publication BEFORE INSERT OR UPDATE OF status ON public.courses
FOR EACH ROW EXECUTE FUNCTION public.guard_course_publication();