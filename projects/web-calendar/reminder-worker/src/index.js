/**
 * TreeCal Cloud Reminder Scheduler (Cloudflare Workers, 100% Free Tier, Zero Dependencies)
 *
 * Runs every minute via Cron Trigger:
 * 1. Authenticates with Google OAuth2 using FIREBASE_SERVICE_ACCOUNT secret (RS256 via Web Crypto).
 * 2. Scans Firestore calendars/events for due reminders (supporting single + recurring + exdates).
 * 3. Sends FCM v1 Web Push notifications to all calendar members' registered devices.
 * 4. Marks each occurrence as sent in `sentReminders` and prunes expired FCM tokens.
 */

const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;

function base64UrlEncode(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToArrayBuffer(pem) {
  const clean = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function getGoogleAccessToken(sa) {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      scope:
        'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging',
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      exp: nowSec + 3600,
      iat: nowSec,
    })
  );
  const signingInput = `${header}.${claimSet}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(signingInput)
  );
  const jwt = `${signingInput}.${base64UrlEncode(sig)}`;

  const res = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  if (!res.ok) {
    throw new Error(`OAuth token error ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  return data.access_token;
}

// Decode a Firestore REST value into plain JS
function decodeFsValue(val) {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) return (val.arrayValue.values || []).map(decodeFsValue);
  if ('mapValue' in val) {
    const out = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = decodeFsValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFsDoc(doc) {
  const out = { _name: doc.name, id: doc.name.split('/').pop() };
  for (const [k, v] of Object.entries(doc.fields || {})) {
    out[k] = decodeFsValue(v);
  }
  return out;
}

async function listCollection(projectId, token, collectionPath) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionPath}?pageSize=300`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 404) return [];
  if (!res.ok) {
    throw new Error(`Firestore list ${collectionPath} failed: ${res.status}`);
  }
  const data = await res.json();
  return (data.documents || []).map(decodeFsDoc);
}

function toTaipeiDateKey(ms) {
  const d = new Date(ms + TAIPEI_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatTaipeiTime(ms) {
  const d = new Date(ms + TAIPEI_OFFSET_MS);
  const m = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${m}/${day} ${hh}:${mm}`;
}

/**
 * Finds any occurrence of an event whose reminder trigger time falls inside [windowStartMs, windowEndMs].
 */
function findDueOccurrence(ev, windowStartMs, windowEndMs) {
  const remMin = ev.reminderMinutes;
  if (remMin === null || remMin === undefined || Number.isNaN(Number(remMin))) return null;
  const remMs = Number(remMin) * 60 * 1000;

  const baseStartMs = Date.parse(ev.startAt);
  if (Number.isNaN(baseStartMs)) return null;

  // For all-day events, treat reminder anchor as 09:00 Asia/Taipei on that date
  const anchorOffsetMs = ev.allDay ? 9 * 60 * 60 * 1000 : 0;
  const exSet = new Set(Array.isArray(ev.exdates) ? ev.exdates : []);
  const sentSet = new Set(Array.isArray(ev.sentReminders) ? ev.sentReminders : []);

  const checkCandidate = (occStartMs) => {
    const triggerMs = occStartMs + anchorOffsetMs - remMs;
    if (triggerMs < windowStartMs || triggerMs > windowEndMs) return null;
    const occKey = toTaipeiDateKey(occStartMs);
    if (exSet.has(occKey) || sentSet.has(occKey)) return null;
    return { occStartMs, occKey };
  };

  if (!ev.rrule) {
    return checkCandidate(baseStartMs);
  }

  // Parse simple RRULE (FREQ=DAILY|WEEKLY|MONTHLY|YEARLY; optional UNTIL=...)
  const freqMatch = String(ev.rrule).match(/FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)/i);
  if (!freqMatch) return checkCandidate(baseStartMs);
  const freq = freqMatch[1].toUpperCase();

  let untilMs = Infinity;
  const untilMatch = String(ev.rrule).match(/UNTIL=(\d{8})(?:T(\d{6})Z?)?/i);
  if (untilMatch) {
    const y = untilMatch[1].slice(0, 4);
    const mo = untilMatch[1].slice(4, 6);
    const da = untilMatch[1].slice(6, 8);
    untilMs = Date.parse(`${y}-${mo}-${da}T23:59:59Z`);
  }

  // Target occurrence window we care about: [windowStartMs + remMs - anchor, windowEndMs + remMs - anchor]
  const targetStartMin = windowStartMs + remMs - anchorOffsetMs;
  const targetStartMax = windowEndMs + remMs - anchorOffsetMs;
  if (baseStartMs > targetStartMax || untilMs < targetStartMin) return null;

  const DAY_MS = 24 * 60 * 60 * 1000;
  if (freq === 'DAILY' || freq === 'WEEKLY') {
    const stepMs = freq === 'DAILY' ? DAY_MS : 7 * DAY_MS;
    const steps = Math.max(0, Math.floor((targetStartMin - baseStartMs) / stepMs));
    for (let k = steps; k <= steps + 2; k++) {
      const cand = baseStartMs + k * stepMs;
      if (cand > untilMs) break;
      const hit = checkCandidate(cand);
      if (hit) return hit;
    }
    return null;
  }

  // MONTHLY / YEARLY: check around current Taipei year/month
  const baseTaipei = new Date(baseStartMs + TAIPEI_OFFSET_MS);
  const nowTaipei = new Date(targetStartMax + TAIPEI_OFFSET_MS);
  const years = [nowTaipei.getUTCFullYear() - 1, nowTaipei.getUTCFullYear(), nowTaipei.getUTCFullYear() + 1];
  for (const y of years) {
    const months =
      freq === 'YEARLY'
        ? [baseTaipei.getUTCMonth()]
        : [nowTaipei.getUTCMonth() - 1, nowTaipei.getUTCMonth(), nowTaipei.getUTCMonth() + 1];
    for (const m of months) {
      const candTaipei = Date.UTC(
        y,
        m,
        baseTaipei.getUTCDate(),
        baseTaipei.getUTCHours(),
        baseTaipei.getUTCMinutes(),
        baseTaipei.getUTCSeconds()
      );
      const candMs = candTaipei - TAIPEI_OFFSET_MS;
      if (candMs < baseStartMs || candMs > untilMs) continue;
      const hit = checkCandidate(candMs);
      if (hit) return hit;
    }
  }
  return null;
}

async function sendFcmPush(projectId, accessToken, fcmToken, title, body, url = '/') {
  const res = await fetch(
    `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: {
          token: fcmToken,
          notification: { title, body },
          data: { title, body, url },
          webpush: {
            fcm_options: { link: url },
          },
        },
      }),
    }
  );
  if (res.ok) return { ok: true };
  const errText = await res.text();
  const stale = errText.includes('UNREGISTERED') || errText.includes('NOT_FOUND');
  return { ok: false, stale, error: errText };
}

async function markReminderSent(docName, accessToken, prevSent, occKey) {
  const next = Array.from(new Set([...(Array.isArray(prevSent) ? prevSent : []), occKey])).slice(
    -30
  );
  await fetch(
    `https://firestore.googleapis.com/v1/${docName}?updateMask.fieldPaths=sentReminders`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fields: {
          sentReminders: {
            arrayValue: {
              values: next.map((v) => ({ stringValue: v })),
            },
          },
        },
      }),
    }
  );
}

export async function runReminderCheck(sa, nowMs = Date.now()) {
  const projectId = sa.project_id;
  const accessToken = await getGoogleAccessToken(sa);
  const calendars = await listCollection(projectId, accessToken, 'calendars');

  const windowStartMs = nowMs - 3 * 60 * 1000;
  const windowEndMs = nowMs + 60 * 1000;
  const tokenCache = new Map();
  let scannedEvents = 0;
  let sentCount = 0;

  for (const cal of calendars) {
    const events = await listCollection(projectId, accessToken, `calendars/${cal.id}/events`);
    scannedEvents += events.length;

    for (const ev of events) {
      const due = findDueOccurrence(ev, windowStartMs, windowEndMs);
      if (!due) continue;

      const memberIds = Array.isArray(cal.memberIds) ? cal.memberIds : [];
      const remLabel =
        ev.reminderMinutes === 0
          ? '即將開始'
          : ev.reminderMinutes === 1440
            ? '明天行程'
            : ev.reminderMinutes >= 60
              ? `${Math.round(ev.reminderMinutes / 60)} 小時後`
              : `${ev.reminderMinutes} 分鐘後`;

      const title = `TreeCal 提醒（${cal.name || '行事曆'}）`;
      const timeText = ev.allDay ? `${due.occKey} 全天` : formatTaipeiTime(due.occStartMs);
      const body = `${remLabel}：${ev.title}（${timeText}）`;

      for (const uid of memberIds) {
        if (!tokenCache.has(uid)) {
          tokenCache.set(
            uid,
            await listCollection(projectId, accessToken, `users/${uid}/fcmTokens`)
          );
        }
        const devices = tokenCache.get(uid) || [];
        for (const dev of devices) {
          if (!dev.token) continue;
          const result = await sendFcmPush(
            projectId,
            accessToken,
            dev.token,
            title,
            body,
            'https://treecal-ming-2026.web.app/'
          );
          if (result.ok) {
            sentCount++;
          } else if (result.stale) {
            // Prune expired/uninstalled device token
            await fetch(`https://firestore.googleapis.com/v1/${dev._name}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${accessToken}` },
            }).catch(() => {});
          }
        }
      }

      await markReminderSent(ev._name, accessToken, ev.sentReminders, due.occKey);
    }
  }

  return { calendars: calendars.length, scannedEvents, sentCount };
}

export default {
  async scheduled(_event, env, ctx) {
    if (!env.FIREBASE_SERVICE_ACCOUNT) {
      console.error('Missing FIREBASE_SERVICE_ACCOUNT secret');
      return;
    }
    const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
    ctx.waitUntil(
      runReminderCheck(sa)
        .then((res) => console.log('Reminder check complete:', JSON.stringify(res)))
        .catch((err) => console.error('Reminder check failed:', err))
    );
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return new Response(JSON.stringify({ ok: true, service: 'treecal-reminder-worker' }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.pathname === '/run' && env.RUN_SECRET && url.searchParams.get('key') === env.RUN_SECRET) {
      const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
      const res = await runReminderCheck(sa);
      return new Response(JSON.stringify(res), {
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response('TreeCal Reminder Worker is running.', { status: 200 });
  },
};
