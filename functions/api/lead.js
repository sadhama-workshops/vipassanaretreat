// POST /api/lead → the dosha check-in at /dosha.
//   {ev: 'start' | 'finish' | 'email' | 'course', …}   counts a step of the funnel (KV "stats/dosha/<day>", one counter per step)
//   {email, vikruti, level, scores, nature}            "Send me my plan": keeps the lead (KV "lead/dosha/<email>"), adds the contact
//                                                      to Brevo (list DOSHA_LIST_ID when set) and emails the five tips for their result.
import { json } from '../_lib/util.js';
import DOSHA from '../_lib/dosha.json';
const NAME = { v: 'Vata', p: 'Pitta', k: 'Kapha', b: 'balanced' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export async function onRequestPost({ request, env }) {
  if (!env.COURSE_CONTENT) return json({ error: 'not configured' }, 503);
  const raw = await request.text(); if (raw.length > 4000) return json({ error: 'too long' }, 413);
  let d; try { d = JSON.parse(raw); } catch (e) { return json({ error: 'bad json' }, 400); }
  const day = new Date().toISOString().slice(0, 10), key = `stats/dosha/${day}`;
  const count = async (ev, sub) => { const s = (await env.COURSE_CONTENT.get(key, 'json')) || {}; s[ev] = (s[ev] || 0) + 1; if (sub) s[`${ev}-${sub}`] = (s[`${ev}-${sub}`] || 0) + 1;
    await env.COURSE_CONTENT.put(key, JSON.stringify(s), { expirationTtl: 864e5 * 400 }); };
  const vik = ['v', 'p', 'k', 'b'].includes(d.vikruti) ? d.vikruti : '';
  if (d.ev && !d.email) {
    if (!['start', 'finish', 'email', 'course'].includes(d.ev)) return json({ error: 'unknown step' }, 400);
    const top = d.scores ? ['v', 'p', 'k'].sort((a, b) => (+d.scores[b] || 0) - (+d.scores[a] || 0))[0] : vik;
    await count(d.ev, top); return json({ ok: true });
  }
  const email = String(d.email || '').trim().toLowerCase().slice(0, 120);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'bad email' }, 400);
  const ip = request.headers.get('CF-Connecting-IP') || 'x', rl = `rl/lead/${ip}`;
  const n = +(await env.COURSE_CONTENT.get(rl)) || 0; if (n >= 10) return json({ error: 'too many' }, 429);
  await env.COURSE_CONTENT.put(rl, String(n + 1), { expirationTtl: 3600 });
  const sc = d.scores || {}, rec = { at: Date.now(), email, source: 'dosha', vikruti: vik, level: String(d.level || '').slice(0, 10), scores: { v: +sc.v || 0, p: +sc.p || 0, k: +sc.k || 0 }, nature: ['v', 'p', 'k'].includes(d.nature) ? d.nature : '' };
  await env.COURSE_CONTENT.put(`lead/dosha/${email}`, JSON.stringify(rec));
  let sent = false;
  if (env.BREVO_API_KEY) {
    const h = { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' };
    const list = +env.DOSHA_LIST_ID || 0;
    await fetch('https://api.brevo.com/v3/contacts', { method: 'POST', headers: h, body: JSON.stringify(Object.assign({ email, updateEnabled: true }, list ? { listIds: [list] } : {})) }).catch(() => null);
    const C = DOSHA.R[vik], origin = new URL(request.url).origin, cid = DOSHA.COURSE[vik] || DOSHA.COURSE.b;
    const tips = C ? `<ol>${C.tips.map(([t, x]) => `<li style="margin-bottom:10px"><b>${esc(t)}</b><br>${esc(x)}</li>`).join('')}</ol>` : '';
    const html = `<p>Hello,</p><p>Thank you for taking the Sadhama Ayurveda check-in. ${vik && vik !== 'b' ? `Right now, your <b>${NAME[vik]}</b> is running high (${esc(rec.level)}): Vata ${rec.scores.v}, Pitta ${rec.scores.p}, Kapha ${rec.scores.k}.` : 'You are mostly in balance.'}</p>`
      + (C ? `<p>${esc(C.line)}</p><h3>Five things to do this week</h3>${tips}` : '')
      + `<p>Tips calm things for a day. To settle it, you need a rhythm. Our seven-day course gives you one, with the first lessons free:</p><p><a href="${origin}/app/?c=${cid}#courses" style="display:inline-block;background:#f15a29;color:#fff;padding:12px 21px;border-radius:34px;text-decoration:none">Start free in the app</a></p>`
      + `<p>Your full result is here any time: <a href="${origin}/dosha">${origin.replace(/^https?:\/\//, '')}/dosha</a></p><p>With loving kindness,<br>Karen and Dmitry, Sadhama</p>`;
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: h, body: JSON.stringify({ sender: { name: 'Sadhama', email: env.SENDER_EMAIL || 'info@sadhama.com' }, to: [{ email }],
      subject: vik && vik !== 'b' ? `Your ${NAME[vik]} plan: five things to do this week` : 'Your Ayurveda check-in', htmlContent: html, tags: ['dosha-plan'] }) }).catch(() => null);
    sent = !!(r && r.ok);
  }
  await count('email', vik);
  return json({ ok: true, sent });
}
