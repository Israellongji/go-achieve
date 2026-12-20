import { supabase } from '../lib/supabase';
import type {
  AchievementEntry,
  AchievementSize,
  ActivityBlock,
  AppSettings,
  AppState,
  Category,
  GoalItem,
  GoalMilestone,
  Priority,
  TaskItem,
  TaskScope,
  UserStats,
} from '../types';

export interface CloudPlannerPayload {
  activities: ActivityBlock[];
  tasks: TaskItem[];
  goals: GoalItem[];
  achievements: AchievementEntry[];
  stats: UserStats;
  settings: Omit<AppSettings, 'userName' | 'darkMode'>;
  localDataImportedAt: string | null;
}

interface ActivityRow {
  id: string;
  title: string;
  date: string;
  start_time: string;
  end_time: string;
  category: Category;
  completed: boolean;
  notes: string | null;
}

interface TaskRow {
  id: string;
  title: string;
  scope: TaskScope;
  due_date: string;
  due_time: string | null;
  priority: Priority;
  category: Category;
  completed: boolean;
  completed_at: string | null;
  xp_reward: number;
}

interface MilestoneRow {
  id: string;
  title: string;
  completed: boolean;
  position: number;
}

interface GoalRow {
  id: string;
  title: string;
  description: string | null;
  category: Category;
  timeframe: 'short-term' | 'long-term';
  target_date: string;
  completed: boolean;
  completed_at: string | null;
  xp_reward: number;
  goal_milestones: MilestoneRow[] | null;
}

interface AchievementRow {
  id: string;
  title: string;
  description: string;
  size: AchievementSize;
  category: Category;
  icon: string;
  is_auto_badge: boolean;
  badge_key: string | null;
  unlocked_at: string;
}

interface UserStatsRow {
  xp: number;
  level: number;
  streak: number;
  last_active_date: string | null;
  total_tasks_completed: number;
  total_goals_completed: number;
  total_activities_completed: number;
}

interface UserSettingsRow {
  sound_enabled: boolean;
  notifications_enabled: boolean;
  daily_nudge_time: string;
  show_faith_features: boolean;
  local_data_imported_at: string | null;
}

function normalizeTime(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  return value.slice(0, 5);
}

function dbTime(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.slice(0, 5);
}

function mapActivity(row: ActivityRow): ActivityBlock {
  return {
    id: row.id,
    title: row.title,
    date: row.date,
    startTime: normalizeTime(row.start_time) || '09:00',
    endTime: normalizeTime(row.end_time) || '10:00',
    category: row.category,
    completed: row.completed,
    notes: row.notes ?? undefined,
  };
}

function mapTask(row: TaskRow): TaskItem {
  return {
    id: row.id,
    title: row.title,
    scope: row.scope,
    dueDate: row.due_date,
    dueTime: normalizeTime(row.due_time),
    priority: row.priority,
    category: row.category,
    completed: row.completed,
    completedAt: row.completed_at ?? undefined,
    xpReward: row.xp_reward,
  };
}

function mapGoal(row: GoalRow): GoalItem {
  const milestones: GoalMilestone[] = [...(row.goal_milestones ?? [])]
    .sort((a, b) => a.position - b.position)
    .map((m) => ({
      id: m.id,
      title: m.title,
      completed: m.completed,
    }));

  return {
    id: row.id,
    title: row.title,
    description: row.description ?? undefined,
    category: row.category,
    timeframe: row.timeframe,
    targetDate: row.target_date,
    milestones,
    completed: row.completed,
    completedAt: row.completed_at ?? undefined,
    xpReward: row.xp_reward,
  };
}

function mapAchievement(row: AchievementRow): AchievementEntry {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    size: row.size,
    category: row.category,
    unlockedAt: row.unlocked_at,
    icon: row.icon,
    isAutoBadge: row.is_auto_badge,
    badgeKey: row.badge_key ?? undefined,
  };
}

const DEFAULT_STATS: UserStats = {
  xp: 0,
  level: 1,
  streak: 0,
  totalTasksCompleted: 0,
  totalGoalsCompleted: 0,
  totalActivitiesCompleted: 0,
};

const DEFAULT_CLOUD_SETTINGS: Omit<AppSettings, 'userName' | 'darkMode'> = {
  soundEnabled: true,
  notificationsEnabled: false,
  dailyNudgeTime: '19:00',
  showFaithFeatures: true,
};

export async function fetchPersonalPlannerData(userId: string): Promise<CloudPlannerPayload> {
  const [actRes, taskRes, goalRes, achRes, statsRes, settingsRes] = await Promise.all([
    supabase
      .from('activities')
      .select('id, title, date, start_time, end_time, category, completed, notes')
      .eq('owner_id', userId)
      .order('date', { ascending: true })
      .order('start_time', { ascending: true }),
    supabase
      .from('tasks')
      .select('id, title, scope, due_date, due_time, priority, category, completed, completed_at, xp_reward')
      .eq('owner_id', userId)
      .is('couple_id', null)
      .order('created_at', { ascending: false }),
    supabase
      .from('goals')
      .select(
        'id, title, description, category, timeframe, target_date, completed, completed_at, xp_reward, goal_milestones(id, title, completed, position)'
      )
      .eq('owner_id', userId)
      .is('couple_id', null)
      .order('created_at', { ascending: false }),
    supabase
      .from('achievements')
      .select('id, title, description, size, category, icon, is_auto_badge, badge_key, unlocked_at')
      .eq('owner_id', userId)
      .is('couple_id', null)
      .order('unlocked_at', { ascending: false }),
    supabase
      .from('user_stats')
      .select('xp, level, streak, last_active_date, total_tasks_completed, total_goals_completed, total_activities_completed')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('user_settings')
      .select('sound_enabled, notifications_enabled, daily_nudge_time, show_faith_features, local_data_imported_at')
      .eq('user_id', userId)
      .maybeSingle(),
  ]);

  const firstError =
    actRes.error || taskRes.error || goalRes.error || achRes.error || statsRes.error || settingsRes.error;
  if (firstError) {
    throw new Error(firstError.message);
  }

  const statsRow = statsRes.data as UserStatsRow | null;
  const settingsRow = settingsRes.data as UserSettingsRow | null;

  return {
    activities: ((actRes.data as ActivityRow[]) ?? []).map(mapActivity),
    tasks: ((taskRes.data as TaskRow[]) ?? []).map(mapTask),
    goals: ((goalRes.data as GoalRow[]) ?? []).map(mapGoal),
    achievements: ((achRes.data as AchievementRow[]) ?? []).map(mapAchievement),
    stats: statsRow
      ? {
          xp: statsRow.xp,
          level: statsRow.level,
          streak: statsRow.streak,
          lastActiveDate: statsRow.last_active_date ?? undefined,
          totalTasksCompleted: statsRow.total_tasks_completed,
          totalGoalsCompleted: statsRow.total_goals_completed,
          totalActivitiesCompleted: statsRow.total_activities_completed,
        }
      : { ...DEFAULT_STATS },
    settings: settingsRow
      ? {
          soundEnabled: settingsRow.sound_enabled,
          notificationsEnabled: settingsRow.notifications_enabled,
          dailyNudgeTime: normalizeTime(settingsRow.daily_nudge_time) || '19:00',
          showFaithFeatures: settingsRow.show_faith_features,
        }
      : { ...DEFAULT_CLOUD_SETTINGS },
    localDataImportedAt: settingsRow?.local_data_imported_at ?? null,
  };
}

// ---------------------------------------------------------------------------
// Activities
// ---------------------------------------------------------------------------
export async function insertActivity(userId: string, activity: ActivityBlock): Promise<{ error: string | null }> {
  const { error } = await supabase.from('activities').insert({
    id: activity.id,
    owner_id: userId,
    title: activity.title,
    date: activity.date,
    start_time: dbTime(activity.startTime),
    end_time: dbTime(activity.endTime),
    category: activity.category,
    completed: activity.completed,
    notes: activity.notes ?? null,
  });
  return { error: error ? error.message : null };
}

export async function updateActivityCompleted(id: string, completed: boolean): Promise<{ error: string | null }> {
  const { error } = await supabase.from('activities').update({ completed }).eq('id', id);
  return { error: error ? error.message : null };
}

export async function removeActivity(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('activities').delete().eq('id', id);
  return { error: error ? error.message : null };
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------
export async function insertTask(userId: string, task: TaskItem): Promise<{ error: string | null }> {
  const { error } = await supabase.from('tasks').insert({
    id: task.id,
    owner_id: userId,
    title: task.title,
    scope: task.scope,
    due_date: task.dueDate,
    due_time: dbTime(task.dueTime),
    priority: task.priority,
    category: task.category,
    completed: task.completed,
    completed_at: task.completedAt ?? null,
    xp_reward: task.xpReward,
  });
  return { error: error ? error.message : null };
}

export async function updateTaskCompleted(
  id: string,
  completed: boolean,
  completedAt?: string
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('tasks')
    .update({ completed, completed_at: completed ? (completedAt ?? new Date().toISOString()) : null })
    .eq('id', id);
  return { error: error ? error.message : null };
}

export async function removeTask(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('tasks').delete().eq('id', id);
  return { error: error ? error.message : null };
}

// ---------------------------------------------------------------------------
// Goals & Milestones
// ---------------------------------------------------------------------------
export async function insertGoalWithMilestones(userId: string, goal: GoalItem): Promise<{ error: string | null }> {
  const { error: goalError } = await supabase.from('goals').insert({
    id: goal.id,
    owner_id: userId,
    title: goal.title,
    description: goal.description ?? null,
    category: goal.category,
    timeframe: goal.timeframe,
    target_date: goal.targetDate,
    completed: goal.completed,
    completed_at: goal.completedAt ?? null,
    xp_reward: goal.xpReward,
  });
  if (goalError) return { error: goalError.message };

  if (goal.milestones.length > 0) {
    const milestoneRows = goal.milestones.map((m, index) => ({
      id: m.id,
      goal_id: goal.id,
      title: m.title,
      completed: m.completed,
      position: index,
    }));
    const { error: msError } = await supabase.from('goal_milestones').insert(milestoneRows);
    if (msError) return { error: msError.message };
  }
  return { error: null };
}

export async function updateMilestoneCompleted(
  milestoneId: string,
  completed: boolean
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('goal_milestones').update({ completed }).eq('id', milestoneId);
  return { error: error ? error.message : null };
}

export async function updateGoalCompleted(
  id: string,
  completed: boolean,
  completedAt?: string
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('goals')
    .update({ completed, completed_at: completed ? (completedAt ?? new Date().toISOString()) : null })
    .eq('id', id);
  return { error: error ? error.message : null };
}

export async function removeGoal(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('goals').delete().eq('id', id);
  return { error: error ? error.message : null };
}

// ---------------------------------------------------------------------------
// Achievements & Badges
// ---------------------------------------------------------------------------
export async function insertAchievement(
  userId: string,
  achievement: AchievementEntry
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('achievements').insert({
    id: achievement.id,
    owner_id: userId,
    title: achievement.title,
    description: achievement.description,
    size: achievement.size,
    category: achievement.category,
    icon: achievement.icon,
    is_auto_badge: Boolean(achievement.isAutoBadge),
    badge_key: achievement.badgeKey ?? null,
    unlocked_at: achievement.unlockedAt,
  });
  return { error: error ? error.message : null };
}

export async function upsertAutoBadges(
  userId: string,
  badges: AchievementEntry[]
): Promise<{ error: string | null }> {
  if (badges.length === 0) return { error: null };
  const rows = badges.map((b) => ({
    id: b.id,
    owner_id: userId,
    title: b.title,
    description: b.description,
    size: b.size,
    category: b.category,
    icon: b.icon,
    is_auto_badge: true,
    badge_key: b.badgeKey ?? null,
    unlocked_at: b.unlockedAt,
  }));
  const { error } = await supabase
    .from('achievements')
    .upsert(rows, { onConflict: 'owner_id,badge_key', ignoreDuplicates: true });
  return { error: error ? error.message : null };
}

export async function removeAchievement(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('achievements').delete().eq('id', id);
  return { error: error ? error.message : null };
}

// ---------------------------------------------------------------------------
// Stats & Settings
// ---------------------------------------------------------------------------
export async function upsertUserStats(userId: string, stats: UserStats): Promise<{ error: string | null }> {
  const { error } = await supabase.from('user_stats').upsert(
    {
      user_id: userId,
      xp: stats.xp,
      level: stats.level,
      streak: stats.streak,
      last_active_date: stats.lastActiveDate ?? null,
      total_tasks_completed: stats.totalTasksCompleted,
      total_goals_completed: stats.totalGoalsCompleted,
      total_activities_completed: stats.totalActivitiesCompleted,
    },
    { onConflict: 'user_id' }
  );
  return { error: error ? error.message : null };
}

export interface CloudSettingsPatch {
  soundEnabled?: boolean;
  notificationsEnabled?: boolean;
  dailyNudgeTime?: string;
  showFaithFeatures?: boolean;
  localDataImportedAt?: string;
}

export async function upsertUserSettings(
  userId: string,
  patch: CloudSettingsPatch
): Promise<{ error: string | null }> {
  const row: Record<string, unknown> = { user_id: userId };
  if (patch.soundEnabled !== undefined) row.sound_enabled = patch.soundEnabled;
  if (patch.notificationsEnabled !== undefined) row.notifications_enabled = patch.notificationsEnabled;
  if (patch.dailyNudgeTime !== undefined) row.daily_nudge_time = dbTime(patch.dailyNudgeTime) ?? '19:00';
  if (patch.showFaithFeatures !== undefined) row.show_faith_features = patch.showFaithFeatures;
  if (patch.localDataImportedAt !== undefined) row.local_data_imported_at = patch.localDataImportedAt;

  const { error } = await supabase.from('user_settings').upsert(row, { onConflict: 'user_id' });
  return { error: error ? error.message : null };
}

// ---------------------------------------------------------------------------
// One-time legacy localStorage import
// ---------------------------------------------------------------------------
export async function importLocalStateToCloud(
  userId: string,
  localState: Partial<AppState>,
  currentStats: UserStats
): Promise<{ error: string | null }> {
  try {
    const activities = Array.isArray(localState.activities) ? localState.activities : [];
    const tasks = Array.isArray(localState.tasks) ? localState.tasks : [];
    const goals = Array.isArray(localState.goals) ? localState.goals : [];
    const achievements = Array.isArray(localState.achievements) ? localState.achievements : [];

    if (activities.length > 0) {
      const { error } = await supabase.from('activities').insert(
        activities.map((a) => ({
          id: crypto.randomUUID(),
          owner_id: userId,
          title: (a.title || 'Activity').slice(0, 200),
          date: a.date,
          start_time: dbTime(a.startTime) ?? '09:00',
          end_time: dbTime(a.endTime) ?? '10:00',
          category: a.category || 'personal',
          completed: Boolean(a.completed),
          notes: a.notes ? a.notes.slice(0, 2000) : null,
        }))
      );
      if (error) return { error: error.message };
    }

    if (tasks.length > 0) {
      const { error } = await supabase.from('tasks').insert(
        tasks.map((t) => ({
          id: crypto.randomUUID(),
          owner_id: userId,
          title: (t.title || 'Task').slice(0, 200),
          scope: t.scope === 'weekly' ? 'weekly' : 'daily',
          due_date: t.dueDate,
          due_time: dbTime(t.dueTime),
          priority: t.priority || 'medium',
          category: t.category || 'personal',
          completed: Boolean(t.completed),
          completed_at: t.completedAt ?? null,
          xp_reward: Math.max(0, Math.min(500, Number(t.xpReward) || 25)),
        }))
      );
      if (error) return { error: error.message };
    }

    if (goals.length > 0) {
      const goalRows = goals.map((g) => ({
        newId: crypto.randomUUID(),
        source: g,
      }));
      const { error: goalsError } = await supabase.from('goals').insert(
        goalRows.map(({ newId, source: g }) => ({
          id: newId,
          owner_id: userId,
          title: (g.title || 'Goal').slice(0, 200),
          description: g.description ? g.description.slice(0, 2000) : null,
          category: g.category || 'personal',
          timeframe: g.timeframe === 'long-term' ? 'long-term' : 'short-term',
          target_date: g.targetDate,
          completed: Boolean(g.completed),
          completed_at: g.completedAt ?? null,
          xp_reward: Math.max(0, Math.min(1000, Number(g.xpReward) || 100)),
        }))
      );
      if (goalsError) return { error: goalsError.message };

      const milestoneRows = goalRows.flatMap(({ newId, source: g }) =>
        (Array.isArray(g.milestones) ? g.milestones : []).map((m, index) => ({
          id: crypto.randomUUID(),
          goal_id: newId,
          title: (m.title || 'Milestone').slice(0, 200),
          completed: Boolean(m.completed),
          position: index,
        }))
      );
      if (milestoneRows.length > 0) {
        const { error: msError } = await supabase.from('goal_milestones').insert(milestoneRows);
        if (msError) return { error: msError.message };
      }
    }

    if (achievements.length > 0) {
      const autoBadges = achievements.filter((a) => a.badgeKey);
      const customAch = achievements.filter((a) => !a.badgeKey);

      if (autoBadges.length > 0) {
        const { error } = await supabase.from('achievements').upsert(
          autoBadges.map((a) => ({
            id: crypto.randomUUID(),
            owner_id: userId,
            title: (a.title || 'Badge').slice(0, 200),
            description: (a.description || '').slice(0, 2000),
            size: a.size || 'badge',
            category: a.category || 'personal',
            icon: a.icon || '🌟',
            is_auto_badge: true,
            badge_key: a.badgeKey,
            unlocked_at: a.unlockedAt || new Date().toISOString(),
          })),
          { onConflict: 'owner_id,badge_key', ignoreDuplicates: true }
        );
        if (error) return { error: error.message };
      }

      if (customAch.length > 0) {
        const { error } = await supabase.from('achievements').insert(
          customAch.map((a) => ({
            id: crypto.randomUUID(),
            owner_id: userId,
            title: (a.title || 'Achievement').slice(0, 200),
            description: (a.description || '').slice(0, 2000),
            size: a.size || 'small',
            category: a.category || 'personal',
            icon: a.icon || '🏆',
            is_auto_badge: Boolean(a.isAutoBadge),
            badge_key: null,
            unlocked_at: a.unlockedAt || new Date().toISOString(),
          }))
        );
        if (error) return { error: error.message };
      }
    }

    // Merge stats: keep higher level (and its XP), max on streak & completion counts
    if (localState.stats) {
      const ls = localState.stats;
      const localLevel = Math.max(1, Number(ls.level) || 1);
      const localXp = Math.max(0, Number(ls.xp) || 0);
      const keepLocalLevel =
        localLevel > currentStats.level || (localLevel === currentStats.level && localXp > currentStats.xp);

      const merged: UserStats = {
        level: keepLocalLevel ? localLevel : currentStats.level,
        xp: keepLocalLevel ? localXp : currentStats.xp,
        streak: Math.max(currentStats.streak, Math.max(0, Number(ls.streak) || 0)),
        lastActiveDate:
          [currentStats.lastActiveDate, ls.lastActiveDate].filter(Boolean).sort().at(-1) ?? undefined,
        totalTasksCompleted: Math.max(
          currentStats.totalTasksCompleted,
          Math.max(0, Number(ls.totalTasksCompleted) || 0)
        ),
        totalGoalsCompleted: Math.max(
          currentStats.totalGoalsCompleted,
          Math.max(0, Number(ls.totalGoalsCompleted) || 0)
        ),
        totalActivitiesCompleted: Math.max(
          currentStats.totalActivitiesCompleted,
          Math.max(0, Number(ls.totalActivitiesCompleted) || 0)
        ),
      };
      const { error: statsError } = await upsertUserStats(userId, merged);
      if (statsError) return { error: statsError };
    }

    const { error: settingsError } = await upsertUserSettings(userId, {
      soundEnabled: localState.settings?.soundEnabled,
      dailyNudgeTime: localState.settings?.dailyNudgeTime,
      localDataImportedAt: new Date().toISOString(),
    });
    if (settingsError) return { error: settingsError };

    return { error: null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Failed to import local data.' };
  }
}

export async function markLocalImportHandled(userId: string): Promise<{ error: string | null }> {
  return upsertUserSettings(userId, { localDataImportedAt: new Date().toISOString() });
}
