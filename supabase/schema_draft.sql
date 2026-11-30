-- Spark & Grow: Initial Unhardened Schema Draft (Input 1)
-- Derived from src/types.ts and src/constants.ts for local-to-cloud migration.
-- Contains realistic prototype flaws to diagnose and harden:
--   1) goals.milestones stored as embedded JSONB
--   2) Naive trigger with mutable search_path and no xp_awarded idempotency guard
--   3) No Row Level Security, no user_stats write protection, no composite indexes
-- Uses 100% synthetic users and sample data only.

CREATE TABLE IF NOT EXISTS public.activities (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  date DATE NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  category TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  reminded BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS public.tasks (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  scope TEXT NOT NULL,
  due_date DATE NOT NULL,
  due_time TEXT,
  priority TEXT NOT NULL,
  category TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ,
  xp_reward INTEGER NOT NULL DEFAULT 25,
  reminded_date DATE
);

-- Flaw 1: milestones embedded as JSONB instead of normalized child rows
CREATE TABLE IF NOT EXISTS public.goals (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  timeframe TEXT NOT NULL,
  target_date DATE NOT NULL,
  milestones JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ,
  xp_reward INTEGER NOT NULL DEFAULT 100,
  reminded_date DATE
);

CREATE TABLE IF NOT EXISTS public.achievements (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  size TEXT NOT NULL,
  category TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  icon TEXT NOT NULL,
  is_auto_badge BOOLEAN NOT NULL DEFAULT false,
  badge_key TEXT
);

CREATE TABLE IF NOT EXISTS public.user_stats (
  user_id UUID PRIMARY KEY,
  xp INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  streak INTEGER NOT NULL DEFAULT 1,
  last_active_date DATE,
  total_tasks_completed INTEGER NOT NULL DEFAULT 0,
  total_goals_completed INTEGER NOT NULL DEFAULT 0,
  total_activities_completed INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.app_settings (
  user_id UUID PRIMARY KEY,
  user_name TEXT NOT NULL DEFAULT 'Friend',
  sound_enabled BOOLEAN NOT NULL DEFAULT true,
  dark_mode BOOLEAN NOT NULL DEFAULT false,
  notifications_enabled BOOLEAN NOT NULL DEFAULT false,
  daily_nudge_time TEXT NOT NULL DEFAULT '19:00',
  last_daily_nudge_date DATE
);

-- Flaw 2: Naive prototype trigger (mutable search_path, no xp_awarded guard, ignores milestones)
CREATE OR REPLACE FUNCTION public.handle_completion_reward()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_kind TEXT := TG_ARGV[0];
  v_xp_gain INTEGER;
  v_stats public.user_stats%ROWTYPE;
  v_new_xp INTEGER;
  v_new_level INTEGER;
BEGIN
  IF NEW.completed = true AND OLD.completed = false THEN
    v_xp_gain := CASE v_kind
      WHEN 'task' THEN NEW.xp_reward
      WHEN 'goal' THEN NEW.xp_reward
      WHEN 'activity' THEN 25
      ELSE 15
    END;

    SELECT * INTO v_stats FROM public.user_stats WHERE user_id = NEW.user_id FOR UPDATE;
    v_new_xp := v_stats.xp + v_xp_gain;
    v_new_level := v_stats.level;

    WHILE v_new_xp >= (v_new_level * 150) LOOP
      v_new_xp := v_new_xp - (v_new_level * 150);
      v_new_level := v_new_level + 1;
    END LOOP;

    UPDATE public.user_stats
    SET xp = v_new_xp,
        level = v_new_level,
        last_active_date = CURRENT_DATE,
        total_tasks_completed = total_tasks_completed + CASE WHEN v_kind = 'task' THEN 1 ELSE 0 END,
        total_activities_completed = total_activities_completed + CASE WHEN v_kind = 'activity' THEN 1 ELSE 0 END,
        total_goals_completed = total_goals_completed + CASE WHEN v_kind = 'goal' THEN 1 ELSE 0 END
    WHERE user_id = NEW.user_id;

    IF v_kind IN ('task', 'activity') THEN
      INSERT INTO public.achievements (id, user_id, title, description, size, category, icon, is_auto_badge, badge_key)
      VALUES ('badge-first-' || NEW.user_id, NEW.user_id, 'First Spark!', 'Completed your first item.', 'badge', 'personal', '🌟', true, 'first_win')
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tasks_reward ON public.tasks;
CREATE TRIGGER trg_tasks_reward AFTER UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.handle_completion_reward('task');

DROP TRIGGER IF EXISTS trg_activities_reward ON public.activities;
CREATE TRIGGER trg_activities_reward AFTER UPDATE ON public.activities
  FOR EACH ROW EXECUTE FUNCTION public.handle_completion_reward('activity');

-- ============================================================================
-- Synthetic Seed Data (Alex = ...0001, Maya = ...0002)
-- ============================================================================

INSERT INTO public.user_stats (user_id, xp, level, streak, last_active_date)
VALUES
  ('00000000-0000-0000-0000-000000000001', 20, 1, 1, CURRENT_DATE),
  ('00000000-0000-0000-0000-000000000002', 45, 1, 2, CURRENT_DATE)
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.app_settings (user_id, user_name)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'Alex Synth'),
  ('00000000-0000-0000-0000-000000000002', 'Maya Synth')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.activities (id, user_id, title, date, start_time, end_time, category, completed, notes)
VALUES
  ('act-alex-1', '00000000-0000-0000-0000-000000000001', 'Morning Energizer & Stretch', CURRENT_DATE, '08:00', '08:30', 'health', false, 'Hydrate and stretch'),
  ('act-alex-2', '00000000-0000-0000-0000-000000000001', 'Deep Focus Block', CURRENT_DATE, '10:00', '11:30', 'career', false, 'Top priority work'),
  ('act-maya-1', '00000000-0000-0000-0000-000000000002', 'Evening Sketching', CURRENT_DATE, '19:00', '19:45', 'creative', false, 'Private sketch practice')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.tasks (id, user_id, title, scope, due_date, priority, category, completed, xp_reward)
VALUES
  ('task-alex-1', '00000000-0000-0000-0000-000000000001', 'Complete daily reflection', 'daily', CURRENT_DATE, 'high', 'personal', false, 35),
  ('task-alex-2', '00000000-0000-0000-0000-000000000001', 'Drink 8 glasses of water', 'daily', CURRENT_DATE, 'medium', 'health', false, 25),
  ('task-maya-1', '00000000-0000-0000-0000-000000000002', 'Review monthly savings target', 'weekly', CURRENT_DATE + 2, 'high', 'finance', false, 35)
ON CONFLICT (id) DO NOTHING;

-- Generate 600 synthetic historical/future tasks across both synthetic users for realistic EXPLAIN ANALYZE index testing
INSERT INTO public.tasks (id, user_id, title, scope, due_date, priority, category, completed, xp_reward)
SELECT
  'task-bulk-' || g,
  CASE WHEN g % 2 = 0 THEN '00000000-0000-0000-0000-000000000001'::uuid ELSE '00000000-0000-0000-0000-000000000002'::uuid END,
  'Synthetic planned task #' || g,
  CASE WHEN g % 3 = 0 THEN 'weekly' ELSE 'daily' END,
  CURRENT_DATE + ((g % 60) - 30),
  CASE WHEN g % 3 = 0 THEN 'high' WHEN g % 2 = 0 THEN 'medium' ELSE 'low' END,
  'personal',
  false,
  25
FROM generate_series(1, 600) AS g
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.goals (id, user_id, title, description, category, timeframe, target_date, milestones, completed, xp_reward)
VALUES
  (
    'goal-alex-1',
    '00000000-0000-0000-0000-000000000001',
    'Build a Joyful Daily Routine',
    'Stay consistent with daily planning and small wins.',
    'personal',
    'short-term',
    CURRENT_DATE + 7,
    '[{"id":"m-1","title":"Plan morning block","completed":false},{"id":"m-2","title":"Complete 5 daily tasks","completed":false}]'::jsonb,
    false,
    100
  ),
  (
    'goal-maya-1',
    '00000000-0000-0000-0000-000000000002',
    'Finish Portfolio Redesign',
    'Ship 3 updated case studies.',
    'creative',
    'long-term',
    CURRENT_DATE + 21,
    '[{"id":"m-3","title":"Draft case study 1","completed":false}]'::jsonb,
    false,
    150
  )
ON CONFLICT (id) DO NOTHING;
