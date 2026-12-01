// GET /api/lesson?course=…&lesson=… with "Authorization: Bearer <key>" → the paid lesson's video, audio and text.
// Paid lesson content is NOT kept in this public repository: it lives in a Cloudflare KV namespace bound as COURSE_CONTENT,
// one key per lesson, e.g. "complete-guide/g1-0" → {"video": "...", "audio": [{"label": "...", "src": "..."}], "text": "..."}.
import { COURSES, json, verify } from '../_lib/util.js';
export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams, cid = q.get('course'), lid = q.get('lesson'), c = COURSES[cid];
  if (!c) return json({ error: 'unknown course' }, 404);
  const k = await verify(env, (request.headers.get('Authorization') || '').replace(/^Bearer /, ''));
  if (!k || k.kind !== 'access' || k.c !== cid) return json({ error: 'locked' }, 403);
  if (!c.lessons.includes(lid)) return json({ error: 'unknown lesson' }, 404);
  const saved = env.COURSE_CONTENT ? await env.COURSE_CONTENT.get(`${cid}/${lid}`, 'json') : null;
  return json(saved || { text: 'This lesson is on its way into the app. Thank you for your patience: it will appear here as soon as it has been moved across.' });
}
