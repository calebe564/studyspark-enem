
CREATE POLICY "Profiles basic info readable by authenticated"
ON public.profiles
FOR SELECT
TO authenticated
USING (true);
