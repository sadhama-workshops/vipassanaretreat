// POST {sub, tz, reminder:{on,time}, bell:{on,from,to,every}} → saves (or with nothing switched on, removes) this device's opt-in schedule
import { json } from '../../_lib/util.js';
import { idFor, devices, pushKey, goodEndpoint } from '../../_lib/push.js';
export async function onRequestPost({ request, env }) {
  const D = devices(env); if (!D || !(await pushKey(env).catch(() => null))) return json({ error: 'not configured' }, 503);
  const b = await request.json().catch(() => null);
  if (!b || !b.sub || !goodEndpoint(b.sub.endpoint)) return json({ error: 'bad request' }, 400);
  const id = await idFor(b.sub.endpoint);
  const on = (b.reminder && b.reminder.on) || (b.bell && b.bell.on);
  if (!on) { await D.delete(id); return json({ ok: true, removed: true, id }); }
  const rec = { sub: { endpoint: b.sub.endpoint, keys: b.sub.keys || {} }, tz: String(b.tz || 'Europe/London').slice(0, 64),
    reminder: { on: !!b.reminder?.on, time: /^\d\d:\d\d$/.test(b.reminder?.time) ? b.reminder.time : '07:00' },
    bell: { on: !!b.bell?.on, from: /^\d\d:\d\d$/.test(b.bell?.from) ? b.bell.from : '09:00', to: /^\d\d:\d\d$/.test(b.bell?.to) ? b.bell.to : '18:00', every: [30, 60, 90, 120, 180].includes(+b.bell?.every) ? +b.bell.every : 60 } };
  await D.put(id, rec);
  return json({ ok: true, id });
}
