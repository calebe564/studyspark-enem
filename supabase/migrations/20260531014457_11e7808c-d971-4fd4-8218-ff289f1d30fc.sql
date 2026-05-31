-- =====================================================
-- 1) Limpeza completa de dados (ordem segura)
-- =====================================================
TRUNCATE TABLE
  public.premium_access_alerts,
  public.premium_access_logs,
  public.funnel_events,
  public.admin_access_logs,
  public.stripe_webhook_events,
  public.diagnostic_attempts,
  public.subscriptions,
  public.user_roles,
  public.profiles
RESTART IDENTITY CASCADE;

-- Limpeza de auth (cascateia sessões, identities, refresh tokens, mfa, etc.)
DELETE FROM auth.users;

-- =====================================================
-- 2) Criar o Super Admin
-- =====================================================
DO $$
DECLARE
  v_user_id uuid := gen_random_uuid();
  v_email   text := 'calebemartinssouza45@gmail.com';
  v_pass    text := 'caansa246';
BEGIN
  -- auth.users
  INSERT INTO auth.users (
    instance_id, id, aud, role, email,
    encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    crypt(v_pass, gen_salt('bf')),
    now(),
    jsonb_build_object('provider','email','providers', jsonb_build_array('email')),
    jsonb_build_object('display_name','Super Admin','role','super_admin'),
    now(), now(),
    '', '', '', ''
  );

  -- auth.identities (necessário p/ login email/senha)
  INSERT INTO auth.identities (
    id, user_id, identity_data, provider, provider_id,
    last_sign_in_at, created_at, updated_at
  ) VALUES (
    gen_random_uuid(),
    v_user_id,
    jsonb_build_object('sub', v_user_id::text, 'email', v_email, 'email_verified', true),
    'email',
    v_user_id::text,
    now(), now(), now()
  );

  -- profile (handle_new_user pode já ter criado via trigger; garantimos)
  INSERT INTO public.profiles (id, display_name)
  VALUES (v_user_id, 'Super Admin')
  ON CONFLICT (id) DO UPDATE SET display_name = EXCLUDED.display_name;

  -- Papéis: super_admin + admin (compat. com has_role atual) + user
  DELETE FROM public.user_roles WHERE user_id = v_user_id;
  INSERT INTO public.user_roles (user_id, role) VALUES
    (v_user_id, 'super_admin'),
    (v_user_id, 'admin'),
    (v_user_id, 'user');

  -- Subscription ativa vitalícia para acesso total
  INSERT INTO public.subscriptions (user_id, status, plan, current_period_end, environment)
  VALUES (v_user_id, 'active', 'super_admin', now() + interval '100 years', 'sandbox')
  ON CONFLICT (user_id) DO UPDATE
    SET status = 'active', plan = 'super_admin',
        current_period_end = now() + interval '100 years';

  -- Log de auditoria
  INSERT INTO public.admin_access_logs (user_id, email, action, status, metadata)
  VALUES (
    v_user_id, v_email, 'platform_reset_and_super_admin_created', 'success',
    jsonb_build_object('reason','full_platform_reset','grants', jsonb_build_array('super_admin','admin','user'))
  );
END $$;

-- =====================================================
-- 3) Função auxiliar is_super_admin + proteção backend
-- =====================================================
CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = 'super_admin'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_super_admin(uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.is_super_admin(uuid) TO authenticated, service_role;

-- Política: super_admin nunca pode ser rebaixado por admins comuns.
-- (Admins já gerenciam roles via "Admins can manage roles"; adicionamos veto.)
DROP POLICY IF EXISTS "Protect super_admin role" ON public.user_roles;
CREATE POLICY "Protect super_admin role"
ON public.user_roles
AS RESTRICTIVE
FOR DELETE
TO authenticated
USING (
  role <> 'super_admin'
  OR public.is_super_admin(auth.uid())
);

DROP POLICY IF EXISTS "Protect super_admin updates" ON public.user_roles;
CREATE POLICY "Protect super_admin updates"
ON public.user_roles
AS RESTRICTIVE
FOR UPDATE
TO authenticated
USING (
  role <> 'super_admin'
  OR public.is_super_admin(auth.uid())
)
WITH CHECK (
  role <> 'super_admin'
  OR public.is_super_admin(auth.uid())
);