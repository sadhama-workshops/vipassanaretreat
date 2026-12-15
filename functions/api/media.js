// GET /api/media?course=…&lesson=…&file=…[&key=<unlock key>] → a lesson's audio from the private R2 bucket (COURSE_MEDIA),
// with Range support so players can seek. Free lessons need no key; paid ones need the course's unlock key
// (sent as ?key=, because an <audio> element cannot send an Authorization header).
import { getCourses, canOpen, json, verify, MEDIA_RE } from '../_lib/util.js';
export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams, cid = q.get('course'), lid = q.get('lesson'), file = q.get('file') || '', c = (await getCourses(env))[cid];
  if (!c || !env.COURSE_MEDIA) return json({ error: 'not found' }, 404);
  if (!MEDIA_RE.test(file)) return json({ error: 'not found' }, 404);
  const cover = file.startsWith('cover.');      // course covers are public
  // a class made from a course's practice keeps its video where it is: "<course>/<lesson>-…" in R2
  const from = c.kind === 'class' && c.from && lid === 'c1' && !cover ? c.from : null, store = from ? from.course : cid;
  if (!cover && !file.startsWith((from ? from.lesson : lid) + '-')) return json({ error: 'not found' }, 404);
  const free = cover || (c.free || []).includes(lid);
  if (!free) {
    if (!c.lessons.includes(lid)) return json({ error: 'not found' }, 404);
    const k = await verify(env, q.get('key'));
    if (!canOpen(k, cid, c)) return json({ error: 'locked' }, 403);
  }
  if (file.endsWith('.m3u8')) {     // an HLS playlist: point its segments back at this endpoint, with the same key
    const o = await env.COURSE_MEDIA.get(`${store}/${file}`); if (!o) return json({ error: 'not found' }, 404);
    const key = q.get('key') ? '&key=' + encodeURIComponent(q.get('key')) : '';
    const body = (await o.text()).replace(/^([a-z0-9-]+\.ts)$/gm, (_, f) => `/api/media?course=${cid}&lesson=${lid}&file=${f}${key}`);
    return new Response(body, { headers: { 'Content-Type': 'application/vnd.apple.mpegurl', 'Cache-Control': 'private, max-age=3600' } });
  }
  const obj = await env.COURSE_MEDIA.get(`${store}/${file}`, { range: request.headers, onlyIf: request.headers });
  if (!obj) return json({ error: 'not found' }, 404);
  const h = new Headers(); obj.writeHttpMetadata(h); h.set('etag', obj.httpEtag); h.set('Accept-Ranges', 'bytes');
  h.set('Cache-Control', free ? 'public, max-age=86400' : 'private, max-age=86400');
  if (!('body' in obj)) return new Response(null, { status: 304, headers: h });
  if (obj.range && request.headers.get('Range')) {
    const off = obj.range.offset ?? (obj.size - obj.range.suffix), len = obj.range.length ?? (obj.size - off);
    h.set('Content-Range', `bytes ${off}-${off + len - 1}/${obj.size}`); h.set('Content-Length', String(len));
    return new Response(obj.body, { status: 206, headers: h });
  }
  h.set('Content-Length', String(obj.size));
  return new Response(obj.body, { headers: h });
}
