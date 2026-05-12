-- Remove function that contained a hardcoded admin password in plaintext
DROP FUNCTION IF EXISTS public.ensure_admin_seed();