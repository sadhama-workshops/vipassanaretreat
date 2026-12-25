// POST /api/track → the little the dashboard needs to follow a student's journey (nothing is sent until they use a course or Ask Ananda):
//   {ev: 'progress', course, lesson, done, total}   a lesson marked complete (done = lessons complete in that course)
//   {ev: 'open', course}                            opened a course (the app sends this at most once a day per course)
//   {ev: 'step', course, step}                     a paid course's path, once per device: one empty key each, so the dashboard can count them
//   {ev: 'next', course, step}                     tapped the next step after a free course ('check-in', 'taste' or 'guide')
//   {ev: 'ask', q, page}                            a question to Ask Ananda, also kept in the dashboard's inbox
// Who: the signed-in account (X-Session), else the email on the course's unlock key, else an anonymous device id (X-Device).
import { json, whoIs, crmEvent, crmUpdate, STEPS, isLive } from '../_lib/util.js';
const s = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
export async function onRequestPost({ request, env }) {
  if (!env.COURSE_CONTENT) return json({ ok: false }, 503);
  const raw = await request.text(); if (raw.length > 4000) return json({ error: 'too long' }, 413);
  let d; try { d = JSON.parse(raw); } catch (e) { return json({ error: 'bad json' }, 400); }
  const who = await whoIs(env, request); if (!who.key) return json({ ok: true });
  const course = s(d.course, 60).replace(/[^a-z0-9-]/g, '');
  if (d.ev === 'progress' && course) await crmEvent(env, who, { t: 'lesson', course, lesson: s(d.lesson, 40) },
    r => { r.prog[course] = { done: Math.max(0, +d.done || 0), total: Math.max(0, +d.total || 0), at: Date.now(), last: s(d.lesson, 40) }; });
  else if (d.ev === 'open' && course) await crmUpdate(env, who.key, r => { r.prog[course] = Object.assign({ done: 0, total: +d.total || 0 }, r.prog[course], { seen: Date.now() }); }, who.dev);
  else if (d.ev === 'next' && course) await crmEvent(env, who, { t: 'next', course, how: s(d.step, 20) });
  else if (d.ev === 'step' && course && STEPS.includes(d.step) && who.dev && isLive(request)) await env.COURSE_CONTENT.put(`step/${course}/${d.step}/${who.dev}`, '1');
  else if (d.ev === 'ask' && s(d.q, 500).trim()) {
    const q = s(d.q, 500).trim(), at = Date.now();
    await env.COURSE_CONTENT.put(`fb/ask/${at.toString(36)}-${Math.random().toString(36).slice(2, 7)}`, JSON.stringify({ at, kind: 'ask', text: q, page: s(d.page, 80), course, who: who.key }));
    await crmEvent(env, who, { t: 'ask', text: q, course });
  }
  return json({ ok: true });
}
