
CREATE OR REPLACE FUNCTION public.is_founder_user(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = _user_id
      AND lower(email) IN ('calebesouzamartins45@gmail.com','calebemartinssouza45@gmail.com')
  )
$$;

REVOKE EXECUTE ON FUNCTION public.is_founder_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_founder_user(uuid) TO authenticated, service_role;

-- Downgrade the second account (calebemartinssouza45) to pure student
DELETE FROM public.user_roles
WHERE user_id = '780a4627-3f94-43e8-9c3a-d3bf31066ec1'
  AND role IN ('super_admin','admin');

INSERT INTO public.user_roles (user_id, role)
VALUES ('780a4627-3f94-43e8-9c3a-d3bf31066ec1','student')
ON CONFLICT (user_id, role) DO NOTHING;
