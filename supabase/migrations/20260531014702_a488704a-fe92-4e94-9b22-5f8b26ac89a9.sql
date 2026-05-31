
-- 2) Migrar todos os 'user' existentes para 'student' (mantendo papéis específicos)
INSERT INTO public.user_roles (user_id, role)
SELECT DISTINCT user_id, 'student'::public.app_role
FROM public.user_roles
WHERE role = 'user'
ON CONFLICT (user_id, role) DO NOTHING;

DELETE FROM public.user_roles WHERE role = 'user';

-- 3) Atualizar trigger de novos cadastros para usar 'student' por padrão
CREATE OR REPLACE FUNCTION public.auto_grant_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
begin
  insert into public.user_roles (user_id, role)
  values (new.id, 'student')
  on conflict (user_id, role) do nothing;
  return new;
end;
$function$;

-- 4) Função para verificar múltiplos papéis (auth-only)
CREATE OR REPLACE FUNCTION public.has_any_role(_user_id uuid, _roles public.app_role[])
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = ANY(_roles)
  );
$function$;

REVOKE EXECUTE ON FUNCTION public.has_any_role(uuid, public.app_role[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_any_role(uuid, public.app_role[]) TO authenticated, service_role;

-- 5) Função para obter o papel principal (hierarquia: super_admin > admin > teacher > student)
CREATE OR REPLACE FUNCTION public.get_primary_role(_user_id uuid)
RETURNS public.app_role
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT role FROM public.user_roles
  WHERE user_id = _user_id
  ORDER BY CASE role
    WHEN 'super_admin' THEN 1
    WHEN 'admin' THEN 2
    WHEN 'moderator' THEN 3
    WHEN 'teacher' THEN 4
    WHEN 'student' THEN 5
    ELSE 99
  END
  LIMIT 1;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_primary_role(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_primary_role(uuid) TO authenticated, service_role;

-- 6) Tabela de logs de acesso a áreas com permissões restritas
CREATE TABLE IF NOT EXISTS public.role_access_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  required_roles text[] NOT NULL,
  user_roles text[] NOT NULL DEFAULT '{}',
  resource text NOT NULL,
  outcome text NOT NULL,
  reason text,
  ip_address text,
  user_agent text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_role_access_logs_user_id ON public.role_access_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_role_access_logs_outcome ON public.role_access_logs(outcome);
CREATE INDEX IF NOT EXISTS idx_role_access_logs_created_at ON public.role_access_logs(created_at DESC);

GRANT SELECT ON public.role_access_logs TO authenticated;
GRANT ALL ON public.role_access_logs TO service_role;

ALTER TABLE public.role_access_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read role access logs"
ON public.role_access_logs
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Service role manages role access logs"
ON public.role_access_logs
FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');
