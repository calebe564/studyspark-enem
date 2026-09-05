REVOKE EXECUTE ON FUNCTION public.get_my_school_ids(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_school_ids(uuid) TO authenticated, service_role;