// node tools/tests/bells.test.mjs
import assert from 'node:assert'; import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const d = mkdtempSync(join(tmpdir(), 'b-')), f = join(d, 'b.mjs'); writeFileSync(f, readFileSync('functions/_lib/bells.js')); const { plan, localNow } = await import(f);
const r = { reminder: { on: true, time: '07:00' }, bell: { on: true, from: '07:00', to: '09:00', every: 60 }, sent: {} }, at = (h, m = 0) => ({ day: 'D', m: h * 60 + m });
let p = plan(r, at(7)); assert.equal(p.hit.kind, 'reminder'); assert.equal(p.due.length, 2); assert.equal(p.wait, 60);
assert.equal(plan(r, at(7, 13)).hit.kind, 'reminder'); assert.equal(plan(r, at(7, 14)).hit, null); assert.equal(plan({ ...r, sent: { 'reminder-420': 'D', 'bell-420': 'D' } }, at(7, 1)).hit, null); assert.equal(plan({ ...r, sent: { 'reminder-420': 'C', 'bell-420': 'C' } }, at(7, 1)).hit.kind, 'reminder');
assert.equal(plan(r, at(9, 30)).wait, 21 * 60 + 30); assert.equal(plan({ reminder: { on: false }, bell: { on: false } }, at(8)).wait, null);
assert.equal(localNow('Asia/Kolkata', Date.UTC(2027, 0, 1, 1, 30)).m, 420); assert.equal(localNow('Nowhere/X', Date.UTC(2027, 6, 1, 6, 0)).m, 420); console.log('All good');
