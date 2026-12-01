// Shared helpers for the course server functions (Cloudflare Pages Functions).
// Needs these settings in Cloudflare Pages → Settings → Variables (as secrets):
//   STRIPE_SECRET_KEY  your Stripe secret key (sk_live_… or sk_test_…)
//   ACCESS_SECRET      any long random text; signs the unlock keys
//   BREVO_API_KEY      for the "Already bought it?" email (optional)
import COURSES from './courses.json';
export { COURSES };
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
