// Admin only (X-Admin-Key). GET /api/admin/feedback?kind=review|join|end|preorder|support → the newest 300 of that kind.
// GET/POST /api/admin/feedback?settings → read or set {bonus: <class or course id given for a review>}.
import { getCourses, json, sign } from '../../_lib/util.js';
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
  if (d.grant) {   // give someone a course or class (for example a Gurucan buyer): a link valid for a year, emailed when Brevo is set up
    const c = (await getCourses(env))[d.grant], to = String(d.email || '').trim();
    if (!c || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to) || !env.ACCESS_SECRET) return json({ error: 'Choose a course and give a valid email' }, 400);
    const key = await sign(env, { kind: 'link', c: d.grant, e: to, exp: Date.now() + 365 * 864e5 }), link = `${new URL(request.url).origin}/app/?key=${encodeURIComponent(key)}#courses`;
    let sent = false;
    if (env.BREVO_API_KEY && d.send) { const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender: { name: 'Sadhama', email: env.SENDER_EMAIL || 'info@sadhama.com' }, to: [{ email: to }], subject: `Your access to ${c.title}`,
        htmlContent: `<p>Dear friend,</p><p><b>${c.title}</b> is waiting for you in the Sadhama app.</p><p><a href="${link}">Open my course</a></p><p>Open the link on the phone or computer where you'd like to practise. It works for a year; after that, use "Already bought it?" in the app.</p><p>With loving kindness,<br>Karen and Dmitry</p>` }) }).catch(() => null); sent = !!(r && r.ok); }
    return json({ link, sent });
  }
  const cur = (await env.COURSE_CONTENT.get('settings', 'json')) || {};
  if ('bonus' in d) cur.bonus = /^[a-z0-9-]{2,60}$/.test(d.bonus || '') ? d.bonus : '';
  await env.COURSE_CONTENT.put('settings', JSON.stringify(cur));
  return json(cur);
}
