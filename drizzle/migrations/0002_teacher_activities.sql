CREATE TABLE public.teacher_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('video','live','file','assignment')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  description text,
  subject text,
  video_url text,
  file_path text,
  file_name text,
  file_mime text,
  file_size bigint,
  thumbnail_url text,
  duration_minutes integer,
  meet_url text,
  starts_at timestamptz,
  due_at timestamptz,
  max_score numeric,
  audience text NOT NULL DEFAULT 'classes' CHECK (audience IN ('classes','premium','all')),
  class_ids uuid[] NOT NULL DEFAULT '{}',
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_activities TO authenticated;
GRANT ALL ON public.teacher_activities TO service_role;
ALTER TABLE public.teacher_activities ENABLE ROW LEVEL SECURITY;
CREATE INDEX ON public.teacher_activities (teacher_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.can_view_activity(_user_id uuid, _activity_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.teacher_activities a
    WHERE a.id = _activity_id AND (
      a.teacher_id = _user_id
      OR (a.is_published AND (
        a.audience = 'all'
        OR (a.audience = 'premium' AND public.has_active_subscription(_user_id))
        OR (a.audience = 'classes' AND EXISTS (
          SELECT 1 FROM public.class_members cm
          WHERE cm.user_id = _user_id AND cm.class_id = ANY (a.class_ids)))
      ))
    )
  )
$$;
REVOKE EXECUTE ON FUNCTION public.can_view_activity(uuid, uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_view_activity(uuid, uuid) TO authenticated, service_role;

CREATE POLICY "Teacher manages own activities" ON public.teacher_activities
  FOR ALL TO authenticated
  USING (teacher_id = auth.uid())
  WITH CHECK (teacher_id = auth.uid() AND public.has_any_role(auth.uid(), ARRAY['teacher','admin','super_admin']::app_role[]));
CREATE POLICY "Students view allowed activities" ON public.teacher_activities
  FOR SELECT TO authenticated USING (public.can_view_activity(auth.uid(), id));

CREATE TRIGGER teacher_activities_touch BEFORE UPDATE ON public.teacher_activities
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.activity_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id uuid NOT NULL REFERENCES public.teacher_activities(id) ON DELETE CASCADE,
  student_id uuid NOT NULL,
  content text CHECK (content IS NULL OR char_length(content) <= 10000),
  file_path text,
  file_name text,
  score numeric,
  feedback text,
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','graded')),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  graded_at timestamptz,
  UNIQUE (activity_id, student_id)
);
GRANT SELECT ON public.activity_submissions TO authenticated;
GRANT ALL ON public.activity_submissions TO service_role;
ALTER TABLE public.activity_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Student reads own submissions" ON public.activity_submissions
  FOR SELECT TO authenticated USING (student_id = auth.uid());
CREATE POLICY "Teacher reads submissions of own activities" ON public.activity_submissions
  FOR SELECT TO authenticated USING (EXISTS (
    SELECT 1 FROM public.teacher_activities a WHERE a.id = activity_id AND a.teacher_id = auth.uid()));