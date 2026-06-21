
-- Founder Access: permanent premium exception for a specific student account.
-- Grants unlimited premium-equivalent access WITHOUT granting any admin role.

CREATE OR REPLACE FUNCTION public.is_founder_user(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = _user_id
      AND lower(email) = 'calebesouzamartins45@gmail.com'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_founder_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_founder_user(uuid) TO authenticated, service_role;

-- Wrap has_active_subscription so the founder always reports active.
CREATE OR REPLACE FUNCTION public.has_active_subscription(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT
    public.is_founder_user(_user_id)
    OR EXISTS (
      SELECT 1 FROM public.subscriptions
      WHERE user_id = _user_id
        AND status IN ('active', 'trialing')
        AND (current_period_end IS NULL OR current_period_end > now())
    );
$$;

-- Defensive cleanup: ensure the founder never accidentally holds an admin-tier role.
DELETE FROM public.user_roles
WHERE user_id = (SELECT id FROM auth.users WHERE lower(email) = 'calebesouzamartins45@gmail.com')
  AND role IN ('super_admin','admin','moderator');

-- Ensure the founder has the student role.
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'student'::app_role FROM auth.users
WHERE lower(email) = 'calebesouzamartins45@gmail.com'
ON CONFLICT (user_id, role) DO NOTHING;
