
create or replace function public.mark_old_attempts()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.diagnostic_attempts set is_latest = false
    where user_id = new.user_id and id <> new.id and is_latest = true;
  return new;
end;
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql security definer set search_path = public as $$
begin new.updated_at = now(); return new; end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.mark_old_attempts() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
