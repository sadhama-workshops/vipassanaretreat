// POST /api/lead → the dosha check-in at /dosha.
//   {ev: 'start' | 'finish' | 'email' | 'course', …}   counts a step of the funnel (KV "stats/dosha/<day>", one counter per step)
//   {email, vikruti, level, scores, nature}            "Send me my plan": keeps the lead (KV "lead/dosha/<email>"), adds the contact
//                                                      to Brevo (list DOSHA_LIST_ID when set) and emails the five tips for their result.
//   {email, source: 'free', course}   the same at the end of a paid course's free lessons: starts three letters about practising with them
//   {email, source: 'salute'}   "Send me the plan" on the last page of Salute the Day: starts the five letters (_lib/follow.js)
import { json, shopCors, shopPreflight } from '../_lib/util.js';
import { begin, canWrite } from '../_lib/follow.js';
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
  if (!/^[^@\s|]+@[^@\s|]+\.[^@\s|]+$/.test(email)) return json({ error: 'bad email' }, 400);
  const ip = request.headers.get('CF-Connecting-IP') || 'x', rl = `rl/lead/${ip}`;
  const n = +(await env.COURSE_CONTENT.get(rl)) || 0; if (n >= 10) return json({ error: 'too many' }, 429);
  await env.COURSE_CONTENT.put(rl, String(n + 1), { expirationTtl: 3600 });
  if (d.source === 'free') {
    const cid = String(d.course || '').slice(0, 60);
    if (!env.ACCESS_SECRET) return json({ error: 'not configured' }, 503);
    if (!(await canWrite(env, cid))) return json({ error: 'unknown course' }, 404);
    await env.COURSE_CONTENT.put(`lead/free/${email}`, JSON.stringify({ at: Date.now(), email, source: 'free', course: cid }));
    return json(await begin(env, new URL(request.url).origin, email, Date.now(), cid));
  }
  if (d.source === 'salute') {
    if (!env.ACCESS_SECRET) return json({ error: 'not configured' }, 503);
    await env.COURSE_CONTENT.put(`lead/salute/${email}`, JSON.stringify({ at: Date.now(), email, source: 'salute' }));
    return json(await begin(env, new URL(request.url).origin, email));
  }
  const sc = d.scores || {}, rec = { at: Date.now(), email, source: 'dosha', vikruti: vik, level: String(d.level || '').slice(0, 10), scores: { v: +sc.v || 0, p: +sc.p || 0, k: +sc.k || 0 }, nature: ['v', 'p', 'k'].includes(d.nature) ? d.nature : '' };
  await env.COURSE_CONTENT.put(`lead/dosha/${email}`, JSON.stringify(rec));
  let sent = false;
  if (env.BREVO_API_KEY) {
    const h = { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' };
    const list = +env.DOSHA_LIST_ID || 0;
    await fetch('https://api.brevo.com/v3/contacts', { method: 'POST', headers: h, body: JSON.stringify(Object.assign({ email, updateEnabled: true }, list ? { listIds: [list] } : {})) }).catch(() => null);
    const C = DOSHA.R[vik], origin = new URL(request.url).origin, cid = DOSHA.COURSE[vik] || DOSHA.COURSE.b, N = NAME[vik];
    // One recipe only (breakfast), as a taste: the rest of Karen's menu is named, and waits in the course (KV "menus")
    let recipe = '', more = [], total = 0;
    if (C && C.menu) {
      const menus = ((await env.COURSE_CONTENT.get('menus', 'json').catch(() => null)) || {}).menus || [], m = menus.find(x => x.id === C.menu);
      const all = m ? m.recipes || [] : [], x = all.find(y => /^breakfast/i.test(y.title)) || all[0];
      if (x) recipe = `<h2 style="font-family:Georgia,serif;font-size:22px;margin:20px 0 8px">${esc(x.title)}</h2>${x.img ? `<img src="${origin}${x.img}" alt="" width="520" style="width:100%;max-width:520px;border-radius:10px;margin:0 0 10px">` : ''}${x.html}`;
      const rest = all.filter(y => y !== x); total = rest.length;
      more = rest.slice(0, 4).map(y => String(y.title).replace(/^(breakfast|lunch|dinner|snack|drink)s?\s*[:\-–]\s*/i, ''));
    }
    const li = (a, f) => a.map(f).join('');
    const btn = (t, u) => `<p style="margin:22px 0"><a href="${u}" style="display:inline-block;background:#f15a29;color:#fff;padding:13px 24px;border-radius:34px;text-decoration:none;font-weight:600">${t}</a></p>`;
    const html = `<div style="font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#231f20;max-width:600px;margin:0 auto">`
      + `<p>Hello,</p><p>Thank you for taking the Sadhama Ayurveda check-in. ${C && vik !== 'b' ? `Right now, your <b>${N}</b> is running high (${esc(rec.level)} imbalance): Vata ${rec.scores.v}, Pitta ${rec.scores.p}, Kapha ${rec.scores.k}. Keep these numbers, and compare them when you check in again on day seven.` : 'You are mostly in balance.'}</p>`
      + (C ? `<p>${esc(C.line)}</p>` : '')
      + (C && C.plan ? `<h1 style="font-family:Georgia,serif;font-size:26px;margin:30px 0 10px">Your 7-day ${N} reset</h1><p>One small step a day. By day seven, the five habits are in place.</p><ol style="padding-left:20px">${li(C.plan, (x, i) => `<li style="margin-bottom:10px"><b>Day ${i + 1}.</b> ${esc(x)}</li>`)}</ol>` : '')
      + (C ? `<h1 style="font-family:Georgia,serif;font-size:26px;margin:30px 0 10px">The five things, in full</h1><ol style="padding-left:20px">${li(C.tips, ([t, x, n]) => `<li style="margin-bottom:10px"><b>${esc(t)}</b><br>${esc(x)}${n ? `<br><i style="color:#9a3412">${esc(n)}</i>` : ''}</li>`)}</ol>` : '')
      + (recipe ? `<h1 style="font-family:Georgia,serif;font-size:26px;margin:34px 0 4px">A taste of Karen's kitchen</h1><p>One recipe from the course, to start your ${N} mornings well.</p>${recipe}` : '')
      + `<div style="background:#fdf6ef;border:2px solid #f7631f;border-radius:14px;padding:22px 24px;margin:34px 0">`
      + `<h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 10px">The rest is waiting in the course</h1><p>Tips and one recipe calm things for a few days. To settle ${N} for good, your body needs a rhythm it can remember. ${C && C.course ? `<b>${esc(C.course)}</b>` : 'Our course'} gives you seven days of yoga and breath for your state, food and herbs, and a simple daily routine, with Dmitry and Karen, in the Sadhama app.</p>`
      + (total ? `<p>Inside, the rest of Karen's ${N} menu is waiting for you, including ${more.map(esc).join(more.length > 2 ? ', ' : ' and ')}${total > more.length ? `, and ${total - more.length} more` : ''}.</p>` : '')
      + `<p><b>£88</b>, yours for life, with a 14-day refund if you've watched no more than a quarter. The first five lessons are free, so you can start today and see how it feels.</p>${btn('Start the free lessons', `${origin}/app/?c=${cid}#courses`)}</div>`
      + `<p>Your full result is here any time: <a href="https://sadhama.com/dosha/">sadhama.com/dosha</a></p><p>With warmth,<br>Dmitry and Karen, Sadhama</p></div>`;
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: h, body: JSON.stringify({ sender: { name: 'Sadhama', email: env.SENDER_EMAIL || 'info@sadhama.com' }, to: [{ email }],
      subject: vik && vik !== 'b' ? `Your 7-day ${N} reset, and one of Karen's recipes` : 'Your Ayurveda check-in', htmlContent: html, tags: ['dosha-plan'] }) }).catch(() => null);
    sent = !!(r && r.ok);
  }
  await count('email', vik);
  return json({ ok: true, sent });
}
