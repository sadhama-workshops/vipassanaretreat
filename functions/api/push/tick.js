// POST (from the scheduled GitHub workflow, every 10 minutes) → sends the reminders and bells that are due
import { json } from '../../_lib/util.js';
import { sendPush } from '../../_lib/push.js';
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
function localNow(tz) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', year: 'numeric', month: '2-digit', day: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const g = k => p.find(x => x.type === k).value;
  return { day: `${g('year')}-${g('month')}-${g('day')}`, m: +g('hour') * 60 + +g('minute') };
}
export async function onRequestPost({ request, env }) {
  if (!env.PUSH || !env.TICK_SECRET || request.headers.get('X-Tick-Secret') !== env.TICK_SECRET) return json({ error: 'forbidden' }, 403);
  const WINDOW = 14;   // minutes: a slot is due if it passed within this window and hasn't been sent today
  let cursor, sent = 0, checked = 0;
  do {
    const page = await env.PUSH.list({ cursor }); cursor = page.list_complete ? null : page.cursor;
    for (const k of page.keys) {
      const rec = await env.PUSH.get(k.name, 'json'); if (!rec) continue; checked++;
      let tz = rec.tz; try { new Intl.DateTimeFormat('en-GB', { timeZone: tz }); } catch (e) { tz = 'Europe/London'; }
      const now = localNow(tz), due = [];
      if (rec.reminder?.on) due.push({ kind: 'reminder', slot: mins(rec.reminder.time) });
      if (rec.bell?.on) for (let s = mins(rec.bell.from); s <= mins(rec.bell.to); s += rec.bell.every) due.push({ kind: 'bell', slot: s });
      const hit = due.filter(d => now.m >= d.slot && now.m - d.slot < WINDOW && rec.sent[`${d.kind}-${d.slot}`] !== now.day)
                     .sort((a, b) => (a.kind === 'reminder' ? -1 : 1))[0];
      if (!hit) continue;
      rec.sent[`${hit.kind}-${hit.slot}`] = now.day; rec.last = { kind: hit.kind, at: Date.now() };
      await env.PUSH.put(k.name, JSON.stringify(rec));
      const status = await sendPush(env, rec.sub).catch(() => 0);
      if (status === 404 || status === 410) await env.PUSH.delete(k.name); else sent++;
    }
  } while (cursor);
  return json({ ok: true, checked, sent });
}
