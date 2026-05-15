create table if not exists public.stripe_webhook_events (
  id uuid primary key default gen_random_uuid(),
  event_id text not null unique,
  type text not null,
  environment text not null check (environment in ('sandbox','live')),
  status text not null default 'received' check (status in ('received','processed','failed','skipped')),
  error_message text,
  payload jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_stripe_webhook_events_type_env
  on public.stripe_webhook_events(type, environment, created_at desc);

create index if not exists idx_stripe_webhook_events_status
  on public.stripe_webhook_events(status, created_at desc);

alter table public.stripe_webhook_events enable row level security;

create policy "Service role manages webhook events"
  on public.stripe_webhook_events
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

create trigger trg_stripe_webhook_events_touch
  before update on public.stripe_webhook_events
  for each row execute function public.touch_updated_at();