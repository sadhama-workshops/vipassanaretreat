// node tools/tests/free.test.mjs : the free lessons of each paid course (functions/_lib/free_plan.json), the lock, the borrowed lesson, the free classes, the counts and the three letters
import assert from 'node:assert'; import { cpSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const d = mkdtempSync(join(tmpdir(), 'fr-')); cpSync('functions', join(d, 'functions'), { recursive: true }); writeFileSync(join(d, 'package.json'), '{"type":"module"}');
const L = p => join(d, 'functions', p), edit = (p, f) => writeFileSync(L(p), f(readFileSync(L(p), 'utf8')));
edit('_lib/util.js', s => s.replace(/(from '\.\/(?:courses|free_plan)\.json')/g, "$1 with { type: 'json' }")); for (const p of ['_lib/follow.js', 'api/lead.js']) edit(p, s => s.replace(/(dosha\.json')/, "$1 with { type: 'json' }"));
writeFileSync(L('_lib/gh.js'), "export const fromOurWorkflow = async () => true;");
const PLAN = JSON.parse(readFileSync('functions/_lib/free_plan.json')), m = new Map(), meta = new Map();
const KV = { get: async (k, t) => { const v = m.get(k); return v == null ? null : (t === 'json' || t?.type === 'json') ? JSON.parse(v) : v; }, put: async (k, v, o) => { m.set(k, v); meta.set(k, o?.metadata); }, delete: async k => m.delete(k), list: async ({ prefix }) => ({ keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name, metadata: meta.get(name) })), list_complete: true }) };
// a pretend catalogue in the shape of the real one: the free lessons scattered over the first two stages
const cat = Object.entries(PLAN).filter(([, p]) => p.free).filter(([id]) => id !== 'complete-guide').map(([id, p]) => { const own = p.free.filter(l => !(p.add || {})[l]).concat(p.hide || []);
  return { id, title: id, price: '£88', amount: 8800, pitch: 'One payment. The first 6 lessons are free.', stages: [{ title: 'Day One', lessons: [...own.slice(0, 2), 'x1', 'x2'].map(i => ({ id: i, title: i, free: true })) }, { title: 'Day Two', lessons: [...own.slice(2), 'y1', 'y2', 'y3'].map(i => ({ id: i, title: i })) }] }; });
cat.push({ id: 'plain', title: 'Plain', amount: 8800, stages: [{ title: 'A', lessons: [{ id: 'a', title: 'a', free: true }, { id: 'b', title: 'b' }] }] }, { id: 'retreat-which-brings-relief', title: 'R', amount: 0, stages: [{ title: 'A', lessons: [{ id: 'l05', title: 'w' }] }] });
m.set('catalog', JSON.stringify({ courses: cat })); m.set('classes', JSON.stringify({ pass: { amount: 20000 }, classes: [...PLAN.freeClasses, 'paid'].map(id => ({ id, title: id, price: '£10', amount: 1000, from: { course: 'retreat-which-brings-relief', lesson: 'l05' } })) }));
m.set('retreat-which-brings-relief/l05', JSON.stringify({ blocks: [{ t: 'hls', file: 'l05-1.m3u8' }] })); m.set('ayurveda-for-wellbeing/y1', '{"blocks":[]}');
const env = { ACCESS_SECRET: 's', BREVO_API_KEY: 'b', ADMIN_KEY: 'adm', COURSE_CONTENT: KV, COURSE_MEDIA: { get: async k => k === 'retreat-which-brings-relief/l05-1.m3u8' ? { text: async () => 'seg-1.ts' } : null } };
const mail = []; globalThis.fetch = async (u, o) => { mail.push(JSON.parse(o.body)); return { ok: true }; };
const [U, Cat, Les, Med, Cls, Lead, Fol, Track, Crm] = await Promise.all(['_lib/util.js', 'api/catalog.js', 'api/lesson.js', 'api/media.js', 'api/classes.js', 'api/lead.js', '_lib/follow.js', 'api/track.js', 'api/admin/crm.js'].map(p => import(L(p))));
const O = 'https://vipassanaretreat.com', J = async r => (await r).json(), get = (M, p, h = {}) => M.onRequestGet({ env, request: new Request(O + p, { headers: h }) }), post = (M, p, b, h = {}, o = O) => M.onRequestPost({ env, request: new Request(o + p, { method: 'POST', headers: h, body: JSON.stringify(b) }) });
// every planned course: the free lessons come first, in the planned order, and nothing is lost
const list = await J(get(Cat, '/api/catalog')), all = await U.getCourses(env);
for (const c0 of cat) { const p = PLAN[c0.id], c = list.find(x => x.id === c0.id), ls = c.stages.flatMap(s => s.lessons); if (!p) continue;
  assert.deepEqual(ls.filter(l => l.free).map(l => l.id), p.free); assert.deepEqual(ls.slice(0, p.free.length).map(l => l.id), p.free); assert(p.free.includes(p.practice) && c.invite.h && c.invite.p);
  assert.deepEqual(new Set(ls.map(l => l.id)), new Set([...c0.stages.flatMap(s => s.lessons).map(l => l.id).filter(i => !(p.hide || []).includes(i)), ...Object.keys(p.add || {})])); assert.equal(new Set(ls.map(l => l.id)).size, ls.length);
  assert.match(c.pitch, new RegExp(`first ${{ 2: 'two', 4: 'four', 5: 'five' }[p.free.length]} lessons`)); assert.deepEqual(all[c.id].free, p.free); if (p.rest === 'next') assert.deepEqual(c.stages[1].lessons.slice(0, 2).map(l => l.id), ['x1', 'x2']); }
assert.deepEqual(all.plain.free, ['a']); assert.equal(U.tidyCourse({ id: 'vital-radiance-pitta', amount: 1, stages: [{ title: 'A', lessons: [{ id: 'zz', free: true }] }] }).stages[0].lessons[0].free, true);   // no entry, or an import that changed: the old rule
// an added module (two mixed-type lessons lent to Ayurveda for Teachers): in its place, locked without the course, open with it
const T = 'ayurveda-for-yoga-teachers', tc = (id, l) => ({ id, title: id, lessons: l.map(i => ({ id: i, title: i })) }), at = U.tidyCourse({ id: T, amount: 1, stages: [tc('A', ['l17', 'l20', 'l07']), tc('K', ['l15']), tc('B', ['l23'])] }).stages;
assert.deepEqual(at.map(s => s.lessons.map(l => l.id).join()), ['t1,l17,l20,l07', 'l15', 'm1,m2', 'l23']); assert(!at[2].lessons.some(l => l.free || l.stage || l.after));
m.set('ayurveda-for-wellbeing/l24', '{"blocks":[{"t":"html","html":"mixed"}]}'); const lk = `/api/lesson?course=${T}&lesson=m1`, tk = async c => ({ Authorization: 'Bearer ' + await U.sign(env, { kind: 'access', c, e: 'a@x.org' }) });
assert.equal((await get(Les, lk)).status, 403); assert.equal((await get(Les, lk, await tk('ayurveda-for-wellbeing'))).status, 403); assert.equal((await J(get(Les, lk, await tk(T)))).blocks[0].html, 'mixed');
// the Complete Guide: the server, the plan and the built app agree
const g = PLAN['complete-guide']; assert.deepEqual(all['complete-guide'].free, g.free);
if (existsSync('public/app/courses.json')) { const b = JSON.parse(readFileSync('public/app/courses.json')).find(c => c.id === 'complete-guide'), ls = b.stages.flatMap(s => s.lessons); assert.deepEqual(ls.filter(l => l.free).map(l => l.id), g.free); assert.equal(ls.length, 31); assert.deepEqual(new Set(ls.map(l => l.id)), new Set([...all['complete-guide'].free, ...all['complete-guide'].lessons])); assert.equal(b.invite.h, g.invite.h); }
// the borrowed lesson plays without a key, a paid lesson does not
const W = 'course=ayurveda-for-wellbeing&lesson='; let r = await J(get(Les, '/api/lesson?' + W + 'w1')); assert.match(r.blocks[0].src, /course=ayurveda-for-wellbeing&lesson=w1&file=l05-1\.m3u8/); r = await get(Med, '/api/media?' + W + 'w1&file=l05-1.m3u8'); assert.equal(r.status, 200);
assert.equal((await get(Les, '/api/lesson?' + W + 'y1')).status, 403); assert.equal((await get(Med, '/api/media?' + W + 'w1&file=l06-1.m3u8')).status, 404);
// classes that are free inside a course are free alone; what the dashboard stores is untouched
r = (await J(get(Cls, '/api/classes'))).classes; assert(r.filter(c => PLAN.freeClasses.includes(c.id)).every(c => c.amount === 0 && c.price === '')); assert.equal(r.find(c => c.id === 'paid').amount, 1000); assert.equal((await U.getClasses(env)).classes[0].amount, 1000);
assert.equal((await get(Les, `/api/lesson?course=${PLAN.freeClasses[0]}&lesson=c1`)).status, 200 ); assert.equal((await get(Les, '/api/lesson?course=paid&lesson=c1')).status, 403);
// counting: once per device, only on the live site, only known steps
const tr = (b, dev, o) => post(Track, '/api/track', b, { 'X-Device': dev }, o); for (const [s, dev] of [['open', 'a'], ['open', 'a'], ['open', 'b'], ['practice', 'a'], ['zzz', 'a']]) await tr({ ev: 'step', course: 'primal-vitality-vata', step: s }, dev); await tr({ ev: 'step', course: 'primal-vitality-vata', step: 'open' }, 'c', 'https://x.vipassanaretreat.pages.dev');
r = await J(get(Crm, '/api/admin/crm?steps', { 'X-Admin-Key': 'adm' })); assert.deepEqual(r.courses.find(c => c.id === 'primal-vitality-vata').n, { open: 2, practice: 1 });
// the three letters: days 0, 3 and 7, for every course that has them
for (const [cid, p] of Object.entries(PLAN).filter(([, p]) => p.letters)) { mail.length = 0; const to = `${p.letters}@x.org`; assert.equal((await J(post(Lead, '/api/lead', { email: to, source: 'free', course: cid }))).sent, true);
  const at = JSON.parse(m.get(`follow/${to}|${cid}`)).at, went = []; for (let h = 0; h <= 24 * 10; h++) { const n = mail.length; await Fol.tick(env, O, at + h * 36e5); if (mail.length > n) went.push(h / 24); } assert.deepEqual(went, [3, 7]); assert.equal(mail.length, 3);
  assert(mail.every(x => x.to[0].email === to && !/undefined|NaN|\[object|FLOWING|10%/.test(x.htmlContent + x.subject))); assert.match(mail[2].htmlContent, /£88/); if (process.argv[2]) mail.forEach((x, i) => writeFileSync(join(process.argv[2], `${p.letters}-${i + 1}.html`), x.htmlContent)); }
assert.equal((await post(Lead, '/api/lead', { email: 'z@x.org', source: 'free', course: 'plain' })).status, 404);
// the newest series is the one that goes on; a purchase stops it
await post(Lead, '/api/lead', { email: 'two@x.org', source: 'salute' }); await post(Lead, '/api/lead', { email: 'two@x.org', source: 'free', course: 'complete-guide' }); assert.equal(JSON.parse(m.get('follow/two@x.org')).stopped, 'newer letters'); assert(!JSON.parse(m.get('follow/two@x.org|complete-guide')).stopped);
m.set('crm/e:two@x.org', JSON.stringify({ courses: { z: { via: 'stripe', at: Date.now() + 5 } } })); await Fol.tick(env, O, Date.now() + 4 * 864e5); assert.equal(JSON.parse(m.get('follow/two@x.org|complete-guide')).stopped, 'bought');
console.log('free: ok');
