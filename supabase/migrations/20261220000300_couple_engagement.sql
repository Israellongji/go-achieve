-- =============================================================================
-- Spark & Grow · Migration 0003 · Couple Engagement
-- Daily Quiz, Ask Each Other (cheat-proof instant reveal), Daily Topic Logs,
-- Weekly Couple Planner, Prayer Points, Love Notes, RLS, RPCs, and Realtime.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.daily_quiz_answers (
  id            uuid primary key default gen_random_uuid(),
  couple_id     uuid not null references public.couples (id) on delete cascade,
  quiz_date     date not null,
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  answers       jsonb not null,
  submitted_at  timestamptz not null default now(),
  unique (couple_id, quiz_date, user_id)
);
create index if not exists idx_daily_quiz_couple_date on public.daily_quiz_answers (couple_id, quiz_date desc);
create index if not exists idx_daily_quiz_user on public.daily_quiz_answers (user_id);

create table if not exists public.question_sets (
  id            uuid primary key default gen_random_uuid(),
  couple_id     uuid not null references public.couples (id) on delete cascade,
  author_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipient_id  uuid not null references public.profiles (id) on delete cascade,
  title         text not null default 'How well do you know me?' check (char_length(title) between 1 and 120),
  created_at    timestamptz not null default now(),
  completed_at  timestamptz
);
create index if not exists idx_question_sets_couple on public.question_sets (couple_id, created_at desc);
create index if not exists idx_question_sets_author on public.question_sets (author_id);
create index if not exists idx_question_sets_recipient on public.question_sets (recipient_id);

create table if not exists public.question_items (
  id                uuid primary key default gen_random_uuid(),
  set_id            uuid not null references public.question_sets (id) on delete cascade,
  position          integer not null default 0,
  prompt            text not null check (char_length(prompt) between 1 and 300),
  author_answer     text not null check (char_length(author_answer) between 1 and 400),
  recipient_answer  text check (recipient_answer is null or char_length(recipient_answer) <= 400),
  is_match          boolean,
  answered_at       timestamptz
);
create index if not exists idx_question_items_set on public.question_items (set_id, position);

create table if not exists public.topic_logs (
  id            uuid primary key default gen_random_uuid(),
  couple_id     uuid not null references public.couples (id) on delete cascade,
  topic_date    date not null,
  topic_id      text not null,
  topic_prompt  text not null check (char_length(topic_prompt) between 1 and 400),
  discussed     boolean not null default false,
  discussed_at  timestamptz,
  shared_note   text check (shared_note is null or char_length(shared_note) <= 2000),
  updated_by    uuid references public.profiles (id) on delete set null,
  updated_at    timestamptz not null default now(),
  unique (couple_id, topic_date)
);
create index if not exists idx_topic_logs_couple on public.topic_logs (couple_id, topic_date desc);
create index if not exists idx_topic_logs_updated_by on public.topic_logs (updated_by) where updated_by is not null;

drop trigger if exists trg_topic_logs_updated_at on public.topic_logs;
create trigger trg_topic_logs_updated_at before update on public.topic_logs
  for each row execute function public.set_updated_at();

create table if not exists public.couple_planner_days (
  id            uuid primary key default gen_random_uuid(),
  couple_id     uuid not null references public.couples (id) on delete cascade,
  day_of_week   smallint not null check (day_of_week between 0 and 6),
  label         text not null check (char_length(label) between 1 and 80),
  emoji         text not null default '✨' check (char_length(emoji) <= 16),
  theme_key     text not null default 'custom',
  planned_time  time,
  notes         text check (notes is null or char_length(notes) <= 500),
  updated_at    timestamptz not null default now(),
  unique (couple_id, day_of_week)
);
create index if not exists idx_couple_planner_couple on public.couple_planner_days (couple_id, day_of_week);

drop trigger if exists trg_couple_planner_days_updated_at on public.couple_planner_days;
create trigger trg_couple_planner_days_updated_at before update on public.couple_planner_days
  for each row execute function public.set_updated_at();

create table if not exists public.prayer_points (
  id             uuid primary key default gen_random_uuid(),
  couple_id      uuid not null references public.couples (id) on delete cascade,
  created_by     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title          text not null check (char_length(title) between 1 and 200),
  notes          text check (notes is null or char_length(notes) <= 1000),
  answered       boolean not null default false,
  answered_at    timestamptz,
  answered_note  text check (answered_note is null or char_length(answered_note) <= 500),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists idx_prayer_points_couple on public.prayer_points (couple_id, answered, created_at desc);
create index if not exists idx_prayer_points_created_by on public.prayer_points (created_by);

drop trigger if exists trg_prayer_points_updated_at on public.prayer_points;
create trigger trg_prayer_points_updated_at before update on public.prayer_points
  for each row execute function public.set_updated_at();

create table if not exists public.love_notes (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references public.couples (id) on delete cascade,
  sender_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  emoji       text not null default '💌' check (char_length(emoji) <= 16),
  message     text not null check (char_length(message) between 1 and 280),
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists idx_love_notes_couple on public.love_notes (couple_id, created_at desc);
create index if not exists idx_love_notes_sender on public.love_notes (sender_id);

-- ---------------------------------------------------------------------------
-- Private helper for daily quiz no-peeking RLS
-- ---------------------------------------------------------------------------
create or replace function private.has_submitted_daily_quiz(p_couple_id uuid, p_quiz_date date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.daily_quiz_answers a
    where a.couple_id = p_couple_id
      and a.quiz_date = p_quiz_date
      and a.user_id = (select auth.uid())
  );
$$;

revoke all on function private.has_submitted_daily_quiz(uuid, date) from public, anon;
grant execute on function private.has_submitted_daily_quiz(uuid, date) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.daily_quiz_answers   enable row level security;
alter table public.question_sets        enable row level security;
alter table public.question_items       enable row level security;
alter table public.topic_logs           enable row level security;
alter table public.couple_planner_days  enable row level security;
alter table public.prayer_points        enable row level security;
alter table public.love_notes           enable row level security;

-- daily_quiz_answers (partner's answers only visible after you submit yours)
drop policy if exists "daily_quiz_answers: select" on public.daily_quiz_answers;
create policy "daily_quiz_answers: select" on public.daily_quiz_answers
  for select to authenticated
  using (
    couple_id = private.my_couple_id()
    and (
      user_id = (select auth.uid())
      or private.has_submitted_daily_quiz(couple_id, quiz_date)
    )
  );

drop policy if exists "daily_quiz_answers: insert" on public.daily_quiz_answers;
create policy "daily_quiz_answers: insert" on public.daily_quiz_answers
  for insert to authenticated
  with check (couple_id = private.my_couple_id() and user_id = (select auth.uid()));

drop policy if exists "daily_quiz_answers: update" on public.daily_quiz_answers;
create policy "daily_quiz_answers: update" on public.daily_quiz_answers
  for update to authenticated
  using (couple_id = private.my_couple_id() and user_id = (select auth.uid()))
  with check (couple_id = private.my_couple_id() and user_id = (select auth.uid()));

-- question_sets
drop policy if exists "question_sets: select" on public.question_sets;
create policy "question_sets: select" on public.question_sets
  for select to authenticated
  using (couple_id = private.my_couple_id());

drop policy if exists "question_sets: insert" on public.question_sets;
create policy "question_sets: insert" on public.question_sets
  for insert to authenticated
  with check (
    couple_id = private.my_couple_id()
    and author_id = (select auth.uid())
    and recipient_id = private.my_partner_id()
  );

drop policy if exists "question_sets: delete" on public.question_sets;
create policy "question_sets: delete" on public.question_sets
  for delete to authenticated
  using (couple_id = private.my_couple_id() and author_id = (select auth.uid()));

-- question_items (cheat-proof: recipient cannot read unanswered rows directly)
drop policy if exists "question_items: select" on public.question_items;
create policy "question_items: select" on public.question_items
  for select to authenticated
  using (
    exists (
      select 1 from public.question_sets s
      where s.id = set_id
        and s.couple_id = private.my_couple_id()
        and (s.author_id = (select auth.uid()) or answered_at is not null)
    )
  );

drop policy if exists "question_items: insert" on public.question_items;
create policy "question_items: insert" on public.question_items
  for insert to authenticated
  with check (
    exists (
      select 1 from public.question_sets s
      where s.id = set_id
        and s.couple_id = private.my_couple_id()
        and s.author_id = (select auth.uid())
    )
  );

drop policy if exists "question_items: delete" on public.question_items;
create policy "question_items: delete" on public.question_items
  for delete to authenticated
  using (
    exists (
      select 1 from public.question_sets s
      where s.id = set_id
        and s.couple_id = private.my_couple_id()
        and s.author_id = (select auth.uid())
    )
  );

-- topic_logs
drop policy if exists "topic_logs: couple all" on public.topic_logs;
create policy "topic_logs: couple all" on public.topic_logs
  for all to authenticated
  using (couple_id = private.my_couple_id())
  with check (couple_id = private.my_couple_id());

-- couple_planner_days
drop policy if exists "couple_planner_days: couple all" on public.couple_planner_days;
create policy "couple_planner_days: couple all" on public.couple_planner_days
  for all to authenticated
  using (couple_id = private.my_couple_id())
  with check (couple_id = private.my_couple_id());

-- prayer_points
drop policy if exists "prayer_points: select" on public.prayer_points;
create policy "prayer_points: select" on public.prayer_points
  for select to authenticated
  using (couple_id = private.my_couple_id());

drop policy if exists "prayer_points: insert" on public.prayer_points;
create policy "prayer_points: insert" on public.prayer_points
  for insert to authenticated
  with check (couple_id = private.my_couple_id() and created_by = (select auth.uid()));

drop policy if exists "prayer_points: update" on public.prayer_points;
create policy "prayer_points: update" on public.prayer_points
  for update to authenticated
  using (couple_id = private.my_couple_id())
  with check (couple_id = private.my_couple_id());

drop policy if exists "prayer_points: delete" on public.prayer_points;
create policy "prayer_points: delete" on public.prayer_points
  for delete to authenticated
  using (couple_id = private.my_couple_id());

-- love_notes
drop policy if exists "love_notes: select" on public.love_notes;
create policy "love_notes: select" on public.love_notes
  for select to authenticated
  using (couple_id = private.my_couple_id());

drop policy if exists "love_notes: insert" on public.love_notes;
create policy "love_notes: insert" on public.love_notes
  for insert to authenticated
  with check (couple_id = private.my_couple_id() and sender_id = (select auth.uid()));

drop policy if exists "love_notes: update" on public.love_notes;
create policy "love_notes: update" on public.love_notes
  for update to authenticated
  using (couple_id = private.my_couple_id())
  with check (couple_id = private.my_couple_id());

drop policy if exists "love_notes: delete" on public.love_notes;
create policy "love_notes: delete" on public.love_notes
  for delete to authenticated
  using (couple_id = private.my_couple_id() and sender_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- SECURITY DEFINER RPCs (no-peeking quiz status + Ask Each Other reveal)
-- ---------------------------------------------------------------------------
create or replace function public.get_daily_quiz_status(p_quiz_date date)
returns table (partner_submitted boolean, partner_submitted_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_couple_id uuid;
  v_partner_id uuid;
  v_sub timestamptz;
begin
  if v_uid is null then
    raise exception 'Please sign in first.';
  end if;

  select cm.couple_id into v_couple_id
  from public.couple_members cm
  where cm.user_id = v_uid;

  if v_couple_id is null then
    return query select false, null::timestamptz;
    return;
  end if;

  select cm.user_id into v_partner_id
  from public.couple_members cm
  where cm.couple_id = v_couple_id and cm.user_id <> v_uid
  limit 1;

  select a.submitted_at into v_sub
  from public.daily_quiz_answers a
  where a.couple_id = v_couple_id
    and a.quiz_date = p_quiz_date
    and a.user_id = v_partner_id;

  return query select (v_sub is not null), v_sub;
end;
$$;

revoke all on function public.get_daily_quiz_status(date) from public, anon;
grant execute on function public.get_daily_quiz_status(date) to authenticated;

create or replace function public.get_question_set_items(p_set_id uuid)
returns table (
  id uuid,
  set_id uuid,
  "position" integer,
  prompt text,
  author_answer text,
  recipient_answer text,
  is_match boolean,
  answered_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_set public.question_sets%rowtype;
begin
  if v_uid is null then
    raise exception 'Please sign in first.';
  end if;

  select * into v_set from public.question_sets where question_sets.id = p_set_id;
  if not found then
    return;
  end if;

  if not exists (
    select 1 from public.couple_members cm
    where cm.couple_id = v_set.couple_id and cm.user_id = v_uid
  ) then
    raise exception 'Not authorized to view this question set.';
  end if;

  return query
  select
    qi.id,
    qi.set_id,
    qi.position,
    qi.prompt,
    case
      when v_set.author_id = v_uid or qi.answered_at is not null then qi.author_answer
      else null
    end as author_answer,
    qi.recipient_answer,
    qi.is_match,
    qi.answered_at
  from public.question_items qi
  where qi.set_id = p_set_id
  order by qi.position asc;
end;
$$;

revoke all on function public.get_question_set_items(uuid) from public, anon;
grant execute on function public.get_question_set_items(uuid) to authenticated;

create or replace function public.answer_question_item(p_item_id uuid, p_answer text)
returns table (
  author_answer text,
  is_match boolean,
  answered_at timestamptz,
  set_completed boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_trimmed text := trim(coalesce(p_answer, ''));
  v_item public.question_items%rowtype;
  v_set public.question_sets%rowtype;
  v_match boolean;
  v_now timestamptz := now();
  v_remaining integer;
  v_completed boolean := false;
begin
  if v_uid is null then
    raise exception 'Please sign in first.';
  end if;

  if char_length(v_trimmed) < 1 or char_length(v_trimmed) > 400 then
    raise exception 'Please enter an answer (1 to 400 characters).';
  end if;

  select * into v_item from public.question_items where question_items.id = p_item_id for update;
  if not found then
    raise exception 'Question not found.';
  end if;

  select * into v_set from public.question_sets where question_sets.id = v_item.set_id for update;
  if not found or v_set.recipient_id <> v_uid then
    raise exception 'Only the recipient can answer this question.';
  end if;

  if v_item.answered_at is not null then
    raise exception 'This question has already been answered.';
  end if;

  v_match := lower(v_trimmed) = lower(trim(v_item.author_answer));

  update public.question_items
  set recipient_answer = v_trimmed,
      is_match = v_match,
      answered_at = v_now
  where question_items.id = p_item_id;

  select count(*) into v_remaining
  from public.question_items qi
  where qi.set_id = v_set.id and qi.answered_at is null;

  if v_remaining = 0 then
    update public.question_sets
    set completed_at = v_now
    where question_sets.id = v_set.id;
    v_completed := true;
  end if;

  return query select v_item.author_answer, v_match, v_now, v_completed;
end;
$$;

revoke all on function public.answer_question_item(uuid, text) from public, anon;
grant execute on function public.answer_question_item(uuid, text) to authenticated;

create or replace function public.mark_question_match(p_item_id uuid, p_is_match boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_item public.question_items%rowtype;
  v_set public.question_sets%rowtype;
begin
  if v_uid is null then
    raise exception 'Please sign in first.';
  end if;

  select * into v_item from public.question_items where question_items.id = p_item_id;
  if not found then
    raise exception 'Question not found.';
  end if;

  select * into v_set from public.question_sets where question_sets.id = v_item.set_id;
  if not exists (
    select 1 from public.couple_members cm
    where cm.couple_id = v_set.couple_id and cm.user_id = v_uid
  ) then
    raise exception 'Not authorized.';
  end if;

  if v_item.answered_at is null then
    raise exception 'Answer the question first.';
  end if;

  update public.question_items
  set is_match = p_is_match
  where question_items.id = p_item_id;
end;
$$;

revoke all on function public.mark_question_match(uuid, boolean) from public, anon;
grant execute on function public.mark_question_match(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime publication
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'daily_quiz_answers',
    'question_sets',
    'question_items',
    'topic_logs',
    'couple_planner_days',
    'prayer_points',
    'love_notes'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;
