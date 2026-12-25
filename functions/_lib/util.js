// Shared helpers for the course server functions (Cloudflare Pages Functions).
// Needs these settings in Cloudflare Pages → Settings → Variables (as secrets):
//   STRIPE_SECRET_KEY  your Stripe secret key (sk_live_… or sk_test_…)
//   ACCESS_SECRET      any long random text; signs the unlock keys
//   BREVO_API_KEY      for the "Already bought it?" email (optional)
//   ADMIN_KEY          any long random text; lets /app/course-import.html move courses in from Gurucan
// and these bindings (Settings → Bindings, Production and Preview): KV namespace sadhama-courses as COURSE_CONTENT,
// private R2 bucket sadhama-courses as COURSE_MEDIA.
import COURSES from './courses.json';
import PLAN from './free_plan.json';
export { COURSES, PLAN };
// where a lesson's text and media are kept: its own place, or that of the lesson it comes from (a class, a borrowed lesson)
export const homeOf = (cid, lid, c) => c.kind === 'class' ? (c.from && lid === 'c1' ? c.from : null) : (c.from && c.from[lid]) || null;
// Courses built into the site (courses.json) plus courses imported from Gurucan, whose catalogue lives in KV ("catalog").
// Each: {title, amount (pence, 0 = free), currency, lessons: [paid lesson ids], free: [free lesson ids]}
// Gurucan exports some courses with their stages scrambled (Vital Endurance: Day 3, 2, 7, 1, 6, 5, 4) and the free lessons
// following that scrambled order. tidyCourse puts the stages back in order (Day One…Seven, Module 1…3, the introduction first,
// Vata/Pitta/Kapha in the usual order, bonus material last), puts "Course Intro" first within its stage, cleans stray markup from
// stage titles, and makes the free lessons the first ones of the course again (keeping how many there are).
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const stageRank = s => {
  const t = String(s.title || '').toLowerCase(), first = ((s.lessons || [])[0] || {}).title || '';
  const n = /\b(?:day|module|week|step|part)\s*:?\s*(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/.exec(t);
  if (/bonus/.test(t)) return 900 + (/practice/.test(t) ? 1 : 0);
  if (n) return 100 + (+n[1] || NUM[n[1]]);
  if (/intro|yoga for your nature|welcome|getting started/.test(t) || (s.lessons || []).some(l => /course intro/i.test(l.title || ''))) return 10;
  const d = /^(vata|pitta|kapha)\b/.exec(t); if (d) return 200 + ['vata', 'pitta', 'kapha'].indexOf(d[1]);
  return 500;
};
// Which lessons are free, and in what order: free_plan.json. The free ones come first, so that nobody meets a lock halfway through them.
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
function planCourse(c, p) {
  const all = new Map(c.stages.flatMap(s => s.lessons).map(l => [l.id, l]));
  for (const [id, l] of Object.entries(p.add || {})) if (!all.has(id)) all.set(id, Object.assign({ id }, l));
  if (!p.free.every(id => all.has(id))) return null;      // the import has changed: keep the old rule rather than lose a lesson
  const out = new Set([...p.free, ...(p.hide || [])]), stages = c.stages.map(s => Object.assign({}, s, { lessons: s.lessons.filter(l => !out.has(l.id)) }));
  const first = p.rest === 'next' && stages[1] ? stages[0].lessons : []; if (first.length) { stages[0].lessons = []; stages[1].lessons = first.concat(stages[1].lessons); }
  stages[0].lessons = p.free.map(id => all.get(id)).concat(stages[0].lessons);
  for (const [id, l] of Object.entries(p.add || {})) if (l.stage && !p.free.includes(id)) {      // an added module of its own, placed after the module that holds lesson `after`
    let s = stages.find(x => x.title === l.stage);
    if (!s) { const at = stages.findIndex(x => x.lessons.some(y => y.id === l.after)); s = { title: l.stage, lessons: [] }; stages.splice(at < 0 ? stages.length : at + 1, 0, s); }
    const { stage, after, ...rest } = all.get(id); s.lessons.push(rest);
  }
  (p.stages || []).forEach((t, i) => { if (stages[i]) stages[i].title = t; });
  for (const s of stages) s.lessons = s.lessons.map(l => Object.assign({}, l, { free: p.free.includes(l.id) }));
  const o = Object.assign({}, c, { stages: stages.filter(s => s.lessons.length), practice: p.practice, invite: p.invite, letters: !!p.letters });
  if (p.sub) o.sub = o.desc = p.sub; if (p.descHtml) o.descHtml = p.descHtml;
  if (o.pitch) o.pitch = o.pitch.replace(/The first \S+ lessons are free\./, `The first ${COUNT[p.free.length] || p.free.length} lessons are free.`);
  if (p.pitch) o.pitch = p.pitch + (o.pitch || '');
  return o;
}
export function tidyCourse(c) {
  if (!c || !Array.isArray(c.stages) || !c.stages.length) return c;
  const stages = c.stages.map((s, i) => ({ s: Object.assign({}, s, { title: String(s.title || '').replace(/<[^>]*>|&lt;[^&]*&gt;/g, '').trim(),
    lessons: (s.lessons || []).map((l, j) => ({ l, j })).sort((a, b) => (/^course intro/i.test(b.l.title || '') - /^course intro/i.test(a.l.title || '')) || a.j - b.j).map(x => Object.assign({}, x.l)) }), i }));
  const rs = stages.map(x => stageRank(x.s)).filter(r => r !== 500 && r < 900);   // only reorder a course whose stages are visibly out of order
  if (rs.some((r, i) => i && r < rs[i - 1])) stages.sort((a, b) => (stageRank(a.s) - stageRank(b.s)) || a.i - b.i);
  const out = Object.assign({}, c, { stages: stages.map(x => x.s) });
  const planned = c.amount && PLAN[c.id] && planCourse(out, PLAN[c.id]); if (planned) return planned;
  const ls = out.stages.flatMap(s => s.lessons), n = ls.filter(l => l.free).length;
  if (c.amount && n) { let k = 0; for (const l of ls) { l.free = !l.hidden && !/\(hidden\)/i.test(l.title || '') && k < n; if (l.free) k++; } }
  return out;
}
export async function getCourses(env) {
  const all = Object.assign({}, COURSES);
  const cat = env.COURSE_CONTENT ? await env.COURSE_CONTENT.get('catalog', { type: 'json', cacheTtl: 60 }).catch(() => null) : null;
  const dr = await draftMap(env);
  for (const c0 of (cat && cat.courses) || []) if (!all[c0.id]) {
    const c = tidyCourse(c0), ls = c.stages.flatMap(s => s.lessons), free = !c.amount;
    all[c.id] = { title: c.title, draft: isDraft(c, dr), amount: c.amount || 0, currency: 'gbp', lessons: ls.filter(l => !free && !l.free).map(l => l.id), free: ls.filter(l => free || l.free).map(l => l.id),
      from: Object.fromEntries(ls.filter(l => l.from && l.from.course).map(l => [l.id, l.from])) };      // lessons borrowed from another course
  }
  // single yoga classes (KV "classes", managed on /app/classes-admin.html): each one is sold like a one-lesson course, lesson "c1";
  // the optional all-classes pass is its own product, PASS, whose unlock key opens every class
  const cls = await shopClasses(env);
  for (const c of cls.classes) if (!all[c.id]) all[c.id] = { title: c.title, kind: 'class', from: c.from || null, draft: !!c.draft, amount: c.amount || 0, currency: 'gbp', lessons: c.amount ? ['c1'] : [], free: c.amount ? [] : ['c1'] };
  if (cls.pass && cls.pass.amount && !cls.pass.off) all[PASS] = { title: cls.pass.title || 'All yoga classes', kind: 'pass', amount: cls.pass.amount, currency: 'gbp', lessons: [], free: [] };
  return all;
}
export const PASS = 'class-pass';
// the path from a course's free lessons to buying it (KV "step/<course>/<step>/<device or payment>"); only the live site is counted, not the previews
export const STEPS = ['open', 'start', 'practice', 'end', 'invite', 'pay', 'bought'];
export const isLive = request => /^(www\.)?vipassanaretreat\.com$/.test(new URL(request.url).hostname);
// Draft or live: the admin dashboard keeps its choices in KV "settings".draft {id: true|false}, so a fresh Gurucan import never undoes them.
// Until the first choice is saved there, these courses (Dima, 14th December 2026: they still need finishing) are drafts.
export const DRAFT_DEFAULT = { 'whole-self': true, 'whole-self-pitta': true, 'breath-of-your-nature': true, 'breath-kapha': true, 'breath-pitta': true, 'breath-vata': true, 'serenity-pitta': true };
export async function draftMap(env) {
  const set = env.COURSE_CONTENT ? await env.COURSE_CONTENT.get('settings', { type: 'json', cacheTtl: 60 }).catch(() => null) : null;
  return (set && set.draft) || DRAFT_DEFAULT;
}
export const isDraft = (c, dr) => c.id in dr ? !!dr[c.id] : !!c.draft;
export const isAdmin = (request, env) => { const k = request.headers.get('X-Admin-Key') || ''; return !!env.ADMIN_KEY && k.length === env.ADMIN_KEY.length && k === env.ADMIN_KEY; };
export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// ---------- students (the dashboard's CRM): one KV record per person, "crm/e:<email>", or "crm/d:<device>" until we know who they are ----------
// Filled by purchases (unlock), gifts and grants, lesson progress and Ask Ananda questions (/api/track), and messages (/api/feedback).
export async function whoIs(env, request, email) {
  const h = request.headers;
  if (!email) { const s = await verify(env, h.get('X-Session') || ''); if (s && s.kind === 'user') email = s.e; }
  if (!email) { const k = await verify(env, (h.get('Authorization') || '').replace(/^Bearer\s+/, '')); if (k && k.kind === 'access' && EMAIL_RE.test(k.e || '')) email = k.e; }
  const dev = (h.get('X-Device') || '').replace(/[^a-z0-9]/gi, '').slice(0, 24);
  return { key: email && EMAIL_RE.test(email) ? 'e:' + String(email).trim().toLowerCase() : dev ? 'd:' + dev : '', dev };
}
// never lets a dashboard write break what the student is doing (a purchase, a lesson): on any storage error it just returns null
export async function crmUpdate(env, key, fn, dev) {
  try { return await crmUpdateRaw(env, key, fn, dev); } catch (e) { console.log('crm', key, e && e.message); return null; }
}
async function crmUpdateRaw(env, key, fn, dev) {
  if (!env.COURSE_CONTENT || !key) return null;
  const K = env.COURSE_CONTENT, k = 'crm/' + key;
  const r = (await K.get(k, 'json')) || { id: key, email: key.startsWith('e:') ? key.slice(2) : '', first: Date.now(), courses: {}, prog: {}, ev: [], devs: [] };
  if (dev && key.startsWith('e:') && !r.devs.includes(dev)) {   // this device was anonymous before: bring its history in
    r.devs.push(dev); const old = await K.get('crm/d:' + dev, 'json');
    if (old) { Object.assign(r.prog, old.prog); r.ev = (old.ev || []).concat(r.ev).sort((a, b) => a.at - b.at); r.first = Math.min(r.first, old.first || r.first); await K.delete('crm/d:' + dev); await K.put('crm-alias/d:' + dev, key); }
  }
  fn(r); r.last = Date.now(); r.ev = r.ev.slice(-300); r.devs = r.devs.slice(-10);
  const done = Object.values(r.prog).reduce((n, p) => n + (p.done || 0), 0);
  await K.put(k, JSON.stringify(r), { metadata: { email: r.email, name: (r.name || '').slice(0, 60), last: r.last, first: r.first, courses: Object.keys(r.courses).slice(0, 20), done, msgs: r.ev.filter(e => e.t !== 'lesson').length } });
  return r;
}
export const crmEvent = (env, who, e, patch) => crmUpdate(env, who.key, r => { r.ev.push(Object.assign({ at: Date.now() }, e)); if (patch) patch(r); }, who.dev);
// give a course: by the dashboard (cash, arrangement, team, Gurucan buyer) or as a paid gift. A link valid for a year; emailed when asked and Brevo is set up.
export async function grantCourse(env, origin, d) {
  const all = await getCourses(env), c = all[d.course], to = String(d.email || '').trim().toLowerCase();
  if (!c || !EMAIL_RE.test(to) || !env.ACCESS_SECRET) return { error: 'Choose a course and give a valid email' };
  const key = await sign(env, { kind: 'link', c: d.course, e: to, exp: Date.now() + 365 * 864e5 }), link = `${origin}/app/?key=${encodeURIComponent(key)}#courses`;
  let sent = false;
  if (env.BREVO_API_KEY && d.send) {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender: { name: 'Sadhama', email: env.SENDER_EMAIL || 'info@sadhama.com' }, to: [{ email: to, name: d.name || undefined }], subject: `Your access to ${c.title}`,
        htmlContent: `<p>Dear ${escH(d.name || 'friend')},</p><p><b>${escH(c.title)}</b> is waiting for you in the Sadhama app.</p>${d.msg ? `<p>${escH(d.msg)}</p>` : ''}<p><a href="${link}" style="display:inline-block;background:#f15a29;color:#fff;padding:13px 21px;border-radius:34px;text-decoration:none">Open my course</a></p><p>Open the link on the phone or computer where you'd like to practise. It works for a year; after that, use "Already bought it?" in the app.</p><p>With loving kindness,<br>Karen and Dmitry</p>` }) }).catch(() => null);
    sent = !!(r && r.ok);
  }
  await crmUpdate(env, 'e:' + to, r => { if (d.name && !r.name) r.name = String(d.name).slice(0, 80);
    r.courses[d.course] = { via: d.how || 'grant', at: Date.now(), amount: Math.round((+d.amount || 0) * 100), note: String(d.note || '').slice(0, 500), by: d.by || 'dashboard' };
    r.ev.push({ at: Date.now(), t: 'given', course: d.course, how: d.how || 'grant', note: String(d.note || '').slice(0, 200), sent }); });
  return { link, sent };
}
const escH = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export async function getClasses(env) {
  const v = env.COURSE_CONTENT ? await env.COURSE_CONTENT.get('classes', { type: 'json', cacheTtl: 60 }).catch(() => null) : null;
  return { pass: (v && v.pass) || null, classes: (v && v.classes) || [] };
}
// the same, as people see them: a class whose practice is free inside a course is free here too (free_plan.json)
export async function shopClasses(env) {
  const { pass, classes } = await getClasses(env);
  return { pass, classes: classes.map(c => PLAN.freeClasses.includes(c.id) ? Object.assign({}, c, { amount: 0, price: '' }) : c) };
}
// may this unlock key open this course's paid lessons? (its own key, or the all-classes pass for a class)
export const canOpen = (k, cid, c) => !!k && k.kind === 'access' && (k.c === cid || (c.kind === 'class' && k.c === PASS));
export const MEDIA_RE = /^[a-z0-9-]+\.(mp3|m4a|mp4|pdf|png|jpe?g|webp|gif|m3u8|ts)$/;
// The shop on sadhama.com (and on the website) reads the catalogue and starts checkout from another site: these are the sites allowed to.
export const SHOP_ORIGINS = /^https:\/\/((www\.)?sadhama\.com|(www\.)?vipassanaretreat\.com|[a-z0-9-]+\.vipassanaretreat\.pages\.dev)$/;
export const shopCors = (request, r) => { const o = request.headers.get('Origin') || '';
  if (SHOP_ORIGINS.test(o)) { r.headers.set('Access-Control-Allow-Origin', o); r.headers.set('Access-Control-Allow-Headers', 'Content-Type'); r.headers.set('Access-Control-Allow-Methods', 'GET, POST'); r.headers.append('Vary', 'Origin'); }
  return r; };
export const shopPreflight = ({ request }) => shopCors(request, new Response(null, { status: 204 }));
export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)));
}
export async function sign(env, payload) {
  const p = b64u(new TextEncoder().encode(JSON.stringify(payload)));
  return `${p}.${await hmac(env.ACCESS_SECRET, p)}`;
}
export async function verify(env, token) {
  if (!token || !env.ACCESS_SECRET) return null;
  const [p, s] = token.split('.'); if (!p || !s) return null;
  if (await hmac(env.ACCESS_SECRET, p) !== s) return null;
  try { const o = JSON.parse(new TextDecoder().decode(unb64u(p))); if (o.exp && o.exp < Date.now()) return null; return o; } catch (e) { return null; }
}
export async function stripe(env, path, params, method) {
  const opts = { method: method || (params ? 'POST' : 'GET'), headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` } };
  let url = `https://api.stripe.com/v1/${path}`;
  if (params) {
    const body = new URLSearchParams(params).toString();
    if (opts.method === 'GET') url += '?' + body; else { opts.body = body; opts.headers['Content-Type'] = 'application/x-www-form-urlencoded'; }
  }
  const r = await fetch(url, opts); const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || 'Stripe error');
  return j;
}
