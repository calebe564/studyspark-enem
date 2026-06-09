
-- 1. Lock down event_participants UPDATE (score manipulation)
DROP POLICY IF EXISTS "users update own participation" ON public.event_participants;

-- 2. Lock down event_missions UPDATE (status/progress/xp_reward manipulation)
DROP POLICY IF EXISTS "users update own missions" ON public.event_missions;

-- 3. Lock down xp_events INSERT (XP self-grants)
DROP POLICY IF EXISTS "users insert own xp events" ON public.xp_events;

-- 4. referral_codes: drop public exposure, keep owner-only ALL policy
DROP POLICY IF EXISTS "anyone can read codes for invite landing" ON public.referral_codes;

-- 5. referral_stats: drop public exposure, allow owner read
DROP POLICY IF EXISTS "ranking is public" ON public.referral_stats;
CREATE POLICY "users read own referral stats"
  ON public.referral_stats
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 6. Revoke EXECUTE from anon on SECURITY DEFINER public functions.
--    Trigger helpers don't need direct invocation; referral RPCs are called via service_role.
REVOKE EXECUTE ON FUNCTION public.add_group_owner_as_member() FROM anon;
REVOKE EXECUTE ON FUNCTION public.auto_create_referral_code() FROM anon;
REVOKE EXECUTE ON FUNCTION public.convert_referral(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.ensure_referral_code(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_group_member(uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.notify_on_level_up() FROM anon;
REVOKE EXECUTE ON FUNCTION public.register_referral(text, uuid, text, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.sync_group_member_count() FROM anon;
REVOKE EXECUTE ON FUNCTION public.sync_group_post_count() FROM anon;
REVOKE EXECUTE ON FUNCTION public.sync_post_comment_count() FROM anon;
REVOKE EXECUTE ON FUNCTION public.sync_post_score() FROM anon;

-- 7. webauthn_challenges: deny direct client access (only service_role writes)
CREATE POLICY "no direct client access"
  ON public.webauthn_challenges
  FOR ALL
  TO authenticated, anon
  USING (false)
  WITH CHECK (false);

-- 8. Widen xp_events source CHECK so all real sources are accepted
ALTER TABLE public.xp_events DROP CONSTRAINT IF EXISTS xp_events_source_check;
ALTER TABLE public.xp_events ADD CONSTRAINT xp_events_source_check
  CHECK (source = ANY (ARRAY[
    'mission','streak','simulado','challenge','study','cronograma',
    'community_post','community_comment','referral','offline'
  ]));
