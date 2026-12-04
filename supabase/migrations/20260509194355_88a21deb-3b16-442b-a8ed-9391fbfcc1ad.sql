-- ATENCAO: a senha do admin fundador NAO fica mais neste arquivo.
-- A senha anterior estava em texto claro no repositorio (PUBLICO) e deve ser
-- considerada comprometida: troque-a no painel Supabase Auth e, se possivel,
-- reescreva o historico Git. O seed abaixo gera uma senha aleatoria
-- desconhecida; o acesso deve ser configurado pelo painel.
create or replace function public.ensure_admin_seed()
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_email text := 'calebesouzamartins45@gmail.com';
  v_password text := '__ROTACIONAR__' || gen_random_uuid()::text;
  v_user_id uuid;
begin
  select id into v_user_id from auth.users where email = v_email limit 1;

  if v_user_id is null then
    v_user_id := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email,
      encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_user_id, 'authenticated', 'authenticated', v_email,
      extensions.crypt(v_password, extensions.gen_salt('bf')), now(),
      jsonb_build_object('provider','email','providers',jsonb_build_array('email')),
      jsonb_build_object('display_name','Administrador'),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_user_id, v_user_id::text,
      jsonb_build_object('sub', v_user_id::text, 'email', v_email, 'email_verified', true),
      'email', now(), now(), now()
    );
  else
    update auth.users
      set encrypted_password = extensions.crypt(v_password, extensions.gen_salt('bf')),
          email_confirmed_at = coalesce(email_confirmed_at, now()),
          updated_at = now(),
          banned_until = null
      where id = v_user_id;
  end if;

  insert into public.profiles (id, display_name)
  values (v_user_id, 'Administrador')
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (v_user_id, 'admin')
  on conflict (user_id, role) do nothing;

  insert into public.subscriptions (user_id, status, plan, current_period_end)
  values (v_user_id, 'active', 'admin', now() + interval '100 years')
  on conflict (user_id) do update set
    status = 'active',
    plan = 'admin',
    current_period_end = excluded.current_period_end,
    updated_at = now();
end;
$$;

select public.ensure_admin_seed();