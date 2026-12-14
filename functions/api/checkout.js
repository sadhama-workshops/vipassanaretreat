// POST /api/checkout {course} → a Stripe Checkout page for that course
import { getCourses, json, stripe } from '../_lib/util.js';
export async function onRequestPost({ request, env }) {
  if (!env.STRIPE_SECRET_KEY || !env.ACCESS_SECRET) return json({ error: 'not configured' }, 503);
  const { course } = await request.json().catch(() => ({}));
  const c = (await getCourses(env))[course]; if (!c || !c.amount || c.draft) return json({ error: 'unknown course' }, 404);
  const origin = new URL(request.url).origin;
  const s = await stripe(env, 'checkout/sessions', {
    mode: 'payment', 'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': c.currency, 'line_items[0][price_data][unit_amount]': String(c.amount),
    'line_items[0][price_data][product_data][name]': c.title,
    'metadata[course]': course, customer_creation: 'always', allow_promotion_codes: 'true', billing_address_collection: 'auto',
    success_url: `${origin}/app/?session_id={CHECKOUT_SESSION_ID}#courses`, cancel_url: `${origin}/app/#courses`,
  });
  return json({ url: s.url });
}
