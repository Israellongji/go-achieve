import type { TastePreferences } from './content/tasteQuestions';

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
  ownerId?: string;
  coupleId?: string;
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
  ownerId?: string;
  coupleId?: string;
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
  ownerId?: string;
  coupleId?: string;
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
  showFaithFeatures?: boolean;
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

// ---------------------------------------------------------------------------
// Couples Core (Checkpoint 3)
// ---------------------------------------------------------------------------
export type ShareSection = 'activities' | 'tasks' | 'goals' | 'achievements';
export type AccessGrantMap = Record<ShareSection, boolean>;
export type UsSubTab =
  | 'overview'
  | 'quiz'
  | 'ask'
  | 'topics'
  | 'planner'
  | 'prayer'
  | 'shared'
  | 'partner'
  | 'privacy';

export interface CoupleInfo {
  id: string;
  name?: string;
  anniversaryDate?: string; // YYYY-MM-DD
  streak: number;
  lastActiveDate?: string; // YYYY-MM-DD
  createdAt: string;
}

export interface PartnerProfile {
  id: string;
  displayName: string;
  avatarEmoji: string;
  avatarUrl?: string;
  tastePreferences?: TastePreferences;
  level?: number;
  streak?: number;
}

export interface CoupleInvite {
  code: string;
  expiresAt: string; // ISO
}

export type CheerTargetType = 'achievement' | 'goal' | 'task' | 'activity';

export interface CheerItem {
  id: string;
  coupleId: string;
  senderId: string;
  targetType: CheerTargetType;
  targetId: string;
  emoji: string;
  message?: string;
  createdAt: string;
}

export interface PartnerSpaceData {
  activities: ActivityBlock[];
  tasks: TaskItem[];
  goals: GoalItem[];
  achievements: AchievementEntry[];
}

// ---------------------------------------------------------------------------
// Couple Engagement (Checkpoint 4)
// ---------------------------------------------------------------------------
export type QuizCategory = 'fun' | 'know_me' | 'would_you_rather' | 'love_style';

export interface DailyQuizQuestion {
  id: string;
  category: QuizCategory;
  prompt: string;
  options: [string, string, string, string];
}

export interface DailyQuizSubmission {
  id: string;
  coupleId: string;
  quizDate: string; // YYYY-MM-DD
  userId: string;
  answers: Record<string, number>; // questionId -> optionIndex (0..3)
  submittedAt: string;
}

export interface QuestionItem {
  id: string;
  setId: string;
  position: number;
  prompt: string;
  /** NULL for recipient until answered (enforced by server RPC + RLS). */
  authorAnswer: string | null;
  recipientAnswer: string | null;
  isMatch: boolean | null;
  answeredAt: string | null;
}

export interface QuestionSet {
  id: string;
  coupleId: string;
  authorId: string;
  recipientId: string;
  title: string;
  createdAt: string;
  completedAt: string | null;
  items: QuestionItem[];
}

export interface TopicLog {
  id: string;
  coupleId: string;
  topicDate: string; // YYYY-MM-DD
  topicId: string;
  topicPrompt: string;
  discussed: boolean;
  discussedAt?: string;
  sharedNote?: string;
  updatedBy?: string;
  updatedAt: string;
}

export type PlannerThemeKey =
  | 'plans'
  | 'checkin'
  | 'date'
  | 'growth'
  | 'game_night'
  | 'adventure'
  | 'prayer'
  | 'custom';

export interface CouplePlannerDay {
  id?: string;
  coupleId: string;
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  label: string;
  emoji: string;
  themeKey: PlannerThemeKey;
  plannedTime?: string; // HH:mm
  notes?: string;
}

export interface PrayerPoint {
  id: string;
  coupleId: string;
  createdBy: string;
  title: string;
  notes?: string;
  answered: boolean;
  answeredAt?: string;
  answeredNote?: string;
  createdAt: string;
}

export interface LoveNote {
  id: string;
  coupleId: string;
  senderId: string;
  emoji: string;
  message: string;
  readAt?: string;
  createdAt: string;
}

export interface CoupleWeeklyRecap {
  quizzesCompleted: number;
  questionsAnswered: number;
  topicsDiscussed: number;
  prayersAnswered: number;
  loveNotesSent: number;
}
