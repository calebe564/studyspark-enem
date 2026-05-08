-- 1. Enum de papéis
do $$ begin
  create type public.app_role as enum ('admin','moderator','user');
exception when duplicate_object then null; end $$;

-- 2. Tabela user_roles
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
alter table public.user_roles enable row level security;

-- 3. Função has_role (security definer, sem recursão)
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  );
$$;

-- 4. Políticas user_roles
drop policy if exists "Users can read own roles" on public.user_roles;
create policy "Users can read own roles" on public.user_roles
  for select using (auth.uid() = user_id);

drop policy if exists "Admins can read all roles" on public.user_roles;
create policy "Admins can read all roles" on public.user_roles
  for select using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins can manage roles" on public.user_roles;
create policy "Admins can manage roles" on public.user_roles
  for all using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- 5. Tabela de logs administrativos
create table if not exists public.admin_access_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text,
  action text not null,
  status text not null default 'success',
  ip_address text,
  user_agent text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_admin_logs_created_at on public.admin_access_logs (created_at desc);
create index if not exists idx_admin_logs_user on public.admin_access_logs (user_id);

alter table public.admin_access_logs enable row level security;

drop policy if exists "Admins can read logs" on public.admin_access_logs;
create policy "Admins can read logs" on public.admin_access_logs
  for select using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Authenticated can insert own logs" on public.admin_access_logs;
create policy "Authenticated can insert own logs" on public.admin_access_logs
  for insert with check (
    auth.uid() = user_id or public.has_role(auth.uid(), 'admin')
  );

-- 6. Política extra: admin lê todos os perfis
drop policy if exists "Admins can read all profiles" on public.profiles;
create policy "Admins can read all profiles" on public.profiles
  for select using (public.has_role(auth.uid(), 'admin'));

-- 7. Trigger: auto-promove o admin principal no signup
create or replace function public.auto_grant_admin()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.email = 'calebesouzamartins45@gmail.com' then
    insert into public.user_roles (user_id, role)
    values (new.id, 'admin')
    on conflict (user_id, role) do nothing;
  else
    insert into public.user_roles (user_id, role)
    values (new.id, 'user')
    on conflict (user_id, role) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_role on auth.users;
create trigger on_auth_user_created_role
  after insert on auth.users
  for each row execute function public.auto_grant_admin();

-- 8. Caso o admin já tenha cadastro, garante o papel imediatamente
insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role from auth.users
where email = 'calebesouzamartins45@gmail.com'
on conflict (user_id, role) do nothing;