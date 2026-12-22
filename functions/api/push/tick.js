// POST from .github/workflows/bells.yml → sends the reminders and bells that are due, and says in how many minutes the next one is.
// Only our own workflow on main can call it (GitHub signs the proof), so no shared password is needed. TICK_SECRET still works if set.
import { json } from '../../_lib/util.js';
import { sendPush } from '../../_lib/push.js';
import { fromOurWorkflow } from '../../_lib/gh.js';
import { localNow, plan } from '../../_lib/bells.js';
export async function onRequestPost({ request, env }) {
  const secret = !!env.TICK_SECRET && request.headers.get('X-Tick-Secret') === env.TICK_SECRET;
  if (!secret && !(await fromOurWorkflow(request, 'sadhama-bells'))) return json({ error: 'forbidden' }, 403);
  const missing = [!env.PUSH && 'PUSH', !env.VAPID_PRIVATE_JWK && 'VAPID_PRIVATE_JWK'].filter(Boolean); if (missing.length) return json({ ok: false, missing });
  let cursor, sent = 0, checked = 0, refused = 0, next = null;
  do {
    const page = await env.PUSH.list({ cursor }); cursor = page.list_complete ? null : page.cursor;
    for (const k of page.keys) {
      const rec = await env.PUSH.get(k.name, 'json'); if (!rec || !rec.sub) continue; checked++;
      const now = localNow(rec.tz), { hit, due, wait } = plan(rec, now); if (wait != null) next = next == null ? wait : Math.min(next, wait);
      if (!hit) continue;
      rec.sent = rec.sent || {}; for (const d of due) rec.sent[`${d.kind}-${d.slot}`] = now.day;   // a bell at the same minute as the reminder is not rung twice
      rec.last = { kind: hit.kind, at: Date.now() };
      await env.PUSH.put(k.name, JSON.stringify(rec));
      const status = await sendPush(env, rec.sub).catch(() => 0);
      if (status === 404 || status === 410) await env.PUSH.delete(k.name); else if (status >= 200 && status < 300) sent++; else refused++;
    }
  } while (cursor);
  return json({ ok: true, checked, sent, refused, next });
}
