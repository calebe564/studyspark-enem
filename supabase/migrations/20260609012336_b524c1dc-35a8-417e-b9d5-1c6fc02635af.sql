create table if not exists public.webauthn_credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  credential_id text not null unique,
  public_key text not null,
  counter bigint not null default 0,
  transports text[],
  device_label text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create index if not exists webauthn_credentials_user_id_idx on public.webauthn_credentials(user_id);
grant select, insert, update, delete on public.webauthn_credentials to authenticated;
grant all on public.webauthn_credentials to service_role;
alter table public.webauthn_credentials enable row level security;
create policy "users read own passkeys" on public.webauthn_credentials for select to authenticated using (user_id = auth.uid());
create policy "users delete own passkeys" on public.webauthn_credentials for delete to authenticated using (user_id = auth.uid());

create table if not exists public.webauthn_challenges (
  id uuid primary key default gen_random_uuid(),
  challenge text not null unique,
  user_id uuid references auth.users(id) on delete cascade,
  email text,
  kind text not null check (kind in ('registration','authentication')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '5 minutes')
);
create index if not exists webauthn_challenges_challenge_idx on public.webauthn_challenges(challenge);
create index if not exists webauthn_challenges_expires_idx on public.webauthn_challenges(expires_at);
grant all on public.webauthn_challenges to service_role;
alter table public.webauthn_challenges enable row level security;