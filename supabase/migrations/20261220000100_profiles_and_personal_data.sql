-- =============================================================================
-- Spark & Grow · Migration 0001 · Profiles & personal data
-- Every table has Row Level Security: users can only touch their own rows.
-- (Couple sharing + partner access grants are added in migration 0002.)
-- =============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text not null default 'Friend' check (char_length(display_name) between 1 and 60),
  avatar_emoji  text not null default '🌟' check (char_length(avatar_emoji) <= 16),
  timezone      text not null default 'UTC',
  theme         text not null default 'system' check (theme in ('light', 'dark', 'system')),
  onboarded_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists "profiles: insert own" on public.profiles;
create policy "profiles: insert own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Auto-create profile + stats + settings when someone signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, timezone)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      'Friend'
    ),
    coalesce(nullif(new.raw_user_meta_data ->> 'timezone', ''), 'UTC')
  )
  on conflict (id) do nothing;

  insert into public.user_stats (user_id) values (new.id) on conflict (user_id) do nothing;
  insert into public.user_settings (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Personal planner data
-- ---------------------------------------------------------------------------
create table if not exists public.activities (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 200),
  date        date not null,
  start_time  time not null,
  end_time    time not null,
  category    text not null check (category in ('health','career','learning','personal','creative','finance')),
  completed   boolean not null default false,
  notes       text check (char_length(notes) <= 2000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists idx_activities_owner_date on public.activities (owner_id, date);

create table if not exists public.tasks (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 200),
  scope         text not null check (scope in ('daily','weekly')),
  due_date      date not null,
  due_time      time,
  priority      text not null check (priority in ('low','medium','high')),
  category      text not null check (category in ('health','career','learning','personal','creative','finance')),
  completed     boolean not null default false,
  completed_at  timestamptz,
  xp_reward     integer not null default 25 check (xp_reward between 0 and 500),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists idx_tasks_owner_due on public.tasks (owner_id, due_date);
create index if not exists idx_tasks_open_due on public.tasks (due_date, due_time) where completed = false;

create table if not exists public.goals (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 200),
  description   text check (char_length(description) <= 2000),
  category      text not null check (category in ('health','career','learning','personal','creative','finance')),
  timeframe     text not null check (timeframe in ('short-term','long-term')),
  target_date   date not null,
  completed     boolean not null default false,
  completed_at  timestamptz,
  xp_reward     integer not null default 100 check (xp_reward between 0 and 1000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists idx_goals_owner on public.goals (owner_id, completed, target_date);

-- Normalised milestones (fixes the JSONB flaw from the old draft)
create table if not exists public.goal_milestones (
  id          uuid primary key default gen_random_uuid(),
  goal_id     uuid not null references public.goals (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 200),
  completed   boolean not null default false,
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists idx_goal_milestones_goal on public.goal_milestones (goal_id, position);

create table if not exists public.achievements (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title          text not null check (char_length(title) between 1 and 200),
  description    text not null default '' check (char_length(description) <= 2000),
  size           text not null check (size in ('small','big','badge')),
  category       text not null check (category in ('health','career','learning','personal','creative','finance')),
  icon           text not null default '🏆',
  is_auto_badge  boolean not null default false,
  badge_key      text,
  unlocked_at    timestamptz not null default now(),
  created_at     timestamptz not null default now()
);
create index if not exists idx_achievements_owner on public.achievements (owner_id, unlocked_at desc);
-- Each auto-badge can only be earned once per person
create unique index if not exists uq_achievements_badge on public.achievements (owner_id, badge_key)
  where badge_key is not null;

create table if not exists public.user_stats (
  user_id                     uuid primary key references public.profiles (id) on delete cascade,
  xp                          integer not null default 0 check (xp >= 0),
  level                       integer not null default 1 check (level >= 1),
  streak                      integer not null default 0 check (streak >= 0),
  last_active_date            date,
  total_tasks_completed       integer not null default 0 check (total_tasks_completed >= 0),
  total_goals_completed       integer not null default 0 check (total_goals_completed >= 0),
  total_activities_completed  integer not null default 0 check (total_activities_completed >= 0),
  updated_at                  timestamptz not null default now()
);

create table if not exists public.user_settings (
  user_id                uuid primary key references public.profiles (id) on delete cascade,
  sound_enabled          boolean not null default true,
  notifications_enabled  boolean not null default false,
  daily_nudge_time       time not null default '19:00',
  show_faith_features    boolean not null default true,
  local_data_imported_at timestamptz,
  updated_at             timestamptz not null default now()
);

-- Now that user_stats/user_settings exist, attach the signup trigger
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- updated_at triggers
do $$
declare t text;
begin
  foreach t in array array['activities','tasks','goals','user_stats','user_settings'] loop
    execute format('drop trigger if exists trg_%1$s_updated_at on public.%1$s', t);
    execute format(
      'create trigger trg_%1$s_updated_at before update on public.%1$s for each row execute function public.set_updated_at()',
      t
    );
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Row Level Security: owner-only access
-- ---------------------------------------------------------------------------
alter table public.activities      enable row level security;
alter table public.tasks           enable row level security;
alter table public.goals           enable row level security;
alter table public.goal_milestones enable row level security;
alter table public.achievements    enable row level security;
alter table public.user_stats      enable row level security;
alter table public.user_settings   enable row level security;

do $$
declare t text;
begin
  foreach t in array array['activities','tasks','goals','achievements'] loop
    execute format('drop policy if exists "%1$s: owner all" on public.%1$s', t);
    execute format(
      'create policy "%1$s: owner all" on public.%1$s for all to authenticated
         using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id)',
      t
    );
  end loop;

  foreach t in array array['user_stats','user_settings'] loop
    execute format('drop policy if exists "%1$s: owner all" on public.%1$s', t);
    execute format(
      'create policy "%1$s: owner all" on public.%1$s for all to authenticated
         using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t
    );
  end loop;
end $$;

drop policy if exists "goal_milestones: via goal owner" on public.goal_milestones;
create policy "goal_milestones: via goal owner" on public.goal_milestones
  for all to authenticated
  using (exists (select 1 from public.goals g where g.id = goal_id and g.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.goals g where g.id = goal_id and g.owner_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- Account deletion (user deletes themselves; cascades to all their data)
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
