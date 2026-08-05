
ALTER TABLE public.classes ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE public.teacher_exams ADD COLUMN IF NOT EXISTS class_id uuid REFERENCES public.classes(id) ON DELETE SET NULL;
ALTER TABLE public.teacher_essay_prompts ADD COLUMN IF NOT EXISTS class_id uuid REFERENCES public.classes(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_teacher_exams_class ON public.teacher_exams(class_id);
CREATE INDEX IF NOT EXISTS idx_teacher_essay_prompts_class ON public.teacher_essay_prompts(class_id);

CREATE TABLE IF NOT EXISTS public.class_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  session_date date NOT NULL DEFAULT (now() AT TIME ZONE 'America/Sao_Paulo')::date,
  status text NOT NULL DEFAULT 'presente' CHECK (status IN ('presente','falta','atraso','justificada')),
  note text,
  recorded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, user_id, session_date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_attendance TO authenticated;
GRANT ALL ON public.class_attendance TO service_role;
ALTER TABLE public.class_attendance ENABLE ROW LEVEL SECURITY;
CREATE POLICY "attendance manage by teachers" ON public.class_attendance FOR ALL TO authenticated
  USING (public.is_class_teacher(auth.uid(), class_id) OR public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (public.is_class_teacher(auth.uid(), class_id) OR public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'super_admin'::app_role));
CREATE POLICY "attendance read own" ON public.class_attendance FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE TRIGGER trg_class_attendance_updated BEFORE UPDATE ON public.class_attendance
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE IF NOT EXISTS public.class_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_class_messages_class ON public.class_messages(class_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_messages TO authenticated;
GRANT ALL ON public.class_messages TO service_role;
ALTER TABLE public.class_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "class messages read by members" ON public.class_messages FOR SELECT TO authenticated
  USING (public.is_class_member(auth.uid(), class_id) OR public.is_class_teacher(auth.uid(), class_id) OR public.has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "class messages insert by members" ON public.class_messages FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND (public.is_class_member(auth.uid(), class_id) OR public.is_class_teacher(auth.uid(), class_id)));
CREATE POLICY "class messages delete own or teacher" ON public.class_messages FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_class_teacher(auth.uid(), class_id) OR public.has_role(auth.uid(),'admin'::app_role));
CREATE TRIGGER trg_class_messages_updated BEFORE UPDATE ON public.class_messages
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
