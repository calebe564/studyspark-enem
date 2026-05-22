
create table if not exists public.premium_access_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  resource text not null,
  outcome text not null check (outcome in ('allowed','denied')),
  reason text,
  is_admin boolean not null default false,
  has_active_subscription boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists premium_access_logs_user_id_idx on public.premium_access_logs(user_id);
create index if not exists premium_access_logs_created_at_idx on public.premium_access_logs(created_at desc);
create index if not exists premium_access_logs_outcome_idx on public.premium_access_logs(outcome);

alter table public.premium_access_logs enable row level security;

create policy "Admins can read premium access logs"
  on public.premium_access_logs for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create policy "Service role manages premium access logs"
  on public.premium_access_logs for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');
