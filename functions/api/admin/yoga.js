// Admin only (X-Admin-Key). Turns the yoga practices inside the courses into single classes people can buy one by one (and with the pass).
//   GET  /api/admin/yoga                 → every practice video in every course, the same video found in several courses counted once
//   POST /api/admin/yoga {add: [{key, id, title, desc, mins, level, style, focus, props}]}   → adds them as classes (draft: false, £10)
//   POST /api/admin/yoga {cover: {id, jpg: <base64>}}   → a cover picture made from the video, kept in R2 "<class id>/cover.jpg"
// A class made this way keeps "from": {course, lesson}: its video stays where it is in R2, and /api/media serves it to the class's buyers.
import { json, isAdmin, getClasses } from '../../_lib/util.js';
const PRACTICE = /asana|yoga set|yoga practice|pranayama|surya|sun salutation|breath cocktail|kriya|bandha|stretch|nadi|shitali|bhastrika|kapalabhati|yogic breath|rock yoga|warm up|salute|hatha|\bflow\b|yoga for (meditation|navel)|wake up/i;
const NOT = /explained|introduction|intro into|key'?s to unlock|\(hidden\)|match the|teaching|mantrayama|anapanasati/i;
const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const videoOf = blocks => { for (const b of blocks || []) { if (b.yt) return { t: 'yt', yt: b.yt }; if (b.file && /\.(mp4|m3u8)$/.test(b.file)) return { t: b.file.endsWith('.m3u8') ? 'hls' : 'mp4', file: b.file }; } return null; };
export async function onRequestGet({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: 'not allowed' }, 403);
  const K = env.COURSE_CONTENT, cat = (await K.get('catalog', 'json')) || { courses: [] };
  let built = []; try { built = await (await env.ASSETS.fetch(new URL('/app/courses.json', request.url))).json(); } catch (e) {}
  const courses = [...built.map(c => ({ id: c.id, title: c.title, stages: c.stages || [] })), ...cat.courses];
  const cls = await getClasses(env), made = new Map(cls.classes.filter(c => c.from).map(c => [`${c.from.course}/${c.from.lesson}`, c.id]));
  const found = new Map();
  for (const c of courses) for (const st of c.stages || []) for (const l of st.lessons || []) {
    const t = `${l.title} ${l.kind || ''}`; if (!PRACTICE.test(t) || NOT.test(l.title)) continue;
    const saved = await K.get(`${c.id}/${l.id}`, 'json'); const v = saved && videoOf(saved.blocks); if (!v) continue;
    let vkey = v.yt || '';
    if (!vkey) { const h = env.COURSE_MEDIA ? await env.COURSE_MEDIA.head(`${c.id}/${v.file}`) : null; vkey = h ? `size:${h.size}` : `${c.id}/${v.file}`; }
    const text = strip((saved.blocks || []).filter(b => b.html).map(b => b.html).join(' ')).slice(0, 600);
    const src = { course: c.id, courseTitle: c.title, lesson: l.id, title: l.title.replace(/\s*\(hidden\)\s*/i, '').trim(), stage: st.title || '', text, made: made.get(`${c.id}/${l.id}`) || null };
    if (found.has(vkey)) found.get(vkey).sources.push(src); else found.set(vkey, { key: vkey, video: v, sources: [src] });
  }
  return json([...found.values()]);
}
export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: 'not allowed' }, 403);
  const K = env.COURSE_CONTENT, d = await request.json().catch(() => ({}));
  if (d.cover) {
    if (!/^yc-[a-z0-9-]{2,60}$/.test(d.cover.id || '') || !env.COURSE_MEDIA) return json({ error: 'bad id' }, 400);
    const bin = Uint8Array.from(atob(String(d.cover.jpg || '').replace(/^data:image\/jpeg;base64,/, '')), ch => ch.charCodeAt(0));
    if (bin.length < 2000 || bin.length > 3e6) return json({ error: 'bad picture' }, 400);
    await env.COURSE_MEDIA.put(`${d.cover.id}/cover.jpg`, bin, { httpMetadata: { contentType: 'image/jpeg' } });
    const v = (await K.get('classes', 'json')) || { classes: [] }, c = v.classes.find(x => x.id === d.cover.id);
    if (c) { c.photo = `/api/media?course=${c.id}&lesson=c1&file=cover.jpg&v=${Date.now().toString(36)}`; if (d.cover.mins) c.mins = Math.round(d.cover.mins); await K.put('classes', JSON.stringify(v)); }
    return json({ ok: true, photo: c && c.photo });
  }
  if (Array.isArray(d.add)) {
    const v = (await K.get('classes', 'json')) || { classes: [] }, out = [];
    for (const a of d.add.slice(0, 120)) {
      if (!/^yc-[a-z0-9-]{2,60}$/.test(a.id || '') || !/^[a-z0-9-]{2,60}$/.test(a.course || '') || !/^[a-z0-9-]{1,20}$/.test(a.lesson || '')) continue;
      const saved = await K.get(`${a.course}/${a.lesson}`, 'json'); if (!saved) continue;
      // the class shows the practice itself (video and its notes), not the course's own links
      await K.put(`${a.id}/c1`, JSON.stringify({ blocks: saved.blocks }));
      const v0 = videoOf(saved.blocks), rec = { id: a.id, title: String(a.title || '').slice(0, 120), desc: String(a.desc || '').slice(0, 600), mins: +a.mins || 0, level: a.level || 'All levels', style: a.style || 'Yoga',
        focus: a.focus || '', props: a.props || 'Mat', price: '£10', amount: 1000, draft: false, added: Date.now(), from: { course: a.course, lesson: a.lesson },
        photo: v0 && v0.yt ? `https://i.ytimg.com/vi/${v0.yt}/hqdefault.jpg` : (v.classes.find(x => x.id === a.id) || {}).photo || '', src: v0 ? (v0.yt ? 'YouTube ' + v0.yt : `${a.course}/${v0.file}`) : '' };
      const i = v.classes.findIndex(x => x.id === a.id); if (i >= 0) v.classes[i] = Object.assign(v.classes[i], rec, { added: v.classes[i].added }); else v.classes.push(rec);
      out.push({ id: a.id, video: v0 });
    }
    if (!v.pass) v.pass = { id: 'class-pass', title: 'All yoga classes', price: '£200', amount: 20000, note: 'Every class, including new ones as they are added.' };
    await K.put('classes', JSON.stringify(v));
    return json({ ok: true, added: out });
  }
  return json({ error: 'unknown' }, 400);
}
