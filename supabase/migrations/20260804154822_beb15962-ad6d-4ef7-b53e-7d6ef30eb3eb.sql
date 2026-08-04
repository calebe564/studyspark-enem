-- ============ AVALIAÇÕES ============
CREATE TABLE public.teacher_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL,
  course_id uuid REFERENCES public.courses(id) ON DELETE CASCADE,
  student_id uuid NOT NULL,
  rating int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text,
  reply text,
  replied_at timestamptz,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, student_id)
);
CREATE INDEX idx_teacher_reviews_teacher ON public.teacher_reviews(teacher_id, created_at DESC);

GRANT SELECT ON public.teacher_reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_reviews TO authenticated;
GRANT ALL ON public.teacher_reviews TO service_role;
ALTER TABLE public.teacher_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reviews públicas visíveis" ON public.teacher_reviews
  FOR SELECT USING (is_published = true);
CREATE POLICY "autor vê a própria review" ON public.teacher_reviews
  FOR SELECT TO authenticated USING (auth.uid() = student_id);
CREATE POLICY "professor vê reviews dos seus cursos" ON public.teacher_reviews
  FOR SELECT TO authenticated USING (auth.uid() = teacher_id);
CREATE POLICY "aluno cria review" ON public.teacher_reviews
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = student_id);
CREATE POLICY "aluno edita a própria review" ON public.teacher_reviews
  FOR UPDATE TO authenticated USING (auth.uid() = student_id) WITH CHECK (auth.uid() = student_id);
CREATE POLICY "professor responde review" ON public.teacher_reviews
  FOR UPDATE TO authenticated USING (auth.uid() = teacher_id) WITH CHECK (auth.uid() = teacher_id);
CREATE POLICY "aluno apaga a própria review" ON public.teacher_reviews
  FOR DELETE TO authenticated USING (auth.uid() = student_id);

CREATE TRIGGER trg_teacher_reviews_updated BEFORE UPDATE ON public.teacher_reviews
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============ MENSAGENS ============
CREATE TABLE public.teacher_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL,
  peer_id uuid NOT NULL,
  peer_kind text NOT NULL DEFAULT 'student' CHECK (peer_kind IN ('student','admin','support')),
  subject text,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (teacher_id, peer_id)
);
CREATE INDEX idx_teacher_threads_teacher ON public.teacher_threads(teacher_id, last_message_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_threads TO authenticated;
GRANT ALL ON public.teacher_threads TO service_role;
ALTER TABLE public.teacher_threads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "participantes veem a conversa" ON public.teacher_threads
  FOR SELECT TO authenticated USING (auth.uid() = teacher_id OR auth.uid() = peer_id);
CREATE POLICY "participante cria conversa" ON public.teacher_threads
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = teacher_id OR auth.uid() = peer_id);
CREATE POLICY "participantes atualizam a conversa" ON public.teacher_threads
  FOR UPDATE TO authenticated USING (auth.uid() = teacher_id OR auth.uid() = peer_id)
  WITH CHECK (auth.uid() = teacher_id OR auth.uid() = peer_id);
CREATE POLICY "professor apaga a conversa" ON public.teacher_threads
  FOR DELETE TO authenticated USING (auth.uid() = teacher_id);

CREATE TRIGGER trg_teacher_threads_updated BEFORE UPDATE ON public.teacher_threads
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.teacher_thread_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.teacher_threads(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL,
  body text NOT NULL,
  attachment_url text,
  attachment_name text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_teacher_thread_messages_thread ON public.teacher_thread_messages(thread_id, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_thread_messages TO authenticated;
GRANT ALL ON public.teacher_thread_messages TO service_role;
ALTER TABLE public.teacher_thread_messages ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_thread_participant(_user_id uuid, _thread_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.teacher_threads t
    WHERE t.id = _thread_id AND (t.teacher_id = _user_id OR t.peer_id = _user_id)
  );
$$;

CREATE POLICY "participantes leem mensagens" ON public.teacher_thread_messages
  FOR SELECT TO authenticated USING (public.is_thread_participant(auth.uid(), thread_id));
CREATE POLICY "participantes enviam mensagens" ON public.teacher_thread_messages
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = sender_id AND public.is_thread_participant(auth.uid(), thread_id));
CREATE POLICY "participantes marcam leitura" ON public.teacher_thread_messages
  FOR UPDATE TO authenticated USING (public.is_thread_participant(auth.uid(), thread_id))
  WITH CHECK (public.is_thread_participant(auth.uid(), thread_id));
CREATE POLICY "remetente apaga mensagem" ON public.teacher_thread_messages
  FOR DELETE TO authenticated USING (auth.uid() = sender_id);

-- ============ SAQUES ============
CREATE TABLE public.teacher_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL,
  amount_cents int NOT NULL CHECK (amount_cents > 0),
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','processing','paid','rejected')),
  method text,
  notes text,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_teacher_payouts_teacher ON public.teacher_payouts(teacher_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_payouts TO authenticated;
GRANT ALL ON public.teacher_payouts TO service_role;
ALTER TABLE public.teacher_payouts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "professor vê os próprios saques" ON public.teacher_payouts
  FOR SELECT TO authenticated
  USING (auth.uid() = teacher_id OR public.has_any_role(auth.uid(), ARRAY['admin','super_admin','financial']::app_role[]));
CREATE POLICY "professor solicita saque" ON public.teacher_payouts
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = teacher_id);
CREATE POLICY "admin atualiza saque" ON public.teacher_payouts
  FOR UPDATE TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['admin','super_admin','financial']::app_role[]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['admin','super_admin','financial']::app_role[]));

CREATE TRIGGER trg_teacher_payouts_updated BEFORE UPDATE ON public.teacher_payouts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();