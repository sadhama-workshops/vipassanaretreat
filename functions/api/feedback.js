// POST /api/feedback {kind, …} → keeps what students send from the app, for Karen and Dmitry (read on /app/classes-admin.html):
//   join     why someone joined a course              {course, reasons[], text}
//   end      end-of-course: expectations, improvements {course, met, better, text}
//   review   a testimonial (text, stars, optional video link, permission to quote) → may unlock the bonus class
//   preorder merch preorder (no payment taken)        {design, size, qty, name, email, note}
//   support  a help request with the app's own diagnostics
// The bonus for a review is the class chosen on the admin page (KV "settings".bonus). It needs a real review (40+ characters)
// and, for a paid course, the course's own unlock key, so it can't be collected without taking the course.
import { getCourses, canOpen, json, sign, verify, whoIs, crmEvent } from '../_lib/util.js';
const KINDS = ['join', 'end', 'review', 'preorder', 'support'];
const clean = (v, n = 2000) => typeof v === 'string' ? v.slice(0, n) : typeof v === 'number' || typeof v === 'boolean' ? v : Array.isArray(v) ? v.slice(0, 12).map(x => String(x).slice(0, 80)) : undefined;
export async function onRequestPost({ request, env }) {
  if (!env.COURSE_CONTENT) return json({ error: 'not configured' }, 503);
  const raw = await request.text(); if (raw.length > 20000) return json({ error: 'too long' }, 413);
  let d; try { d = JSON.parse(raw); } catch (e) { return json({ error: 'bad json' }, 400); }
  if (!KINDS.includes(d.kind)) return json({ error: 'unknown kind' }, 400);
  const ip = request.headers.get('CF-Connecting-IP') || 'x', rl = `rl/${d.kind}/${ip}`;
  const n = +(await env.COURSE_CONTENT.get(rl)) || 0; if (n >= 20) return json({ error: 'Thank you, we already have your message.' }, 429);
  await env.COURSE_CONTENT.put(rl, String(n + 1), { expirationTtl: 3600 });
  const rec = { at: Date.now(), kind: d.kind };
  for (const k of ['course', 'lesson', 'reasons', 'text', 'met', 'better', 'stars', 'name', 'quote', 'video', 'design', 'size', 'colour', 'qty', 'email', 'note', 'diag', 'topic']) if (d[k] != null) rec[k] = clean(d[k], k === 'diag' ? 4000 : 2000);
  const id = `${rec.at.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const who = await whoIs(env, request, typeof d.email === 'string' ? d.email : '');
  rec.who = who.key;   // the dashboard links the message to the student
  if (who.key) await crmEvent(env, who, { t: d.kind, course: rec.course, text: String(rec.text || rec.design || '').slice(0, 300), fb: id, stars: rec.stars }, r => { if (rec.name && !r.name) r.name = String(rec.name).slice(0, 80); });
  await env.COURSE_CONTENT.put(`fb/${d.kind}/${id}`, JSON.stringify(rec));
  const out = { ok: true };
  if (d.kind === 'review' && String(d.text || '').trim().length >= 40 && env.ACCESS_SECRET) {
    const set = (await env.COURSE_CONTENT.get('settings', 'json')) || {}, all = await getCourses(env), c = all[d.course];
    if (set.bonus && all[set.bonus] && c) {
      const own = !c.amount || canOpen(await verify(env, (request.headers.get('Authorization') || '').replace(/^Bearer /, '')), d.course, c);
      if (own) { out.bonus = set.bonus; out.token = await sign(env, { kind: 'access', c: set.bonus, e: 'review-bonus', t: Date.now() }); }
    }
  }
  return json(out);
}
