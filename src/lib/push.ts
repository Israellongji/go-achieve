import { supabase } from './supabase';

export interface NotificationPrefs {
  pushEnabled: boolean;
  taskReminders: boolean;
  dailyCheckin: boolean;
  coupleEvents: boolean;
  dailyQuiz: boolean;
  weeklyPlanner: boolean;
  weeklyRecap: boolean;
  quietStart: string; // HH:mm
  quietEnd: string; // HH:mm
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  pushEnabled: true,
  taskReminders: true,
  dailyCheckin: true,
  coupleEvents: true,
  dailyQuiz: true,
  weeklyPlanner: true,
  weeklyRecap: true,
  quietStart: '22:00',
  quietEnd: '07:30',
};

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isIosDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function needsIosHomeScreenInstall(): boolean {
  return isIosDevice() && !isStandalonePwa();
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64(buffer: ArrayBuffer | null): string {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return window.btoa(binary);
}

export async function getExistingPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.ready;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeDeviceToPush(
  userId: string
): Promise<{ ok: boolean; error: string | null }> {
  if (needsIosHomeScreenInstall()) {
    return { ok: false, error: 'On iPhone/iPad, tap Share → Add to Home Screen first, then open the app from there.' };
  }
  if (!isPushSupported()) {
    return { ok: false, error: 'Push notifications are not supported in this browser.' };
  }
  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) {
    return { ok: false, error: 'Missing VITE_VAPID_PUBLIC_KEY configuration.' };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return { ok: false, error: 'Permission denied. Enable notifications in your browser settings.' };
    }

    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
    }

    const json = sub.toJSON();
    const p256dh = json.keys?.p256dh || arrayBufferToBase64(sub.getKey('p256dh'));
    const auth = json.keys?.auth || arrayBufferToBase64(sub.getKey('auth'));

    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        user_id: userId,
        endpoint: sub.endpoint,
        p256dh,
        auth,
        user_agent: navigator.userAgent.slice(0, 200),
      },
      { onConflict: 'endpoint' }
    );
    if (error) return { ok: false, error: error.message };
    return { ok: true, error: null };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not subscribe to push.' };
  }
}

export async function unsubscribeDeviceFromPush(): Promise<{ error: string | null }> {
  try {
    const sub = await getExistingPushSubscription();
    if (sub) {
      await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
      await sub.unsubscribe();
    }
    return { error: null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Could not unsubscribe.' };
  }
}

export async function sendServerTestPush(): Promise<{ message: string; ok: boolean }> {
  const { data, error } = await supabase.functions.invoke('send-push', {
    body: { test: true },
  });
  if (error) {
    return { ok: false, message: error.message || 'Could not reach push service.' };
  }
  const res = data as { sent?: number; failed?: number; removed?: number; total?: number } | null;
  if (!res || res.total === 0) {
    return { ok: false, message: 'No active device subscription found. Tap Enable Push first.' };
  }
  if ((res.sent ?? 0) > 0) {
    return { ok: true, message: `Sent real push to ${res.sent} device${res.sent! > 1 ? 's' : ''}! Check your notifications.` };
  }
  return { ok: false, message: `Delivery failed (${res.failed ?? 0} failed, ${res.removed ?? 0} expired removed).` };
}

export async function fetchNotificationPrefs(userId: string): Promise<NotificationPrefs> {
  const { data } = await supabase
    .from('notification_prefs')
    .select(
      'push_enabled, task_reminders, daily_checkin, couple_events, daily_quiz, weekly_planner, weekly_recap, quiet_start, quiet_end'
    )
    .eq('user_id', userId)
    .maybeSingle();

  if (!data) return { ...DEFAULT_NOTIFICATION_PREFS };
  return {
    pushEnabled: data.push_enabled,
    taskReminders: data.task_reminders,
    dailyCheckin: data.daily_checkin,
    coupleEvents: data.couple_events,
    dailyQuiz: data.daily_quiz,
    weeklyPlanner: data.weekly_planner,
    weeklyRecap: data.weekly_recap,
    quietStart: (data.quiet_start as string | null)?.slice(0, 5) || '22:00',
    quietEnd: (data.quiet_end as string | null)?.slice(0, 5) || '07:30',
  };
}

export async function saveNotificationPrefs(
  userId: string,
  patch: Partial<NotificationPrefs>
): Promise<{ error: string | null }> {
  const row: Record<string, unknown> = { user_id: userId };
  if (patch.pushEnabled !== undefined) row.push_enabled = patch.pushEnabled;
  if (patch.taskReminders !== undefined) row.task_reminders = patch.taskReminders;
  if (patch.dailyCheckin !== undefined) row.daily_checkin = patch.dailyCheckin;
  if (patch.coupleEvents !== undefined) row.couple_events = patch.coupleEvents;
  if (patch.dailyQuiz !== undefined) row.daily_quiz = patch.dailyQuiz;
  if (patch.weeklyPlanner !== undefined) row.weekly_planner = patch.weeklyPlanner;
  if (patch.weeklyRecap !== undefined) row.weekly_recap = patch.weeklyRecap;
  if (patch.quietStart !== undefined) row.quiet_start = patch.quietStart || null;
  if (patch.quietEnd !== undefined) row.quiet_end = patch.quietEnd || null;

  const { error } = await supabase.from('notification_prefs').upsert(row, { onConflict: 'user_id' });
  return { error: error ? error.message : null };
}
