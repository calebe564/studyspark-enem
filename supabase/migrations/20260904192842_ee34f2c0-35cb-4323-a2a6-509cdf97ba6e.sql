DROP POLICY IF EXISTS "Students read published questions" ON public.teacher_questions;
DROP POLICY IF EXISTS "Students read questions of published exams" ON public.teacher_exam_questions;
DROP POLICY IF EXISTS "Teachers manage own questions" ON public.teacher_questions;
CREATE POLICY "Teachers manage own questions" ON public.teacher_questions FOR ALL TO authenticated
USING (auth.uid() = teacher_id OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'))
WITH CHECK (auth.uid() = teacher_id OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'super_admin'));