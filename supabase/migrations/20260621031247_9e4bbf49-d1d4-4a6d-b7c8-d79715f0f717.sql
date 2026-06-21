
-- 1. Restrict teacher_applications admin SELECT to super_admin only (bank info / PII protection)
DROP POLICY IF EXISTS "Admins can read all applications" ON public.teacher_applications;
CREATE POLICY "Super admins can read all applications"
ON public.teacher_applications
FOR SELECT
TO authenticated
USING (public.is_super_admin(auth.uid()));

-- Also tighten UPDATE to super_admin (approval/rejection is a super_admin action per project rule)
DROP POLICY IF EXISTS "Admins can update applications" ON public.teacher_applications;
CREATE POLICY "Super admins can update applications"
ON public.teacher_applications
FOR UPDATE
TO authenticated
USING (public.is_super_admin(auth.uid()))
WITH CHECK (public.is_super_admin(auth.uid()));

-- 2. Restrict teacher-applications storage bucket admin reads to super_admin
DROP POLICY IF EXISTS "Admins read teacher application files" ON storage.objects;
CREATE POLICY "Super admins read teacher application files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'teacher-applications'
  AND public.is_super_admin(auth.uid())
);

-- 3. community_group_members: prevent enumeration of private group membership
DROP POLICY IF EXISTS "members read auth" ON public.community_group_members;
CREATE POLICY "members read own or same group"
ON public.community_group_members
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR public.is_group_member(auth.uid(), group_id)
);

-- 4. Revoke anonymous EXECUTE on SECURITY DEFINER permission functions
REVOKE EXECUTE ON FUNCTION public.has_permission(uuid, text) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.list_user_permissions(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_permission(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.list_user_permissions(uuid) TO authenticated, service_role;
