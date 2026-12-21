// POST /api/checkout {course, gift?: {to, name, from, msg}, ref?, back?} → a Stripe Checkout page for that course, class or the all-classes pass.
// A gift is paid by the buyer; after payment /api/unlock turns it into a link for the friend (and emails it when an address was given).
// ref = the referral code of the friend who invited this person ("Practise together"), kept on the payment for Karen and Dmitry.
// back = the shop page the buyer came from (the website or sadhama.com): "Back" on Stripe's page returns there, not to the app.
import { getCourses, json, stripe, shopCors, shopPreflight, SHOP_ORIGINS } from '../_lib/util.js';
export const onRequestOptions = shopPreflight;
const clip = (s, n) => String(s || '').replace(/[\r\n]+/g, ' ').trim().slice(0, n);
export async function onRequestPost(ctx) { return shopCors(ctx.request, await checkout(ctx)); }
async function checkout({ request, env }) {
  if (!env.STRIPE_SECRET_KEY || !env.ACCESS_SECRET) return json({ error: 'not configured' }, 503);
  const { course, gift, ref, back } = await request.json().catch(() => ({}));
  const c = (await getCourses(env))[course]; if (!c || !c.amount || c.draft) return json({ error: 'unknown course' }, 404);
  const origin = new URL(request.url).origin, g = gift && typeof gift === 'object';
  const to = g && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(gift.to || '') ? clip(gift.to, 120) : '';
  const p = {
    mode: 'payment', 'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': c.currency, 'line_items[0][price_data][unit_amount]': String(c.amount),
    'line_items[0][price_data][product_data][name]': g ? `Gift: ${c.title}` : c.title,
    'line_items[0][price_data][product_data][description]': c.kind === 'class' ? 'A yoga class with Dmitry, yours for life on every device.' : c.kind === 'pass' ? 'Every Sadhama yoga class, including new ones as they arrive.' : 'Lifetime access on every device, in the Sadhama app.',
    'metadata[course]': course, customer_creation: 'always', allow_promotion_codes: 'true', billing_address_collection: 'auto',
    'custom_text[submit][message]': g ? 'Your friend receives a personal link to open the gift in the Sadhama app.' : (c.lessons.length > 1 ? `Lifetime access. Full refund within 14 days of buying, as long as you've opened no more than a quarter of the paid lessons (${Math.floor(c.lessons.length / 4)} of ${c.lessons.length}).` : 'Lifetime access. Full refund within 14 days of buying, as long as you haven\'t started it yet.'),
    success_url: `${origin}/app/?session_id={CHECKOUT_SESSION_ID}${g ? '&gift=1' : ''}#courses`, cancel_url: `${origin}/app/?cancelled=${encodeURIComponent(course)}#courses`,
  };
  try { const b = new URL(back); if (SHOP_ORIGINS.test(b.origin)) p.cancel_url = b.href.slice(0, 400); } catch (e) {}
  if (g) Object.assign(p, { 'metadata[gift]': '1', 'metadata[gift_to]': to, 'metadata[gift_name]': clip(gift.name, 80), 'metadata[gift_from]': clip(gift.from, 80), 'metadata[gift_msg]': clip(gift.msg, 480) });
  if (ref && /^[a-z0-9]{4,16}$/.test(ref)) p['metadata[ref]'] = ref;
  const s = await stripe(env, 'checkout/sessions', p);
  return json({ url: s.url });
}
// GET /api/checkout → is payment set up on this site? (no secrets shown: only whether the key is there, live or test, and whether Stripe accepts it)
export async function onRequestGet({ env }) {
  const k = env.STRIPE_SECRET_KEY || '', out = { stripeKey: !!k, mode: /^(sk|rk)_live_/.test(k) ? 'live' : /^(sk|rk)_test_/.test(k) ? 'test' : k ? 'unrecognised' : null, accessSecret: !!env.ACCESS_SECRET };
  if (k) { try { await stripe(env, 'balance'); out.stripeAccepts = true; } catch (e) { out.stripeAccepts = false; out.stripeSays = String(e.message || e).replace(/sk_\w+/g, 'sk_…').slice(0, 160); } }
  out.ready = !!(out.stripeAccepts && out.accessSecret);
  return json(out);
}
