// Draws the app icons from src/app/unity-logo.svg. Run by hand after a change: node tools/build_icons.mjs
// Then bump the ?v= on the icons in tools/build_app.py so phones fetch the new pictures.
// wheel = share of the picture's width that the wheel fills; round = orange disc on a clear background.
// Android phones cut the maskable icon to roughly the middle 87%, so its wheel stays inside that;
// some launchers show it whole on a white plate, which is why it is a disc and not a square.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = path.join(import.meta.dirname, '..', 'src', 'app');
const ORANGE = '#f15a29', CREAM = '#fbf8f2';
const ICONS = [
  ['icon-192.png', 192, .92, true],
  ['icon-512.png', 512, .92, true],
  ['maskable-512.png', 512, .84, true],
  ['apple-touch-icon.png', 180, .86, false],
];
const svg = fs.readFileSync(path.join(DIR, 'unity-logo.svg'), 'utf8');
const browser = await chromium.launch();
for (const [name, size, wheel, round] of ICONS) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}div{width:${size}px;height:${size}px;background:${ORANGE};color:${CREAM};--lb:${ORANGE};${round ? 'border-radius:50%' : ''}}svg{display:block;width:100%;height:100%}</style><div>${svg}</div>`);
  await page.evaluate(w => {
    const s = document.querySelector('svg');
    let r = 0;                                   // furthest reach of the wheel, knobs and line widths included
    for (const e of s.querySelectorAll('path,circle')) {
      const b = e.getBBox({ stroke: true }), c = getComputedStyle(e), k = c.stroke === 'none' ? 0 : parseFloat(c.strokeWidth) / 2;
      r = Math.max(r, -b.x + k, b.x + b.width + k, -b.y + k, b.y + b.height + k);
    }
    const h = r / w; s.setAttribute('viewBox', `${-h} ${-h} ${2 * h} ${2 * h}`);
  }, wheel);
  await page.screenshot({ path: path.join(DIR, name), omitBackground: true });
  await page.close();
}
await browser.close();
