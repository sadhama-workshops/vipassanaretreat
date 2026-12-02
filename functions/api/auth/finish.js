// POST /api/auth/finish {email, code} or {link} → a long-lived session for this device
import { json, sign, verify } from '../../_lib/util.js';
const uid = async e => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sadhama:' + e)))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
export async function onRequestPost({ request, env }) {
  if (!env.USERS || !env.ACCESS_SECRET) return json({ error: 'not configured' }, 503);
  const { email: raw, code, link } = await request.json().catch(() => ({}));
  let email = null;
  if (link) { const t = await verify(env, link); if (t && t.kind === 'login') email = t.e; }
  else {
    email = String(raw || '').trim().toLowerCase();
    const k = `code:${email}`, rec = JSON.parse(await env.USERS.get(k) || 'null');
    if (!rec) return json({ error: 'That code has expired. Please ask for a new one.' }, 400);
    if (rec.code !== String(code || '').replace(/\D/g, '')) {
      rec.tries++; if (rec.tries >= 5) await env.USERS.delete(k); else await env.USERS.put(k, JSON.stringify(rec), { expirationTtl: 900 });
      return json({ error: rec.tries >= 5 ? 'Too many wrong codes. Please ask for a new one.' : 'That code is not right. Please check the email.' }, 400);
    }
    await env.USERS.delete(k);
  }
  if (!email) return json({ error: 'That link has expired. Please ask for a new one.' }, 400);
  const u = await uid(email);
  return json({ ok: true, email, session: await sign(env, { kind: 'user', u, e: email, exp: Date.now() + 400 * 864e5 }) });
}
