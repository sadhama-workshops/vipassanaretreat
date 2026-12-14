// GET /api/lesson?course=…&lesson=… (with "Authorization: Bearer <key>" for paid lessons) → the lesson's video, audio and text.
// Lesson content is NOT kept in this public repository: it lives in the Cloudflare KV namespace bound as COURSE_CONTENT,
// one key per lesson, e.g. "complete-guide/cg05" → {"blocks": [{"t": "video", "yt": "…"}, {"t": "html", "html": "…"}, {"t": "audio", "label": "…", "file": "cg05-1.mp3"}]}.
// Audio files live in the private R2 bucket bound as COURSE_MEDIA and are served by /api/media.
import { COURSES, json, verify } from '../_lib/util.js';
export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams, cid = q.get('course'), lid = q.get('lesson'), c = COURSES[cid];
  if (!c) return json({ error: 'unknown course' }, 404);
  const free = (c.free || []).includes(lid);
  if (!free && !c.lessons.includes(lid)) return json({ error: 'unknown lesson' }, 404);
  if (!free) {
    const k = await verify(env, (request.headers.get('Authorization') || '').replace(/^Bearer /, ''));
    if (!k || k.kind !== 'access' || k.c !== cid) return json({ error: 'locked' }, 403);
  }
  const saved = env.COURSE_CONTENT ? await env.COURSE_CONTENT.get(`${cid}/${lid}`, 'json') : null;
  if (!saved) return json({ text: 'This lesson is on its way into the app. Thank you for your patience: it will appear here as soon as it has been moved across.' });
  for (const b of saved.blocks || []) if (b.t === 'audio' && b.file) b.src = `/api/media?course=${cid}&lesson=${lid}&file=${encodeURIComponent(b.file)}`;
  return json(saved);
}
