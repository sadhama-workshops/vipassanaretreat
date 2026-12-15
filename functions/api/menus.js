// Karen's menus and recipes (moved from Gurucan's Meal plans), for the Ayurveda courses, matched to each course's dosha.
//   GET /api/menus?course=<id>                     → the menus for that course: titles, descriptions, pictures, recipe titles (everyone may see these)
//   GET /api/menus?course=<id>&recipe=<rid>        → one recipe in full; for a paid course only with its unlock key (Authorization: Bearer)
//   GET /api/menus?img=<file>                      → a picture
// Stored in KV "menus" {menus: [{id, title, desc, dosha, img, recipes: [{id, title, desc, img, html}]}]} and R2 "menus/<file>".
import { getCourses, canOpen, json, verify } from '../_lib/util.js';
export const doshaOf = id => /pitta/.test(id) ? 'pitta' : /vata/.test(id) ? 'vata' : /kapha/.test(id) ? 'kapha' : 'all';
const AYURVEDA = /ayurveda|whole-self|pitta|vata|kapha|breath|serenity|vital|primal|radiance|endurance/;
export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams;
  if (q.get('img')) {
    const f = q.get('img'); if (!/^[a-z0-9-]+\.(png|jpe?g|webp|gif)$/.test(f) || !env.COURSE_MEDIA) return new Response('not found', { status: 404 });
    const o = await env.COURSE_MEDIA.get('menus/' + f); if (!o) return new Response('not found', { status: 404 });
    return new Response(o.body, { headers: { 'Content-Type': o.httpMetadata?.contentType || 'image/png', 'Cache-Control': 'public, max-age=604800' } });
  }
  const cid = q.get('course') || '', c = (await getCourses(env))[cid];
  if (!c || !AYURVEDA.test(cid) || !env.COURSE_CONTENT) return json({ menus: [] });
  const all = ((await env.COURSE_CONTENT.get('menus', { type: 'json', cacheTtl: 60 })) || {}).menus || [], d = doshaOf(cid);
  const mine = all.filter(m => d === 'all' || m.dosha === d || m.dosha === 'all');
  if (q.get('recipe')) {
    const r = mine.flatMap(m => m.recipes).find(x => x.id === q.get('recipe')); if (!r) return json({ error: 'not found' }, 404);
    if (c.amount && !canOpen(await verify(env, (request.headers.get('Authorization') || '').replace(/^Bearer /, '')), cid, c)) return json({ error: 'locked' }, 403);
    return json(r);
  }
  return json({ dosha: d, menus: mine.map(m => ({ id: m.id, title: m.title, desc: m.desc, dosha: m.dosha, img: m.img, recipes: m.recipes.map(r => ({ id: r.id, title: r.title, desc: r.desc, img: r.img })) })) });
}
