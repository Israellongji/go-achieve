import type { AppState, PendingNudge } from '../types';

export function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentTimeStr(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  return await Notification.requestPermission();
}

export async function sendAppNotification(title: string, body: string, tag?: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag: tag || `spark-grow-${Date.now()}`,
        });
        return;
      }
    }
    new Notification(title, {
      body,
      icon: '/icon-192.png',
      tag,
    });
  } catch {
    // Fallback silently if browser blocks background notification
  }
}

export function computePendingNudges(state: AppState): PendingNudge[] {
  const today = getTodayStr();
  const nowTime = getCurrentTimeStr();
  const nudges: PendingNudge[] = [];

  // 1. Overdue or due-now tasks
  for (const task of state.tasks) {
    if (task.completed) continue;
    const isPastDate = task.dueDate < today;
    const isDueTodayTime = task.dueDate === today && task.dueTime && task.dueTime <= nowTime;
    if (isPastDate || isDueTodayTime) {
      nudges.push({
        id: `task-${task.id}`,
        title: isPastDate ? `Unfinished task: ${task.title}` : `Time for: ${task.title}`,
        message: isPastDate
          ? `This ${task.scope} task was planned for ${task.dueDate}. You've still got this!`
          : `Scheduled for ${task.dueTime} today — ready to knock it out?`,
        kind: 'overdue-task',
        targetTab: task.scope === 'daily' ? 'today' : 'weekly',
      });
    }
  }

  // 2. Activities happening right now or missed today
  for (const act of state.activities) {
    if (act.completed || act.date !== today) continue;
    if (act.endTime <= nowTime) {
      nudges.push({
        id: `act-${act.id}`,
        title: `Did you finish "${act.title}"?`,
        message: `Scheduled ${act.startTime}–${act.endTime}. Tick it off to claim your XP!`,
        kind: 'upcoming-activity',
        targetTab: 'today',
      });
    }
  }

  // 3. Overdue goals
  for (const goal of state.goals) {
    if (goal.completed) continue;
    if (goal.targetDate < today) {
      nudges.push({
        id: `goal-${goal.id}`,
        title: `Goal check-in: ${goal.title}`,
        message: `Target date ${goal.targetDate} passed — update a milestone or adjust your target!`,
        kind: 'overdue-goal',
        targetTab: 'goals',
      });
    }
  }

  // 4. Daily evening check-in if tasks/activities remain today
  const remainingToday =
    state.tasks.filter((t) => !t.completed && t.dueDate === today).length +
    state.activities.filter((a) => !a.completed && a.date === today).length;

  if (remainingToday > 0 && nowTime >= state.settings.dailyNudgeTime) {
    nudges.push({
      id: `daily-checkin-${today}`,
      title: `${remainingToday} item${remainingToday > 1 ? 's' : ''} left today!`,
      message: `A quick 10-minute push can still wrap up today's wins. Sparky believes in you!`,
      kind: 'daily-checkin',
      targetTab: 'today',
    });
  }

  return nudges;
}
