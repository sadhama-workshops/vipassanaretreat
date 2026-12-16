// POST /api/lead → the dosha check-in at /dosha.
//   {ev: 'start' | 'finish' | 'email' | 'course', …}   counts a step of the funnel (KV "stats/dosha/<day>", one counter per step)
//   {email, vikruti, level, scores, nature}            "Send me my plan": keeps the lead (KV "lead/dosha/<email>"), adds the contact
//                                                      to Brevo (list DOSHA_LIST_ID when set) and emails the five tips for their result.
import { json, shopCors, shopPreflight } from '../_lib/util.js';
import DOSHA from '../_lib/dosha.json';
const NAME = { v: 'Vata', p: 'Pitta', k: 'Kapha', b: 'balanced' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// sadhama.com/dosha runs the check-in from another site, so answer it there too (same sites as the shop)
export const onRequestOptions = shopPreflight;
export async function onRequestPost(ctx) { return shopCors(ctx.request, await lead(ctx)); }
async function lead({ request, env }) {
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
    const C = DOSHA.R[vik], origin = new URL(request.url).origin, cid = DOSHA.COURSE[vik] || DOSHA.COURSE.b, N = NAME[vik];
    // Karen's one-day menu for this dosha: breakfast, lunch and dinner from the course's recipes (KV "menus")
    let recipes = '';
    if (C && C.menu) {
      const menus = ((await env.COURSE_CONTENT.get('menus', 'json').catch(() => null)) || {}).menus || [], m = menus.find(x => x.id === C.menu);
      const pick = m ? ['breakfast', 'lunch', 'dinner'].map(w => m.recipes.find(x => new RegExp('^' + w, 'i').test(x.title))).filter(Boolean) : [];
      recipes = pick.map(x => `<h2 style="font-family:Georgia,serif;font-size:22px;margin:28px 0 8px">${esc(x.title)}</h2>${x.img ? `<img src="${origin}${x.img}" alt="" width="520" style="width:100%;max-width:520px;border-radius:10px;margin:0 0 10px">` : ''}${x.html}`).join('');
    }
    const li = (a, f) => a.map(f).join('');
    const btn = (t, u) => `<p style="margin:22px 0"><a href="${u}" style="display:inline-block;background:#f15a29;color:#fff;padding:13px 24px;border-radius:34px;text-decoration:none;font-weight:600">${t}</a></p>`;
    const html = `<div style="font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#231f20;max-width:600px;margin:0 auto">`
      + `<p>Hello,</p><p>Thank you for taking the Sadhama Ayurveda check-in. ${C && vik !== 'b' ? `Right now, your <b>${N}</b> is running high (${esc(rec.level)} imbalance): Vata ${rec.scores.v}, Pitta ${rec.scores.p}, Kapha ${rec.scores.k}. Keep these numbers, and compare them when you check in again on day seven.` : 'You are mostly in balance.'}</p>`
      + (C ? `<p>${esc(C.line)}</p>` : '')
      + (C && C.plan ? `<h1 style="font-family:Georgia,serif;font-size:26px;margin:30px 0 10px">Your 7-day ${N} reset</h1><p>One small step a day. By day seven, the five habits are in place.</p><ol style="padding-left:20px">${li(C.plan, (x, i) => `<li style="margin-bottom:10px"><b>Day ${i + 1}.</b> ${esc(x)}</li>`)}</ol>` : '')
      + (C ? `<h1 style="font-family:Georgia,serif;font-size:26px;margin:30px 0 10px">The five things, in full</h1><ol style="padding-left:20px">${li(C.tips, ([t, x]) => `<li style="margin-bottom:10px"><b>${esc(t)}</b><br>${esc(x)}</li>`)}</ol>` : '')
      + (recipes ? `<h1 style="font-family:Georgia,serif;font-size:26px;margin:34px 0 4px">Karen's one-day ${N} menu</h1><p>Straight from the course: breakfast, lunch and dinner to settle ${N}.</p>${recipes}` : '')
      + `<h1 style="font-family:Georgia,serif;font-size:26px;margin:34px 0 10px">When you want the whole rhythm</h1><p>The reset gets you started. ${C && C.course ? `<b>${esc(C.course)}</b>` : 'Our course'} takes you through seven days of yoga, breath, food, water and herbs fitted to your state, with Dmitry and Karen, in the Sadhama app. The first lessons are free.</p>${btn('Start free in the app', `${origin}/app/?c=${cid}#courses`)}`
      + `<p>Your full result is here any time: <a href="https://sadhama.com/dosha/">sadhama.com/dosha</a></p><p>With warmth,<br>Dmitry and Karen, Sadhama</p></div>`;
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: h, body: JSON.stringify({ sender: { name: 'Sadhama', email: env.SENDER_EMAIL || 'info@sadhama.com' }, to: [{ email }],
      subject: vik && vik !== 'b' ? `Your 7-day ${N} reset, with Karen's recipes` : 'Your Ayurveda check-in', htmlContent: html, tags: ['dosha-plan'] }) }).catch(() => null);
    sent = !!(r && r.ok);
  }
  await count('email', vik);
  return json({ ok: true, sent });
}
