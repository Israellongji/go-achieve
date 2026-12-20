-- =============================================================================
-- Spark & Grow · Migration 0004 · Profile Media, Taste Preferences & Web Push
-- Adds avatar_url + taste_preferences on profiles, public avatars storage
-- bucket with owner-only write RLS, push_subscriptions, notification_prefs,
-- notification_log, Vault runtime secret reader (service_role only),
-- pg_net couple-event triggers, and pg_cron 5-minute reminder schedule.
-- =============================================================================

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

-- ---------------------------------------------------------------------------
-- Profile photo + taste preferences
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists taste_preferences jsonb not null default '{}'::jsonb;

-- Storage bucket for profile avatars (public read, owner-folder writes)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars: public read" on storage.objects;
create policy "avatars: public read" on storage.objects
  for select to public
  using (bucket_id = 'avatars');

drop policy if exists "avatars: owner insert" on storage.objects;
create policy "avatars: owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars: owner update" on storage.objects;
create policy "avatars: owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars: owner delete" on storage.objects;
create policy "avatars: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Extend preview_couple_invite to return inviter_avatar_url
drop function if exists public.preview_couple_invite(text);
create or replace function public.preview_couple_invite(p_code text)
returns table (inviter_name text, inviter_avatar text, inviter_avatar_url text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_norm text := upper(trim(coalesce(p_code, '')));
begin
  if v_uid is null then raise exception 'Please sign in first.'; end if;
  if v_norm !~ '^[A-Z2-9]{6}$' then return; end if;

  return query
  select p.display_name, p.avatar_emoji, p.avatar_url, ci.expires_at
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

-- ---------------------------------------------------------------------------
-- Push tables & RLS
-- ---------------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists idx_push_subscriptions_user on public.push_subscriptions (user_id);

drop trigger if exists trg_push_subscriptions_updated_at on public.push_subscriptions;
create trigger trg_push_subscriptions_updated_at before update on public.push_subscriptions
  for each row execute function public.set_updated_at();

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subscriptions: owner select" on public.push_subscriptions;
create policy "push_subscriptions: owner select" on public.push_subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "push_subscriptions: owner insert" on public.push_subscriptions;
create policy "push_subscriptions: owner insert" on public.push_subscriptions
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "push_subscriptions: owner update" on public.push_subscriptions;
create policy "push_subscriptions: owner update" on public.push_subscriptions
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "push_subscriptions: owner delete" on public.push_subscriptions;
create policy "push_subscriptions: owner delete" on public.push_subscriptions
  for delete to authenticated using ((select auth.uid()) = user_id);

create table if not exists public.notification_prefs (
  user_id          uuid primary key references public.profiles (id) on delete cascade,
  push_enabled     boolean not null default true,
  task_reminders   boolean not null default true,
  daily_checkin    boolean not null default true,
  couple_events    boolean not null default true,
  daily_quiz       boolean not null default true,
  weekly_planner   boolean not null default true,
  weekly_recap     boolean not null default true,
  quiet_start      time default '22:00',
  quiet_end        time default '07:30',
  updated_at       timestamptz not null default now()
);

drop trigger if exists trg_notification_prefs_updated_at on public.notification_prefs;
create trigger trg_notification_prefs_updated_at before update on public.notification_prefs
  for each row execute function public.set_updated_at();

alter table public.notification_prefs enable row level security;

drop policy if exists "notification_prefs: owner select" on public.notification_prefs;
create policy "notification_prefs: owner select" on public.notification_prefs
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "notification_prefs: owner insert" on public.notification_prefs;
create policy "notification_prefs: owner insert" on public.notification_prefs
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "notification_prefs: owner update" on public.notification_prefs;
create policy "notification_prefs: owner update" on public.notification_prefs
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "notification_prefs: owner delete" on public.notification_prefs;
create policy "notification_prefs: owner delete" on public.notification_prefs
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Backfill prefs for existing profiles & include in handle_new_user
insert into public.notification_prefs (user_id)
select id from public.profiles
on conflict (user_id) do nothing;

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
  insert into public.notification_prefs (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

create table if not exists public.notification_log (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  dedupe_key  text not null unique,
  kind        text not null,
  sent_at     timestamptz not null default now()
);
create index if not exists idx_notification_log_user on public.notification_log (user_id, sent_at desc);

alter table public.notification_log enable row level security;

drop policy if exists "notification_log: owner select" on public.notification_log;
create policy "notification_log: owner select" on public.notification_log
  for select to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Vault runtime secret reader (callable ONLY by service_role Edge Functions)
-- Note: create secrets in Vault separately (project_url, vapid_public_key,
-- vapid_private_key, vapid_subject, push_webhook_secret).
-- ---------------------------------------------------------------------------
create or replace function public.get_push_runtime_secrets()
returns table (
  vapid_public_key text,
  vapid_private_key text,
  vapid_subject text,
  push_webhook_secret text
)
language sql
security definer
set search_path = ''
as $$
  select
    (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_public_key' limit 1),
    (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_private_key' limit 1),
    (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_subject' limit 1),
    (select decrypted_secret from vault.decrypted_secrets where name = 'push_webhook_secret' limit 1);
$$;
revoke all on function public.get_push_runtime_secrets() from public, anon, authenticated;
grant execute on function public.get_push_runtime_secrets() to service_role;

-- ---------------------------------------------------------------------------
-- Private pg_net push dispatch helper + couple-event triggers
-- ---------------------------------------------------------------------------
create or replace function private.fire_push_notification(
  p_user_id uuid,
  p_kind text,
  p_title text,
  p_body text,
  p_url text,
  p_tag text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if p_user_id is null then return; end if;

  if not exists (select 1 from public.push_subscriptions ps where ps.user_id = p_user_id) then
    return;
  end if;

  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url' limit 1;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_webhook_secret' limit 1;

  if v_url is null or v_secret is null then
    return;
  end if;

  perform net.http_post(
    url := v_url || '/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-push-secret', v_secret
    ),
    body := jsonb_build_object(
      'user_id', p_user_id,
      'kind', p_kind,
      'payload', jsonb_build_object(
        'title', p_title,
        'body', p_body,
        'url', p_url,
        'tag', coalesce(p_tag, p_kind || '-' || gen_random_uuid()::text)
      )
    )
  );
exception when others then
  -- Never fail the triggering user write if push dispatch has a hiccup
  null;
end;
$$;
revoke all on function private.fire_push_notification(uuid, text, text, text, text, text) from public, anon, authenticated;

create or replace function private.partner_in_couple(p_couple_id uuid, p_exclude_user uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select cm.user_id from public.couple_members cm
  where cm.couple_id = p_couple_id and cm.user_id <> p_exclude_user
  limit 1;
$$;
revoke all on function private.partner_in_couple(uuid, uuid) from public, anon, authenticated;

create or replace function private.on_love_note_push()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_partner uuid; v_sender text;
begin
  v_partner := private.partner_in_couple(new.couple_id, new.sender_id);
  select display_name into v_sender from public.profiles where id = new.sender_id;
  perform private.fire_push_notification(
    v_partner, 'couple_events',
    coalesce(v_sender, 'Your spouse') || ' sent you a love note ' || new.emoji,
    new.message, '/?tab=us&us=overview', 'love-note-' || new.id
  );
  return new;
end; $$;
drop trigger if exists trg_push_love_note on public.love_notes;
create trigger trg_push_love_note after insert on public.love_notes
  for each row execute function private.on_love_note_push();

create or replace function private.on_question_set_push()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_author text;
begin
  select display_name into v_author from public.profiles where id = new.author_id;
  perform private.fire_push_notification(
    new.recipient_id, 'couple_events',
    coalesce(v_author, 'Your spouse') || ' sent you a quiz! 💌',
    new.title || ' — tap to answer & reveal their answers!', '/?tab=us&us=ask', 'qset-' || new.id
  );
  return new;
end; $$;
drop trigger if exists trg_push_question_set on public.question_sets;
create trigger trg_push_question_set after insert on public.question_sets
  for each row execute function private.on_question_set_push();

create or replace function private.on_question_answered_push()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_set public.question_sets%rowtype; v_rec text;
begin
  if old.answered_at is null and new.answered_at is not null then
    select * into v_set from public.question_sets where id = new.set_id;
    select display_name into v_rec from public.profiles where id = v_set.recipient_id;
    perform private.fire_push_notification(
      v_set.author_id, 'couple_events',
      coalesce(v_rec, 'Your spouse') || ' answered your question!',
      left(new.prompt, 80) || ' — tap to see how they did!', '/?tab=us&us=ask', 'qans-' || new.id
    );
  end if;
  return new;
end; $$;
drop trigger if exists trg_push_question_answered on public.question_items;
create trigger trg_push_question_answered after update on public.question_items
  for each row execute function private.on_question_answered_push();

create or replace function private.on_cheer_push()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_partner uuid; v_sender text;
begin
  v_partner := private.partner_in_couple(new.couple_id, new.sender_id);
  select display_name into v_sender from public.profiles where id = new.sender_id;
  perform private.fire_push_notification(
    v_partner, 'couple_events',
    coalesce(v_sender, 'Your spouse') || ' cheered you on! ' || new.emoji,
    coalesce(new.message, 'Open Spark & Grow to see their cheer!'), '/?tab=us&us=shared', 'cheer-' || new.id
  );
  return new;
end; $$;
drop trigger if exists trg_push_cheer on public.cheers;
create trigger trg_push_cheer after insert on public.cheers
  for each row execute function private.on_cheer_push();

create or replace function private.on_shared_goal_done_push()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_partner uuid;
begin
  if new.couple_id is not null and new.completed = true and old.completed = false then
    v_partner := private.partner_in_couple(new.couple_id, auth.uid());
    perform private.fire_push_notification(
      v_partner, 'couple_events',
      'Couple Goal Crushed! 🏆',
      new.title || ' is complete — celebrate together!', '/?tab=us&us=shared', 'cgoal-' || new.id
    );
  end if;
  return new;
end; $$;
drop trigger if exists trg_push_shared_goal_done on public.goals;
create trigger trg_push_shared_goal_done after update on public.goals
  for each row execute function private.on_shared_goal_done_push();

create or replace function private.on_daily_quiz_push()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_partner uuid; v_sender text; v_both boolean;
begin
  v_partner := private.partner_in_couple(new.couple_id, new.user_id);
  select display_name into v_sender from public.profiles where id = new.user_id;
  select exists (
    select 1 from public.daily_quiz_answers a
    where a.couple_id = new.couple_id and a.quiz_date = new.quiz_date and a.user_id = v_partner
  ) into v_both;
  perform private.fire_push_notification(
    v_partner, 'daily_quiz',
    case when v_both then 'Daily Quiz Match Ready! 🎉' else coalesce(v_sender, 'Your spouse') || ' finished today’s quiz!' end,
    case when v_both then 'Both answers are in — tap to see your match score!' else 'Answer 5 quick questions to unlock your match score!' end,
    '/?tab=us&us=quiz', 'dquiz-' || new.quiz_date
  );
  return new;
end; $$;
drop trigger if exists trg_push_daily_quiz on public.daily_quiz_answers;
create trigger trg_push_daily_quiz after insert on public.daily_quiz_answers
  for each row execute function private.on_daily_quiz_push();

-- ---------------------------------------------------------------------------
-- Scheduled reminder dispatcher (pg_cron every 5 minutes)
-- ---------------------------------------------------------------------------
create or replace function private.trigger_scheduled_reminders()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_url text; v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url' limit 1;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_webhook_secret' limit 1;
  if v_url is null or v_secret is null then return; end if;

  perform net.http_post(
    url := v_url || '/functions/v1/dispatch-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    body := '{}'::jsonb
  );
exception when others then
  null;
end;
$$;
revoke all on function private.trigger_scheduled_reminders() from public, anon, authenticated;

do $$
declare v_jobid bigint;
begin
  select jobid into v_jobid from cron.job where jobname = 'spark-grow-dispatch-reminders';
  if v_jobid is not null then
    perform cron.unschedule(v_jobid);
  end if;
  perform cron.schedule(
    'spark-grow-dispatch-reminders',
    '*/5 * * * *',
    $cmd$select private.trigger_scheduled_reminders();$cmd$
  );
end $$;
