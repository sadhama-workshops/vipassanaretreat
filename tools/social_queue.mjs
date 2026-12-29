// node tools/social_queue.mjs <folder with the planner's cards as .json> <files.json> > queue.json
// Keeps only the cards Dmitry approved, with no open change request, from yesterday onwards. Prints what it left out to stderr.
import { readdirSync, readFileSync, existsSync } from 'node:fs'; import { join } from 'node:path';
const [dir, meta] = process.argv.slice(2), info = meta && existsSync(meta) ? JSON.parse(readFileSync(meta, 'utf8')) : {}, from = new Date(Date.now() - 864e5).toISOString().slice(0, 10), posts = [], left = [];
for (const f of readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
  let c = JSON.parse(readFileSync(join(dir, f), 'utf8')); c = c.data && c.data.title ? c.data : c; c.id = c.id || f.replace('.json', '');
  if (!['approved', 'posting'].includes(c.status) || !(c.date >= from)) continue;
  if (String(c.ask || '').trim()) { left.push(`${c.id} "${c.title}": a change request is still open`); continue; }
  if (!(c.files || []).length) { left.push(`${c.id} "${c.title}": no picture or video yet`); continue; }
  const o = {}; for (const k of ['id', 'title', 'date', 'time', 'format', 'pillar', 'campaign', 'ig', 'fb', 'yt', 'ytd', 'files', 'alt', 'collab', 'trial', 'thumb', 'noYt', 'schedule', 'cover', 'igcover']) if (c[k] != null && c[k] !== '') o[k] = c[k];
  const n = info[c.files[0].split('/').pop()]; if (n && n.secs) o.secs = n.secs; const fb = (c.collab || []).map(u => (info.pages || {})[u]).filter(Boolean); if (fb.length) o.fbCollab = fb; posts.push(o);
}
posts.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)); if (left.length) console.error(left.join('\n'));
console.log(JSON.stringify({ ...(info.paused ? { paused: true } : {}), posts }, null, 1));
