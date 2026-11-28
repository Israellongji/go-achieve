import type { AppState, Category } from './types';
import { getTodayStr } from './utils/notifications';

export const CATEGORY_META: Record<
  Category,
  { label: string; emoji: string; badgeBg: string; badgeText: string; ring: string }
> = {
  health: {
    label: 'Health & Energy',
    emoji: '🌿',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-950/60',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    ring: 'ring-emerald-400',
  },
  career: {
    label: 'Work & Career',
    emoji: '🚀',
    badgeBg: 'bg-indigo-100 dark:bg-indigo-950/60',
    badgeText: 'text-indigo-700 dark:text-indigo-300',
    ring: 'ring-indigo-400',
  },
  learning: {
    label: 'Learning',
    emoji: '📚',
    badgeBg: 'bg-sky-100 dark:bg-sky-950/60',
    badgeText: 'text-sky-700 dark:text-sky-300',
    ring: 'ring-sky-400',
  },
  personal: {
    label: 'Personal',
    emoji: '✨',
    badgeBg: 'bg-violet-100 dark:bg-violet-950/60',
    badgeText: 'text-violet-700 dark:text-violet-300',
    ring: 'ring-violet-400',
  },
  creative: {
    label: 'Creative',
    emoji: '🎨',
    badgeBg: 'bg-pink-100 dark:bg-pink-950/60',
    badgeText: 'text-pink-700 dark:text-pink-300',
    ring: 'ring-pink-400',
  },
  finance: {
    label: 'Finance',
    emoji: '💎',
    badgeBg: 'bg-amber-100 dark:bg-amber-950/60',
    badgeText: 'text-amber-700 dark:text-amber-300',
    ring: 'ring-amber-400',
  },
};

export const LEVEL_TITLES = [
  'Spark Starter',
  'Momentum Maker',
  'Focus Explorer',
  'Goal Getter',
  'Habit Hero',
  'Joyful Achiever',
  'Streak Legend',
  'Supernova Planner',
];

export function xpForNextLevel(level: number): number {
  return level * 150;
}

export function getLevelTitle(level: number): string {
  return LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)] || 'Supernova Planner';
}

export const AUTO_BADGE_DEFINITIONS = [
  {
    key: 'first_win',
    title: 'First Spark!',
    description: 'Completed your very first task or activity.',
    icon: '🌟',
    category: 'personal' as Category,
    check: (s: AppState) => s.stats.totalTasksCompleted + s.stats.totalActivitiesCompleted >= 1,
  },
  {
    key: 'five_tasks',
    title: 'High Five!',
    description: 'Completed 5 tasks — you are building real momentum!',
    icon: '🖐️',
    category: 'career' as Category,
    check: (s: AppState) => s.stats.totalTasksCompleted >= 5,
  },
  {
    key: 'goal_crusher',
    title: 'Goal Crusher',
    description: 'Completed your first big or short-term goal!',
    icon: '🏆',
    category: 'personal' as Category,
    check: (s: AppState) => s.stats.totalGoalsCompleted >= 1,
  },
  {
    key: 'streak_3',
    title: '3-Day Flame',
    description: 'Stayed active and completed items 3 days in a row!',
    icon: '🔥',
    category: 'health' as Category,
    check: (s: AppState) => s.stats.streak >= 3,
  },
  {
    key: 'level_3',
    title: 'Rising Star',
    description: 'Reached Level 3 in Spark & Grow!',
    icon: '⚡',
    category: 'learning' as Category,
    check: (s: AppState) => s.stats.level >= 3,
  },
];

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function createInitialState(): AppState {
  const today = getTodayStr();
  return {
    activities: [
      {
        id: 'act-1',
        title: 'Morning Energizer & Stretch',
        date: today,
        startTime: '08:00',
        endTime: '08:30',
        category: 'health',
        completed: false,
        notes: 'Drink water, stretch, and set a positive intention!',
      },
      {
        id: 'act-2',
        title: 'Deep Focus Block',
        date: today,
        startTime: '10:00',
        endTime: '11:30',
        category: 'career',
        completed: false,
        notes: 'Tackle your #1 priority with zero distractions.',
      },
      {
        id: 'act-3',
        title: 'Evening Wind-Down & Reflection',
        date: today,
        startTime: '20:00',
        endTime: '20:30',
        category: 'personal',
        completed: false,
        notes: 'Celebrate today’s wins and prep tomorrow.',
      },
    ],
    tasks: [
      {
        id: 'task-1',
        title: 'Tick this sample task to see your celebration!',
        scope: 'daily',
        dueDate: today,
        priority: 'high',
        category: 'personal',
        completed: false,
        xpReward: 25,
      },
      {
        id: 'task-2',
        title: 'Drink 8 glasses of water today',
        scope: 'daily',
        dueDate: today,
        priority: 'medium',
        category: 'health',
        completed: false,
        xpReward: 20,
      },
      {
        id: 'task-3',
        title: 'Plan top 3 priorities for this week',
        scope: 'weekly',
        dueDate: addDays(today, 2),
        priority: 'high',
        category: 'career',
        completed: false,
        xpReward: 35,
      },
      {
        id: 'task-4',
        title: 'Read 20 pages of a book or article',
        scope: 'weekly',
        dueDate: addDays(today, 4),
        priority: 'low',
        category: 'learning',
        completed: false,
        xpReward: 30,
      },
    ],
    goals: [
      {
        id: 'goal-1',
        title: 'Build a Joyful Daily Routine',
        description: 'Complete my daily schedule and log at least 3 small wins this week.',
        category: 'personal',
        timeframe: 'short-term',
        targetDate: addDays(today, 7),
        milestones: [
          { id: 'm-1', title: 'Add my own daily activities', completed: false },
          { id: 'm-2', title: 'Enable encouraging reminders', completed: false },
          { id: 'm-3', title: 'Celebrate 5 completed tasks', completed: false },
        ],
        completed: false,
        xpReward: 100,
      },
    ],
    achievements: [
      {
        id: 'ach-welcome',
        title: 'Started My Spark & Grow Journey!',
        description: 'Took the first step toward organizing my days, goals, and wins.',
        size: 'small',
        category: 'personal',
        unlockedAt: new Date().toISOString(),
        icon: '🎉',
      },
    ],
    settings: {
      userName: 'Friend',
      soundEnabled: true,
      darkMode: false,
      notificationsEnabled: false,
      dailyNudgeTime: '19:00',
    },
    stats: {
      xp: 20,
      level: 1,
      streak: 1,
      lastActiveDate: today,
      totalTasksCompleted: 0,
      totalGoalsCompleted: 0,
      totalActivitiesCompleted: 0,
    },
  };
}
