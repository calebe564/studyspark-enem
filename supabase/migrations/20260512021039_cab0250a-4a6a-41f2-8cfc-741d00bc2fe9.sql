-- Restrict admin_access_logs INSERT to admins only (prevent log poisoning)
DROP POLICY IF EXISTS "Authenticated can insert own logs" ON public.admin_access_logs;

CREATE POLICY "Only admins can insert logs"
ON public.admin_access_logs
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));