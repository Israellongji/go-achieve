export type Category = 'health' | 'career' | 'learning' | 'personal' | 'creative' | 'finance';

export type TaskScope = 'daily' | 'weekly';
export type Priority = 'low' | 'medium' | 'high';
export type AchievementSize = 'small' | 'big' | 'badge';

export interface ActivityBlock {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  category: Category;
  completed: boolean;
  notes?: string;
  reminded?: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  scope: TaskScope;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  priority: Priority;
  category: Category;
  completed: boolean;
  completedAt?: string;
  xpReward: number;
  remindedDate?: string; // YYYY-MM-DD when last reminded
}

export interface GoalMilestone {
  id: string;
  title: string;
  completed: boolean;
}

export interface GoalItem {
  id: string;
  title: string;
  description?: string;
  category: Category;
  timeframe: 'short-term' | 'long-term';
  targetDate: string; // YYYY-MM-DD
  milestones: GoalMilestone[];
  completed: boolean;
  completedAt?: string;
  xpReward: number;
  remindedDate?: string;
}

export interface AchievementEntry {
  id: string;
  title: string;
  description: string;
  size: AchievementSize;
  category: Category;
  unlockedAt: string; // ISO string
  icon: string;
  isAutoBadge?: boolean;
  badgeKey?: string;
}

export interface AppSettings {
  userName: string;
  soundEnabled: boolean;
  darkMode: boolean;
  notificationsEnabled: boolean;
  dailyNudgeTime: string; // HH:mm e.g. "19:00"
  lastDailyNudgeDate?: string;
}

export interface UserStats {
  xp: number;
  level: number;
  streak: number;
  lastActiveDate?: string;
  totalTasksCompleted: number;
  totalGoalsCompleted: number;
  totalActivitiesCompleted: number;
}

export interface AppState {
  activities: ActivityBlock[];
  tasks: TaskItem[];
  goals: GoalItem[];
  achievements: AchievementEntry[];
  settings: AppSettings;
  stats: UserStats;
}

export interface CelebrationEvent {
  id: string;
  title: string;
  subtitle: string;
  xp: number;
  kind: 'task' | 'activity' | 'goal' | 'achievement' | 'levelup';
}

export interface PendingNudge {
  id: string;
  title: string;
  message: string;
  kind: 'overdue-task' | 'overdue-goal' | 'upcoming-activity' | 'daily-checkin';
  targetTab: 'today' | 'weekly' | 'goals';
}
