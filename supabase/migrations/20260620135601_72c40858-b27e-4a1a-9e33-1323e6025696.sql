CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email text,
  actor_role text,
  action_type text NOT NULL,
  category text NOT NULL,
  target_type text,
  target_id text,
  description text,
  ip_address text,
  user_agent text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'success',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS security_audit_logs_created_idx ON public.security_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS security_audit_logs_user_idx ON public.security_audit_logs(user_id);
CREATE INDEX IF NOT EXISTS security_audit_logs_category_idx ON public.security_audit_logs(category);
CREATE INDEX IF NOT EXISTS security_audit_logs_action_idx ON public.security_audit_logs(action_type);

GRANT SELECT, INSERT ON public.security_audit_logs TO authenticated;
GRANT ALL ON public.security_audit_logs TO service_role;

ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Super admins can view all audit logs"
  ON public.security_audit_logs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Authenticated can insert their own audit events"
  ON public.security_audit_logs FOR INSERT TO authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid() OR public.has_role(auth.uid(), 'super_admin'));
