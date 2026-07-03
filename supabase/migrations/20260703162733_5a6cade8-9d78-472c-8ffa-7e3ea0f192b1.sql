-- Associa cargos executivos (CEO/CMO como aliases de super_admin/admin)
-- APENAS se o usuário já existir em auth.users. Caso contrário, ignora.
DO $$
DECLARE
  ceo_uid uuid;
  cmo_uid uuid;
BEGIN
  SELECT id INTO ceo_uid FROM auth.users
    WHERE lower(email) = lower('calebemartinssouza45@gmail.com') LIMIT 1;
  SELECT id INTO cmo_uid FROM auth.users
    WHERE lower(email) = lower('Johnvictorssf1512@gmail.com') LIMIT 1;

  IF ceo_uid IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (ceo_uid, 'super_admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  IF cmo_uid IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (cmo_uid, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
END $$;

-- Trigger para atribuir automaticamente o cargo executivo no primeiro
-- login/cadastro, caso o usuário ainda não exista no momento desta migração.
CREATE OR REPLACE FUNCTION public.assign_executive_role_on_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF lower(NEW.email) = lower('calebemartinssouza45@gmail.com') THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'super_admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSIF lower(NEW.email) = lower('Johnvictorssf1512@gmail.com') THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS on_auth_user_created_executive ON auth.users;
CREATE TRIGGER on_auth_user_created_executive
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.assign_executive_role_on_signup();