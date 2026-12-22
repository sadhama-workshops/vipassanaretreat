// POST from .github/workflows/bells.yml → sends the reminders and bells that are due, and says in how many minutes the next one is.
// Only our own workflow on main can call it (GitHub signs the proof), so no shared password is needed.
// Body {ids:[…]}: carry on with devices the last call had no room for (Cloudflare allows about 50 outgoing calls per request).
import { json } from '../../_lib/util.js';
import { devices, pushKey, sendPush } from '../../_lib/push.js';
import { fromOurWorkflow } from '../../_lib/gh.js';
import { localNow, plan } from '../../_lib/bells.js';
const ROOM = 40;
export async function onRequestPost({ request, env }) {
  if (!(await fromOurWorkflow(request, 'sadhama-bells'))) return json({ error: 'forbidden' }, 403);
  const D = devices(env), key = await pushKey(env, true).catch(() => null), missing = [!D && 'storage', !key && 'signing key'].filter(Boolean); if (missing.length) return json({ ok: false, missing });
  const body = await request.json().catch(() => ({})); let ids = Array.isArray(body.ids) ? body.ids.filter(x => typeof x === 'string') : null, next = null, checked = 0; const recs = {};
  if (!ids) {
    const st = await D.state(), keep = {}; let changed = false; ids = [];
    for (const id of await D.all()) {
      const rec = await D.get(id); if (!rec || !rec.sub) continue; checked++; recs[id] = rec;
      const now = localNow(rec.tz), done = (st[id] && st[id].day === now.day && st[id].slots) || [], { due, wait } = plan(rec, now, done);
      if (wait != null) next = next == null ? wait : Math.min(next, wait);
      if (due.length) { ids.push(id); changed = true; keep[id] = { day: now.day, slots: done.concat(due.map(d => d.kind + '-' + d.slot)) }; } else if (done.length) keep[id] = st[id];
    }
    if (changed) await D.saveState(keep);   // one write for everyone, before sending: a crash can lose a bell but never rings it twice
  }
  let sent = 0, refused = 0;
  for (const id of ids.slice(0, ROOM)) {
    const rec = recs[id] || await D.get(id); if (!rec || !rec.sub) continue;
    const status = await sendPush(key, rec.sub).catch(() => 0);
    if (status === 404 || status === 410) await D.delete(id); else if (status >= 200 && status < 300) sent++; else refused++;
  }
  return json({ ok: true, checked, sent, refused, next, rest: ids.slice(ROOM) });
}
