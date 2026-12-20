import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { AUTO_BADGE_DEFINITIONS, xpForNextLevel } from '../constants';
import {
  fetchPersonalPlannerData,
  importLocalStateToCloud,
  insertAchievement,
  insertActivity,
  insertGoalWithMilestones,
  insertTask,
  markLocalImportHandled,
  removeAchievement,
  removeActivity,
  removeGoal,
  removeTask,
  updateActivityCompleted,
  updateGoalCompleted,
  updateMilestoneCompleted,
  updateTaskCompleted,
  upsertAutoBadges,
  upsertUserSettings,
  upsertUserStats,
} from '../data/plannerApi';
import type {
  AchievementEntry,
  AchievementSize,
  ActivityBlock,
  AppSettings,
  AppState,
  Category,
  CelebrationEvent,
  GoalItem,
  TaskItem,
  UserStats,
} from '../types';
import {
  playGoalCompleteSound,
  playLevelUpSound,
  playTaskCompleteSound,
} from '../utils/audio';
import {
  getEncouragementMessage,
  triggerBigConfetti,
  triggerTaskConfetti,
} from '../utils/celebrations';
import { getTodayStr } from '../utils/notifications';

const LEGACY_STORAGE_KEY = 'spark_and_grow_state_v1';

export interface LocalImportSummary {
  activities: number;
  tasks: number;
  goals: number;
  achievements: number;
}

function createEmptyState(): AppState {
  return {
    activities: [],
    tasks: [],
    goals: [],
    achievements: [],
    settings: {
      userName: 'Friend',
      soundEnabled: true,
      darkMode: false,
      notificationsEnabled: false,
      dailyNudgeTime: '19:00',
      showFaithFeatures: true,
    },
    stats: {
      xp: 0,
      level: 1,
      streak: 0,
      totalTasksCompleted: 0,
      totalGoalsCompleted: 0,
      totalActivitiesCompleted: 0,
    },
  };
}

function readLegacyLocalState(): { data: Partial<AppState>; summary: LocalImportSummary } | null {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState> | null;
    if (!parsed || typeof parsed !== 'object') return null;

    const activities = Array.isArray(parsed.activities) ? parsed.activities.length : 0;
    const tasks = Array.isArray(parsed.tasks) ? parsed.tasks.length : 0;
    const goals = Array.isArray(parsed.goals) ? parsed.goals.length : 0;
    const achievements = Array.isArray(parsed.achievements) ? parsed.achievements.length : 0;

    if (activities + tasks + goals + achievements === 0) return null;
    return { data: parsed, summary: { activities, tasks, goals, achievements } };
  } catch {
    return null;
  }
}

function addDaysStr(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

interface RewardResult {
  nextState: AppState;
  newBadges: AchievementEntry[];
  nextStats: UserStats;
  event: CelebrationEvent;
  bigCelebration: boolean;
  leveledUp: boolean;
}

function computeRewardAndBadges(
  draft: AppState,
  xpGain: number,
  kind: CelebrationEvent['kind'],
  title: string
): RewardResult {
  const today = getTodayStr();
  let { xp, level, streak, lastActiveDate } = draft.stats;

  if (lastActiveDate !== today) {
    const yesterday = addDaysStr(today, -1);
    streak = lastActiveDate === yesterday ? streak + 1 : 1;
    lastActiveDate = today;
  }

  xp += xpGain;
  let leveledUp = false;
  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level += 1;
    leveledUp = true;
  }

  const nextStats: UserStats = { ...draft.stats, xp, level, streak, lastActiveDate };
  const updated: AppState = { ...draft, stats: nextStats };

  const existingKeys = new Set(updated.achievements.map((a) => a.badgeKey).filter(Boolean));
  const newBadges: AchievementEntry[] = [];
  for (const def of AUTO_BADGE_DEFINITIONS) {
    if (!existingKeys.has(def.key) && def.check(updated)) {
      newBadges.push({
        id: crypto.randomUUID(),
        title: def.title,
        description: def.description,
        size: 'badge',
        category: def.category,
        unlockedAt: new Date().toISOString(),
        icon: def.icon,
        isAutoBadge: true,
        badgeKey: def.key,
      });
    }
  }
  if (newBadges.length > 0) {
    updated.achievements = [...newBadges, ...updated.achievements];
  }

  const bigCelebration = leveledUp || kind === 'goal' || kind === 'achievement';
  const event: CelebrationEvent = leveledUp
    ? {
        id: crypto.randomUUID(),
        title: `Level ${level} Unlocked!`,
        subtitle: getEncouragementMessage('levelup'),
        xp: xpGain,
        kind: 'levelup',
      }
    : {
        id: crypto.randomUUID(),
        title,
        subtitle: getEncouragementMessage(kind),
        xp: xpGain,
        kind,
      };

  return { nextState: updated, newBadges, nextStats, event, bigCelebration, leveledUp };
}

export function usePlannerStore() {
  const { user, profile } = useAuth();
  const userId = user?.id ?? null;

  const [state, setState] = useState<AppState>(createEmptyState);
  const [loading, setLoading] = useState(Boolean(userId));
  const [syncError, setSyncError] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<CelebrationEvent | null>(null);
  const [pendingLocalImport, setPendingLocalImport] = useState<LocalImportSummary | null>(null);
  const [importingLocal, setImportingLocal] = useState(false);

  const stateRef = useRef<AppState>(state);
  const loadSeqRef = useRef(0);
  const pendingLocalDataRef = useRef<Partial<AppState> | null>(null);

  const commitState = useCallback((next: AppState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const triggerFeedback = useCallback((reward: RewardResult) => {
    const soundOn = reward.nextState.settings.soundEnabled;
    if (reward.leveledUp) {
      triggerBigConfetti();
      playLevelUpSound(soundOn);
    } else if (reward.bigCelebration) {
      triggerBigConfetti();
      playGoalCompleteSound(soundOn);
    } else {
      triggerTaskConfetti();
      playTaskCompleteSound(soundOn);
    }
    setCelebration(reward.event);
  }, []);

  const loadFromCloud = useCallback(async (uid: string) => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    try {
      const payload = await fetchPersonalPlannerData(uid);
      if (seq !== loadSeqRef.current) return;

      const next: AppState = {
        activities: payload.activities,
        tasks: payload.tasks,
        goals: payload.goals,
        achievements: payload.achievements,
        stats: payload.stats,
        settings: {
          ...payload.settings,
          userName: profile?.display_name || 'Friend',
          darkMode: stateRef.current.settings.darkMode,
        },
      };
      commitState(next);

      if (!payload.localDataImportedAt) {
        const legacy = readLegacyLocalState();
        if (legacy) {
          pendingLocalDataRef.current = legacy.data;
          setPendingLocalImport(legacy.summary);
        } else {
          pendingLocalDataRef.current = null;
          setPendingLocalImport(null);
        }
      } else {
        pendingLocalDataRef.current = null;
        setPendingLocalImport(null);
      }
    } catch (err) {
      if (seq !== loadSeqRef.current) return;
      setSyncError(err instanceof Error ? `Couldn't load your planner: ${err.message}` : "Couldn't load your planner.");
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commitState]);

  useEffect(() => {
    if (!userId) {
      loadSeqRef.current++;
      pendingLocalDataRef.current = null;
      stateRef.current = createEmptyState();
      return;
    }
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadFromCloud(userId);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, loadFromCloud]);

  const handleWriteError = useCallback(
    (message: string) => {
      setSyncError(`Couldn't save that change (${message}). Syncing latest data…`);
      if (userId) void loadFromCloud(userId);
    },
    [userId, loadFromCloud]
  );

  // Activities
  const addActivity = useCallback(
    (input: Omit<ActivityBlock, 'id' | 'completed'>) => {
      if (!userId) return;
      const newActivity: ActivityBlock = {
        ...input,
        id: crypto.randomUUID(),
        completed: false,
      };
      const prev = stateRef.current;
      commitState({
        ...prev,
        activities: [...prev.activities, newActivity].sort((a, b) => a.startTime.localeCompare(b.startTime)),
      });
      void insertActivity(userId, newActivity).then(({ error }) => {
        if (error) handleWriteError(error);
      });
    },
    [userId, commitState, handleWriteError]
  );

  const toggleActivity = useCallback(
    (id: string) => {
      if (!userId) return;
      const prev = stateRef.current;
      const target = prev.activities.find((a) => a.id === id);
      if (!target) return;

      const nowDone = !target.completed;
      const nextActivities = prev.activities.map((a) => (a.id === id ? { ...a, completed: nowDone } : a));
      const nextStatsBase: UserStats = {
        ...prev.stats,
        totalActivitiesCompleted: Math.max(0, prev.stats.totalActivitiesCompleted + (nowDone ? 1 : -1)),
      };
      const draft: AppState = { ...prev, activities: nextActivities, stats: nextStatsBase };

      if (nowDone) {
        const reward = computeRewardAndBadges(draft, 25, 'activity', `Activity Complete: ${target.title}`);
        commitState(reward.nextState);
        triggerFeedback(reward);
        void Promise.all([
          updateActivityCompleted(id, true),
          upsertUserStats(userId, reward.nextStats),
          upsertAutoBadges(userId, reward.newBadges),
        ]).then((results) => {
          const failed = results.find((r) => r.error);
          if (failed?.error) handleWriteError(failed.error);
        });
      } else {
        commitState(draft);
        void Promise.all([
          updateActivityCompleted(id, false),
          upsertUserStats(userId, nextStatsBase),
        ]).then((results) => {
          const failed = results.find((r) => r.error);
          if (failed?.error) handleWriteError(failed.error);
        });
      }
    },
    [userId, commitState, triggerFeedback, handleWriteError]
  );

  const deleteActivity = useCallback(
    (id: string) => {
      if (!userId) return;
      const prev = stateRef.current;
      commitState({ ...prev, activities: prev.activities.filter((a) => a.id !== id) });
      void removeActivity(id).then(({ error }) => {
        if (error) handleWriteError(error);
      });
    },
    [userId, commitState, handleWriteError]
  );

  // Tasks
  const addTask = useCallback(
    (input: Omit<TaskItem, 'id' | 'completed' | 'xpReward'>) => {
      if (!userId) return;
      const xpReward = input.priority === 'high' ? 35 : input.priority === 'medium' ? 25 : 15;
      const newTask: TaskItem = {
        ...input,
        id: crypto.randomUUID(),
        completed: false,
        xpReward,
      };
      const prev = stateRef.current;
      commitState({ ...prev, tasks: [newTask, ...prev.tasks] });
      void insertTask(userId, newTask).then(({ error }) => {
        if (error) handleWriteError(error);
      });
    },
    [userId, commitState, handleWriteError]
  );

  const toggleTask = useCallback(
    (id: string) => {
      if (!userId) return;
      const prev = stateRef.current;
      const target = prev.tasks.find((t) => t.id === id);
      if (!target) return;

      const nowDone = !target.completed;
      const completedAt = nowDone ? new Date().toISOString() : undefined;
      const nextTasks = prev.tasks.map((t) => (t.id === id ? { ...t, completed: nowDone, completedAt } : t));
      const nextStatsBase: UserStats = {
        ...prev.stats,
        totalTasksCompleted: Math.max(0, prev.stats.totalTasksCompleted + (nowDone ? 1 : -1)),
      };
      const draft: AppState = { ...prev, tasks: nextTasks, stats: nextStatsBase };

      if (nowDone) {
        const reward = computeRewardAndBadges(draft, target.xpReward, 'task', `Task Done: ${target.title}`);
        commitState(reward.nextState);
        triggerFeedback(reward);
        void Promise.all([
          updateTaskCompleted(id, true, completedAt),
          upsertUserStats(userId, reward.nextStats),
          upsertAutoBadges(userId, reward.newBadges),
        ]).then((results) => {
          const failed = results.find((r) => r.error);
          if (failed?.error) handleWriteError(failed.error);
        });
      } else {
        commitState(draft);
        void Promise.all([
          updateTaskCompleted(id, false),
          upsertUserStats(userId, nextStatsBase),
        ]).then((results) => {
          const failed = results.find((r) => r.error);
          if (failed?.error) handleWriteError(failed.error);
        });
      }
    },
    [userId, commitState, triggerFeedback, handleWriteError]
  );

  const deleteTask = useCallback(
    (id: string) => {
      if (!userId) return;
      const prev = stateRef.current;
      commitState({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) });
      void removeTask(id).then(({ error }) => {
        if (error) handleWriteError(error);
      });
    },
    [userId, commitState, handleWriteError]
  );

  // Goals
  const addGoal = useCallback(
    (input: {
      title: string;
      description?: string;
      category: Category;
      timeframe: 'short-term' | 'long-term';
      targetDate: string;
      milestoneTitles: string[];
    }) => {
      if (!userId) return;
      const newGoal: GoalItem = {
        id: crypto.randomUUID(),
        title: input.title,
        description: input.description,
        category: input.category,
        timeframe: input.timeframe,
        targetDate: input.targetDate,
        milestones: input.milestoneTitles
          .map((t) => t.trim())
          .filter(Boolean)
          .map((title) => ({ id: crypto.randomUUID(), title, completed: false })),
        completed: false,
        xpReward: input.timeframe === 'long-term' ? 150 : 100,
      };
      const prev = stateRef.current;
      commitState({ ...prev, goals: [newGoal, ...prev.goals] });
      void insertGoalWithMilestones(userId, newGoal).then(({ error }) => {
        if (error) handleWriteError(error);
      });
    },
    [userId, commitState, handleWriteError]
  );

  const toggleGoalMilestone = useCallback(
    (goalId: string, milestoneId: string) => {
      if (!userId) return;
      const prev = stateRef.current;
      const goal = prev.goals.find((g) => g.id === goalId);
      if (!goal) return;
      const ms = goal.milestones.find((m) => m.id === milestoneId);
      if (!ms) return;

      const nowDone = !ms.completed;
      const nextGoals = prev.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              milestones: g.milestones.map((m) => (m.id === milestoneId ? { ...m, completed: nowDone } : m)),
            }
          : g
      );
      const draft: AppState = { ...prev, goals: nextGoals };

      if (nowDone) {
        const reward = computeRewardAndBadges(draft, 20, 'task', `Milestone Reached: ${ms.title}`);
        commitState(reward.nextState);
        triggerFeedback(reward);
        void Promise.all([
          updateMilestoneCompleted(milestoneId, true),
          upsertUserStats(userId, reward.nextStats),
          upsertAutoBadges(userId, reward.newBadges),
        ]).then((results) => {
          const failed = results.find((r) => r.error);
          if (failed?.error) handleWriteError(failed.error);
        });
      } else {
        commitState(draft);
        void updateMilestoneCompleted(milestoneId, false).then(({ error }) => {
          if (error) handleWriteError(error);
        });
      }
    },
    [userId, commitState, triggerFeedback, handleWriteError]
  );

  const toggleGoalComplete = useCallback(
    (goalId: string) => {
      if (!userId) return;
      const prev = stateRef.current;
      const target = prev.goals.find((g) => g.id === goalId);
      if (!target) return;

      const nowDone = !target.completed;
      const completedAt = nowDone ? new Date().toISOString() : undefined;
      const nextGoals = prev.goals.map((g) =>
        g.id === goalId ? { ...g, completed: nowDone, completedAt } : g
      );

      let goalAch: AchievementEntry | null = null;
      let nextAchievements = prev.achievements;
      if (nowDone) {
        goalAch = {
          id: crypto.randomUUID(),
          title: `Achieved Goal: ${target.title}`,
          description: target.description || 'Completed a personal goal!',
          size: 'big',
          category: target.category,
          unlockedAt: new Date().toISOString(),
          icon: '🏆',
        };
        nextAchievements = [goalAch, ...nextAchievements];
      }

      const nextStatsBase: UserStats = {
        ...prev.stats,
        totalGoalsCompleted: Math.max(0, prev.stats.totalGoalsCompleted + (nowDone ? 1 : -1)),
      };
      const draft: AppState = {
        ...prev,
        goals: nextGoals,
        achievements: nextAchievements,
        stats: nextStatsBase,
      };

      if (nowDone) {
        const reward = computeRewardAndBadges(draft, target.xpReward, 'goal', `Goal Crushed: ${target.title}`);
        commitState(reward.nextState);
        triggerFeedback(reward);
        void Promise.all([
          updateGoalCompleted(goalId, true, completedAt),
          goalAch ? insertAchievement(userId, goalAch) : Promise.resolve({ error: null }),
          upsertUserStats(userId, reward.nextStats),
          upsertAutoBadges(userId, reward.newBadges),
        ]).then((results) => {
          const failed = results.find((r) => r.error);
          if (failed?.error) handleWriteError(failed.error);
        });
      } else {
        commitState(draft);
        void Promise.all([
          updateGoalCompleted(goalId, false),
          upsertUserStats(userId, nextStatsBase),
        ]).then((results) => {
          const failed = results.find((r) => r.error);
          if (failed?.error) handleWriteError(failed.error);
        });
      }
    },
    [userId, commitState, triggerFeedback, handleWriteError]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      if (!userId) return;
      const prev = stateRef.current;
      commitState({ ...prev, goals: prev.goals.filter((g) => g.id !== id) });
      void removeGoal(id).then(({ error }) => {
        if (error) handleWriteError(error);
      });
    },
    [userId, commitState, handleWriteError]
  );

  // Achievements (Small & Big Wins)
  const addAchievement = useCallback(
    (input: {
      title: string;
      description: string;
      size: AchievementSize;
      category: Category;
      icon: string;
    }) => {
      if (!userId) return;
      const prev = stateRef.current;
      const entry: AchievementEntry = {
        id: crypto.randomUUID(),
        ...input,
        unlockedAt: new Date().toISOString(),
      };
      const xp = input.size === 'big' ? 75 : 30;
      const draft: AppState = {
        ...prev,
        achievements: [entry, ...prev.achievements],
      };
      const reward = computeRewardAndBadges(
        draft,
        xp,
        input.size === 'big' ? 'achievement' : 'task',
        `${input.size === 'big' ? 'Big Win' : 'Small Win'}: ${input.title}`
      );
      commitState(reward.nextState);
      triggerFeedback(reward);
      void Promise.all([
        insertAchievement(userId, entry),
        upsertUserStats(userId, reward.nextStats),
        upsertAutoBadges(userId, reward.newBadges),
      ]).then((results) => {
        const failed = results.find((r) => r.error);
        if (failed?.error) handleWriteError(failed.error);
      });
    },
    [userId, commitState, triggerFeedback, handleWriteError]
  );

  const deleteAchievement = useCallback(
    (id: string) => {
      if (!userId) return;
      const prev = stateRef.current;
      commitState({ ...prev, achievements: prev.achievements.filter((a) => a.id !== id) });
      void removeAchievement(id).then(({ error }) => {
        if (error) handleWriteError(error);
      });
    },
    [userId, commitState, handleWriteError]
  );

  // Settings & Data Export
  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      if (!userId) return;
      const prev = stateRef.current;
      commitState({
        ...prev,
        settings: { ...prev.settings, ...patch },
      });
      const hasCloudPatch =
        patch.soundEnabled !== undefined ||
        patch.notificationsEnabled !== undefined ||
        patch.dailyNudgeTime !== undefined ||
        patch.showFaithFeatures !== undefined;
      if (hasCloudPatch) {
        void upsertUserSettings(userId, {
          soundEnabled: patch.soundEnabled,
          notificationsEnabled: patch.notificationsEnabled,
          dailyNudgeTime: patch.dailyNudgeTime,
          showFaithFeatures: patch.showFaithFeatures,
        }).then(({ error }) => {
          if (error) handleWriteError(error);
        });
      }
    },
    [userId, commitState, handleWriteError]
  );

  const exportBackup = useCallback(() => {
    const blob = new Blob([JSON.stringify(stateRef.current, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spark-and-grow-backup-${getTodayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  // One-time legacy local data import
  const importLocalData = useCallback(async () => {
    if (!userId || !pendingLocalDataRef.current) return;
    setImportingLocal(true);
    setSyncError(null);
    const { error } = await importLocalStateToCloud(userId, pendingLocalDataRef.current, stateRef.current.stats);
    setImportingLocal(false);
    if (error) {
      setSyncError(`Couldn't import your local data: ${error}`);
      return;
    }
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // ignore
    }
    pendingLocalDataRef.current = null;
    setPendingLocalImport(null);
    await loadFromCloud(userId);
  }, [userId, loadFromCloud]);

  const dismissLocalImport = useCallback(async () => {
    if (!userId) return;
    pendingLocalDataRef.current = null;
    setPendingLocalImport(null);
    const { error } = await markLocalImportHandled(userId);
    if (error) handleWriteError(error);
  }, [userId, handleWriteError]);

  const reload = useCallback(() => {
    if (userId) return loadFromCloud(userId);
    return Promise.resolve();
  }, [userId, loadFromCloud]);

  return {
    state: userId ? state : createEmptyState(),
    loading: userId ? loading : false,
    syncError: userId ? syncError : null,
    clearSyncError: () => setSyncError(null),
    reload,
    celebration,
    dismissCelebration: () => setCelebration(null),
    pendingLocalImport: userId ? pendingLocalImport : null,
    importingLocal,
    importLocalData,
    dismissLocalImport,
    addActivity,
    toggleActivity,
    deleteActivity,
    addTask,
    toggleTask,
    deleteTask,
    addGoal,
    toggleGoalMilestone,
    toggleGoalComplete,
    deleteGoal,
    addAchievement,
    deleteAchievement,
    updateSettings,
    exportBackup,
  };
}
