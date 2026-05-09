revoke execute on function public.ensure_admin_seed() from public, anon, authenticated;
grant execute on function public.ensure_admin_seed() to service_role;