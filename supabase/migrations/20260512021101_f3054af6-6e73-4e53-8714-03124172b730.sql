-- Remove execute access on internal admin seed function from public API roles
REVOKE EXECUTE ON FUNCTION public.ensure_admin_seed() FROM PUBLIC, anon, authenticated;