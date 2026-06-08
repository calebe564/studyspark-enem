-- Revoke EXECUTE from anon on SECURITY DEFINER functions that are not meant
-- to be invoked by unauthenticated visitors. RLS helper functions are still
-- usable by RLS policies because policy evaluation runs with the table
-- owner's privileges, not the connection role's.
REVOKE EXECUTE ON FUNCTION public.add_class_owner_as_teacher() FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.apply_xp_event() FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.auto_enroll_user_in_plan_classes(uuid, text) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.can_access_lesson(uuid, uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.generate_class_invite_code() FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_primary_role(uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_any_role(uuid, app_role[]) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_class_member(uuid, uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_class_teacher(uuid, uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_lesson_owner(uuid, uuid) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.purge_old_premium_access_logs(integer) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_class_invite_code() FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.sync_teacher_role() FROM anon, PUBLIC;

-- Make sure authenticated + service_role keep access to the helpers the app
-- and middleware code calls explicitly.
GRANT EXECUTE ON FUNCTION public.has_any_role(uuid, app_role[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_primary_role(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_access_lesson(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_class_member(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_class_teacher(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_lesson_owner(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.generate_class_invite_code() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.purge_old_premium_access_logs(integer) TO service_role;