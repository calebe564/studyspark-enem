
-- 1) teacher_essay_submissions: impedir aluno de alterar campos de correção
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
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_essay_submission_columns ON public.teacher_essay_submissions;
CREATE TRIGGER guard_essay_submission_columns
BEFORE UPDATE ON public.teacher_essay_submissions
FOR EACH ROW EXECUTE FUNCTION public.guard_essay_submission_columns();

-- 2) teacher_reviews: separar campos do aluno e do professor
CREATE OR REPLACE FUNCTION public.guard_teacher_review_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL
     OR public.has_role(uid, 'admin')
     OR public.has_role(uid, 'super_admin') THEN
    RETURN NEW;
  END IF;

  IF uid = OLD.student_id THEN
    NEW.reply := OLD.reply;
    NEW.replied_at := OLD.replied_at;
    NEW.teacher_id := OLD.teacher_id;
    NEW.student_id := OLD.student_id;
  ELSIF uid = OLD.teacher_id THEN
    NEW.rating := OLD.rating;
    NEW.comment := OLD.comment;
    NEW.teacher_id := OLD.teacher_id;
    NEW.student_id := OLD.student_id;
    NEW.course_id := OLD.course_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_teacher_review_columns ON public.teacher_reviews;
CREATE TRIGGER guard_teacher_review_columns
BEFORE UPDATE ON public.teacher_reviews
FOR EACH ROW EXECUTE FUNCTION public.guard_teacher_review_columns();
