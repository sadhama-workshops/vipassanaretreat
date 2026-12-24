// Opens the built pages the way a visitor sees them and fails on: a knot border with nothing after it, an empty visible
// section, or a gallery photo shown twice. Run after a build: node tools/tests/pages.test.mjs
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = new URL('../../public/', import.meta.url).pathname;
const type = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };
const server = createServer(async (q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; if (!extname(p)) p += '.html';
  try { const b = await readFile(join(root, p)); r.setHeader('content-type', type[extname(p)] || 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const base = `http://localhost:${server.address().port}`;
const browser = await chromium.launch(); let bad = 0;
for (const day of [null, '2026-12-28T12:00:00Z', '2027-03-01T12:00:00Z']) for (const width of [390, 1280]) for (const path of ['/', '/retreats', '/testimonials', '/gallery']) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.route(u => !u.href.startsWith(base), r => r.abort());
  if (day) await page.clock.setFixedTime(new Date(day));
  await page.goto(base + path);
  const found = await page.evaluate(() => {
    const out = [], shown = e => e.getClientRects().length > 0 && e.offsetHeight > 0;
    const main = [...document.querySelectorAll('.kb:not(.kb-foot),section')].filter(shown);
    main.forEach((e, i) => { if (e.matches('.kb') && (!main[i + 1] || main[i + 1].matches('.kb'))) out.push('a border with nothing after it'); });
    document.querySelectorAll('section').forEach(s => { if (shown(s) && !s.innerText.trim() && !s.querySelector('img,video,svg,iframe')) out.push('an empty section: ' + (s.id || s.className)); });
    const seen = new Set(); document.querySelectorAll('#gal .tile').forEach(a => { const h = a.getAttribute('href'); if (seen.has(h)) out.push('photo twice: ' + h); seen.add(h); });
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page is wider than the screen');
    return out;
  });
  if (found.length) { bad++; console.log('FAIL', path, width, day || 'today', found); }
  await page.close();
}
await browser.close(); server.close();
console.log(bad ? `${bad} checks failed` : 'all pages fine'); process.exit(bad ? 1 : 0);
