
REVOKE EXECUTE ON FUNCTION public.add_group_owner_as_member() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.auto_create_referral_code() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.convert_referral(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.ensure_referral_code(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_group_member(uuid, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.notify_on_level_up() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.register_referral(text, uuid, text, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.sync_group_member_count() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.sync_group_post_count() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.sync_post_comment_count() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.sync_post_score() FROM PUBLIC;
-- Keep authenticated EXECUTE on is_group_member and ensure_referral_code; the rest are trigger helpers or service_role RPCs.
GRANT EXECUTE ON FUNCTION public.is_group_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_referral_code(uuid) TO authenticated;
