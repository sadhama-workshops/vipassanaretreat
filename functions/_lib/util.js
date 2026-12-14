// Shared helpers for the course server functions (Cloudflare Pages Functions).
// Needs these settings in Cloudflare Pages → Settings → Variables (as secrets):
//   STRIPE_SECRET_KEY  your Stripe secret key (sk_live_… or sk_test_…)
//   ACCESS_SECRET      any long random text; signs the unlock keys
//   BREVO_API_KEY      for the "Already bought it?" email (optional)
//   ADMIN_KEY          any long random text; lets /app/course-import.html move courses in from Gurucan
// and these bindings (Settings → Bindings, Production and Preview): KV namespace sadhama-courses as COURSE_CONTENT,
// private R2 bucket sadhama-courses as COURSE_MEDIA.
import COURSES from './courses.json';
export { COURSES };
// Courses built into the site (courses.json) plus courses imported from Gurucan, whose catalogue lives in KV ("catalog").
// Each: {title, amount (pence, 0 = free), currency, lessons: [paid lesson ids], free: [free lesson ids]}
export async function getCourses(env) {
  const all = Object.assign({}, COURSES);
  const cat = env.COURSE_CONTENT ? await env.COURSE_CONTENT.get('catalog', { type: 'json', cacheTtl: 60 }).catch(() => null) : null;
  for (const c of (cat && cat.courses) || []) if (!all[c.id]) {
    const ls = c.stages.flatMap(s => s.lessons), free = !c.amount;
    all[c.id] = { title: c.title, draft: !!c.draft, amount: c.amount || 0, currency: 'gbp', lessons: ls.filter(l => !free && !l.free).map(l => l.id), free: ls.filter(l => free || l.free).map(l => l.id) };
  }
  // single yoga classes (KV "classes", managed on /app/classes-admin.html): each one is sold like a one-lesson course, lesson "c1";
  // the optional all-classes pass is its own product, PASS, whose unlock key opens every class
  const cls = await getClasses(env);
  for (const c of cls.classes) if (!all[c.id]) all[c.id] = { title: c.title, kind: 'class', draft: !!c.draft, amount: c.amount || 0, currency: 'gbp', lessons: c.amount ? ['c1'] : [], free: c.amount ? [] : ['c1'] };
  if (cls.pass && cls.pass.amount && !cls.pass.off) all[PASS] = { title: cls.pass.title || 'All yoga classes', kind: 'pass', amount: cls.pass.amount, currency: 'gbp', lessons: [], free: [] };
  return all;
}
export const PASS = 'class-pass';
export async function getClasses(env) {
  const v = env.COURSE_CONTENT ? await env.COURSE_CONTENT.get('classes', { type: 'json', cacheTtl: 60 }).catch(() => null) : null;
  return { pass: (v && v.pass) || null, classes: (v && v.classes) || [] };
}
// may this unlock key open this course's paid lessons? (its own key, or the all-classes pass for a class)
export const canOpen = (k, cid, c) => !!k && k.kind === 'access' && (k.c === cid || (c.kind === 'class' && k.c === PASS));
export const MEDIA_RE = /^[a-z0-9-]+\.(mp3|m4a|mp4|pdf|png|jpe?g|webp|gif|m3u8|ts)$/;
export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)));
}
export async function sign(env, payload) {
  const p = b64u(new TextEncoder().encode(JSON.stringify(payload)));
  return `${p}.${await hmac(env.ACCESS_SECRET, p)}`;
}
export async function verify(env, token) {
  if (!token || !env.ACCESS_SECRET) return null;
  const [p, s] = token.split('.'); if (!p || !s) return null;
  if (await hmac(env.ACCESS_SECRET, p) !== s) return null;
  try { const o = JSON.parse(new TextDecoder().decode(unb64u(p))); if (o.exp && o.exp < Date.now()) return null; return o; } catch (e) { return null; }
}
export async function stripe(env, path, params, method) {
  const opts = { method: method || (params ? 'POST' : 'GET'), headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` } };
  let url = `https://api.stripe.com/v1/${path}`;
  if (params) {
    const body = new URLSearchParams(params).toString();
    if (opts.method === 'GET') url += '?' + body; else { opts.body = body; opts.headers['Content-Type'] = 'application/x-www-form-urlencoded'; }
  }
  const r = await fetch(url, opts); const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || 'Stripe error');
  return j;
}
