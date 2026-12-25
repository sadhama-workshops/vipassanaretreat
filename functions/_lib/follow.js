// The five letters that follow the free Salute the Day course, for people who asked for them on its last page (POST /api/lead {source:'salute'}).
// One KV record per person, "follow/<email>" {at, step, next}: `step` = how many letters have gone. The bells workflow calls /api/follow every
// ten minutes and sends what is due. The letters end when someone stops them or buys a course. Every story and quote here is real (Dmitry's own
// words from functions/_lib/dosha.json and his Day 1 talk; students' words from the dosha pages); prices and free lessons come from the live catalogue.
// The same machinery sends three letters after the free lessons of a paid course (PLAN[course].letters, POST /api/lead {source:'free', course}):
// their record is "follow/<email>|<course>" with {course}. One person gets one series at a time: the newest one they asked for.
import { getCourses, sign, PLAN } from './util.js';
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

// ---------- after the free lessons of a paid course: a week with what they already have, a story, then students' words and the course ----------
export const FREE_DAYS = [0, 3, 7];
const CARE = 'Stay within what is comfortable. If you are pregnant, injured or unwell, ask your doctor or your teacher first.';
const week = a => `<ol style="padding-left:20px;margin:0 0 20px">${a.map(([h, t], i) => `<li style="margin:0 0 12px"><b>Day ${i + 1}. ${h}</b><br>${t}</li>`).join('')}</ol>`;
const tip = (d, i) => [`Rest from the mat.`, `Today, one small thing instead: ${esc(DOSHA.R[d].tips[i][0].charAt(0).toLowerCase() + DOSHA.R[d].tips[i][0].slice(1))}.`];
const doshaWeek = d => week([['Read the practice guidelines, then do your Asana Practice once.', 'Do less than you could. Notice how you feel before and after.'], ['The same practice, at the same time of day.', 'The body likes to know when you are coming.'], tip(d, 0),
  ['Asana Practice again.', 'You know the shapes now, so follow the breath.'], ['Once more.', 'Where is there more ease than on the first day?'], tip(d, 1), ['Practise, then sit quietly for five minutes.', 'What has changed this week? Write one line about it.']]);
const PLANS = {
  guide: { subject: 'Seven days of sitting', pre: 'A small plan with the lessons you already have.', open: ['You have the instructions, and you have sat with them once. Now comes the part that nobody can do for you: tomorrow.', 'So here is a small plan. Seven days, one sit a day.'],
    plan: () => week([['Guided Meditation 1.', 'Let the voice lead. You only need to notice.'], ['Listen to Practice Instructions again, then sit for ten minutes.', 'Rising, falling. Note it, know it, let it go.'], ['Ten minutes without a guide.', 'The mind will wander. That is the nature of the mind. Notice it, and come back.'],
      ['Loving-Kindness.', 'Begin with yourself, then let it spread.'], ['Guided Meditation 1 again.', 'Is it the same sit as on the first day?'], ['Fifteen minutes, at the same time as yesterday.', 'Our <a href="https://vipassanaretreat.com/timer" style="color:#b3400f">free timer</a> rings the gong for you.'], ['Sit, then choose your time and your corner.', 'Same place, same hour. This is how a practice stays.']]), care: '' },
  v: { subject: 'Seven days for a busy wind', pre: 'A small plan with the lessons you already have.', open: ['Vata is quick to begin and quick to forget. So this plan is short, and it repeats.'], plan: () => doshaWeek('v') },
  p: { subject: 'Seven days for a steady fire', pre: 'A small plan with the lessons you already have.', open: ['Pitta likes to win, even at yoga. So this week, nobody is counting.'], plan: () => doshaWeek('p') },
  k: { subject: 'Seven days to get moving', pre: 'A small plan with the lessons you already have.', open: ['For Kapha the hardest part is the first step off the sofa. You have already taken it. Here are the next six.'], plan: () => doshaWeek('k') },
  all: { subject: 'Seven days with the three doshas', pre: 'A small plan with the lessons you already have.', open: ['Vata, Pitta and Kapha: we carry all three. This week you do one short practice, and you watch which of them turns up.'],
    plan: x => week([['Read the practice guidelines, then do the Joints Warm-up and Activating Breath.', 'About 14 minutes. How do you feel afterwards?'], ['Rest from the mat, and take the check-in.', `<a href="${x.origin}/dosha?from=letter" style="color:#b3400f">15 questions, about three minutes</a>. It shows which dosha is raised in you now.`], ['The warm-up again.', 'Is the mind racing, pushing or sleepy today? That is Vata, Pitta or Kapha speaking.'],
      ['Watch Karen’s lesson on food once more.', 'Choose one meal and change one thing.'], ['The warm-up, at the same time as last time.', 'The body likes to know when you are coming.'], ['Look at the people you live with.', 'Who is the wind, who is the fire, who is the earth? Be kind.'], ['The warm-up, then five quiet minutes.', 'Write down one thing you noticed this week.']]) },
  teach: { subject: 'Seven days before you teach it', pre: 'A small plan with the lessons you already have.', open: ['We teach best what we have practised ourselves. So this week the first student is you.'],
    plan: () => week([['Read the practice guidelines, then do the Vata practice as a student.', 'Leave the teacher outside the door.'], ['The same practice again.', 'Where did you want to hurry? That is what your Vata students feel.'], ['Rest from the mat, and watch.', 'In your next class, who cannot keep still? Who pushes? Who would rather lie down?'],
      ['The practice, saying the words aloud.', 'Can you say half as much?'], ['Teach it to one person.', 'A friend is enough.'], ['Ask them one question.', 'What helped you to slow down?'], ['Write your own class plan for Vata.', 'One page. You will use it for years.']]) } };
const ST = d => DOSHA.R[d].story[3];
const vata = () => P('Hello,', ...ST('v').slice(0, 2).map(esc), 'Knowing my condition, I changed my practice, my food and my daily rhythm to calm the wind. That slippery slope became a ramp.');
const karen = () => P('Hello, it is Karen here.', ...ST('k').slice(0, 2).map(esc));
const STORIES = {
  guide: { subject: 'I could not even sit still', pre: 'What a long retreat showed me about my own mind.', body: () => vata() + H('So if your mind runs') + P('It is not a sign that you cannot meditate. It is the first thing you see when you sit down and look. Did you see it this week?', 'Notice it, know it, let it go. Then come back to the rising and the falling. That is the whole practice, and you can do it again today.') },
  v: { subject: 'I could not even sit still', pre: 'What a long retreat showed me about my own wind.', body: () => vata() + H('One thing to try') + P('Keep one hour of your day the same all week: the same mat, the same corner, the same time. The wind settles when it has something steady to lean on.') },
  p: { subject: 'The keys on the asphalt', pre: 'What I learned about anger the hard way.', body: () => P('Hello,', ...[0, 1, 3].map(i => esc(ST('p')[i]))) + H('One thing to try') + P('Before you criticise, pause for one breath. Only one. Then see whether the words are still needed.') },
  k: { subject: 'When my body asked me to stop', pre: 'How Karen found Ayurveda.', body: () => karen() + P('Kapha is the dosha I see most often in people who feel heavy and stuck even though they eat well. The right food at the right time makes all the difference.') + H('One thing to try') + P('Make lunch your big meal today, and dinner light and early. See how you wake tomorrow.') },
  all: { subject: 'When my body asked me to stop', pre: 'How Karen found Ayurveda.', body: () => karen() + H('That is why we teach all three') + P('What feeds one person makes another one heavy. When you know Vata, Pitta and Kapha, you stop following somebody else’s rules and begin to see what is needed here, today, for this body.') },
  teach: { subject: 'The teacher who could not sit still', pre: 'What a long retreat showed me about my own wind.', body: () => vata() + H('Who is in front of you?') + P('I was teaching yoga all through that time. From the outside it probably looked calm. So now I ask it of every class: who here is racing inside, who is burning, who is asleep? Would you give all three the same practice?') } };
const WORDS = {   // guests' own words, already on our pages: [quote, name], and who they are
  guide: ['from guests of our silent retreats, where Dmitry teaches the same method', [['I am now doing daily meditation and trying to fit yoga in when I can as a result. It has helped me to let go and make peace with a lot of things.', 'Sahra W.'], ['Dmitry is an excellent teacher and it is clear that he lives what he teaches. The authenticity is obvious.', 'John M.']]],
  v: ['from our students', DOSHA.R.v.quotes], p: ['from one of our students', DOSHA.R.p.quotes.slice(0, 1)], k: ['from one of our students', DOSHA.R.k.quotes.slice(0, 1)],
  all: ['from our students', [DOSHA.R.v.quotes[1], DOSHA.R.p.quotes[0]]], teach: ['from our students', [DOSHA.R.v.quotes[1], DOSHA.R.p.quotes[0]]] };
const FREE_LETTERS = [
  x => { const p = PLANS[x.kind]; return { subject: p.subject, pre: p.pre, body: P('Hello,', ...p.open) + p.plan(x) + (p.care === '' ? '' : P(CARE)) + BTN('Open your lessons', x.url) + P('Miss a day? Begin again the next one. It is a rhythm, not a streak.') + BYE }; },
  x => { const s = STORIES[x.kind]; return { subject: s.subject, pre: s.pre, body: s.body(x) + BTN('Practise now', x.url) + BYE }; },
  x => { const [who, q] = WORDS[x.kind]; return { subject: `When you would like to go further`, pre: 'A few words from students, and the rest of the course.', body: P('Hello,', `This is the last of these letters. Here are a few words ${who}.`) + q.map(([t, n]) => Q(t, n)).join('')
    + H(esc(x.invite.h)) + P(esc(x.invite.p)) + `<div style="background:#fdf6ef;border:2px solid #f79610;border-radius:14px;padding:22px 24px;margin:26px 0"><p style="margin:0 0 12px"><b>${esc(x.title)}: ${esc(x.price)}, yours for life.</b> You keep your free lessons either way.</p>`
    + `<p style="margin:0"><b>Our gift with it:</b> one single yoga class of your choice from our ${esc(x.giftPrice)} classes. You choose it in the app after you buy.</p></div>` + BTN('Continue the course', x.url)
    + P('If you buy it and it is not for you, write to us within 14 days. We refund you in full, as long as you have opened no more than a quarter of the paid lessons.', 'And if now is not the time, that is fine too. Your free lessons stay open.') + BYE }; } ];
const FREE_PICS = { guide: ['fb-dawn-sit', 'dmitry-portrait', 'fb-sitting-marquee'], v: ['fb-yoga-misty', 'dmitry-portrait', 'morning-stretch'], p: ['lily-pond-mist', 'dmitry-portrait', 'fb-yoga-stretch'], k: ['morning-stretch', 'karen-chef', 'fb-yoga-misty'],
  all: ['meadow-salute', 'karen-chef', 'karen-dmitry'], teach: ['fb-yoga-marquee', 'dmitry-portrait', 'fb-yoga-stretch'] };
const series = r => r.course ? FREE_DAYS : DAYS;
// may this course send letters? (it has them, it is on sale)
export async function canWrite(env, cid) { const p = PLAN[cid], c = p && p.letters && (await getCourses(env))[cid]; return !!(c && c.amount && !c.draft); }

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

export async function letter(env, origin, id, step) {      // id = the email, or "<email>|<course>"
  const cid = id.split('|')[1], all = cid && await getCourses(env), kind = cid && PLAN[cid].letters, stop = `${origin}/api/follow?stop=${encodeURIComponent(await sign(env, { kind: 'follow', e: id }))}`;
  const L = cid ? FREE_LETTERS[step]({ origin, kind, title: all[cid].title, price: money(all[cid].amount), giftPrice: money(GIFT_AMOUNT), invite: PLAN[cid].invite, url: `${origin}/app/?c=${cid}#courses` }) : LETTERS[step](await facts(env, origin, id));
  const pics = cid ? FREE_PICS[kind] : ['meadow-salute', 'fb-yoga-misty', 'dmitry-portrait', 'morning-stretch', 'karen-dmitry'];
  const html = `<div style="background:#fbf6ee;padding:24px 12px"><div style="display:none;max-height:0;overflow:hidden">${L.pre}</div><div style="font-family:Helvetica,Arial,sans-serif;font-size:17px;line-height:1.6;color:#2b2320;max-width:600px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden">`
    + `<img src="${origin}/img/${pics[step]}-sm.jpg" alt="" width="600" style="display:block;width:100%;height:auto"><div style="padding:28px 26px 12px">`
    + `<p style="margin:0 0 6px;font-size:13px;letter-spacing:.06em;color:#b3400f">LETTER ${step + 1} OF ${pics.length}</p><h1 style="font-family:Georgia,serif;font-size:30px;line-height:1.2;color:#6b1f24;margin:0 0 20px">${L.subject}</h1>${L.body}</div>`
    + `<div style="background:#fbf6ee;border-top:1px solid #eadfce;padding:21px 26px 34px;text-align:center;font-size:13px;line-height:1.6;color:#6d6259"><img src="${origin}/img/email/sadhama-sun.png" alt="Sadhama" width="170" height="115" style="display:block;margin:0 auto 8px;border:0;border-radius:13px">You asked for these letters ${cid ? `after the free lessons of ${esc(all[cid].title)}` : 'on the last page of Salute the Day'}. <a href="${stop}" style="color:#6d6259">Stop the letters</a> with one tap, or reply to write to us.<br>Sadhama, Hardwick Estate, South Oxfordshire</div></div></div>`;
  return { subject: L.subject, html, stop };
}
export async function sendLetter(env, origin, id, step) {
  if (!env.BREVO_API_KEY) return false;
  const m = await letter(env, origin, id, step), [email, cid] = id.split('|'), tag = cid ? 'free' : 'salute';
  const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender: { name: 'Dmitry and Karen, Sadhama', email: env.SENDER_EMAIL || 'info@sadhama.com' }, to: [{ email }], subject: m.subject, htmlContent: m.html, tags: [`${tag}-letters`, `${tag}-${step + 1}`],
      headers: { 'List-Unsubscribe': `<${m.stop}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }) }).catch(() => null);
  return !!(r && r.ok);
}
const K = e => 'follow/' + e;
export const save = (env, email, r) => env.COURSE_CONTENT.put(K(email), JSON.stringify(r), { metadata: { next: r.next || 0 } });
// Ask for the letters: the first goes now. Asking again never starts a second round while one is running.
export async function begin(env, origin, address, now = Date.now(), course = '') {
  const email = course ? `${address}|${course}` : address;
  for (const k of (await env.COURSE_CONTENT.list({ prefix: K(address) })).keys) { const other = k.name.slice(7); if (other !== email && other.split('|')[0] === address && k.metadata && k.metadata.next) await stop(env, other, 'newer letters'); }
  const old = await env.COURSE_CONTENT.get(K(email), 'json').catch(() => null);
  if (old && !old.stopped && old.next) return { ok: true, already: true };
  const sent = await sendLetter(env, origin, email, 0);
  await save(env, email, Object.assign({ at: now, step: sent ? 1 : 0, next: sent ? now + (course ? FREE_DAYS : DAYS)[1] * 864e5 : now, tries: 0 }, course ? { course } : {}));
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
    const crm = await env.COURSE_CONTENT.get('crm/e:' + email.split('|')[0], 'json').catch(() => null);
    if (crm && Object.values(crm.courses || {}).some(c => c.via === 'stripe' && c.at > r.at)) { await stop(env, email, 'bought'); continue; }
    const step = r.step, before = Object.assign({}, r);
    r.step++; r.tries = 0; r.next = r.step < series(r).length ? Math.max(now + 864e5, r.at + series(r)[r.step] * 864e5) : 0; await save(env, email, r);
    if (await sendLetter(env, origin, email, step)) sent++;
    else { failed++; const t = (before.tries || 0) + 1; await save(env, email, Object.assign(before, t < 5 ? { tries: t, next: now + 36e5 * t } : { stopped: 'failed', next: 0 })); }
  }
  return { due: due.length, sent, failed };
}
