// node tools/tests/follow.test.mjs : the letters after Salute the Day, and the class we give with a course, with a pretend store, Brevo and Stripe
import assert from 'node:assert'; import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const d = mkdtempSync(join(tmpdir(), 'f-')); cpSync('functions', join(d, 'functions'), { recursive: true }); writeFileSync(join(d, 'package.json'), '{"type":"module"}');
const L = p => join(d, 'functions', p), edit = (p, f) => writeFileSync(L(p), f(readFileSync(L(p), 'utf8')));
edit('_lib/util.js', s => s.replace(/(from '\.\/(?:courses|free_plan)\.json')/g, "$1 with { type: 'json' }"));
for (const p of ['_lib/follow.js', 'api/lead.js']) edit(p, s => s.replace(/(dosha\.json')/, "$1 with { type: 'json' }"));
writeFileSync(L('_lib/gh.js'), "export const fromOurWorkflow = async r => r.headers.get('Authorization') === 'Bearer good';");
const m = new Map(), meta = new Map(), KV = { get: async (k, t) => { const v = m.get(k); return v == null ? null : (t === 'json' || t?.type === 'json') ? JSON.parse(v) : v; }, put: async (k, v, o) => { m.set(k, v); meta.set(k, o?.metadata); }, delete: async k => m.delete(k),
  list: async ({ prefix }) => ({ keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name, metadata: meta.get(name) })), list_complete: true }) };
const env = { ACCESS_SECRET: 's', BREVO_API_KEY: 'b', STRIPE_SECRET_KEY: 'k', COURSE_CONTENT: KV };
const les = (n, free) => ({ stages: [{ title: 'Day One', lessons: Array.from({ length: n }, (_, i) => ({ id: 'l' + i, title: 'L' + i, free: i < free })) }] });
m.set('catalog', JSON.stringify({ courses: [['primal-vitality-vata', 'Primal Vitality: Vata'], ['vital-radiance-pitta', 'Vital Radiance: Pitta'], ['vital-endurance-kapha', 'Vital Endurance: Kapha']].map(([id, title]) => ({ id, title, amount: 8800, ...les(20, 5) })) }));
m.set('classes', JSON.stringify({ classes: [{ id: 'ten', title: 'Ten', amount: 1000 }, { id: 'ten2', title: 'Ten 2', amount: 1000 }, { id: 'dear', title: 'Dear', amount: 1500 }, { id: 'dr', title: 'Draft', amount: 1000, draft: true }] }));
const mail = []; let brevo = true; const sess = { s1: { id: 's1', payment_status: 'paid', metadata: { course: 'vital-radiance-pitta' }, customer_details: { email: 'Buyer@x.org' } }, s2: { id: 's2', payment_status: 'paid', metadata: { course: 'ten' }, customer_details: { email: 'c@x.org' } } };
globalThis.fetch = async (u, o) => { if (u.includes('smtp/email')) { if (brevo) mail.push(JSON.parse(o.body)); return { ok: brevo }; } const s = sess[u.split('/').pop()]; return { ok: !!s, json: async () => s || { error: {} } }; };
const [Lead, Fol, Un, Gift, F] = await Promise.all(['api/lead.js', 'api/follow.js', 'api/unlock.js', 'api/gift-class.js', '_lib/follow.js'].map(p => import(L(p)))), O = 'https://vipassanaretreat.com', DAY = 864e5;
const post = (M, p, b, h = {}) => M.onRequestPost({ env, request: new Request(O + p, { method: 'POST', headers: h, body: b ? JSON.stringify(b) : undefined }) }), J = async r => (await r).json();
// signing up: the first letter at once, and never a second round
assert.deepEqual(await J(post(Lead, '/api/lead', { email: 'A@x.org', source: 'salute' })), { ok: true, sent: true }); assert.equal(mail.length, 1); assert.match(mail[0].subject, /Seven mornings/);
assert.equal((await J(post(Lead, '/api/lead', { email: 'a@x.org', source: 'salute' }))).already, true); assert.equal(mail.length, 1); assert.equal((await post(Lead, '/api/lead', { email: 'no', source: 'salute' })).status, 400);
// the timetable: days 2, 4, 7 and 9, once each
const t0 = JSON.parse(m.get('follow/a@x.org')).at, went = []; for (let h = 0; h <= 24 * 14; h++) { const n = mail.length; await F.tick(env, O, t0 + h * 36e5); if (mail.length > n) went.push(h / 24); }
assert.deepEqual(went, [2, 4, 7, 9]); assert.equal(mail.length, 5); assert.match(mail[4].htmlContent, /Our gift with it/); assert(!mail.some(x => /FLOWING|10%/.test(x.htmlContent))); assert.match(mail[4].htmlContent, /£88/); assert(!mail.some(x => /undefined|NaN|\[object/.test(x.htmlContent)));
// someone's own check-in result picks their course
m.set('lead/dosha/p@x.org', JSON.stringify({ vikruti: 'p' })); assert.match((await F.letter(env, O, 'p@x.org', 4)).html, /Pitta running high/);
// stopping: opening the link changes nothing, the button does; a purchase stops them too; a failed send is tried again
await F.begin(env, O, 'b@x.org'); const q = new URL(mail.at(-1).headers['List-Unsubscribe'].slice(1, -1)), sp = q.pathname + q.search;
assert.equal((await Fol.onRequestGet({ env, request: new Request(q) })).status, 200); assert(!JSON.parse(m.get('follow/b@x.org')).stopped); assert.equal((await post(Fol, sp)).status, 200); assert.equal(JSON.parse(m.get('follow/b@x.org')).stopped, 'asked');
let n = mail.length; await F.tick(env, O, Date.now() + 3 * DAY); assert.equal(mail.length, n); assert.equal((await post(Fol, '/api/follow?stop=forged.x')).status, 404);
await F.begin(env, O, 'c2@x.org'); m.set('crm/e:c2@x.org', JSON.stringify({ courses: { z: { via: 'stripe', at: Date.now() + 5 } } })); n = mail.length; await F.tick(env, O, Date.now() + 3 * DAY); assert.equal(mail.length, n);
await F.begin(env, O, 'e@x.org'); brevo = false; assert.equal((await F.tick(env, O, Date.now() + 3 * DAY)).failed, 1); brevo = true; assert.equal((await F.tick(env, O, Date.now() + 4 * DAY)).sent, 1); assert.match(mail.at(-1).subject, /Two pendulums/);
assert.equal((await post(Fol, '/api/follow')).status, 403); assert.equal((await J(post(Fol, '/api/follow', null, { Authorization: 'Bearer good' }))).ok, true);
// the gift: only with a course, one £10 class, once
const un = s => J(Un.onRequestGet({ env, request: new Request(`${O}/api/unlock?session_id=${s}`) })); let u = await un('s1'); assert(u.pick && u.token); assert(!(await un('s2')).pick);
const g = c => post(Gift, '/api/gift-class', { pick: u.pick, class: c }); for (const c of ['dear', 'dr', 'zzz']) assert.equal((await g(c)).status, 404); assert.equal((await post(Gift, '/api/gift-class', { pick: u.token, class: 'ten' })).status, 403);
assert.equal((await J(g('ten'))).course, 'ten'); const again = await J(g('ten2')); assert.equal(again.course, 'ten'); assert.equal(again.already, true); assert(!(await un('s1')).pick); assert.equal(JSON.parse(m.get('crm/e:buyer@x.org')).courses.ten.via, 'gift-class');
console.log('follow: ok');
