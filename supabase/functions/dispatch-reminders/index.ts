import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-push-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function getLocalClock(timezone: string, now = new Date()) {
  try {
    const dateFmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const timeFmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone || 'UTC',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const dowFmt = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone || 'UTC',
      weekday: 'short',
    });
    const dateStr = dateFmt.format(now);
    const parts = timeFmt.formatToParts(now);
    const h = parts.find((p) => p.type === 'hour')?.value ?? '00';
    const m = parts.find((p) => p.type === 'minute')?.value ?? '00';
    const timeStr = `${h === '24' ? '00' : h}:${m}`;
    const dowMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const dow = dowMap[dowFmt.format(now)] ?? now.getUTCDay();
    return { dateStr, timeStr, dow };
  } catch {
    return {
      dateStr: now.toISOString().slice(0, 10),
      timeStr: `${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}`,
      dow: now.getUTCDay(),
    };
  }
}

function toMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm) return null;
  const [h, m] = hhmm.slice(0, 5).split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function isWithinWindow(curMin: number, targetHHMM: string | null | undefined, windowMin = 5): boolean {
  const target = toMinutes(targetHHMM);
  if (target === null) return false;
  const diff = (curMin - target + 1440) % 1440;
  return diff >= 0 && diff < windowMin;
}

function isInQuietHours(curMin: number, quietStart: string | null, quietEnd: string | null): boolean {
  const start = toMinutes(quietStart);
  const end = toMinutes(quietEnd);
  if (start === null || end === null || start === end) return false;
  if (start < end) return curMin >= start && curMin < end;
  return curMin >= start || curMin < end;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

  const { data: vaultData } = await admin.rpc('get_push_runtime_secrets');
  const vaultRow = Array.isArray(vaultData) ? vaultData[0] : vaultData;
  const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY') || vaultRow?.vapid_public_key;
  const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY') || vaultRow?.vapid_private_key;
  const vapidSubject = Deno.env.get('VAPID_SUBJECT') || vaultRow?.vapid_subject || 'mailto:hello@sparkandgrow.app';
  const webhookSecret = Deno.env.get('PUSH_WEBHOOK_SECRET') || vaultRow?.push_webhook_secret;

  const incomingSecret = req.headers.get('x-push-secret');
  if (!webhookSecret || incomingSecret !== webhookSecret) {
    return json({ error: 'Unauthorized' }, 401);
  }
  if (!vapidPublic || !vapidPrivate) {
    return json({ error: 'VAPID keys missing' }, 500);
  }
  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

  const { data: allSubs } = await admin
    .from('push_subscriptions')
    .select('id, user_id, endpoint, p256dh, auth');

  if (!allSubs || allSubs.length === 0) {
    return json({ ok: true, users: 0, sent: 0 });
  }

  const subsByUser = new Map<string, typeof allSubs>();
  for (const s of allSubs) {
    const arr = subsByUser.get(s.user_id) ?? [];
    arr.push(s);
    subsByUser.set(s.user_id, arr);
  }

  const userIds = Array.from(subsByUser.keys());
  const [{ data: profiles }, { data: prefsRows }, { data: settingsRows }, { data: memberRows }] = await Promise.all([
    admin.from('profiles').select('id, timezone').in('id', userIds),
    admin.from('notification_prefs').select('*').in('user_id', userIds),
    admin.from('user_settings').select('user_id, daily_nudge_time').in('user_id', userIds),
    admin.from('couple_members').select('user_id, couple_id').in('user_id', userIds),
  ]);

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
  const prefsMap = new Map((prefsRows ?? []).map((p) => [p.user_id, p]));
  const settingsMap = new Map((settingsRows ?? []).map((s) => [s.user_id, s]));
  const coupleMap = new Map((memberRows ?? []).map((m) => [m.user_id, m.couple_id]));

  let sentCount = 0;

  async function trySend(
    userId: string,
    dedupeKey: string,
    kind: string,
    title: string,
    body: string,
    url: string
  ) {
    const { error: logErr } = await admin
      .from('notification_log')
      .insert({ user_id: userId, dedupe_key: dedupeKey, kind });
    if (logErr) return; // already sent (unique violation)

    const userSubs = subsByUser.get(userId) ?? [];
    const payload = JSON.stringify({
      title,
      body,
      url,
      tag: dedupeKey,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
    });

    await Promise.allSettled(
      userSubs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            payload
          );
          sentCount++;
        } catch (err: unknown) {
          const code = (err as { statusCode?: number })?.statusCode;
          if (code === 404 || code === 410) {
            await admin.from('push_subscriptions').delete().eq('id', sub.id);
          }
        }
      })
    );
  }

  for (const uid of userIds) {
    const prefs = prefsMap.get(uid);
    if (prefs && !prefs.push_enabled) continue;

    const tz = profileMap.get(uid)?.timezone || 'UTC';
    const { dateStr, timeStr, dow } = getLocalClock(tz);
    const curMin = toMinutes(timeStr) ?? 0;

    if (prefs && isInQuietHours(curMin, prefs.quiet_start, prefs.quiet_end)) continue;

    // 1. Due tasks & finished activities
    if (!prefs || prefs.task_reminders) {
      const [{ data: tasks }, { data: activities }] = await Promise.all([
        admin
          .from('tasks')
          .select('id, title, due_time')
          .eq('owner_id', uid)
          .eq('completed', false)
          .eq('due_date', dateStr)
          .not('due_time', 'is', null),
        admin
          .from('activities')
          .select('id, title, end_time')
          .eq('owner_id', uid)
          .eq('completed', false)
          .eq('date', dateStr),
      ]);

      for (const t of tasks ?? []) {
        if (isWithinWindow(curMin, t.due_time)) {
          await trySend(uid, `task:${t.id}:${dateStr}`, 'task_reminders', `Time for: ${t.title}`, 'Ready to knock this task out?', '/');
        }
      }
      for (const a of activities ?? []) {
        if (isWithinWindow(curMin, a.end_time)) {
          await trySend(uid, `act:${a.id}:${dateStr}`, 'task_reminders', `Did you finish "${a.title}"?`, 'Tick it off to claim your XP!', '/');
        }
      }
    }

    // 2. Evening daily check-in
    const dailyNudgeTime = settingsMap.get(uid)?.daily_nudge_time || '19:00';
    if ((!prefs || prefs.daily_checkin) && isWithinWindow(curMin, dailyNudgeTime)) {
      const [{ count: openTasks }, { count: openActs }] = await Promise.all([
        admin.from('tasks').select('*', { count: 'exact', head: true }).eq('owner_id', uid).eq('completed', false).eq('due_date', dateStr),
        admin.from('activities').select('*', { count: 'exact', head: true }).eq('owner_id', uid).eq('completed', false).eq('date', dateStr),
      ]);
      const left = (openTasks ?? 0) + (openActs ?? 0);
      if (left > 0) {
        await trySend(
          uid,
          `checkin:${uid}:${dateStr}`,
          'daily_checkin',
          `${left} item${left > 1 ? 's' : ''} left today!`,
          'A quick push wraps up today’s wins. Sparky believes in you! ✨',
          '/'
        );
      }
    }

    // 3. Couple planner theme-day reminder & Sunday recap
    const coupleId = coupleMap.get(uid);
    if (coupleId) {
      if (!prefs || prefs.weekly_planner) {
        const { data: planDay } = await admin
          .from('couple_planner_days')
          .select('label, emoji, planned_time')
          .eq('couple_id', coupleId)
          .eq('day_of_week', dow)
          .maybeSingle();
        if (planDay?.planned_time && isWithinWindow(curMin, planDay.planned_time)) {
          await trySend(
            uid,
            `planner:${coupleId}:${uid}:${dateStr}`,
            'weekly_planner',
            `Tonight: ${planDay.emoji} ${planDay.label}`,
            'Your couple ritual is starting soon — tap to open Us!',
            '/?tab=us&us=planner'
          );
        }
      }

      if ((!prefs || prefs.weekly_recap) && dow === 0 && isWithinWindow(curMin, '18:00')) {
        await trySend(
          uid,
          `recap:${coupleId}:${uid}:${dateStr}`,
          'weekly_recap',
          'Our Week Together Recap is ready! 💞',
          'Look back at your wins, quizzes, topics & prayers this week!',
          '/?tab=us&us=overview'
        );
      }
    }
  }

  return json({ ok: true, users: userIds.length, sent: sentCount });
});
