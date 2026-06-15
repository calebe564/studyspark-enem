
-- 1) Prevent privilege escalation: only super_admin can insert a super_admin role row.
DROP POLICY IF EXISTS "Only super_admin can grant super_admin" ON public.user_roles;
CREATE POLICY "Only super_admin can grant super_admin"
ON public.user_roles
AS RESTRICTIVE
FOR INSERT
TO authenticated
WITH CHECK (
  role <> 'super_admin'::app_role
  OR public.is_super_admin(auth.uid())
);

-- 2) Allow super_admins to delete teacher applications (e.g. LGPD/GDPR erasure).
DROP POLICY IF EXISTS "Super admins can delete teacher applications" ON public.teacher_applications;
CREATE POLICY "Super admins can delete teacher applications"
ON public.teacher_applications
FOR DELETE
TO authenticated
USING (public.is_super_admin(auth.uid()));
