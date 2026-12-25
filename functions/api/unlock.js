// GET /api/unlock?session_id=… (back from Stripe) or ?key=… (from an email or gift link) → a key that unlocks the course on this device.
// A paid gift returns, instead, the friend's link (valid a year) and emails it to them when the buyer gave their address.
import { getCourses, json, sign, verify, stripe, crmUpdate, isLive, EMAIL_RE } from '../_lib/util.js';
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export async function onRequestGet(ctx) {
  try { return await unlock(ctx); } catch (e) { return json({ error: 'unlock failed: ' + String(e && e.message || e).slice(0, 160) }, 500); }
}
async function unlock({ request, env }) {
  const q = new URL(request.url).searchParams;
  if (!env.ACCESS_SECRET) return json({ error: 'not configured' }, 503);
  let course, email, pick;
  if (q.get('session_id')) {
    if (!env.STRIPE_SECRET_KEY) return json({ error: 'not configured' }, 503);
    const s = await stripe(env, `checkout/sessions/${encodeURIComponent(q.get('session_id'))}`).catch(() => null);
    if (!s) return json({ error: 'Stripe did not find that payment' }, 404);
    if (s.payment_status !== 'paid') return json({ error: 'not paid yet' }, 402);
    course = s.metadata?.course; email = s.customer_details?.email || '';
    // the dashboard: who bought what, once per Stripe session
    if (email && env.COURSE_CONTENT && !(await env.COURSE_CONTENT.get(`crm-paid/${s.id}`).catch(() => '1'))) try {
      const m = s.metadata || {}, gift = m.gift === '1';
      await crmUpdate(env, 'e:' + email.toLowerCase(), r => { if (s.customer_details?.name && !r.name) r.name = s.customer_details.name.slice(0, 80);
        if (!gift) r.courses[course] = { via: 'stripe', at: Date.now(), amount: s.amount_total || 0, session: s.id };
        r.ev.push({ at: Date.now(), t: gift ? 'bought-gift' : 'bought', course, amount: s.amount_total || 0, to: gift ? (m.gift_to || m.gift_name || '') : undefined, ref: m.ref || undefined }); });
      if (gift && EMAIL_RE.test(m.gift_to || '')) await crmUpdate(env, 'e:' + m.gift_to.toLowerCase(), r => { if (m.gift_name && !r.name) r.name = m.gift_name.slice(0, 80);
        r.courses[course] = { via: 'gift', at: Date.now(), amount: 0, note: `From ${m.gift_from || email}` }; r.ev.push({ at: Date.now(), t: 'given', course, how: 'gift', note: `Paid gift from ${m.gift_from || email}` }); });
      if (!gift && isLive(request)) await env.COURSE_CONTENT.put(`step/${course}/bought/${s.id}`, '1');
      await env.COURSE_CONTENT.put(`crm-paid/${s.id}`, '1', { expirationTtl: 864e5 * 90 });
    } catch (e) { console.log('crm on unlock', e && e.message); }   // the student's key matters more than the dashboard
    if (s.metadata?.gift === '1') {
      const m = s.metadata, to = m.gift_to || '', title = ((await getCourses(env))[course] || {}).title || 'a Sadhama course';
      const key = await sign(env, { kind: 'link', c: course, e: to || `gift:${s.id}`, exp: Date.now() + 365 * 864e5 });
      const link = `${new URL(request.url).origin}/app/?key=${encodeURIComponent(key)}#courses`;
      let sent = false;
      if (to && env.COURSE_CONTENT && await env.COURSE_CONTENT.get(`gift-sent/${s.id}`).catch(() => null)) sent = true;
      else if (to && env.BREVO_API_KEY && env.COURSE_CONTENT) {
        const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ sender: { name: 'Sadhama', email: env.SENDER_EMAIL || 'info@sadhama.com' }, to: [{ email: to, name: m.gift_name || undefined }],
            subject: `${m.gift_from || 'A friend'} has given you ${title}`,
            htmlContent: `<p>Dear ${esc(m.gift_name || 'friend')},</p><p>${esc(m.gift_from || 'A friend')} has given you <b>${esc(title)}</b> in the Sadhama app.</p>${m.gift_msg ? `<blockquote style="border-left:3px solid #f15a29;margin:0;padding:8px 13px;font-style:italic">${esc(m.gift_msg)}</blockquote>` : ''}<p><a href="${link}" style="display:inline-block;background:#f15a29;color:#fff;padding:12px 21px;border-radius:34px;text-decoration:none">Open my gift</a></p><p>Open the link on the phone or computer where you'd like to practise. It's yours for life.</p><p>With loving kindness,<br>Karen and Dmitry, Sadhama</p>` }) }).catch(() => null);
        sent = !!(r && r.ok); if (sent) await env.COURSE_CONTENT.put(`gift-sent/${s.id}`, '1', { expirationTtl: 864e5 * 30 }).catch(() => {});
      }
      return json({ course, gift: true, link, to, name: m.gift_name || '', sent });
    }
    // our gift with a course (not with a single class or the pass): one £10 yoga class to choose, see /api/gift-class
    const bought = (await getCourses(env))[course];
    if (bought && !bought.kind && bought.amount && !(await env.COURSE_CONTENT?.get(`gift-class/${s.id}`).catch(() => null))) pick = await sign(env, { kind: 'pick', s: s.id, c: course, e: email });
  } else {
    const k = await verify(env, q.get('key')); if (!k || k.kind !== 'link') return json({ error: 'invalid link' }, 403);
    course = k.c; email = k.e;
  }
  return json({ course, pick, token: await sign(env, { kind: 'access', c: course, e: email, t: Date.now() }) });
}
