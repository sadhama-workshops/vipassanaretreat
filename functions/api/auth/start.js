// POST /api/auth/start {email} → email a 6-digit code and a sign-in link (no passwords).
// Needs: KV binding USERS, secrets ACCESS_SECRET and BREVO_API_KEY.
import { json, sign } from '../../_lib/util.js';
const OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export async function onRequestPost({ request, env }) {
  const { email: raw } = await request.json().catch(() => ({}));
  const email = String(raw || '').trim().toLowerCase();
  if (!OK.test(email) || email.length > 200) return json({ error: 'Please check the email address.' }, 400);
  if (!env.USERS || !env.ACCESS_SECRET || !env.BREVO_API_KEY) return json({ error: 'not configured' }, 503);
  // at most 5 emails an hour to one address
  const rk = `rate:${email}`, sent = +(await env.USERS.get(rk) || 0);
  if (sent >= 5) return json({ error: 'Too many tries. Please wait an hour and try again.' }, 429);
  await env.USERS.put(rk, String(sent + 1), { expirationTtl: 3600 });
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
  await env.USERS.put(`code:${email}`, JSON.stringify({ code, tries: 0 }), { expirationTtl: 900 });
  const link = `${new URL(request.url).origin}/app/?login=${encodeURIComponent(await sign(env, { kind: 'login', e: email, exp: Date.now() + 9e5 }))}#notes`;
  const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender: { name: 'Sadhama', email: env.SENDER_EMAIL || 'info@sadhama.com' }, to: [{ email }],
      subject: `Your Sadhama code: ${code}`,
      htmlContent: `<div style="font-family:Georgia,serif;font-size:17px;line-height:1.55;color:#231a14"><p>Dear friend,</p><p>Your code to sign in to the Sadhama app is:</p>
<p style="font-size:34px;letter-spacing:8px;font-weight:bold;color:#6b1f24">${code}</p><p>Type it into the app, or tap here on the phone you want to sign in on:<br><a href="${link}" style="color:#d9481c">Sign in to Sadhama</a></p>
<p style="font-size:14px;color:#5c4d40">The code and link work for 15 minutes. If you didn't ask for this, you can ignore this email.</p><p>With loving kindness,<br>Karen and Dmitry</p></div>` }) }).catch(() => null);
  if (!r || !r.ok) return json({ error: 'The email could not be sent just now. Please try again in a minute.' }, 502);
  return json({ ok: true });
}
