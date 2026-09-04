
DROP POLICY IF EXISTS "student manages own submission" ON public.teacher_essay_submissions;

CREATE POLICY "student reads own submission"
ON public.teacher_essay_submissions FOR SELECT TO authenticated
USING (auth.uid() = student_id);

CREATE POLICY "student creates own submission"
ON public.teacher_essay_submissions FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = student_id
  AND status IN ('draft','submitted')
  AND c1_score IS NULL AND c2_score IS NULL AND c3_score IS NULL
  AND c4_score IS NULL AND c5_score IS NULL AND total_score IS NULL
  AND general_comment IS NULL AND next_steps IS NULL
  AND feedback_media_url IS NULL AND corrected_at IS NULL
);

CREATE POLICY "student edits own draft text"
ON public.teacher_essay_submissions FOR UPDATE TO authenticated
USING (auth.uid() = student_id AND status IN ('draft','submitted'))
WITH CHECK (auth.uid() = student_id AND status IN ('draft','submitted'));

CREATE POLICY "student deletes own draft"
ON public.teacher_essay_submissions FOR DELETE TO authenticated
USING (auth.uid() = student_id AND status = 'draft');

CREATE OR REPLACE FUNCTION public.guard_essay_submission_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  is_teacher boolean;
BEGIN
  IF uid IS NULL THEN
    RETURN NEW;
  END IF;

  is_teacher := (uid = OLD.teacher_id)
                OR public.has_role(uid, 'admin')
                OR public.has_role(uid, 'super_admin');

  IF is_teacher THEN
    RETURN NEW;
  END IF;

  IF uid = OLD.student_id THEN
    NEW.c1_score := OLD.c1_score;
    NEW.c2_score := OLD.c2_score;
    NEW.c3_score := OLD.c3_score;
    NEW.c4_score := OLD.c4_score;
    NEW.c5_score := OLD.c5_score;
    NEW.total_score := OLD.total_score;
    NEW.general_comment := OLD.general_comment;
    NEW.next_steps := OLD.next_steps;
    NEW.annotations := OLD.annotations;
    NEW.feedback_media_url := OLD.feedback_media_url;
    NEW.corrected_at := OLD.corrected_at;
    NEW.teacher_id := OLD.teacher_id;
    NEW.student_id := OLD.student_id;
    NEW.prompt_id := OLD.prompt_id;
    IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status NOT IN ('draft','submitted') THEN
      NEW.status := OLD.status;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
