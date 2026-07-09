
-- 1) Remove overly-broad profiles read policy and add scoped ones
DROP POLICY IF EXISTS "Profiles basic info readable by authenticated" ON public.profiles;

CREATE POLICY "Profiles visible to classmates"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.class_members cm_viewer
    JOIN public.class_members cm_target
      ON cm_target.class_id = cm_viewer.class_id
    WHERE cm_viewer.user_id = auth.uid()
      AND cm_target.user_id = profiles.id
  )
);

CREATE POLICY "Profiles visible to community group members"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.community_group_members gm_viewer
    JOIN public.community_group_members gm_target
      ON gm_target.group_id = gm_viewer.group_id
    WHERE gm_viewer.user_id = auth.uid()
      AND gm_target.user_id = profiles.id
  )
);

-- 2) Revoke EXECUTE from anon on SECURITY DEFINER functions in public schema.
-- Keep authenticated + service_role access.
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef = true
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%I(%s) FROM PUBLIC, anon;',
                   r.proname, r.args);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I(%s) TO authenticated, service_role;',
                   r.proname, r.args);
  END LOOP;
END $$;
