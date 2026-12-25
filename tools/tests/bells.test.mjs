// node tools/tests/bells.test.mjs
import assert from 'node:assert'; import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const d = mkdtempSync(join(tmpdir(), 'b-')), f = join(d, 'b.mjs'); writeFileSync(f, readFileSync('functions/_lib/bells.js')); const { plan, localNow, lastKind } = await import(f);
const r = { reminder: { on: true, time: '07:00' }, bell: { on: true, from: '07:00', to: '09:00', every: 60 } }, at = (h, m = 0) => ({ day: 'D', m: h * 60 + m });
let p = plan(r, at(7)); assert.equal(p.hit.kind, 'reminder'); assert.equal(p.due.length, 2); assert.equal(p.wait, 60);
assert.equal(plan(r, at(7, 13)).hit.kind, 'reminder'); assert.equal(plan(r, at(7, 14)).hit, null); assert.equal(plan(r, at(7, 1), ['reminder-420', 'bell-420']).hit, null);
assert.equal(plan(r, at(9, 30)).wait, 21 * 60 + 30); assert.equal(plan({ reminder: { on: false }, bell: { on: false } }, at(8)).wait, null);
assert.equal(lastKind(r, at(7, 2)), 'reminder'); assert.equal(lastKind(r, at(8, 2)), 'bell');
assert.equal(localNow('Asia/Kolkata', Date.UTC(2027, 0, 1, 1, 30)).m, 420); assert.equal(localNow('Nowhere/X', Date.UTC(2027, 6, 1, 6, 0)).m, 420);
// the whole thing, with a pretend store and pretend notification services
for (const n of ['util.js', 'courses.json', 'free_plan.json', 'gh.js', 'push.js', 'bells.js']) writeFileSync(join(d, n), readFileSync('functions/_lib/' + n, 'utf8').replace(/(from '\.\/(?:courses|free_plan)\.json')/g, "$1 with { type: 'json' }"));
writeFileSync(join(d, 'gh.js'), "export const fromOurWorkflow = async r => r.headers.get('Authorization') === 'Bearer good';"); writeFileSync(join(d, 'package.json'), '{"type":"module"}');
const load = async n => { const o = join(d, n + '-api.js'); writeFileSync(o, readFileSync(`functions/api/push/${n}.js`, 'utf8').replaceAll('../../_lib/', './')); return import(o); };
const [T, Sb, La, Ke] = [await load('tick'), await load('subscribe'), await load('last'), await load('key')], m = new Map(); let writes = 0;
const env = { ACCESS_SECRET: 'x', COURSE_CONTENT: { get: async (k, t) => m.has(k) ? (t === 'json' ? JSON.parse(m.get(k)) : m.get(k)) : null, put: async (k, v) => { writes++; m.set(k, v); }, delete: async k => void m.delete(k), list: async ({ prefix }) => ({ keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }) } };
const real = fetch, rung = []; globalThis.fetch = async (u, o) => { rung.push([u, o.headers.Authorization]); return { status: u.endsWith('gone') ? 410 : 201 }; };
const tick = async (b = {}, a = 'good') => (await T.onRequestPost({ env, request: new Request('https://s/', { method: 'POST', headers: { Authorization: 'Bearer ' + a }, body: JSON.stringify(b) }) })).json();
const sub = async (e, x = {}) => Sb.onRequestPost({ env, request: new Request('https://s/', { method: 'POST', body: JSON.stringify({ sub: { endpoint: e }, tz: 'Europe/London', ...x }) }) });
const now = localNow('Europe/London'), hm = k => String(k / 60 | 0).padStart(2, '0') + ':' + String(k % 60).padStart(2, '0'), on = { reminder: { on: true, time: hm(now.m) } };
assert.equal((await sub('https://fcm.googleapis.com/a', on)).status, 503); assert.equal((await Ke.onRequestGet({ env })).status, 503); assert.equal((await tick({}, 'bad')).error, 'forbidden'); assert.equal((await tick()).next, null);
const k = (await (await Ke.onRequestGet({ env })).json()).key; assert.equal(Buffer.from(k, 'base64url').length, 65); assert(!m.get('push-key').includes('"d"'));
assert.equal((await sub('https://evil.example/a', on)).status, 400); for (let i = 0; i < 44; i++) assert.equal((await sub('https://fcm.googleapis.com/' + i, on)).status, 200); const { id } = await (await sub('https://web.push.apple.com/gone', on)).json(); assert.equal((await (await La.onRequestGet({ env, request: new Request('https://s/?id=' + id) })).json()).kind, 'reminder');
writes = 0; let x = await tick(); assert.equal(x.sent, 40); assert.equal(x.rest.length, 5); assert.equal(writes, 1); x = await tick({ ids: x.rest }); assert.equal(x.sent, 4); assert(!m.has('push/' + id)); assert.equal(rung.length, 45); await tick(); assert.equal(rung.length, 45);
const [h, b, s] = rung[0][1].match(/t=([^,]+)/)[1].split('.'), vk = await crypto.subtle.importKey('raw', Buffer.from(k, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); assert(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, vk, Buffer.from(s, 'base64url'), new TextEncoder().encode(h + '.' + b)));
assert.equal((await tick.call(null)).ok, true); env.ACCESS_SECRET = 'changed'; const was = m.get('push-key'); assert.deepEqual((await tick()).missing, ['signing key']); assert.equal(m.get('push-key'), was); globalThis.fetch = real; console.log('All good');
