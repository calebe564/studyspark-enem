
-- 1) event_missions: remover INSERT/DELETE de usuários (somente servidor gerencia)
DROP POLICY IF EXISTS "users insert own missions" ON public.event_missions;
DROP POLICY IF EXISTS "users delete own missions" ON public.event_missions;

-- 2) referrals: restringir SELECT ao convidado; referrer lê via server fn (admin) com colunas filtradas
DROP POLICY IF EXISTS "user sees own referrals (as referrer)" ON public.referrals;

CREATE POLICY "invited user reads own referral"
ON public.referrals
FOR SELECT
TO authenticated
USING (invited_user_id = auth.uid());
