// POST /api/admin/stage {course, lessons: {id: {blocks}}} → keeps a course import waiting in KV ("staging/<course>").
// Called from the Gurucan admin page in Dima's own browser, so it accepts that origin. A staged import does nothing
// until it is checked and applied on /app/course-import.html with the ADMIN_KEY (see apply.js).
import { COURSES, json } from '../../_lib/util.js';
const ORIGIN = 'https://sadhama.gurucan.com';
const cors = r => { r.headers.set('Access-Control-Allow-Origin', ORIGIN); r.headers.set('Access-Control-Allow-Headers', 'Content-Type'); r.headers.set('Access-Control-Allow-Methods', 'POST'); return r; };
export const onRequestOptions = () => cors(new Response(null, { status: 204 }));
export async function onRequestPost({ request, env }) {
  if (!env.COURSE_CONTENT) return cors(json({ error: 'not configured' }, 503));
  const raw = await request.text(); if (raw.length > 3e6) return cors(json({ error: 'too big' }, 413));
  let d; try { d = JSON.parse(raw); } catch (e) { return cors(json({ error: 'bad json' }, 400)); }
  const c = COURSES[d.course]; if (!c || !d.lessons) return cors(json({ error: 'unknown course' }, 404));
  const known = new Set([...c.lessons, ...(c.free || [])]);
  if (Object.keys(d.lessons).some(id => !known.has(id))) return cors(json({ error: 'unknown lesson' }, 400));
  await env.COURSE_CONTENT.put(`staging/${d.course}`, JSON.stringify({ at: Date.now(), lessons: d.lessons }));
  return cors(json({ ok: true, lessons: Object.keys(d.lessons).length }));
}
