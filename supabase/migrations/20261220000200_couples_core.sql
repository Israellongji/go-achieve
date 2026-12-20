-- =============================================================================
-- Spark & Grow · Migration 0002 · Couples Core
-- Adds couples, invites, per-section read-only access grants, shared couple
-- tasks/goals/achievements, cheers, RLS policies, RPCs, and Realtime.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Private schema for RLS helper functions (not exposed by PostgREST)
-- ---------------------------------------------------------------------------
create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.couples (
  id                uuid primary key default gen_random_uuid(),
  name              text check (name is null or char_length(name) <= 80),
  anniversary_date  date,
  streak            integer not null default 1 check (streak >= 0),
  last_active_date  date default current_date,
  created_by        uuid references public.profiles (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

drop trigger if exists trg_couples_updated_at on public.couples;
create trigger trg_couples_updated_at before update on public.couples
  for each row execute function public.set_updated_at();

create table if not exists public.couple_members (
  couple_id   uuid not null references public.couples (id) on delete cascade,
  user_id     uuid not null unique references public.profiles (id) on delete cascade,
  role        text not null default 'member' check (role in ('creator', 'member')),
  joined_at   timestamptz not null default now(),
  primary key (couple_id, user_id)
);
create index if not exists idx_couple_members_couple_id on public.couple_members (couple_id);

create table if not exists public.couple_invites (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  inviter_id   uuid not null references public.profiles (id) on delete cascade,
  couple_id    uuid references public.couples (id) on delete cascade,
  expires_at   timestamptz not null default (now() + interval '7 days'),
  accepted_at  timestamptz,
  accepted_by  uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index if not exists idx_couple_invites_inviter on public.couple_invites (inviter_id);
create index if not exists idx_couple_invites_couple on public.couple_invites (couple_id) where couple_id is not null;

create table if not exists public.access_grants (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references public.couples (id) on delete cascade,
  granter_id  uuid not null references public.profiles (id) on delete cascade,
  grantee_id  uuid not null references public.profiles (id) on delete cascade,
  section     text not null check (section in ('activities', 'tasks', 'goals', 'achievements')),
  enabled     boolean not null default false,
  updated_at  timestamptz not null default now(),
  unique (granter_id, grantee_id, section)
);
create index if not exists idx_access_grants_couple on public.access_grants (couple_id);
create index if not exists idx_access_grants_grantee on public.access_grants (grantee_id, section) where enabled = true;

drop trigger if exists trg_access_grants_updated_at on public.access_grants;
create trigger trg_access_grants_updated_at before update on public.access_grants
  for each row execute function public.set_updated_at();

create table if not exists public.cheers (
  id           uuid primary key default gen_random_uuid(),
  couple_id    uuid not null references public.couples (id) on delete cascade,
  sender_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target_type  text not null check (target_type in ('achievement', 'goal', 'task', 'activity')),
  target_id    uuid not null,
  emoji        text not null default '🎉' check (char_length(emoji) <= 16),
  message      text check (message is null or char_length(message) <= 160),
  created_at   timestamptz not null default now(),
  unique (sender_id, target_type, target_id)
);
create index if not exists idx_cheers_target on public.cheers (couple_id, target_type, target_id);

-- ---------------------------------------------------------------------------
-- Private RLS helper functions (avoid infinite recursion on couple_members)
-- ---------------------------------------------------------------------------
create or replace function private.my_couple_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select cm.couple_id
  from public.couple_members cm
  where cm.user_id = (select auth.uid())
  limit 1;
$$;

create or replace function private.my_partner_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select cm_partner.user_id
  from public.couple_members cm_me
  join public.couple_members cm_partner
    on cm_partner.couple_id = cm_me.couple_id
   and cm_partner.user_id <> cm_me.user_id
  where cm_me.user_id = (select auth.uid())
  limit 1;
$$;

create or replace function private.has_partner_grant(p_owner_id uuid, p_section text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.access_grants ag
    where ag.granter_id = p_owner_id
      and ag.grantee_id = (select auth.uid())
      and ag.couple_id = private.my_couple_id()
      and ag.section = p_section
      and ag.enabled = true
  );
$$;

revoke all on function private.my_couple_id() from public, anon;
revoke all on function private.my_partner_id() from public, anon;
revoke all on function private.has_partner_grant(uuid, text) from public, anon;
grant execute on function private.my_couple_id() to authenticated;
grant execute on function private.my_partner_id() to authenticated;
grant execute on function private.has_partner_grant(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Add shared couple_id column to tasks, goals, achievements
-- ---------------------------------------------------------------------------
alter table public.tasks
  add column if not exists couple_id uuid references public.couples (id) on delete cascade;

alter table public.goals
  add column if not exists couple_id uuid references public.couples (id) on delete cascade;

alter table public.achievements
  add column if not exists couple_id uuid references public.couples (id) on delete cascade;

create index if not exists idx_tasks_couple on public.tasks (couple_id, due_date) where couple_id is not null;
create index if not exists idx_goals_couple on public.goals (couple_id, completed, target_date) where couple_id is not null;
create index if not exists idx_achievements_couple on public.achievements (couple_id, unlocked_at desc) where couple_id is not null;

drop index if exists public.uq_achievements_badge;
create unique index if not exists uq_achievements_badge on public.achievements (owner_id, badge_key)
  where couple_id is null and badge_key is not null;

create unique index if not exists uq_couple_achievements_badge on public.achievements (couple_id, badge_key)
  where couple_id is not null and badge_key is not null;

-- ---------------------------------------------------------------------------
-- Enable Row Level Security & policies
-- ---------------------------------------------------------------------------
alter table public.couples        enable row level security;
alter table public.couple_members enable row level security;
alter table public.couple_invites enable row level security;
alter table public.access_grants  enable row level security;
alter table public.cheers         enable row level security;

-- profiles: partner read
drop policy if exists "profiles: read partner" on public.profiles;
create policy "profiles: read partner" on public.profiles
  for select to authenticated
  using (id = private.my_partner_id());

-- user_stats: partner read
drop policy if exists "user_stats: read partner" on public.user_stats;
create policy "user_stats: read partner" on public.user_stats
  for select to authenticated
  using (user_id = private.my_partner_id());

-- couples
drop policy if exists "couples: member select" on public.couples;
create policy "couples: member select" on public.couples
  for select to authenticated
  using (id = private.my_couple_id());

drop policy if exists "couples: member update" on public.couples;
create policy "couples: member update" on public.couples
  for update to authenticated
  using (id = private.my_couple_id())
  with check (id = private.my_couple_id());

-- couple_members (read-only directly; managed by RPCs)
drop policy if exists "couple_members: member select" on public.couple_members;
create policy "couple_members: member select" on public.couple_members
  for select to authenticated
  using (couple_id = private.my_couple_id());

-- couple_invites (inviter can view/cancel their own; creation/accept via RPCs)
drop policy if exists "couple_invites: inviter select" on public.couple_invites;
create policy "couple_invites: inviter select" on public.couple_invites
  for select to authenticated
  using (inviter_id = (select auth.uid()));

drop policy if exists "couple_invites: inviter delete" on public.couple_invites;
create policy "couple_invites: inviter delete" on public.couple_invites
  for delete to authenticated
  using (inviter_id = (select auth.uid()));

-- access_grants
drop policy if exists "access_grants: member select" on public.access_grants;
create policy "access_grants: member select" on public.access_grants
  for select to authenticated
  using ((select auth.uid()) = granter_id or (select auth.uid()) = grantee_id);

drop policy if exists "access_grants: granter insert" on public.access_grants;
create policy "access_grants: granter insert" on public.access_grants
  for insert to authenticated
  with check (
    (select auth.uid()) = granter_id
    and couple_id = private.my_couple_id()
    and grantee_id = private.my_partner_id()
  );

drop policy if exists "access_grants: granter update" on public.access_grants;
create policy "access_grants: granter update" on public.access_grants
  for update to authenticated
  using (
    (select auth.uid()) = granter_id
    and couple_id = private.my_couple_id()
    and grantee_id = private.my_partner_id()
  )
  with check (
    (select auth.uid()) = granter_id
    and couple_id = private.my_couple_id()
    and grantee_id = private.my_partner_id()
  );

drop policy if exists "access_grants: granter delete" on public.access_grants;
create policy "access_grants: granter delete" on public.access_grants
  for delete to authenticated
  using (
    (select auth.uid()) = granter_id
    and couple_id = private.my_couple_id()
    and grantee_id = private.my_partner_id()
  );

-- activities: owner all (from 0001) + partner read-only if granted
drop policy if exists "activities: partner read" on public.activities;
create policy "activities: partner read" on public.activities
  for select to authenticated
  using (private.has_partner_grant(owner_id, 'activities'));

-- tasks: owner personal, couple shared read/write, partner read-only if granted
drop policy if exists "tasks: owner all" on public.tasks;
drop policy if exists "tasks: select" on public.tasks;
drop policy if exists "tasks: insert" on public.tasks;
drop policy if exists "tasks: update" on public.tasks;
drop policy if exists "tasks: delete" on public.tasks;

create policy "tasks: select" on public.tasks
  for select to authenticated
  using (
    owner_id = (select auth.uid())
    or (couple_id is not null and couple_id = private.my_couple_id())
    or (couple_id is null and private.has_partner_grant(owner_id, 'tasks'))
  );

create policy "tasks: insert" on public.tasks
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (couple_id is null or couple_id = private.my_couple_id())
  );

create policy "tasks: update" on public.tasks
  for update to authenticated
  using (
    (couple_id is null and owner_id = (select auth.uid()))
    or (couple_id is not null and couple_id = private.my_couple_id())
  )
  with check (
    (couple_id is null and owner_id = (select auth.uid()))
    or (couple_id is not null and couple_id = private.my_couple_id())
  );

create policy "tasks: delete" on public.tasks
  for delete to authenticated
  using (
    (couple_id is null and owner_id = (select auth.uid()))
    or (couple_id is not null and couple_id = private.my_couple_id())
  );

-- goals
drop policy if exists "goals: owner all" on public.goals;
drop policy if exists "goals: select" on public.goals;
drop policy if exists "goals: insert" on public.goals;
drop policy if exists "goals: update" on public.goals;
drop policy if exists "goals: delete" on public.goals;

create policy "goals: select" on public.goals
  for select to authenticated
  using (
    owner_id = (select auth.uid())
    or (couple_id is not null and couple_id = private.my_couple_id())
    or (couple_id is null and private.has_partner_grant(owner_id, 'goals'))
  );

create policy "goals: insert" on public.goals
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (couple_id is null or couple_id = private.my_couple_id())
  );

create policy "goals: update" on public.goals
  for update to authenticated
  using (
    (couple_id is null and owner_id = (select auth.uid()))
    or (couple_id is not null and couple_id = private.my_couple_id())
  )
  with check (
    (couple_id is null and owner_id = (select auth.uid()))
    or (couple_id is not null and couple_id = private.my_couple_id())
  );

create policy "goals: delete" on public.goals
  for delete to authenticated
  using (
    (couple_id is null and owner_id = (select auth.uid()))
    or (couple_id is not null and couple_id = private.my_couple_id())
  );

-- goal_milestones
drop policy if exists "goal_milestones: via goal owner" on public.goal_milestones;
drop policy if exists "goal_milestones: select" on public.goal_milestones;
drop policy if exists "goal_milestones: insert" on public.goal_milestones;
drop policy if exists "goal_milestones: update" on public.goal_milestones;
drop policy if exists "goal_milestones: delete" on public.goal_milestones;

create policy "goal_milestones: select" on public.goal_milestones
  for select to authenticated
  using (
    exists (
      select 1 from public.goals g
      where g.id = goal_id
        and (
          g.owner_id = (select auth.uid())
          or (g.couple_id is not null and g.couple_id = private.my_couple_id())
          or (g.couple_id is null and private.has_partner_grant(g.owner_id, 'goals'))
        )
    )
  );

create policy "goal_milestones: insert" on public.goal_milestones
  for insert to authenticated
  with check (
    exists (
      select 1 from public.goals g
      where g.id = goal_id
        and (
          (g.couple_id is null and g.owner_id = (select auth.uid()))
          or (g.couple_id is not null and g.couple_id = private.my_couple_id())
        )
    )
  );

create policy "goal_milestones: update" on public.goal_milestones
  for update to authenticated
  using (
    exists (
      select 1 from public.goals g
      where g.id = goal_id
        and (
          (g.couple_id is null and g.owner_id = (select auth.uid()))
          or (g.couple_id is not null and g.couple_id = private.my_couple_id())
        )
    )
  )
  with check (
    exists (
      select 1 from public.goals g
      where g.id = goal_id
        and (
          (g.couple_id is null and g.owner_id = (select auth.uid()))
          or (g.couple_id is not null and g.couple_id = private.my_couple_id())
        )
    )
  );

create policy "goal_milestones: delete" on public.goal_milestones
  for delete to authenticated
  using (
    exists (
      select 1 from public.goals g
      where g.id = goal_id
        and (
          (g.couple_id is null and g.owner_id = (select auth.uid()))
          or (g.couple_id is not null and g.couple_id = private.my_couple_id())
        )
    )
  );

-- achievements
drop policy if exists "achievements: owner all" on public.achievements;
drop policy if exists "achievements: select" on public.achievements;
drop policy if exists "achievements: insert" on public.achievements;
drop policy if exists "achievements: update" on public.achievements;
drop policy if exists "achievements: delete" on public.achievements;

create policy "achievements: select" on public.achievements
  for select to authenticated
  using (
    owner_id = (select auth.uid())
    or (couple_id is not null and couple_id = private.my_couple_id())
    or (couple_id is null and private.has_partner_grant(owner_id, 'achievements'))
  );

create policy "achievements: insert" on public.achievements
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (couple_id is null or couple_id = private.my_couple_id())
  );

create policy "achievements: update" on public.achievements
  for update to authenticated
  using (
    (couple_id is null and owner_id = (select auth.uid()))
    or (couple_id is not null and couple_id = private.my_couple_id())
  )
  with check (
    (couple_id is null and owner_id = (select auth.uid()))
    or (couple_id is not null and couple_id = private.my_couple_id())
  );

create policy "achievements: delete" on public.achievements
  for delete to authenticated
  using (
    (couple_id is null and owner_id = (select auth.uid()))
    or (couple_id is not null and couple_id = private.my_couple_id())
  );

-- cheers
drop policy if exists "cheers: member select" on public.cheers;
create policy "cheers: member select" on public.cheers
  for select to authenticated
  using (couple_id = private.my_couple_id());

drop policy if exists "cheers: sender insert" on public.cheers;
create policy "cheers: sender insert" on public.cheers
  for insert to authenticated
  with check (couple_id = private.my_couple_id() and sender_id = (select auth.uid()));

drop policy if exists "cheers: sender update" on public.cheers;
create policy "cheers: sender update" on public.cheers
  for update to authenticated
  using (couple_id = private.my_couple_id() and sender_id = (select auth.uid()))
  with check (couple_id = private.my_couple_id() and sender_id = (select auth.uid()));

drop policy if exists "cheers: sender delete" on public.cheers;
create policy "cheers: sender delete" on public.cheers
  for delete to authenticated
  using (couple_id = private.my_couple_id() and sender_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Couple RPCs (SECURITY DEFINER with strict auth.uid() checks)
-- ---------------------------------------------------------------------------
create or replace function public.create_couple_invite()
returns table (code text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_code text;
  v_expires timestamptz;
  v_attempt int := 0;
  v_i int;
begin
  if v_uid is null then
    raise exception 'Please sign in first.';
  end if;

  if exists (select 1 from public.couple_members cm where cm.user_id = v_uid) then
    raise exception 'You are already connected with a partner.';
  end if;

  -- Replace any prior unaccepted invite by this user
  delete from public.couple_invites
  where inviter_id = v_uid and accepted_at is null;

  loop
    v_attempt := v_attempt + 1;
    v_bytes := extensions.gen_random_bytes(6);
    v_code := '';
    for v_i in 0..5 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, v_i) % length(v_alphabet)) + 1, 1);
    end loop;

    begin
      insert into public.couple_invites (code, inviter_id, expires_at)
      values (v_code, v_uid, now() + interval '7 days')
      returning couple_invites.code, couple_invites.expires_at
      into v_code, v_expires;
      exit;
    exception when unique_violation then
      if v_attempt >= 10 then
        raise exception 'Could not generate a unique invite code. Please try again.';
      end if;
    end;
  end loop;

  return query select v_code, v_expires;
end;
$$;

revoke all on function public.create_couple_invite() from public, anon;
grant execute on function public.create_couple_invite() to authenticated;

create or replace function public.preview_couple_invite(p_code text)
returns table (inviter_name text, inviter_avatar text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_norm text := upper(trim(coalesce(p_code, '')));
begin
  if v_uid is null then
    raise exception 'Please sign in first.';
  end if;

  if v_norm !~ '^[A-Z2-9]{6}$' then
    return;
  end if;

  return query
  select p.display_name, p.avatar_emoji, ci.expires_at
  from public.couple_invites ci
  join public.profiles p on p.id = ci.inviter_id
  where ci.code = v_norm
    and ci.accepted_at is null
    and ci.expires_at > now()
    and ci.inviter_id <> v_uid
  limit 1;
end;
$$;

revoke all on function public.preview_couple_invite(text) from public, anon;
grant execute on function public.preview_couple_invite(text) to authenticated;

create or replace function public.accept_couple_invite(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_norm text := upper(trim(coalesce(p_code, '')));
  v_invite public.couple_invites%rowtype;
  v_couple_id uuid;
  v_section text;
begin
  if v_uid is null then
    raise exception 'Please sign in first.';
  end if;

  if v_norm !~ '^[A-Z2-9]{6}$' then
    raise exception 'Please enter a valid 6-character invite code.';
  end if;

  if exists (select 1 from public.couple_members cm where cm.user_id = v_uid) then
    raise exception 'You are already connected with a partner.';
  end if;

  select * into v_invite
  from public.couple_invites
  where code = v_norm
  for update;

  if not found then
    raise exception 'Invite code not found. Double-check the code and try again.';
  end if;

  if v_invite.inviter_id = v_uid then
    raise exception 'You cannot accept your own invite code — share it with your spouse!';
  end if;

  if v_invite.accepted_at is not null then
    raise exception 'This invite code has already been used.';
  end if;

  if v_invite.expires_at <= now() then
    raise exception 'This invite code has expired. Ask your spouse for a fresh one.';
  end if;

  if exists (select 1 from public.couple_members cm where cm.user_id = v_invite.inviter_id) then
    raise exception 'Your spouse is already connected with another account.';
  end if;

  insert into public.couples (created_by, streak, last_active_date)
  values (v_invite.inviter_id, 1, current_date)
  returning id into v_couple_id;

  insert into public.couple_members (couple_id, user_id, role)
  values
    (v_couple_id, v_invite.inviter_id, 'creator'),
    (v_couple_id, v_uid, 'member');

  foreach v_section in array array['activities', 'tasks', 'goals', 'achievements'] loop
    insert into public.access_grants (couple_id, granter_id, grantee_id, section, enabled)
    values
      (v_couple_id, v_invite.inviter_id, v_uid, v_section, false),
      (v_couple_id, v_uid, v_invite.inviter_id, v_section, false)
    on conflict (granter_id, grantee_id, section) do nothing;
  end loop;

  update public.couple_invites
  set accepted_at = now(),
      accepted_by = v_uid,
      couple_id = v_couple_id
  where id = v_invite.id;

  insert into public.achievements (
    owner_id, couple_id, title, description, size, category, icon, is_auto_badge, badge_key
  )
  values (
    v_uid,
    v_couple_id,
    'Connected Together!',
    'Linked your Spark & Grow accounts to grow, cheer, and celebrate side by side.',
    'badge',
    'personal',
    '💞',
    true,
    'couple_connected'
  )
  on conflict do nothing;

  return v_couple_id;
end;
$$;

revoke all on function public.accept_couple_invite(text) from public, anon;
grant execute on function public.accept_couple_invite(text) to authenticated;

create or replace function public.unlink_couple()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_couple_id uuid;
begin
  if v_uid is null then
    raise exception 'Please sign in first.';
  end if;

  select cm.couple_id into v_couple_id
  from public.couple_members cm
  where cm.user_id = v_uid;

  if v_couple_id is null then
    return;
  end if;

  -- Cascades couple_members, access_grants, cheers, and shared couple items;
  -- personal items (couple_id is null) remain completely untouched.
  delete from public.couples where id = v_couple_id;
end;
$$;

revoke all on function public.unlink_couple() from public, anon;
grant execute on function public.unlink_couple() to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime publication
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'couples',
    'couple_members',
    'access_grants',
    'tasks',
    'goals',
    'goal_milestones',
    'achievements',
    'cheers'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;
