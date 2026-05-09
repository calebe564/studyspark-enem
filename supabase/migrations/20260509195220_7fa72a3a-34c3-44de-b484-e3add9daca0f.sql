-- Revoke public/anon/authenticated EXECUTE on SECURITY DEFINER functions
REVOKE ALL ON FUNCTION public.ensure_admin_seed() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_active_subscription(uuid) FROM PUBLIC, anon;

-- Grant execute only to service_role for the seed function
GRANT EXECUTE ON FUNCTION public.ensure_admin_seed() TO service_role;

-- has_role and has_active_subscription are used by RLS policies; keep them executable
-- by authenticated users (RLS evaluation runs as the calling user) and service_role.
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_active_subscription(uuid) TO authenticated, service_role;