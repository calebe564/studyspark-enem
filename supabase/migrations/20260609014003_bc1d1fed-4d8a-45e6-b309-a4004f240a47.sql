
CREATE TABLE public.offline_sync_log (
  client_op_id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  op_type text NOT NULL,
  payload jsonb,
  processed_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.offline_sync_log TO authenticated;
GRANT ALL ON public.offline_sync_log TO service_role;

ALTER TABLE public.offline_sync_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users read own sync log"
  ON public.offline_sync_log FOR SELECT
  TO authenticated USING (user_id = auth.uid());

CREATE POLICY "users insert own sync log"
  ON public.offline_sync_log FOR INSERT
  TO authenticated WITH CHECK (user_id = auth.uid());

CREATE INDEX idx_offline_sync_user_time
  ON public.offline_sync_log(user_id, processed_at DESC);
