// The way back inside the app: a link opened in a tab must never leave people stuck (node tools/tests/wayback.test.mjs [app url])
// Without a url it serves public/ itself, with clean addresses like Cloudflare Pages.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '../../public'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
let base = process.argv[2], srv;
if (!base) { srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (p.endsWith('.html')) { r.writeHead(308, { Location: q.url.replace('.html', '') }); return r.end(); }
    let f = path.join(root, p); if (p.endsWith('/')) f += 'index.html'; else if (!path.extname(f)) f += '.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(k => srv.listen(0, k)); base = `http://localhost:${srv.address().port}/app/`; }
const shots = process.env.SHOTS, b = await chromium.launch(); let bad = 0;
const ok = (n, c) => { console.log(c ? 'ok  ' : 'FAIL', n); if (!c) bad++; };
await Promise.all([['iPhone', { ...devices['iPhone 13'], defaultBrowserType: undefined }], ['desktop', { viewport: { width: 1280, height: 800 } }]].map(async ([dev, opt]) => {
  const c = await b.newContext({ ...opt, serviceWorkers: 'block' }), p = await c.newPage(), errs = [];
  let asks = 0; p.on('pageerror', e => errs.push(e.message)); await c.route(u => u.origin !== new URL(base).origin, r => r.abort()); await c.route('**/api/track', r => { asks++; r.fulfill({ json: {} }); });
  const shot = n => shots ? p.waitForTimeout(700).then(() => p.screenshot({ path: `${shots}/${dev}-${n}.png` })) : 0;
  await p.goto(base + '#ask'); const A = p.frameLocator('#v-ask iframe'), back = p.locator('#v-ask .wayback');
  const article = async () => { await A.locator('.refs a', { hasText: 'Noting meditation guide' }).last().click(); await back.waitFor({ state: 'visible' }); };
  await A.locator('#chips .chip', { hasText: 'note, know, let go' }).click(); await A.locator('.refs a').first().waitFor();
  ok(`${dev}: no bar on Ask Ananda itself`, !await back.isVisible()); await shot('1-answer');
  await article(); await shot('2-article');
  ok(`${dev}: bar shows on the article`, (await back.textContent()) === '← Back to Ask Ananda');
  await back.click(); await A.locator('.refs a').first().waitFor(); await shot('3-back');
  ok(`${dev}: back on Ask Ananda, bar gone`, !await back.isVisible() && await A.locator('#q').isVisible());
  ok(`${dev}: conversation still there, asked once`, await A.locator('.msg.me').count() === 1 && asks === 1);
  await A.locator('#q').fill('How do I deal with pain?'); await A.locator('#ask button').click(); await p.waitForTimeout(900);
  ok(`${dev}: can ask again`, await A.locator('.msg.me').count() === 2);
  await A.locator('#chips .chip', { hasText: 'note, know, let go' }).click(); await p.waitForTimeout(900);
  await article(); await p.click('[data-tab=ask]'); await A.locator('.msg.me').nth(2).waitFor({ timeout: 8000 }).catch(() => {});   // the answers load over the network
  ok(`${dev}: tapping Ask again also leads back`, !await back.isVisible() && await A.locator('.msg.me').count() === 3);
  // the same question from Today, twice, with an article opened in between
  for (const n of [4, 5]) { await p.click('[data-tab=today]'); await p.fill('#askq', 'What is noting?'); await p.click('#askform button'); await p.waitForTimeout(1800);
    ok(`${dev}: question from Today arrives (${n})`, await A.locator('.msg.me').count() === n && !await back.isVisible());
    if (n === 4) { await A.locator('.refs a').last().click(); await back.waitFor({ state: 'visible' }); } }
  await p.click('[data-tab=library]'); const L = p.frameLocator('#v-library iframe'), lb = p.locator('#v-library .wayback');
  await L.locator('a[href="read#dhammapada"]').first().click(); await lb.waitFor({ state: 'visible' }); await shot('4-book');
  await p.click('[data-tab=today]'); await p.click('[data-tab=library]'); ok(`${dev}: the open book is kept when changing tabs`, await lb.isVisible());
  await lb.click(); await L.locator('a[href="read#dhammapada"]').first().waitFor(); ok(`${dev}: back to the Library`, !await lb.isVisible());
  ok(`${dev}: no script errors ${errs}`, !errs.length); await c.close();
}));
await b.close(); srv?.close(); process.exit(bad ? 1 : 0);
