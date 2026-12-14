// Admin only (X-Admin-Key). GET /api/admin/feedback?kind=review|join|end|preorder|support → the newest 300 of that kind.
// GET/POST /api/admin/feedback?settings → read or set {bonus: <class or course id given for a review>}.
import { json, grantCourse } from '../../_lib/util.js';
const ok = (request, env) => { const k = request.headers.get('X-Admin-Key') || ''; return !!env.ADMIN_KEY && k.length === env.ADMIN_KEY.length && k === env.ADMIN_KEY; };
export async function onRequestGet({ request, env }) {
  if (!ok(request, env)) return json({ error: 'not allowed' }, 403);
  if (!env.COURSE_CONTENT) return json({ error: 'COURSE_CONTENT is not bound' }, 503);
  const q = new URL(request.url).searchParams;
  if (q.has('settings')) return json((await env.COURSE_CONTENT.get('settings', 'json')) || {});
  const kind = q.get('kind') || 'review', items = [];
  let cursor; do {
    const l = await env.COURSE_CONTENT.list({ prefix: `fb/${kind}/`, cursor }); cursor = l.list_complete ? null : l.cursor;
    for (const k of l.keys) items.push(k.name);
  } while (cursor && items.length < 1000);
  const newest = items.sort().reverse().slice(0, 300);
  return json({ kind, total: items.length, items: (await Promise.all(newest.map(k => env.COURSE_CONTENT.get(k, 'json')))).filter(Boolean) });
}
export async function onRequestPost({ request, env }) {
  if (!ok(request, env)) return json({ error: 'not allowed' }, 403);
  const d = await request.json().catch(() => ({}));
  if (d.grant) { const r = await grantCourse(env, new URL(request.url).origin, { course: d.grant, email: d.email, send: d.send, how: d.how, name: d.name, note: d.note, amount: d.amount }); return json(r, r.error ? 400 : 200); }
  const cur = (await env.COURSE_CONTENT.get('settings', 'json')) || {};
  if ('bonus' in d) cur.bonus = /^[a-z0-9-]{2,60}$/.test(d.bonus || '') ? d.bonus : '';
  await env.COURSE_CONTENT.put('settings', JSON.stringify(cur));
  return json(cur);
}
