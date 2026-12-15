// POST /api/admin/stage-menus {menus: [{gid, title, desc, img, recipes: [{gid, title, desc, img, html, pics: [src]}]}]}
// Karen's menus and recipes from Gurucan (Meal plans), sent from the Gurucan admin page in Dima's own browser.
// Like a course import, this only waits in KV ("staging/menus") until it is added from the dashboard with the ADMIN_KEY.
import { json } from '../../_lib/util.js';
const ORIGIN = 'https://sadhama.gurucan.com';
const cors = r => { r.headers.set('Access-Control-Allow-Origin', ORIGIN); r.headers.set('Access-Control-Allow-Headers', 'Content-Type'); r.headers.set('Access-Control-Allow-Methods', 'POST'); return r; };
export const onRequestOptions = () => cors(new Response(null, { status: 204 }));
export async function onRequestPost({ request, env }) {
  if (!env.COURSE_CONTENT) return cors(json({ error: 'not configured' }, 503));
  const raw = await request.text(); if (raw.length > 3e6) return cors(json({ error: 'too big' }, 413));
  let d; try { d = JSON.parse(raw); } catch (e) { return cors(json({ error: 'bad json' }, 400)); }
  if (!Array.isArray(d.menus) || !d.menus.length || d.menus.length > 40) return cors(json({ error: 'no menus' }, 400));
  await env.COURSE_CONTENT.put('staging/menus', JSON.stringify({ at: Date.now(), menus: d.menus }));
  return cors(json({ ok: true, menus: d.menus.length, recipes: d.menus.reduce((n, m) => n + (m.recipes || []).length, 0) }));
}
