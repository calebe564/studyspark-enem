-- 1. Add new staff roles to the app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'financial';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'marketing';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'support';

-- 2. Role/permissions matrix
CREATE TABLE IF NOT EXISTS public.role_permissions (
  role text NOT NULL,
  permission_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role, permission_key)
);

GRANT SELECT ON public.role_permissions TO authenticated;
GRANT ALL ON public.role_permissions TO service_role;

ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can read role permissions"
  ON public.role_permissions FOR SELECT TO authenticated USING (true);

CREATE POLICY "Super admins can manage role permissions"
  ON public.role_permissions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

-- 3. Seed default permissions matrix
INSERT INTO public.role_permissions (role, permission_key) VALUES
  -- Super admin: total access via wildcard
  ('super_admin', '*'),

  -- Admin: broad operations except destructive ones
  ('admin', 'dashboard.view'),
  ('admin', 'students.view'), ('admin', 'students.manage'),
  ('admin', 'teachers.view'), ('admin', 'teachers.approve'),
  ('admin', 'courses.view'), ('admin', 'courses.manage'),
  ('admin', 'financial.view'),
  ('admin', 'marketing.view'),
  ('admin', 'support.view'), ('admin', 'support.manage'),
  ('admin', 'reports.view'),
  ('admin', 'security.view'),
  ('admin', 'settings.view'),

  -- Financeiro
  ('financial', 'dashboard.view'),
  ('financial', 'financial.view'), ('financial', 'financial.manage'),
  ('financial', 'reports.view'),

  -- Marketing
  ('marketing', 'dashboard.view'),
  ('marketing', 'marketing.view'), ('marketing', 'marketing.manage'),
  ('marketing', 'reports.view'),

  -- Suporte
  ('support', 'dashboard.view'),
  ('support', 'students.view'),
  ('support', 'support.view'), ('support', 'support.manage'),

  -- Professor
  ('teacher', 'classes.view'), ('teacher', 'classes.manage'),
  ('teacher', 'lessons.view'), ('teacher', 'lessons.manage'),
  ('teacher', 'students.view')
ON CONFLICT DO NOTHING;

-- 4. Helper: does the user have a given permission key?
CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.role_permissions rp ON rp.role = ur.role::text
    WHERE ur.user_id = _user_id
      AND (rp.permission_key = _key OR rp.permission_key = '*')
  );
$$;

-- 5. Helper: list all permission keys for a user (used by the client)
CREATE OR REPLACE FUNCTION public.list_user_permissions(_user_id uuid)
RETURNS TABLE(permission_key text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT rp.permission_key
  FROM public.user_roles ur
  JOIN public.role_permissions rp ON rp.role = ur.role::text
  WHERE ur.user_id = _user_id;
$$;
