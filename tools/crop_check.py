#!/usr/bin/env python3
"""Crop check: are heads, faces and words in our photos still in the frame?

Opens each page at phone, tablet, laptop and wide-screen widths, finds every large picture that is cropped by its frame
(object-fit: cover, or a CSS background-image with background-size: cover), works out which part of the photo is
visible, finds the faces in the photo, and reports any face that is cut by the frame edge or hidden under the page's
own heading text. It saves a screenshot of every hero and cover with the faces boxed (green: fine, red: cut or covered),
so a person (or Claude) can look at each one. The face finder misses faces seen from behind and sometimes boxes a
tree, so ALWAYS look at the saved screenshots too: the numbers only point to where to look.

Usage:
  python3 tools/crop_check.py URL [URL ...] [--out /tmp/crops] [--widths 390,768,1280,1440,1920]
  python3 tools/crop_check.py --image public/img/stupa-pose.jpg --frame 3.2 --pos "50% 40%"   (one photo, one frame shape)
Needs: pip install playwright "opencv-python-headless<5" pillow ; Chrome at /opt/pw-browsers or /opt/google/chrome.
"""
import argparse, asyncio, glob, io, json, os, sys, urllib.request
import cv2, numpy as np
from PIL import Image, ImageDraw

CASCADE = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
PROFILE = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_profileface.xml')


def faces(img):
    """Faces as (x, y, w, h) fractions of the photo; small or weak detections are dropped, overlaps merged."""
    g = cv2.cvtColor(np.array(img.convert('RGB')), cv2.COLOR_RGB2GRAY); H, W = g.shape
    s = min(1.0, 1600 / max(W, H)); g = cv2.resize(g, (int(W * s), int(H * s))) if s < 1 else g; H, W = g.shape
    found = []
    for c in (CASCADE, PROFILE):
        for (x, y, w, h) in c.detectMultiScale(g, 1.08, 6, minSize=(max(18, int(W * .015)),) * 2):
            found.append((x / W, y / H, w / W, h / H))
    out = []
    for f in sorted(found, key=lambda f: -f[2]):
        if all(abs(f[0] - o[0]) > o[2] * .5 or abs(f[1] - o[1]) > o[3] * .5 for o in out): out.append(f)
    return out


def pos_frac(v):
    v = str(v).strip()
    return {'left': 0, 'top': 0, 'center': .5, 'right': 1, 'bottom': 1}.get(v, float(v.rstrip('%')) / 100 if v.endswith('%') else .5)


def visible(iw, ih, fw, fh, pos):
    """The part of the photo (fractions x0, y0, x1, y1) that a frame fw x fh shows with object-fit: cover at position pos."""
    s = max(fw / iw, fh / ih); vw, vh = fw / s / iw, fh / s / ih
    px, py = (pos_frac(p) for p in (pos.split() + ['50%'])[:2])
    x0, y0 = (1 - vw) * px, (1 - vh) * py
    return x0, y0, x0 + vw, y0 + vh


def judge(fs, box, text_boxes=()):
    """Each face: 'ok', 'cut' (part outside the frame, or no headroom above), or 'under text'."""
    x0, y0, x1, y1 = box; res = []
    for (x, y, w, h) in fs:
        head = (x, y - h * .35, x + w, y + h)          # the face plus the top of the head
        if head[0] < x0 or head[2] > x1 or head[1] < y0 or head[3] > y1:
            # only partly outside: cut; wholly outside: not shown at all (a tight crop may leave people out on purpose)
            inside = not (head[2] < x0 or head[0] > x1 or head[3] < y0 or head[1] > y1)
            res.append('cut' if inside else 'out')
        elif any(not (head[2] < t[0] or head[0] > t[2] or head[3] < t[1] or head[1] > t[3]) for t in text_boxes):
            res.append('under text')
        else: res.append('ok')
    return res


def suggest(fs, iw, ih, fw, fh):
    """The object-position that keeps the most faces (largest first) whole, with headroom; None when nothing needs moving."""
    best = None
    for py in range(0, 101, 5):
        for px in range(0, 101, 10):
            b = visible(iw, ih, fw, fh, f'{px}% {py}%'); r = judge(fs, b)
            score = sum((f[2] * 100) * (1 if v == 'ok' else -2 if v == 'cut' else 0) for f, v in zip(fs, r)) - abs(px - 50) * .01
            if best is None or score > best[0]: best = (score, f'{px}% {py}%')
    return best[1] if best else None


def draw(img, fs, res, box, path, frame=None):
    im = img.convert('RGB').copy(); W, H = im.size; d = ImageDraw.Draw(im)
    for (x, y, w, h), r in zip(fs, res):
        d.rectangle((x * W, y * H, (x + w) * W, (y + h) * H), outline=(40, 200, 60) if r == 'ok' else (230, 30, 30), width=max(3, W // 300))
    x0, y0, x1, y1 = box
    shade = Image.new('RGBA', im.size, (0, 0, 0, 0)); sd = ImageDraw.Draw(shade)
    for r in ((0, 0, W, y0 * H), (0, y1 * H, W, H), (0, y0 * H, x0 * W, y1 * H), (x1 * W, y0 * H, W, y1 * H)):
        if r[2] > r[0] and r[3] > r[1]: sd.rectangle(r, fill=(0, 0, 0, 150))
    im = Image.alpha_composite(im.convert('RGBA'), shade).convert('RGB'); im.thumbnail((1000, 1000)); im.save(path, quality=82)


def fetch(url):
    if url.startswith('file://') or os.path.exists(url): return Image.open(url.replace('file://', ''))
    return Image.open(io.BytesIO(urllib.request.urlopen(url, timeout=30).read()))


JS = r"""() => { const out = [];
  const textIn = el => { const r = el.getBoundingClientRect(), t = [];
    el.closest('section,header,div')?.querySelectorAll('h1,h2,p,.btn').forEach(n => { const q = n.getBoundingClientRect(); if (q.width && q.height && q.bottom > r.top && q.top < r.bottom && n.textContent.trim()) t.push([q.left - r.left, q.top - r.top, q.right - r.left, q.bottom - r.top]); });
    return t; };
  document.querySelectorAll('img').forEach(i => { const r = i.getBoundingClientRect(), cs = getComputedStyle(i);
    if (r.width < 260 || r.height < 140 || !i.naturalWidth || cs.objectFit !== 'cover') return;
    out.push({ src: i.currentSrc || i.src, w: r.width, h: r.height, iw: i.naturalWidth, ih: i.naturalHeight, pos: cs.objectPosition, text: textIn(i.parentElement), top: r.top + scrollY }); });
  document.querySelectorAll('*').forEach(e => { const cs = getComputedStyle(e), m = /url\("?([^")]+)"?\)/.exec(cs.backgroundImage || ''), r = e.getBoundingClientRect();
    if (!m || cs.backgroundSize !== 'cover' || r.width < 260 || r.height < 140) return;
    out.push({ src: new URL(m[1], location.href).href, w: r.width, h: r.height, pos: cs.backgroundPosition, text: textIn(e), top: r.top + scrollY, bg: true }); });
  return out; }"""


async def pages(urls, widths, out):
    from playwright.async_api import async_playwright
    exe = next(iter(glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome') + ['/opt/google/chrome/chrome']), None)
    problems = 0; cache = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=exe)
        for url in urls:
            for w in widths:
                pg = await b.new_page(viewport={'width': w, 'height': 900})
                await pg.goto(url, wait_until='networkidle'); await pg.wait_for_timeout(800)
                await pg.evaluate("() => new Promise(r => { let y = 0; const t = setInterval(() => { scrollBy(0, 600); if ((y += 600) > document.body.scrollHeight) { clearInterval(t); scrollTo(0, 0); r(); } }, 60); })")
                await pg.wait_for_timeout(600)
                for n, it in enumerate(await pg.evaluate(JS)):
                    try: img = cache.get(it['src']) or fetch(it['src'])
                    except Exception as e: print(f'  ? could not load {it["src"]}: {e}'); continue
                    cache[it['src']] = img; iw, ih = img.size
                    fs = faces(img); box = visible(iw, ih, it['w'], it['h'], it['pos'])
                    tb = []
                    for (a, c, d, e) in it['text']:  # text rectangles in the frame → photo fractions
                        tb.append((box[0] + a / it['w'] * (box[2] - box[0]), box[1] + c / it['h'] * (box[3] - box[1]), box[0] + d / it['w'] * (box[2] - box[0]), box[1] + e / it['h'] * (box[3] - box[1])))
                    res = judge(fs, box, tb); bad = [r for r in res if r in ('cut', 'under text')]
                    name = f'{len(os.listdir(out)):03d}-{w}px-{os.path.basename(it["src"].split("?")[0])[:40]}.jpg'
                    draw(img, fs, res, box, os.path.join(out, name))
                    shown = f'shows x {box[0]:.0%}-{box[2]:.0%}, y {box[1]:.0%}-{box[3]:.0%} of the photo'
                    if bad:
                        problems += 1
                        print(f'✗ {url} @ {w}px  {it["src"].split("/")[-1][:60]}  frame {it["w"]:.0f}x{it["h"]:.0f} at "{it["pos"]}", {shown}: '
                              f'{len(bad)} face(s) {", ".join(sorted(set(bad)))}. Try object-position "{suggest(fs, iw, ih, it["w"], it["h"])}". → {name}')
                    else:
                        print(f'✓ {url} @ {w}px  {it["src"].split("/")[-1][:60]}  {shown}, {len(fs)} face(s) found → {name}')
                await pg.close()
        await b.close()
    return problems


if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('urls', nargs='*'); a.add_argument('--out', default='/tmp/crops')
    a.add_argument('--widths', default='390,768,1280,1440,1920'); a.add_argument('--image'); a.add_argument('--frame', type=float, default=2.4); a.add_argument('--pos', default='50% 50%')
    o = a.parse_args(); os.makedirs(o.out, exist_ok=True)
    if o.image:
        img = fetch(o.image); iw, ih = img.size; fs = faces(img); fw, fh = 1000, 1000 / o.frame
        box = visible(iw, ih, fw, fh, o.pos); res = judge(fs, box)
        draw(img, fs, res, box, os.path.join(o.out, 'single.jpg'))
        print(json.dumps({'faces': len(fs), 'result': res, 'shows': [round(v, 2) for v in box], 'suggest': suggest(fs, iw, ih, fw, fh), 'preview': os.path.join(o.out, 'single.jpg')}))
    else:
        sys.exit(1 if asyncio.run(pages(o.urls, [int(w) for w in o.widths.split(',')], o.out)) else 0)
