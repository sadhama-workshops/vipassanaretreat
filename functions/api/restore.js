// POST /api/restore {course, email} → if that email bought the course, email a link that unlocks it on this device
import { getCourses, json, sign, stripe } from '../_lib/util.js';
export async function onRequestPost({ request, env }) {
  const { course, email } = await request.json().catch(() => ({})), COURSES = await getCourses(env);
  if (!COURSES[course] || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '')) return json({ ok: true });
  if (!env.STRIPE_SECRET_KEY || !env.ACCESS_SECRET || !env.BREVO_API_KEY) return json({ error: 'not configured' }, 503);
  const list = await stripe(env, 'checkout/sessions', { 'customer_details[email]': email, limit: '50', status: 'complete' }, 'GET').catch(() => ({ data: [] }));
  const paid = list.data.some(s => s.payment_status === 'paid' && s.metadata?.course === course);
  // a class we gave with a course is not a Stripe payment of its own: the student's record knows it
  const given = !paid && COURSES[course].kind === 'class' && env.COURSE_CONTENT ? (((await env.COURSE_CONTENT.get('crm/e:' + email.trim().toLowerCase(), 'json').catch(() => null)) || {}).courses || {})[course]?.via === 'gift-class' : false;
  if (paid || given) {
    const key = await sign(env, { kind: 'link', c: course, e: email, exp: Date.now() + 3 * 864e5 });
    const link = `${new URL(request.url).origin}/app/?key=${encodeURIComponent(key)}#courses`;
    await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender: { name: 'Sadhama', email: env.SENDER_EMAIL || 'info@sadhama.com' }, to: [{ email }],
        subject: `Your link to ${COURSES[course].title}`,
        htmlContent: `<p>Dear friend,</p><p>Here is your link to open <b>${COURSES[course].title}</b> in the Sadhama app on this device:</p><p><a href="${link}">Open my course</a></p><p>The link works for 3 days. If you didn't ask for it, you can ignore this email.</p><p>With loving kindness,<br>Karen and Dmitry</p>` }) }).catch(() => {});
  }
  return json({ ok: true });    // same answer either way, so nobody can test which emails bought a course
}
