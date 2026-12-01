// GET /api/unlock?session_id=… (back from Stripe) or ?key=… (from the email link) → a key that unlocks the course on this device
import { json, sign, verify, stripe } from '../_lib/util.js';
export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams;
  if (!env.ACCESS_SECRET) return json({ error: 'not configured' }, 503);
  let course, email;
  if (q.get('session_id')) {
    if (!env.STRIPE_SECRET_KEY) return json({ error: 'not configured' }, 503);
    const s = await stripe(env, `checkout/sessions/${encodeURIComponent(q.get('session_id'))}`).catch(() => null);
    if (!s || s.payment_status !== 'paid') return json({ error: 'not paid' }, 402);
    course = s.metadata?.course; email = s.customer_details?.email || '';
  } else {
    const k = await verify(env, q.get('key')); if (!k || k.kind !== 'link') return json({ error: 'invalid link' }, 403);
    course = k.c; email = k.e;
  }
  return json({ course, token: await sign(env, { kind: 'access', c: course, e: email, t: Date.now() }) });
}
