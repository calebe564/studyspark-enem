-- ============================
-- STUDY PLANS
-- ============================
CREATE TABLE public.study_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  goal_course text,
  goal_university text,
  target_score integer DEFAULT 700,
  exam_date date,
  daily_minutes integer NOT NULL DEFAULT 120,
  intensity text NOT NULL DEFAULT 'normal' CHECK (intensity IN ('leve','normal','intenso')),
  routine_notes text,
  weak_subjects text[] NOT NULL DEFAULT '{}',
  strong_subjects text[] NOT NULL DEFAULT '{}',
  available_days text[] NOT NULL DEFAULT ARRAY['mon','tue','wed','thu','fri','sat'],
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','archived')),
  ai_meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_plans TO authenticated;
GRANT ALL ON public.study_plans TO service_role;

ALTER TABLE public.study_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owner reads own plan" ON public.study_plans
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "owner inserts own plan" ON public.study_plans
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "owner updates own plan" ON public.study_plans
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "owner deletes own plan" ON public.study_plans
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "admins read all plans" ON public.study_plans
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_study_plans_user ON public.study_plans(user_id, status);

-- updated_at trigger
CREATE TRIGGER trg_study_plans_updated_at
  BEFORE UPDATE ON public.study_plans
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============================
-- STUDY TASKS
-- ============================
CREATE TABLE public.study_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES public.study_plans(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  scheduled_date date NOT NULL,
  start_time time,
  duration_minutes integer NOT NULL DEFAULT 30,
  area text,
  topic text NOT NULL,
  kind text NOT NULL DEFAULT 'study' CHECK (kind IN ('study','review','simulado','pausa','redacao')),
  difficulty text DEFAULT 'medio' CHECK (difficulty IN ('facil','medio','dificil')),
  priority integer NOT NULL DEFAULT 3,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','done','skipped','rescheduled')),
  completed_at timestamptz,
  xp_reward integer NOT NULL DEFAULT 15,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_tasks TO authenticated;
GRANT ALL ON public.study_tasks TO service_role;

ALTER TABLE public.study_tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owner reads own tasks" ON public.study_tasks
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "owner inserts own tasks" ON public.study_tasks
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "owner updates own tasks" ON public.study_tasks
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "owner deletes own tasks" ON public.study_tasks
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "admins read all tasks" ON public.study_tasks
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_study_tasks_user_date ON public.study_tasks(user_id, scheduled_date);
CREATE INDEX idx_study_tasks_plan ON public.study_tasks(plan_id, scheduled_date);

CREATE TRIGGER trg_study_tasks_updated_at
  BEFORE UPDATE ON public.study_tasks
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============================
-- TRI PREDICTIONS
-- ============================
CREATE TABLE public.tri_predictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  plan_id uuid REFERENCES public.study_plans(id) ON DELETE SET NULL,
  predicted_score integer NOT NULL,
  approval_chance integer NOT NULL CHECK (approval_chance BETWEEN 0 AND 100),
  weak_topics jsonb NOT NULL DEFAULT '[]'::jsonb,
  strengths jsonb NOT NULL DEFAULT '[]'::jsonb,
  advice text,
  trend text CHECK (trend IN ('subindo','estavel','caindo')),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.tri_predictions TO authenticated;
GRANT ALL ON public.tri_predictions TO service_role;

ALTER TABLE public.tri_predictions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owner reads own predictions" ON public.tri_predictions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "owner inserts own predictions" ON public.tri_predictions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "admins read all predictions" ON public.tri_predictions
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_tri_predictions_user ON public.tri_predictions(user_id, created_at DESC);