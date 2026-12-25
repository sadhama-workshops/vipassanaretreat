// GET /api/lesson?course=…&lesson=… (with "Authorization: Bearer <key>" for paid lessons) → the lesson's content.
// Lesson content is NOT kept in this public repository: it lives in the Cloudflare KV namespace bound as COURSE_CONTENT,
// one key per lesson, e.g. "complete-guide/cg05" → {"blocks": [{"t": "video", "yt": "…"}, {"t": "html", "html": "…"}, {"t": "audio", "label": "…", "file": "cg05-1.mp3"}, …]}.
// Media files (audio, Gurucan-hosted video, pictures, PDFs) live in the private R2 bucket bound as COURSE_MEDIA and are served by /api/media.
import { getCourses, canOpen, homeOf, json, verify, crmUpdate, EMAIL_RE } from '../_lib/util.js';
// Refund rule: a full refund within 14 days of buying, if no more than a quarter of the paid lessons were opened.
// So Dmitry and Karen can check a request, each paid lesson a buyer opens is noted once in their student record (crm .open[course]).
async function noteOpened(env, email, cid, lid, paid) {
  if (!env.COURSE_CONTENT || !EMAIL_RE.test(email || '')) return;
  const key = 'e:' + email.trim().toLowerCase(), r = await env.COURSE_CONTENT.get('crm/' + key, 'json').catch(() => null);
  if (r && r.open && r.open[cid] && r.open[cid].ids.includes(lid)) return;   // already noted: no write
  await crmUpdate(env, key, x => { x.open = x.open || {}; const o = x.open[cid] = x.open[cid] || { ids: [], first: Date.now() }; if (!o.ids.includes(lid)) o.ids.push(lid); o.paid = paid; o.last = Date.now(); });
}
const sha16 = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
export async function onRequestGet({ request, env, waitUntil }) {
  const q = new URL(request.url).searchParams, cid = q.get('course'), lid = q.get('lesson'), c = (await getCourses(env))[cid];
  if (!c) return json({ error: 'unknown course' }, 404);
  const free = (c.free || []).includes(lid);
  if (!free && !c.lessons.includes(lid)) return json({ error: 'unknown lesson' }, 404);
  if (!free) {
    const k = await verify(env, (request.headers.get('Authorization') || '').replace(/^Bearer /, ''));
    if (!canOpen(k, cid, c)) return json({ error: 'locked' }, 403);
    const p = noteOpened(env, k.e, cid, lid, c.lessons.length).catch(() => {}); if (waitUntil) waitUntil(p); else await p;
  }
  const lent = c.kind !== 'class' && homeOf(cid, lid, c);      // a lesson borrowed from another course (free_plan.json)
  const saved = env.COURSE_CONTENT ? await env.COURSE_CONTENT.get(lent ? `${lent.course}/${lent.lesson}` : `${cid}/${lid}`, 'json') : null;
  if (!saved) return json({ text: 'This lesson is on its way into the app. Thank you for your patience: it will appear here as soon as it has been moved across.' });
  // the text read aloud (tools/build_course_audio.py): only while the recording says exactly these words. A class shares its lesson's recording.
  const words = (saved.blocks || []).filter(b => b.t === 'html' && b.html).map(b => b.html);
  if (words.length) {
    const from = homeOf(cid, lid, c) || { course: cid, lesson: lid }, r = await env.COURSE_CONTENT.get(`read/${from.course}/${from.lesson}`, 'json').catch(() => null);
    if (r && r.hash === await sha16(words.join('\n'))) saved.read = { src: `/api/media?course=${cid}&lesson=${lid}&file=${encodeURIComponent(r.file)}`, dur: r.dur, start: r.start };
  }
  const url = f => `/api/media?course=${cid}&lesson=${lid}&file=${encodeURIComponent(f)}`;
  for (const b of saved.blocks || []) {
    if (b.file) b.src = url(b.file);
    if (b.img) b.imgSrc = url(b.img);
    if (b.html) b.html = b.html.replace(/\{\{media:([a-z0-9.-]+)\}\}/g, (_, f) => url(f));
  }
  return json(saved);
}
