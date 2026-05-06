
-- Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create policy "Profiles are viewable by owner" on public.profiles for select using (auth.uid() = id);
create policy "Profiles insertable by owner" on public.profiles for insert with check (auth.uid() = id);
create policy "Profiles updatable by owner" on public.profiles for update using (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Diagnostic attempts
create table public.diagnostic_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  answers jsonb not null,
  plan jsonb not null,
  current_score int not null,
  target_score int not null,
  level text not null,
  xp int not null default 0,
  user_level int not null default 1,
  is_latest boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.diagnostic_attempts enable row level security;

create policy "Attempts viewable by owner" on public.diagnostic_attempts for select using (auth.uid() = user_id);
create policy "Attempts insertable by owner" on public.diagnostic_attempts for insert with check (auth.uid() = user_id);
create policy "Attempts updatable by owner" on public.diagnostic_attempts for update using (auth.uid() = user_id);

create index on public.diagnostic_attempts(user_id, created_at desc);

-- When a new attempt is inserted, mark previous as not latest
create or replace function public.mark_old_attempts()
returns trigger language plpgsql as $$
begin
  update public.diagnostic_attempts set is_latest = false
    where user_id = new.user_id and id <> new.id and is_latest = true;
  return new;
end;
$$;

create trigger on_attempt_insert
  after insert on public.diagnostic_attempts
  for each row execute function public.mark_old_attempts();

-- Updated_at trigger
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger attempts_touch before update on public.diagnostic_attempts for each row execute function public.touch_updated_at();
