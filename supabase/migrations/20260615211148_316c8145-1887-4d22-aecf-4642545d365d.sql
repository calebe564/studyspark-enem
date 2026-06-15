
CREATE TABLE public.user_deletion_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  requested_by_email TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reason TEXT,
  criteria TEXT NOT NULL,
  deleted_count INTEGER NOT NULL DEFAULT 0,
  affected_users JSONB NOT NULL DEFAULT '[]'::jsonb,
  ip_address TEXT,
  user_agent TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.user_deletion_audit_logs TO authenticated;
GRANT ALL ON public.user_deletion_audit_logs TO service_role;

ALTER TABLE public.user_deletion_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Super admins can view deletion audit logs"
  ON public.user_deletion_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_super_admin(auth.uid()));

CREATE INDEX user_deletion_audit_logs_requested_at_idx
  ON public.user_deletion_audit_logs (requested_at DESC);
