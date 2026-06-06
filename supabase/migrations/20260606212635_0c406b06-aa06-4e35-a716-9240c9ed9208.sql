
-- Enum status
DO $$ BEGIN
  CREATE TYPE public.lesson_live_status AS ENUM ('scheduled','live','ended','cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Lessons live
CREATE TABLE public.lessons_live (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NULL,
  owner_id uuid NOT NULL,
  title text NOT NULL,
  description text NULL,
  subject text NULL,
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz NULL,
  ended_at timestamptz NULL,
  status public.lesson_live_status NOT NULL DEFAULT 'scheduled',
  recording_path text NULL,         -- caminho no bucket lesson-recordings
  recording_mime text NULL,
  recording_size bigint NULL,
  transcript text NULL,
  summary text NULL,
  flashcards jsonb NOT NULL DEFAULT '[]'::jsonb,
  ai_processed_at timestamptz NULL,
  is_public boolean NOT NULL DEFAULT false, -- visível a todos os alunos mesmo sem turma
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lessons_live TO authenticated;
GRANT ALL ON public.lessons_live TO service_role;

ALTER TABLE public.lessons_live ENABLE ROW LEVEL SECURITY;

-- Leitura: dono, membros da turma vinculada, ou pública
CREATE POLICY "lessons_live read access"
ON public.lessons_live FOR SELECT
TO authenticated
USING (
  is_public = true
  OR auth.uid() = owner_id
  OR (class_id IS NOT NULL AND public.is_class_member(auth.uid(), class_id))
  OR (class_id IS NOT NULL AND public.is_class_teacher(auth.uid(), class_id))
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

-- Criação: professores/admin
CREATE POLICY "lessons_live insert by teacher"
ON public.lessons_live FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = owner_id
  AND public.has_any_role(auth.uid(), ARRAY['teacher','admin','super_admin']::app_role[])
);

CREATE POLICY "lessons_live update by owner or admin"
ON public.lessons_live FOR UPDATE
TO authenticated
USING (auth.uid() = owner_id OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (auth.uid() = owner_id OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "lessons_live delete by owner or admin"
ON public.lessons_live FOR DELETE
TO authenticated
USING (auth.uid() = owner_id OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_lessons_live_class ON public.lessons_live(class_id, status, scheduled_at DESC);
CREATE INDEX idx_lessons_live_owner ON public.lessons_live(owner_id, scheduled_at DESC);
CREATE INDEX idx_lessons_live_public ON public.lessons_live(is_public, scheduled_at DESC);

CREATE TRIGGER trg_lessons_live_updated
BEFORE UPDATE ON public.lessons_live
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Helper: pode acessar aula (usado nas policies do chat)
CREATE OR REPLACE FUNCTION public.can_access_lesson(_user_id uuid, _lesson_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.lessons_live l
    WHERE l.id = _lesson_id
      AND (
        l.is_public = true
        OR l.owner_id = _user_id
        OR (l.class_id IS NOT NULL AND public.is_class_member(_user_id, l.class_id))
        OR (l.class_id IS NOT NULL AND public.is_class_teacher(_user_id, l.class_id))
        OR public.has_role(_user_id, 'admin'::app_role)
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_lesson_owner(_user_id uuid, _lesson_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.lessons_live WHERE id = _lesson_id AND owner_id = _user_id);
$$;

-- Chat messages
CREATE TABLE public.lesson_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL REFERENCES public.lessons_live(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'message', -- message | reaction | announcement
  body text NOT NULL DEFAULT '',
  emoji text NULL,
  is_pinned boolean NOT NULL DEFAULT false,
  is_highlighted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lesson_messages TO authenticated;
GRANT ALL ON public.lesson_messages TO service_role;

ALTER TABLE public.lesson_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "lesson_messages read for participants"
ON public.lesson_messages FOR SELECT
TO authenticated
USING (public.can_access_lesson(auth.uid(), lesson_id));

CREATE POLICY "lesson_messages insert by participants"
ON public.lesson_messages FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND public.can_access_lesson(auth.uid(), lesson_id)
);

-- Aluno pode apagar a própria; professor/dono pode apagar qualquer uma da aula
CREATE POLICY "lesson_messages delete own or owner"
ON public.lesson_messages FOR DELETE
TO authenticated
USING (
  auth.uid() = user_id
  OR public.is_lesson_owner(auth.uid(), lesson_id)
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

-- Apenas dono/admin pode fixar/destacar (update)
CREATE POLICY "lesson_messages update by owner"
ON public.lesson_messages FOR UPDATE
TO authenticated
USING (public.is_lesson_owner(auth.uid(), lesson_id) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.is_lesson_owner(auth.uid(), lesson_id) OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_lesson_messages_lesson ON public.lesson_messages(lesson_id, created_at);
CREATE INDEX idx_lesson_messages_pinned ON public.lesson_messages(lesson_id, is_pinned) WHERE is_pinned = true;

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.lesson_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.lessons_live;
