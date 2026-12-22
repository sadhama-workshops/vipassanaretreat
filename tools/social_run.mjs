// Run by .github/workflows/social.yml. Sends the approved queue to our own publisher, waiting for posts that are nearly due.
const SITE = 'https://vipassanaretreat.com/api/social/tick', AHEAD = 75 * 6e4, END = Date.now() + 100 * 6e4, wait = ms => new Promise(r => setTimeout(r, ms));
const queue = async () => { const r = await fetch('https://api.github.com/repos/sadhama-workshops/vipassanaretreat/contents/public/social/queue.json?ref=social-media', { headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github.raw+json' } }); if (r.status === 404) return { posts: [] }; if (!r.ok) throw new Error('queue: HTTP ' + r.status); return r.json(); };
const proof = async () => { const r = await fetch(process.env.ACTIONS_ID_TOKEN_REQUEST_URL + '&audience=sadhama-social', { headers: { Authorization: 'Bearer ' + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } }); return (await r.json()).value; };
let bad = 0;
while (Date.now() < END) {
  let d; try { const r = await fetch(SITE, { method: 'POST', headers: { Authorization: 'Bearer ' + await proof(), 'Content-Type': 'application/json' }, body: JSON.stringify(await queue()) }); d = await r.json(); if (!r.ok) throw new Error(`HTTP ${r.status} ${d.error || ''}`); bad = 0; }
  catch (e) { console.log('Trying again:', e.message); if (++bad > 5) process.exit(1); await wait(6e4); continue; }
  console.log(JSON.stringify({ ready: d.ready, pending: d.pending, next: d.next && new Date(d.next).toISOString(), problems: (d.problems || []).length }));
  if (!d.ready || d.paused) break;
  const left = d.next ? d.next - Date.now() : Infinity;
  if (d.pending) await wait(65e3);                       // long enough for the publisher's memory to be the same everywhere
  else if (left <= AHEAD) await wait(Math.max(2e3, left + 1500));
  else break;
}
