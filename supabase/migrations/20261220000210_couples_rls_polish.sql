-- =============================================================================
-- Spark & Grow · Migration 0002b · Index & RLS policy consolidation
-- Fixes advisor warnings for unindexed FKs and multiple permissive SELECT policies.
-- =============================================================================

create index if not exists idx_couple_invites_accepted_by
  on public.couple_invites (accepted_by) where accepted_by is not null;

create index if not exists idx_couples_created_by
  on public.couples (created_by) where created_by is not null;

-- profiles: single SELECT policy (self or partner)
drop policy if exists "profiles: read own" on public.profiles;
drop policy if exists "profiles: read partner" on public.profiles;
create policy "profiles: select self or partner" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id or id = private.my_partner_id());

-- user_stats: explicit per-action policies instead of FOR ALL + extra SELECT
drop policy if exists "user_stats: owner all" on public.user_stats;
drop policy if exists "user_stats: read partner" on public.user_stats;
create policy "user_stats: select self or partner" on public.user_stats
  for select to authenticated
  using ((select auth.uid()) = user_id or user_id = private.my_partner_id());
create policy "user_stats: insert own" on public.user_stats
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "user_stats: update own" on public.user_stats
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "user_stats: delete own" on public.user_stats
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- activities: explicit per-action policies instead of FOR ALL + extra SELECT
drop policy if exists "activities: owner all" on public.activities;
drop policy if exists "activities: partner read" on public.activities;
create policy "activities: select" on public.activities
  for select to authenticated
  using ((select auth.uid()) = owner_id or private.has_partner_grant(owner_id, 'activities'));
create policy "activities: insert own" on public.activities
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "activities: update own" on public.activities
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "activities: delete own" on public.activities
  for delete to authenticated
  using ((select auth.uid()) = owner_id);
