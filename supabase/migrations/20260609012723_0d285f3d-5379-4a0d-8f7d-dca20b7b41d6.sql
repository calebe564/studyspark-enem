create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  icon text,
  cta_label text,
  cta_to text,
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  read boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user_created_idx on public.notifications(user_id, created_at desc);
create index if not exists notifications_user_unread_idx on public.notifications(user_id) where read = false;

grant select, insert, update, delete on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;

create policy "users read own notifications" on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy "users update own notifications" on public.notifications
  for update to authenticated using (user_id = auth.uid());
create policy "users delete own notifications" on public.notifications
  for delete to authenticated using (user_id = auth.uid());

alter publication supabase_realtime add table public.notifications;
alter table public.notifications replica identity full;

-- Trigger: notify on level up
create or replace function public.notify_on_level_up()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  old_level int;
  new_level int;
begin
  if tg_op = 'UPDATE' and NEW.level > OLD.level then
    old_level := OLD.level;
    new_level := NEW.level;
    insert into public.notifications (user_id, type, title, body, icon, cta_label, cta_to, priority, metadata)
    values (
      NEW.user_id,
      'level_up',
      'Você subiu para o nível ' || new_level || '! ⭐',
      'Parabéns! Sua dedicação tá pagando. Continue assim e logo chega no próximo.',
      '⭐',
      'Ver perfil',
      '/perfil',
      'high',
      jsonb_build_object('from', old_level, 'to', new_level)
    );
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_notify_level_up on public.user_progress;
create trigger trg_notify_level_up
  after update on public.user_progress
  for each row execute function public.notify_on_level_up();