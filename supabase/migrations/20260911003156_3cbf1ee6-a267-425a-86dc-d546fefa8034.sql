CREATE OR REPLACE FUNCTION public.can_student_use_essay_prompt(_user_id uuid, _prompt_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.teacher_essay_prompts p
    WHERE p.id = _prompt_id
      AND p.status = 'publicado'
      AND p.owner_id <> _user_id
      AND (
        (p.class_id IS NOT NULL AND public.is_class_member(_user_id, p.class_id))
        OR (p.course_id IS NOT NULL AND EXISTS (
              SELECT 1 FROM public.teacher_sales s
              WHERE s.course_id = p.course_id
                AND s.student_id = _user_id
                AND s.status = 'paid'
           ))
      )
  )
$$;

REVOKE ALL ON FUNCTION public.can_student_use_essay_prompt(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_student_use_essay_prompt(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_essay_prompt_owner(_user_id uuid, _prompt_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.teacher_essay_prompts p
    WHERE p.id = _prompt_id AND p.owner_id = _user_id
  )
$$;

REVOKE ALL ON FUNCTION public.is_essay_prompt_owner(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_essay_prompt_owner(uuid, uuid) TO authenticated, service_role;

-- Trigger fix: prompts use owner_id, not teacher_id
CREATE OR REPLACE FUNCTION public.enforce_essay_submission_teacher()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  prompt_owner uuid;
BEGIN
  SELECT p.owner_id INTO prompt_owner
  FROM public.teacher_essay_prompts p
  WHERE p.id = NEW.prompt_id;

  IF prompt_owner IS NULL THEN
    RAISE EXCEPTION 'Tema de redação inválido';
  END IF;

  NEW.teacher_id := prompt_owner;

  IF NEW.student_id = prompt_owner THEN
    RAISE EXCEPTION 'Professor não pode enviar redação para o próprio tema';
  END IF;

  RETURN NEW;
END;
$$;

DROP POLICY IF EXISTS "student creates own submission" ON public.teacher_essay_submissions;
CREATE POLICY "student creates own submission"
ON public.teacher_essay_submissions
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = student_id
  AND public.can_student_use_essay_prompt(auth.uid(), prompt_id)
  AND public.is_essay_prompt_owner(teacher_id, prompt_id)
  AND status = ANY (ARRAY['draft'::text, 'submitted'::text])
  AND c1_score IS NULL AND c2_score IS NULL AND c3_score IS NULL
  AND c4_score IS NULL AND c5_score IS NULL AND total_score IS NULL
  AND general_comment IS NULL AND next_steps IS NULL
  AND feedback_media_url IS NULL AND corrected_at IS NULL
);

DROP POLICY IF EXISTS "student edits own draft text" ON public.teacher_essay_submissions;
CREATE POLICY "student edits own draft text"
ON public.teacher_essay_submissions
FOR UPDATE
TO authenticated
USING (auth.uid() = student_id AND status = ANY (ARRAY['draft'::text, 'submitted'::text]))
WITH CHECK (
  auth.uid() = student_id
  AND status = ANY (ARRAY['draft'::text, 'submitted'::text])
  AND public.is_essay_prompt_owner(teacher_id, prompt_id)
);

DROP POLICY IF EXISTS "teacher manages submissions for own prompts" ON public.teacher_essay_submissions;
CREATE POLICY "teacher manages submissions for own prompts"
ON public.teacher_essay_submissions
FOR ALL
TO authenticated
USING (
  (auth.uid() = teacher_id AND auth.uid() <> student_id AND public.is_essay_prompt_owner(auth.uid(), prompt_id))
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'super_admin'::app_role)
)
WITH CHECK (
  (auth.uid() = teacher_id AND auth.uid() <> student_id AND public.is_essay_prompt_owner(auth.uid(), prompt_id))
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'super_admin'::app_role)
);