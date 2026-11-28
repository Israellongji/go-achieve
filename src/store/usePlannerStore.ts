import { useCallback, useEffect, useState } from 'react';
import {
  AUTO_BADGE_DEFINITIONS,
  createInitialState,
  xpForNextLevel,
} from '../constants';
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

const STORAGE_KEY = 'spark_and_grow_state_v1';

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || !parsed.settings || !parsed.stats) return createInitialState();
    return parsed;
  } catch {
    return createInitialState();
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function addDaysStr(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function usePlannerStore() {
  const [state, setState] = useState<AppState>(loadState);
  const [celebration, setCelebration] = useState<CelebrationEvent | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.darkMode]);

  const applyRewardAndBadges = useCallback(
    (
      draft: AppState,
      xpGain: number,
      kind: CelebrationEvent['kind'],
      title: string
    ): AppState => {
      const today = getTodayStr();
      let { xp, level, streak, lastActiveDate } = draft.stats;

      // Update streak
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

      const nextStats = { ...draft.stats, xp, level, streak, lastActiveDate };
      const updated: AppState = { ...draft, stats: nextStats };

      // Check auto-badges
      const existingKeys = new Set(updated.achievements.map((a) => a.badgeKey).filter(Boolean));
      const newBadges: AchievementEntry[] = [];
      for (const def of AUTO_BADGE_DEFINITIONS) {
        if (!existingKeys.has(def.key) && def.check(updated)) {
          newBadges.push({
            id: uid('badge'),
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

      // Trigger confetti + sound + banner
      if (leveledUp) {
        triggerBigConfetti();
        playLevelUpSound(updated.settings.soundEnabled);
        setCelebration({
          id: uid('cel'),
          title: `Level ${level} Unlocked!`,
          subtitle: getEncouragementMessage('levelup'),
          xp: xpGain,
          kind: 'levelup',
        });
      } else if (kind === 'goal' || kind === 'achievement') {
        triggerBigConfetti();
        playGoalCompleteSound(updated.settings.soundEnabled);
        setCelebration({
          id: uid('cel'),
          title,
          subtitle: getEncouragementMessage(kind),
          xp: xpGain,
          kind,
        });
      } else {
        triggerTaskConfetti();
        playTaskCompleteSound(updated.settings.soundEnabled);
        setCelebration({
          id: uid('cel'),
          title,
          subtitle: getEncouragementMessage(kind),
          xp: xpGain,
          kind,
        });
      }

      return updated;
    },
    []
  );

  // Activities
  const addActivity = useCallback((input: Omit<ActivityBlock, 'id' | 'completed'>) => {
    setState((prev) => ({
      ...prev,
      activities: [...prev.activities, { ...input, id: uid('act'), completed: false }].sort((a, b) =>
        a.startTime.localeCompare(b.startTime)
      ),
    }));
  }, []);

  const toggleActivity = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.activities.find((a) => a.id === id);
        if (!target) return prev;
        const nowDone = !target.completed;
        const nextActivities = prev.activities.map((a) =>
          a.id === id ? { ...a, completed: nowDone } : a
        );
        const draft: AppState = {
          ...prev,
          activities: nextActivities,
          stats: {
            ...prev.stats,
            totalActivitiesCompleted: Math.max(
              0,
              prev.stats.totalActivitiesCompleted + (nowDone ? 1 : -1)
            ),
          },
        };
        if (nowDone) {
          return applyRewardAndBadges(draft, 25, 'activity', `Activity Complete: ${target.title}`);
        }
        return draft;
      });
    },
    [applyRewardAndBadges]
  );

  const deleteActivity = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      activities: prev.activities.filter((a) => a.id !== id),
    }));
  }, []);

  // Tasks
  const addTask = useCallback((input: Omit<TaskItem, 'id' | 'completed' | 'xpReward'>) => {
    const xpReward = input.priority === 'high' ? 35 : input.priority === 'medium' ? 25 : 15;
    setState((prev) => ({
      ...prev,
      tasks: [{ ...input, id: uid('task'), completed: false, xpReward }, ...prev.tasks],
    }));
  }, []);

  const toggleTask = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.tasks.find((t) => t.id === id);
        if (!target) return prev;
        const nowDone = !target.completed;
        const nextTasks = prev.tasks.map((t) =>
          t.id === id
            ? { ...t, completed: nowDone, completedAt: nowDone ? new Date().toISOString() : undefined }
            : t
        );
        const draft: AppState = {
          ...prev,
          tasks: nextTasks,
          stats: {
            ...prev.stats,
            totalTasksCompleted: Math.max(0, prev.stats.totalTasksCompleted + (nowDone ? 1 : -1)),
          },
        };
        if (nowDone) {
          return applyRewardAndBadges(draft, target.xpReward, 'task', `Task Done: ${target.title}`);
        }
        return draft;
      });
    },
    [applyRewardAndBadges]
  );

  const deleteTask = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  }, []);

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
      const newGoal: GoalItem = {
        id: uid('goal'),
        title: input.title,
        description: input.description,
        category: input.category,
        timeframe: input.timeframe,
        targetDate: input.targetDate,
        milestones: input.milestoneTitles
          .map((t) => t.trim())
          .filter(Boolean)
          .map((title) => ({ id: uid('ms'), title, completed: false })),
        completed: false,
        xpReward: input.timeframe === 'long-term' ? 150 : 100,
      };
      setState((prev) => ({ ...prev, goals: [newGoal, ...prev.goals] }));
    },
    []
  );

  const toggleGoalMilestone = useCallback(
    (goalId: string, milestoneId: string) => {
      setState((prev) => {
        const goal = prev.goals.find((g) => g.id === goalId);
        if (!goal) return prev;
        const ms = goal.milestones.find((m) => m.id === milestoneId);
        if (!ms) return prev;
        const nowDone = !ms.completed;
        const nextGoals = prev.goals.map((g) =>
          g.id === goalId
            ? {
                ...g,
                milestones: g.milestones.map((m) =>
                  m.id === milestoneId ? { ...m, completed: nowDone } : m
                ),
              }
            : g
        );
        const draft: AppState = { ...prev, goals: nextGoals };
        if (nowDone) {
          return applyRewardAndBadges(draft, 20, 'task', `Milestone Reached: ${ms.title}`);
        }
        return draft;
      });
    },
    [applyRewardAndBadges]
  );

  const toggleGoalComplete = useCallback(
    (goalId: string) => {
      setState((prev) => {
        const target = prev.goals.find((g) => g.id === goalId);
        if (!target) return prev;
        const nowDone = !target.completed;
        const nextGoals = prev.goals.map((g) =>
          g.id === goalId
            ? {
                ...g,
                completed: nowDone,
                completedAt: nowDone ? new Date().toISOString() : undefined,
              }
            : g
        );

        let nextAchievements = prev.achievements;
        if (nowDone) {
          const goalAch: AchievementEntry = {
            id: uid('ach'),
            title: `Achieved Goal: ${target.title}`,
            description: target.description || 'Completed a personal goal!',
            size: 'big',
            category: target.category,
            unlockedAt: new Date().toISOString(),
            icon: '🏆',
          };
          nextAchievements = [goalAch, ...nextAchievements];
        }

        const draft: AppState = {
          ...prev,
          goals: nextGoals,
          achievements: nextAchievements,
          stats: {
            ...prev.stats,
            totalGoalsCompleted: Math.max(0, prev.stats.totalGoalsCompleted + (nowDone ? 1 : -1)),
          },
        };
        if (nowDone) {
          return applyRewardAndBadges(draft, target.xpReward, 'goal', `Goal Crushed: ${target.title}`);
        }
        return draft;
      });
    },
    [applyRewardAndBadges]
  );

  const deleteGoal = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
  }, []);

  // Achievements (Small & Big Wins)
  const addAchievement = useCallback(
    (input: {
      title: string;
      description: string;
      size: AchievementSize;
      category: Category;
      icon: string;
    }) => {
      setState((prev) => {
        const entry: AchievementEntry = {
          id: uid('ach'),
          ...input,
          unlockedAt: new Date().toISOString(),
        };
        const xp = input.size === 'big' ? 75 : 30;
        const draft: AppState = {
          ...prev,
          achievements: [entry, ...prev.achievements],
        };
        return applyRewardAndBadges(
          draft,
          xp,
          input.size === 'big' ? 'achievement' : 'task',
          `${input.size === 'big' ? 'Big Win' : 'Small Win'}: ${input.title}`
        );
      });
    },
    [applyRewardAndBadges]
  );

  const deleteAchievement = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      achievements: prev.achievements.filter((a) => a.id !== id),
    }));
  }, []);

  // Settings & Data Management
  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const exportBackup = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spark-and-grow-backup-${getTodayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [state]);

  const importBackup = useCallback((jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText) as AppState;
      if (!parsed.tasks || !parsed.goals || !parsed.settings) return false;
      setState(parsed);
      return true;
    } catch {
      return false;
    }
  }, []);

  const resetAllData = useCallback(() => {
    setState(createInitialState());
  }, []);

  return {
    state,
    celebration,
    dismissCelebration: () => setCelebration(null),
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
    importBackup,
    resetAllData,
  };
}
