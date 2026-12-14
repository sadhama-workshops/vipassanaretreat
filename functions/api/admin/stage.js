// POST /api/admin/stage {course, meta?, lessons: {id: {blocks}}} → keeps a course import waiting in KV ("staging/<course>").
// meta (for a course that is not built into the site) is its catalogue entry: {title, sub, desc, price, amount, cover, stages}.
// Called from the Gurucan admin page in Dima's own browser, so it accepts that origin. A staged import does nothing
// until it is checked and applied on /app/course-import.html with the ADMIN_KEY (see apply.js).
import { COURSES, json } from '../../_lib/util.js';
const ORIGIN = 'https://sadhama.gurucan.com';
const cors = r => { r.headers.set('Access-Control-Allow-Origin', ORIGIN); r.headers.set('Access-Control-Allow-Headers', 'Content-Type'); r.headers.set('Access-Control-Allow-Methods', 'POST'); return r; };
export const onRequestOptions = () => cors(new Response(null, { status: 204 }));
export async function onRequestPost({ request, env }) {
  if (!env.COURSE_CONTENT) return cors(json({ error: 'not configured' }, 503));
  const raw = await request.text(); if (raw.length > 5e6) return cors(json({ error: 'too big' }, 413));
  let d; try { d = JSON.parse(raw); } catch (e) { return cors(json({ error: 'bad json' }, 400)); }
  if (!/^[a-z0-9-]{3,48}$/.test(d.course || '') || !d.lessons) return cors(json({ error: 'bad course' }, 400));
  const built = COURSES[d.course];
  const known = built ? new Set([...built.lessons, ...(built.free || [])]) : new Set(((d.meta && d.meta.stages) || []).flatMap(s => s.lessons.map(l => l.id)));
  if (!built && !d.meta) return cors(json({ error: 'a new course needs meta' }, 400));
  if (Object.keys(d.lessons).some(id => !known.has(id))) return cors(json({ error: 'unknown lesson' }, 400));
  await env.COURSE_CONTENT.put(`staging/${d.course}`, JSON.stringify({ at: Date.now(), meta: built ? null : d.meta, lessons: d.lessons }));
  // KV takes one write a second per key: retry the shared list instead of failing (a failure would also lose the CORS headers)
  for (let t = 0; t < 4; t++) {
    try { const list = new Set((await env.COURSE_CONTENT.get('staging-list', 'json')) || []); list.add(d.course); await env.COURSE_CONTENT.put('staging-list', JSON.stringify([...list])); break; }
    catch (e) { if (t === 3) return cors(json({ error: 'busy, try again' }, 503)); await new Promise(r => setTimeout(r, 1200)); }
  }
  return cors(json({ ok: true, lessons: Object.keys(d.lessons).length }));
}
