-- Drop and recreate auto_grant_admin() without hardcoded email
-- Existing admin role assignments are preserved in public.user_roles.
CREATE OR REPLACE FUNCTION public.auto_grant_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
begin
  -- Default every new signup to the 'user' role only.
  -- Admin role MUST be granted manually via Lovable Cloud → Users.
  insert into public.user_roles (user_id, role)
  values (new.id, 'user')
  on conflict (user_id, role) do nothing;
  return new;
end;
$function$;