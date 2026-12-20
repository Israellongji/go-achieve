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

function getLocalHHMM(timezone: string, now = new Date()): string {
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone || 'UTC',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = fmt.formatToParts(now);
    const h = parts.find((p) => p.type === 'hour')?.value ?? '00';
    const m = parts.find((p) => p.type === 'minute')?.value ?? '00';
    return `${h === '24' ? '00' : h}:${m}`;
  } catch {
    return `${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}`;
  }
}

function toMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm) return null;
  const [h, m] = hhmm.slice(0, 5).split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function isInQuietHours(timezone: string, quietStart: string | null, quietEnd: string | null): boolean {
  const start = toMinutes(quietStart);
  const end = toMinutes(quietEnd);
  if (start === null || end === null || start === end) return false;
  const cur = toMinutes(getLocalHHMM(timezone))!;
  if (start < end) return cur >= start && cur < end;
  return cur >= start || cur < end; // wraps past midnight
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

  // Load runtime secrets (env override or Vault RPC)
  const { data: vaultData } = await admin.rpc('get_push_runtime_secrets');
  const vaultRow = Array.isArray(vaultData) ? vaultData[0] : vaultData;
  const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY') || vaultRow?.vapid_public_key;
  const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY') || vaultRow?.vapid_private_key;
  const vapidSubject = Deno.env.get('VAPID_SUBJECT') || vaultRow?.vapid_subject || 'mailto:hello@sparkandgrow.app';
  const webhookSecret = Deno.env.get('PUSH_WEBHOOK_SECRET') || vaultRow?.push_webhook_secret;

  if (!vapidPublic || !vapidPrivate) {
    return json({ error: 'VAPID keys not configured' }, 500);
  }
  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

  let body: {
    test?: boolean;
    user_id?: string;
    kind?: string;
    payload?: { title?: string; body?: string; url?: string; tag?: string };
  } = {};
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  let targetUserId: string | null = null;
  let isTest = false;

  const incomingSecret = req.headers.get('x-push-secret');
  if (webhookSecret && incomingSecret && incomingSecret === webhookSecret) {
    targetUserId = body.user_id ?? null;
  } else if (body.test) {
    const authHeader = req.headers.get('Authorization') || '';
    const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!jwt) return json({ error: 'Unauthorized' }, 401);
    const { data: userRes, error: authErr } = await admin.auth.getUser(jwt);
    if (authErr || !userRes?.user) return json({ error: 'Unauthorized' }, 401);
    targetUserId = userRes.user.id;
    isTest = true;
  } else {
    return json({ error: 'Unauthorized' }, 401);
  }

  if (!targetUserId) return json({ error: 'Missing user_id' }, 400);

  // Check notification preferences & quiet hours (skipped for explicit test push)
  if (!isTest) {
    const [{ data: prefs }, { data: profile }] = await Promise.all([
      admin.from('notification_prefs').select('*').eq('user_id', targetUserId).maybeSingle(),
      admin.from('profiles').select('timezone').eq('id', targetUserId).maybeSingle(),
    ]);

    if (prefs && !prefs.push_enabled) {
      return json({ skipped: 'push_disabled', sent: 0, total: 0 });
    }
    if (prefs && body.kind && body.kind in prefs && prefs[body.kind] === false) {
      return json({ skipped: `kind_disabled:${body.kind}`, sent: 0, total: 0 });
    }
    const tz = profile?.timezone || 'UTC';
    if (prefs && isInQuietHours(tz, prefs.quiet_start, prefs.quiet_end)) {
      return json({ skipped: 'quiet_hours', sent: 0, total: 0 });
    }
  }

  const { data: subs, error: subsErr } = await admin
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .eq('user_id', targetUserId);

  if (subsErr) return json({ error: subsErr.message }, 500);
  if (!subs || subs.length === 0) {
    return json({ sent: 0, failed: 0, removed: 0, total: 0 });
  }

  const notificationPayload = JSON.stringify({
    title: isTest ? 'Spark & Grow Push Works! ✨' : body.payload?.title || 'Spark & Grow',
    body: isTest
      ? 'Real Web Push notifications are live on this device!'
      : body.payload?.body || 'Open Spark & Grow to check in.',
    url: body.payload?.url || '/',
    tag: body.payload?.tag || `sg-${Date.now()}`,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
  });

  let sent = 0;
  let failed = 0;
  let removed = 0;

  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          notificationPayload
        );
        sent++;
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await admin.from('push_subscriptions').delete().eq('id', sub.id);
          removed++;
        } else {
          failed++;
        }
      }
    })
  );

  return json({ sent, failed, removed, total: subs.length });
});
