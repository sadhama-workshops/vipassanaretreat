// Admin only (header X-Admin-Key = the ADMIN_KEY secret in Cloudflare).
// GET  /api/admin/apply                        → the staged imports, with a summary of each, to check before applying
// POST /api/admin/apply {course}               → writes the staged lessons (and catalogue entry) into KV; lists the media files to copy
// POST /api/admin/apply {course, file, src}    → copies one media file from Gurucan's CDN into the private R2 bucket
import { json, MEDIA_RE } from '../../_lib/util.js';
const ok = (request, env) => { const k = request.headers.get('X-Admin-Key') || ''; return !!env.ADMIN_KEY && k.length === env.ADMIN_KEY.length && k === env.ADMIN_KEY; };
const strip = h => (h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const TYPES = { ts: 'video/mp2t', m3u8: 'application/vnd.apple.mpegurl', mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'video/mp4', pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
const desc = b => b.t === 'html' ? `text ${strip(b.html).split(' ').length}w` : b.t === 'video' ? 'YouTube' : b.t;
export async function onRequestGet({ request, env }) {
  if (!ok(request, env)) return json({ error: 'not allowed' }, 403);
  if (!env.COURSE_CONTENT) return json({ error: 'COURSE_CONTENT is not bound' }, 503);
  const out = [];
  for (const id of (await env.COURSE_CONTENT.get('staging-list', 'json')) || []) {
    const s = await env.COURSE_CONTENT.get(`staging/${id}`, 'json'); if (!s) continue;
    const ls = Object.entries(s.lessons), files = ls.flatMap(([, l]) => (l.blocks || []).flatMap(b => b.from ? [b] : b.segs || [])).length + (s.meta && s.meta.coverFrom ? 1 : 0);
    out.push({ id, at: s.at, title: s.meta ? s.meta.title : id, price: s.meta ? s.meta.price || 'Free' : '(built in)', lessons: ls.length, files,
      sample: ls.slice(0, 3).map(([lid, l]) => `${lid}: ${(l.blocks || []).map(desc).join(', ')}`) });
  }
  return json({ staged: out, bindings: { COURSE_CONTENT: !!env.COURSE_CONTENT, COURSE_MEDIA: !!env.COURSE_MEDIA } });
}
export async function onRequestPost({ request, env }) {
  if (!ok(request, env)) return json({ error: 'not allowed' }, 403);
  const d = await request.json().catch(() => ({}));
  if (!/^[a-z0-9-]{3,48}$/.test(d.course || '')) return json({ error: 'bad course' }, 400);
  if (d.file) {
    if (!env.COURSE_MEDIA) return json({ error: 'COURSE_MEDIA is not bound' }, 503);
    if (!MEDIA_RE.test(d.file) || !/^https:\/\/cdn(-temp\d*)?\.gurucan\.com\//.test(d.src || '')) return json({ error: 'bad file' }, 400);
    const key = `${d.course}/${d.file}`, head = await env.COURSE_MEDIA.head(key);
    if (head && !d.force) return json({ ok: true, file: d.file, size: head.size, skipped: true });
    const r = await fetch(encodeURI(decodeURI(d.src)));
    if (!r.ok) return json({ error: `Gurucan answered ${r.status}` }, 502);
    const o = await env.COURSE_MEDIA.put(key, r.body, { httpMetadata: { contentType: TYPES[d.file.split('.').pop()] || 'application/octet-stream' } });
    return json({ ok: true, file: d.file, size: o.size });
  }
  const s = await env.COURSE_CONTENT.get(`staging/${d.course}`, 'json'); if (!s) return json({ error: 'nothing staged' }, 404);
  const files = [], hls = [];
  for (const [id, l] of Object.entries(s.lessons)) {
    const blocks = (l.blocks || []).map(b => {
      if (b.from) { files.push({ file: b.file || b.img, src: b.from }); const { from, ...rest } = b; return rest; }
      if (b.t === 'hls') { hls.push({ file: b.file, playlist: b.playlist }); files.push(...b.segs); const { playlist, segs, ...rest } = b; return rest; }
      return b;
    });
    for (const b of l.extra || []) files.push(b);      // pictures inside the text: [{file, src}]
    await env.COURSE_CONTENT.put(`${d.course}/${id}`, JSON.stringify({ blocks }));
  }
  if (hls.length && !env.COURSE_MEDIA) return json({ error: 'COURSE_MEDIA is not bound' }, 503);
  for (const h of hls) await env.COURSE_MEDIA.put(`${d.course}/${h.file}`, h.playlist, { httpMetadata: { contentType: TYPES.m3u8 } });   // segments are copied one by one below
  if (s.meta) {
    const { coverFrom, ...meta } = s.meta;
    if (coverFrom) files.push({ file: meta.coverFile, src: coverFrom });
    const cat = (await env.COURSE_CONTENT.get('catalog', 'json')) || { courses: [] };
    const i = cat.courses.findIndex(c => c.id === d.course), entry = Object.assign({ id: d.course }, meta);
    if (i >= 0) cat.courses[i] = entry; else cat.courses.push(entry);
    cat.courses.sort((a, b) => (a.order || 99) - (b.order || 99));
    await env.COURSE_CONTENT.put('catalog', JSON.stringify(cat));
  }
  return json({ ok: true, lessons: Object.keys(s.lessons).length, files });
}
