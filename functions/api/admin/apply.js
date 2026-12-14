// Admin only (header X-Admin-Key = the ADMIN_KEY secret in Cloudflare).
// GET  /api/admin/apply?course=…               → a summary of the staged import, to check before applying
// POST /api/admin/apply {course}               → writes every staged lesson into KV and lists the audio files to copy
// POST /api/admin/apply {course, file, src}    → copies one audio file from Gurucan's CDN into the private R2 bucket
import { COURSES, json } from '../../_lib/util.js';
const ok = (request, env) => { const k = request.headers.get('X-Admin-Key') || ''; return env.ADMIN_KEY && k.length === env.ADMIN_KEY.length && k === env.ADMIN_KEY; };
const strip = h => (h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
async function staged(env, course) { return env.COURSE_CONTENT && await env.COURSE_CONTENT.get(`staging/${course}`, 'json'); }
export async function onRequestGet({ request, env }) {
  if (!ok(request, env)) return json({ error: 'not allowed' }, 403);
  const course = new URL(request.url).searchParams.get('course'), s = await staged(env, course);
  if (!s) return json({ error: 'nothing staged' }, 404);
  const ls = Object.entries(s.lessons).map(([id, l]) => ({ id, blocks: (l.blocks || []).map(b => b.t === 'html' ? `text (${strip(b.html).split(' ').length} words)` : b.t === 'video' ? `video ${b.yt}` : `audio ${b.file}`) }));
  return json({ at: s.at, lessons: ls, bindings: { COURSE_CONTENT: !!env.COURSE_CONTENT, COURSE_MEDIA: !!env.COURSE_MEDIA } });
}
export async function onRequestPost({ request, env }) {
  if (!ok(request, env)) return json({ error: 'not allowed' }, 403);
  const d = await request.json().catch(() => ({})), c = COURSES[d.course];
  if (!c) return json({ error: 'unknown course' }, 404);
  if (d.file) {
    if (!env.COURSE_MEDIA) return json({ error: 'COURSE_MEDIA is not bound' }, 503);
    if (!/^[a-z0-9-]+\.(mp3|m4a|mp4|pdf)$/.test(d.file) || !/^https:\/\/cdn\.gurucan\.com\//.test(d.src || '')) return json({ error: 'bad file' }, 400);
    const head = await env.COURSE_MEDIA.head(`${d.course}/${d.file}`);
    if (head && !d.force) return json({ ok: true, file: d.file, size: head.size, skipped: true });
    const r = await fetch(encodeURI(decodeURI(d.src)));
    if (!r.ok) return json({ error: `Gurucan answered ${r.status}` }, 502);
    const type = d.file.endsWith('.mp3') ? 'audio/mpeg' : d.file.endsWith('.m4a') ? 'audio/mp4' : d.file.endsWith('.pdf') ? 'application/pdf' : 'video/mp4';
    const o = await env.COURSE_MEDIA.put(`${d.course}/${d.file}`, r.body, { httpMetadata: { contentType: type } });
    return json({ ok: true, file: d.file, size: o.size });
  }
  const s = await staged(env, d.course); if (!s) return json({ error: 'nothing staged' }, 404);
  const files = [];
  for (const [id, l] of Object.entries(s.lessons)) {
    const blocks = (l.blocks || []).map(b => { if (b.t === 'audio') { files.push({ file: b.file, src: b.from }); const { from, ...rest } = b; return rest; } return b; });
    await env.COURSE_CONTENT.put(`${d.course}/${id}`, JSON.stringify({ blocks }));
  }
  return json({ ok: true, lessons: Object.keys(s.lessons).length, files });
}
