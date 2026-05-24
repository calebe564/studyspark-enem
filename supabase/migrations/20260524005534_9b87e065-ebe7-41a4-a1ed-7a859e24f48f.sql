
-- Funnel events table for conversion analytics
CREATE TABLE public.funnel_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  session_id text,
  context text NOT NULL,
  step text NOT NULL,
  source text,
  from_path text,
  plan text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_funnel_events_context_step_created
  ON public.funnel_events (context, step, created_at DESC);

CREATE INDEX idx_funnel_events_created
  ON public.funnel_events (created_at DESC);

CREATE INDEX idx_funnel_events_user
  ON public.funnel_events (user_id) WHERE user_id IS NOT NULL;

ALTER TABLE public.funnel_events ENABLE ROW LEVEL SECURITY;

-- Anyone (including anon) can insert their own funnel event.
-- We never read these from the client, so insert-only is enough.
CREATE POLICY "Anyone can log funnel events"
  ON public.funnel_events
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    user_id IS NULL OR user_id = auth.uid()
  );

-- Only admins can read the funnel events.
CREATE POLICY "Admins can read funnel events"
  ON public.funnel_events
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Service role manages everything.
CREATE POLICY "Service role manages funnel events"
  ON public.funnel_events
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
