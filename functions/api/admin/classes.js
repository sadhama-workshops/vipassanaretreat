// Admin only (header X-Admin-Key = the ADMIN_KEY secret). Manages the single yoga classes sold in the app's Courses tab.
// GET  /api/admin/classes                         → {pass, classes}, each class with its video source
// POST /api/admin/classes {action:'save', cls}    → adds or updates a class. cls: {id?, title, desc, mins, level, style, focus, props, photo, price ('£8' or '0'), draft, video}
//      video: a YouTube link (best: unlisted), a Vimeo/Bunny/Cloudflare Stream embed link, or the name of an MP4 already uploaded below
// POST /api/admin/classes {action:'delete', id}
// POST /api/admin/classes {action:'pass', price, title, note, off}   → the all-classes pass ('0' or empty switches it off)
// PUT  /api/admin/classes?id=<class>&name=<file.mp4>  (body = the video) → stores an MP4 in the private R2 bucket (up to ~95 MB through here)
// The video's address is only ever sent to people who bought the class (see /api/lesson): it lives in KV "<class id>/c1".
import { getClasses, json } from '../../_lib/util.js';
const ok = (request, env) => { const k = request.headers.get('X-Admin-Key') || ''; return !!env.ADMIN_KEY && k.length === env.ADMIN_KEY.length && k === env.ADMIN_KEY; };
const slug = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 40);
const pence = p => { const n = parseFloat(String(p || '0').replace(/[^\d.]/g, '')); return isFinite(n) ? Math.round(n * 100) : 0; };
const pounds = a => '£' + (a % 100 ? (a / 100).toFixed(2) : a / 100);
export function ytId(u) {
  const m = String(u || '').trim().match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/) || String(u || '').trim().match(/^([\w-]{11})$/);
  return m ? m[1] : null;
}
function blockFor(v) {
  const s = String(v || '').trim(), yt = ytId(s);
  if (yt) return { t: 'video', yt };
  const vm = s.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/(\w+))?/);
  if (vm) return { t: 'embed', url: `https://player.vimeo.com/video/${vm[1]}${vm[2] ? '?h=' + vm[2] : ''}` };
  if (/^https:\/\/(iframe\.mediadelivery\.net|player\.mediadelivery\.net|customer-[\w-]+\.cloudflarestream\.com|iframe\.videodelivery\.net|player\.vimeo\.com)\//.test(s)) return { t: 'embed', url: s };
  if (/^c1-[a-z0-9-]+\.mp4$/.test(s)) return { t: 'mp4', file: s };
  return null;
}
export async function onRequestGet({ request, env }) {
  if (!ok(request, env)) return json({ error: 'not allowed' }, 403);
  if (!env.COURSE_CONTENT) return json({ error: 'COURSE_CONTENT is not bound' }, 503);
  return json(Object.assign(await getClasses(env), { bindings: { COURSE_CONTENT: !!env.COURSE_CONTENT, COURSE_MEDIA: !!env.COURSE_MEDIA } }));
}
export async function onRequestPost({ request, env }) {
  if (!ok(request, env)) return json({ error: 'not allowed' }, 403);
  if (!env.COURSE_CONTENT) return json({ error: 'COURSE_CONTENT is not bound' }, 503);
  const d = await request.json().catch(() => ({})), cur = await getClasses(env);
  if (d.action === 'pass') {
    const amount = pence(d.price);
    cur.pass = amount ? { amount, price: pounds(amount), title: String(d.title || 'All yoga classes').slice(0, 80), note: String(d.note || '').slice(0, 200), off: !!d.off } : null;
  } else if (d.action === 'delete') {
    cur.classes = cur.classes.filter(c => c.id !== d.id); await env.COURSE_CONTENT.delete(`${d.id}/c1`);
  } else if (d.action === 'save') {
    const c = d.cls || {}, title = String(c.title || '').trim().slice(0, 100);
    if (!title) return json({ error: 'A class needs a title' }, 400);
    const block = blockFor(c.video);
    const old = c.id && cur.classes.find(x => x.id === c.id);
    if (!block && !old && !c.pendingUpload) return json({ error: 'Paste a YouTube, Vimeo, Bunny or Cloudflare Stream link, or upload an MP4 first' }, 400);
    let id = old ? old.id : 'yc-' + slug(title);
    if (!old) { const taken = new Set(cur.classes.map(x => x.id)); let n = 2; const base = id; while (taken.has(id)) id = `${base}-${n++}`; }
    const amount = pence(c.price), mins = Math.max(0, Math.min(600, parseInt(c.mins, 10) || 0));
    const item = { id, title, desc: String(c.desc || '').slice(0, 1200), mins, level: String(c.level || 'All levels').slice(0, 30), style: String(c.style || 'Yoga').slice(0, 40),
      focus: String(c.focus || '').slice(0, 80), props: String(c.props || '').slice(0, 120), photo: /^(\.\.\/img\/[\w-]+\.jpg|https:\/\/[^\s"'<>]+)$/.test(c.photo || '') ? c.photo : '../img/fb-yoga-marquee-sm.jpg',
      amount, price: amount ? pounds(amount) : '', draft: !!c.draft || (!block && !old), added: old ? old.added : Date.now(), src: block ? (block.yt ? 'YouTube ' + block.yt : block.url || block.file) : old ? old.src : 'waiting for the upload' };
    let blk = block; if (!blk && old) { const ex = await env.COURSE_CONTENT.get(`${id}/c1`, 'json').catch(() => null); blk = ex && ex.blocks && ex.blocks[0]; }   // editing the words keeps the video
    if (blk) await env.COURSE_CONTENT.put(`${id}/c1`, JSON.stringify({ blocks: [blk, ...(item.desc ? [{ t: 'html', html: item.desc.split(/\n\n+/).map(p => `<p>${p.replace(/[<>&]/g, '')}</p>`).join('') }] : [])] }));
    cur.classes = old ? cur.classes.map(x => x.id === id ? item : x) : [item, ...cur.classes];
  } else return json({ error: 'unknown action' }, 400);
  await env.COURSE_CONTENT.put('classes', JSON.stringify(cur));
  return json(Object.assign(cur, { ok: true }));
}
export async function onRequestPut({ request, env }) {
  if (!ok(request, env)) return json({ error: 'not allowed' }, 403);
  if (!env.COURSE_MEDIA) return json({ error: 'COURSE_MEDIA is not bound' }, 503);
  const q = new URL(request.url).searchParams, id = q.get('id') || '', name = 'c1-' + slug((q.get('name') || 'class').replace(/\.mp4$/i, '')) + '.mp4';
  if (!/^yc-[a-z0-9-]{2,48}$/.test(id)) return json({ error: 'bad id' }, 400);
  await env.COURSE_MEDIA.put(`${id}/${name}`, request.body, { httpMetadata: { contentType: 'video/mp4' } });
  return json({ ok: true, file: name });
}
