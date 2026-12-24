// The five letters that follow the free Salute the Day course, for people who asked for them on its last page (POST /api/lead {source:'salute'}).
// One KV record per person, "follow/<email>" {at, step, next}: `step` = how many letters have gone. The bells workflow calls /api/follow every
// ten minutes and sends what is due. The letters end when someone stops them or buys a course. Every story and quote here is real (Dmitry's own
// words from functions/_lib/dosha.json and his Day 1 talk; students' words from the dosha pages); prices and free lessons come from the live catalogue.
import { getCourses, sign } from './util.js';
import DOSHA from './dosha.json';
export const DAYS = [0, 2, 4, 7, 9];   // days after signing up
const NAME = { v: 'Vata', p: 'Pitta', k: 'Kapha' };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const P = (...a) => a.map(t => `<p style="margin:0 0 16px">${t}</p>`).join('');
const H = t => `<h2 style="font-family:Georgia,serif;font-size:24px;line-height:1.25;color:#6b1f24;margin:32px 0 12px">${t}</h2>`;
const BTN = (t, u) => `<p style="margin:26px 0"><a href="${u}" style="display:inline-block;background:#f15a29;color:#fff;padding:13px 26px;border-radius:34px;text-decoration:none;font-weight:600">${t}</a></p>`;
const Q = (t, n) => `<blockquote style="margin:0 0 20px;padding:0 0 0 16px;border-left:3px solid #f79610;font-family:Georgia,serif;font-size:19px;line-height:1.45">“${esc(t)}”<br><span style="font:14px Helvetica,Arial,sans-serif;color:#6d6259">${esc(n)}</span></blockquote>`;
const BYE = P('With loving kindness,<br>Dmitry and Karen');

const LETTERS = [
  x => ({ subject: 'Seven mornings with the sun', pre: 'Your short practice plan, one small step a day.', body:
    P('Hello,', 'You have learned to salute the day. Now comes the part that nobody can do for you: tomorrow morning.', 'So here is a small plan. Seven mornings, one step each. Ten minutes is enough.')
    + `<ol style="padding-left:20px;margin:0 0 20px">${[
      ['Roll out the mat and watch the introduction again.', 'Nothing else. You are only showing the body where the mat lives.'],
      ['Follow the full sequence once, slowly.', 'Let the breath lead, and let the arms and legs come after it.'],
      ['Watch “Keys to unlock your practice”, then one round.', 'Choose one key and stay with it for the whole round.'],
      ['Two rounds.', 'In the second one, do a little less. What changes?'],
      ['Three rounds at the same time as yesterday.', 'The body likes to know when you are coming.'],
      ['Three rounds, then lie on your back for five minutes.', 'This is where the practice settles.'],
      ['Your own practice, without the video.', 'If you forget a step, breathe and carry on. The sun does not mind.']]
      .map(([a, b], i) => `<li style="margin:0 0 12px"><b>Morning ${i + 1}. ${a}</b><br>${b}</li>`).join('')}</ol>`
    + P('Stay within what is comfortable. If you are pregnant, injured or unwell, ask your doctor or your teacher first.')
    + BTN('Open Salute the Day', `${x.origin}/app/?c=salute-the-day#courses`)
    + P('Miss a morning? Begin again the next one. It is a rhythm, not a streak.') + BYE }),

  x => ({ subject: 'Two pendulums', pre: 'Why the same time each day does half the work.', body:
    P('Hello,', 'On the first day of one retreat I talked about two pendulums. You hang them next to each other, swinging out of time. Come back the next morning and they are swinging together.', 'It is called entrainment. If you stay for some time in a certain place, you entrain yourself to the rhythm of that place. Fifteen minutes at London Bridge, and you walk like London Bridge. A few days among trees, and something in you slows down.')
    + P('So here is a question for this morning. What did you tune yourself to in your first ten minutes today? The phone? The news? The breath?')
    + H('One thing to try') + P('Choose one time and one place for your practice, and keep them for a week. Same mat, same corner, same hour. Put the mat out the night before, so that the morning has only one thing left to do.', 'Do not worry about how well it goes. Let the pendulum find you.')
    + BTN('Practise now', `${x.origin}/app/?c=salute-the-day#courses`) + BYE }),

  x => ({ subject: 'I could not even sit still', pre: 'What a long retreat showed me about my own practice.', body:
    P('Hello,', 'For several years I was a director of a busy production company. On top of that I taught yoga, studied, and ran a handful of side projects. When I learned I was soon to become a father, I nearly lost the ability to cope.', 'I took a pause and went on a long meditation retreat before the baby arrived. There I saw how overwhelmed my mind was. I could not even sit still. It went on improving production and replaying conversations, over and over.', 'Knowing my condition, I changed my practice, my food and my daily rhythm to calm the wind. That slippery slope became a ramp.')
    + H('The right practice for the state you are in') + P('Ayurveda has a name for that wind: Vata. Pitta is the fire, quick and hot. Kapha is earth and water, steady and sometimes heavy. We each carry all three, and at different times a different one runs too high.', 'A racing mind, a short temper, a body that will not get out of bed. Would you give all three the same practice?')
    + P('Karen and I made a free check-in that shows which one is raised in you now. It has 15 questions and takes about three minutes. You see your result straight away, with five things to do this week.')
    + BTN(x.dosha ? 'Check in again' : 'Take the free check-in', `${x.origin}/dosha?from=letter`) + BYE }),

  x => ({ subject: '“The evenings became calmer”', pre: 'What changed for two of our students.', body:
    P('Hello,', 'I can tell you what a practice does. It is better to hear it from the people who did it.')
    + Q('I feel completely different after the exercises. I feel more balanced and have more energy and calmness. The evenings became calmer. I also added a walk before bed every day as recommended in the programme, and it helps a lot.', 'Lana M.')
    + Q('I have had a hard few weeks mentally and the cooling breath has really helped me in times of overheating.', 'Zoe K.')
    + P('Did you notice what they mention? A walk before bed. One breath. Small things, matched to the person, done again the next day.')
    + H('Taste it for yourself') + P(`The first lessons of our Ayurveda courses are free. You do not need a card or an account. Pick the one that sounds like you today:`)
    + `<ul style="padding-left:20px;margin:0 0 20px">${x.three.map(c => `<li style="margin:0 0 10px"><a href="${c.url}" style="color:#b3400f"><b>${esc(c.title)}</b></a>: ${c.feel} <span style="color:#6d6259">${c.free} free lessons.</span></li>`).join('')}</ul>`
    + P(`Not sure? The <a href="${x.origin}/dosha?from=letter" style="color:#b3400f">check-in</a> will tell you.`) + BYE }),

  x => { const c = x.pick; return { subject: 'Seven days for your own nature', pre: 'The course, and a yoga class as our gift.', body:
    P('Hello,', 'This is the last of these letters. Thank you for reading them, and for every morning you came to the mat.')
    + P(c ? `Your check-in showed ${NAME[x.dosha]} running high. The course we made for that is <b>${esc(c.title)}</b>.` : 'If you would like to go further, we made three courses, one for each dosha: Vata, Pitta and Kapha.')
    + P('Each one is seven days of yoga and breath for your state, with food, Karen’s recipes and a simple daily routine. It takes about 30 to 45 minutes a day, and you can repeat a day or spread the days out.')
    + `<div style="background:#fdf6ef;border:2px solid #f79610;border-radius:14px;padding:22px 24px;margin:26px 0"><p style="margin:0 0 12px"><b>${esc(x.price)}, yours for life.</b> The first ${x.free} lessons are free, so begin there.</p>`
    + `<p style="margin:0"><b>Our gift with it:</b> one single yoga class of your choice from our ${esc(x.giftPrice)} classes. You choose it in the app after you buy.</p></div>`
    + (c ? BTN('Start the free lessons', c.url) : BTN('Find the one for you', `${x.origin}/dosha?from=letter`))
    + P('If you buy it and it is not for you, write to us within 14 days. We refund you in full, as long as you have opened no more than a quarter of the paid lessons.', 'And if now is not the time, that is fine too. Salute the Day stays free. The sun comes up tomorrow as well.') + BYE }; },
];

// the facts a letter needs, read from the live catalogue and this person's own check-in (when they gave the same email there)
export async function facts(env, origin, email) {
  const all = await getCourses(env), C = DOSHA.COURSE;
  const lead = email && env.COURSE_CONTENT ? await env.COURSE_CONTENT.get(`lead/dosha/${email}`, 'json').catch(() => null) : null;
  const FEEL = { v: 'the mind races and sleep is light.', p: 'you run hot, sharp or impatient.', k: 'you feel heavy, slow or stuck.' };
  const three = ['v', 'p', 'k'].filter(d => all[C[d]] && !all[C[d]].draft).map(d => ({ d, title: all[C[d]].title, amount: all[C[d]].amount, free: all[C[d]].free.length, feel: FEEL[d], url: `${origin}/app/?c=${C[d]}#courses` }));
  const dosha = lead && NAME[lead.vikruti] ? lead.vikruti : '', pick = three.find(c => c.d === dosha) || null, c = pick || three[0] || { amount: 0, free: 0 };
  return { origin, dosha, pick, three, price: money(c.amount), free: c.free, giftPrice: money(GIFT_AMOUNT) };
}
const money = p => `£${p % 100 ? (p / 100).toFixed(2) : p / 100}`;
export const GIFT_AMOUNT = 1000;   // the single classes a course buyer may choose from as our gift: those at £10 (pence)

export async function letter(env, origin, email, step) {
  const L = LETTERS[step](await facts(env, origin, email)), stop = `${origin}/api/follow?stop=${encodeURIComponent(await sign(env, { kind: 'follow', e: email }))}`;
  const html = `<div style="background:#fbf6ee;padding:24px 12px"><div style="display:none;max-height:0;overflow:hidden">${L.pre}</div><div style="font-family:Helvetica,Arial,sans-serif;font-size:17px;line-height:1.6;color:#2b2320;max-width:600px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden">`
    + `<img src="${origin}/img/${['meadow-salute', 'fb-yoga-misty', 'dmitry-portrait', 'morning-stretch', 'karen-dmitry'][step]}-sm.jpg" alt="" width="600" style="display:block;width:100%;height:auto"><div style="padding:28px 26px 12px">`
    + `<p style="margin:0 0 6px;font-size:13px;letter-spacing:.06em;color:#b3400f">LETTER ${step + 1} OF ${LETTERS.length}</p><h1 style="font-family:Georgia,serif;font-size:30px;line-height:1.2;color:#6b1f24;margin:0 0 20px">${L.subject}</h1>${L.body}</div>`
    + `<div style="background:#fbf6ee;border-top:1px solid #eadfce;padding:21px 26px 34px;text-align:center;font-size:13px;line-height:1.6;color:#6d6259"><img src="${origin}/img/email/sadhama-logo.png" alt="Sadhama" width="170" height="115" style="display:block;margin:0 auto 8px;border:0;border-radius:13px">You asked for these letters on the last page of Salute the Day. <a href="${stop}" style="color:#6d6259">Stop the letters</a> with one tap, or reply to write to us.<br>Sadhama, Hardwick Estate, South Oxfordshire</div></div></div>`;
  return { subject: L.subject, html, stop };
}
export async function sendLetter(env, origin, email, step) {
  if (!env.BREVO_API_KEY) return false;
  const m = await letter(env, origin, email, step);
  const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender: { name: 'Dmitry and Karen, Sadhama', email: env.SENDER_EMAIL || 'info@sadhama.com' }, to: [{ email }], subject: m.subject, htmlContent: m.html, tags: ['salute-letters', `salute-${step + 1}`],
      headers: { 'List-Unsubscribe': `<${m.stop}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }) }).catch(() => null);
  return !!(r && r.ok);
}
const K = e => 'follow/' + e;
export const save = (env, email, r) => env.COURSE_CONTENT.put(K(email), JSON.stringify(r), { metadata: { next: r.next || 0 } });
// Ask for the letters: the first goes now. Asking again never starts a second round while one is running.
export async function begin(env, origin, email, now = Date.now()) {
  const old = await env.COURSE_CONTENT.get(K(email), 'json').catch(() => null);
  if (old && !old.stopped && old.next) return { ok: true, already: true };
  const sent = await sendLetter(env, origin, email, 0);
  await save(env, email, { at: now, step: sent ? 1 : 0, next: sent ? now + DAYS[1] * 864e5 : now, tries: 0 });
  return { ok: true, sent };
}
export async function stop(env, email, why = 'asked') {
  const r = await env.COURSE_CONTENT.get(K(email), 'json').catch(() => null); if (r) await save(env, email, Object.assign(r, { stopped: why, next: 0 }));
}
// what is due now; a letter is marked as gone before it is sent, so a crash can lose one but never sends it twice
export async function tick(env, origin, now = Date.now(), room = 15) {
  let cursor, due = [], sent = 0, failed = 0;
  do { const l = await env.COURSE_CONTENT.list({ prefix: 'follow/', cursor }); for (const k of l.keys) if (k.metadata && k.metadata.next && k.metadata.next <= now) due.push(k.name.slice(7)); cursor = l.list_complete ? null : l.cursor; } while (cursor);
  for (const email of due.slice(0, room)) {
    const r = await env.COURSE_CONTENT.get(K(email), 'json'); if (!r || r.stopped || !r.next || r.next > now) continue;
    const crm = await env.COURSE_CONTENT.get('crm/e:' + email, 'json').catch(() => null);
    if (crm && Object.values(crm.courses || {}).some(c => c.via === 'stripe' && c.at > r.at)) { await stop(env, email, 'bought'); continue; }
    const step = r.step, before = Object.assign({}, r);
    r.step++; r.tries = 0; r.next = r.step < DAYS.length ? Math.max(now + 864e5, r.at + DAYS[r.step] * 864e5) : 0; await save(env, email, r);
    if (await sendLetter(env, origin, email, step)) sent++;
    else { failed++; const t = (before.tries || 0) + 1; await save(env, email, Object.assign(before, t < 5 ? { tries: t, next: now + 36e5 * t } : { stopped: 'failed', next: 0 })); }
  }
  return { due: due.length, sent, failed };
}
