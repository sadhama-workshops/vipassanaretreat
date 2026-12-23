// Run by .github/workflows/bells.yml. GitHub's clock can be an hour late, so when a reminder or bell is due within 75 minutes this waits for it.
const wait = ms => new Promise(r => setTimeout(r, ms)), END = Date.now() + 100 * 6e4; let bad = 0;
const proof = async () => (await (await fetch(process.env.ACTIONS_ID_TOKEN_REQUEST_URL + '&audience=sadhama-bells', { headers: { Authorization: 'Bearer ' + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } })).json()).value;
// the letters after Salute the Day that are due (functions/_lib/follow.js); trouble here never holds up the bells
try { const r = await fetch('https://vipassanaretreat.com/api/follow', { method: 'POST', headers: { Authorization: 'Bearer ' + await proof() } }), j = await r.json(); console.log('Letters:', JSON.stringify(j)); if (!r.ok || j.failed) console.log('::warning::Some letters did not go out'); }
catch (e) { console.log('::warning::Letters: ' + e.message); }
let ids = null, keep;
while (Date.now() < END) {
  let d; try { const r = await fetch('https://vipassanaretreat.com/api/push/tick', { method: 'POST', headers: { Authorization: 'Bearer ' + await proof(), 'Content-Type': 'application/json' }, body: JSON.stringify(ids ? { ids } : {}) }); d = await r.json(); if (!r.ok) throw new Error(`HTTP ${r.status} ${d.error || ''}`); bad = 0; }
  catch (e) { console.log('Trying again:', e.message); if (++bad > 5) process.exit(1); await wait(6e4); continue; }
  console.log(JSON.stringify({ ok: d.ok, missing: d.missing, next: d.next }));
  if (d.missing) { console.log('::error::Missing in Cloudflare: ' + d.missing.join(', ')); process.exit(1); }
  if (d.refused) console.log('::warning::Some phones refused the message');
  if (d.rest && d.rest.length) { keep = keep ?? d.next; ids = d.rest; continue; } if (ids) { d.next = keep; ids = null; keep = undefined; }
  if (d.next == null || d.next > 75) break;
  await wait(Math.max(1, d.next) * 6e4 - (Date.now() % 6e4) + 2e3);   // two seconds into the right minute
}
