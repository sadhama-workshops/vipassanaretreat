"""Builds the Sadhama app (installable web app) into public/app/ and the service worker into public/sw.js."""
import json, re, html, shutil
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'src' / 'app'

def svg_inner(name):
    s = (SRC / name).read_text()
    return re.sub(r'^<svg[^>]*>|</svg>$', '', s.strip())

def icons():
    vb = lambda name: re.search(r'viewBox="([^"]+)"', (SRC / name).read_text()).group(1)
    sym = lambda name, extra='': f'<svg viewBox="{vb(name)}" fill="currentColor" aria-hidden="true"{extra}>{svg_inner(name)}</svg>'
    return {
        'wheel': sym('unity-wheel.svg'), 'kolovrat': sym('kolovrat.svg'), 'stupa': sym('stupa.svg'), 'sun': sym('tiger-sun.svg'),
        'lotus': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 20c-3-2.5-4-5.5-4-8.5 0-3 1.6-5.6 4-7.5 2.4 1.9 4 4.5 4 7.5 0 3-1 6-4 8.5Z"/><path d="M12 20c-4.5 0-8-2.6-9-6.8 2.6-.4 5 .4 6.6 2"/><path d="M12 20c4.5 0 8-2.6 9-6.8-2.6-.4-5 .4-6.6 2"/></svg>',
        'ask': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5Z"/><path d="M9.5 8.3a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.6-.8 1.1v.4"/><circle cx="12" cy="14.2" r=".4" fill="currentColor"/></svg>',
        'leaf': '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14Z"/><path d="M5 19 13 11"/></svg>',
    }

def lesson_links(t):
    # links inside lesson text open the right tab of the app instead of leaving it
    t = re.sub(r'href="read\.html#([^"]+)"', r'href="#" data-go="library" data-src="../read.html#\1"', t)
    return re.sub(r'href="timer\.html\?([^"]+)"', r'href="#" data-go="meditate" data-src="../timer.html?\1"', t)

def courses(COURSE, GUIDE_STAGES, GUIDE_URL, GUIDE_VIDEO):
    fm = lambda d: f"{round(d / 60)} min" if d >= 90 else f"{round(d)} sec"
    lk = {'id': 'loving-kindness', 'title': 'A short course in loving-kindness', 'icon': 'sun',
          'sub': 'Six sessions recorded live on retreat at Hardwick · free',
          'desc': 'Every evening on retreat, as the sun goes down over the meadow, we put the noting aside and practise mettā. These are the real recordings: three evening talks, three guided meditations and three short teachings. Take one a day, or the one you need.',
          'stages': [{'title': 'Six sessions', 'lessons': [
              {'id': f'lk{L["n"]}', 'n': L['n'], 'title': L['title'], 'kind': L['kind'], 'from': L['from'], 'free': True,
               'text': lesson_links(L['text']), 'timer': L.get('timer'),
               'dur': fm(sum(d for _, _, d in L['audio'])),
               'audio': [{'label': lbl, 'src': f'../assets/guided/{f}.mp3', 'dur': fm(d)} for f, lbl, d in L['audio']]} for L in COURSE]}]}
    gid = 'complete-guide'
    stages = []
    for k, (tag, title, blurb, items) in enumerate(GUIDE_STAGES):
        ls = []
        for i, (t, d) in enumerate(items):
            free = tag == 'Free'
            l = {'id': f'g{k}-{i}', 'title': t, 'kind': d, 'free': free}
            if free:
                l['text'] = html.escape(d) + ('\n\nThis free lesson is being moved into the app. Meanwhile you can watch it on the course page.' if i else '')
                if i == 0: l['video'] = f'https://www.youtube-nocookie.com/embed/{GUIDE_VIDEO}?rel=0'
            ls.append(l)
        stages.append({'title': f'{title}', 'lessons': ls})
    guide = {'id': gid, 'title': 'The Complete Guide to Vipassana Meditation', 'icon': 'kolovrat', 'price': '£88', 'fallback': GUIDE_URL,
             'cover': 'linear-gradient(140deg,#c9822e,#a9541e 55%,#7d3326)',
             'sub': 'Dmitry\'s full course: video lessons, retreat talks, mettā and yoga for meditators',
             'desc': 'Everything Dmitry teaches on a 7-day retreat, to practise at home: daily instructions recorded straight after his own 21-day intensive, the full retreat audio library, guided mettā and yoga sets for pain-free sitting.',
             'pitch': 'One payment, lifetime access, on every device. The first four lessons are free.',
             'guarantee': 'Try it for a week. If it isn\'t right for you, write within 7 days and we will refund you in full.',
             'stages': stages}
    return [lk, guide]

def verses(lib):
    h = json.load(open(lib / 'dhammapada' / 'all.json'))['html']
    out = []
    for sec in re.finditer(r"<section class='range'\s+id='([^']+)'>(.*?)</section>", h, re.S):
        sid, body = sec.groups()
        ch = re.search(r"<h1 class='range-title'>(.*?)</h1>", body); ch = re.sub(r'^\d+\.\s*', '', html.unescape(ch.group(1)).strip()) if ch else ''
        for g in re.finditer(r"<blockquote class='gatha'>(.*?)</blockquote>", body, re.S):
            lines = [html.unescape(re.sub('<[^>]+>', '', x)).strip() for x in re.findall(r"<span class='verse-line'>(.*?)</span>", g.group(1))]
            t = '\n'.join(lines); low = t.lower()
            good = re.search(r'\b(happ|peace|joy|free|freedom|love|loving|calm|wise|wisdom|mindful|awake|light|kind|gentle|patien|truth|heart|still|quiet|bliss|content|generous|giving|pure|serene|radian|shine)', low)
            bad = re.search(r'(not worthy|bereft|not free|\bhell|corrupt|shameless|fool|kill|death|dead|die|rude|crow|evil|murder|hate|corpse|wicked|thie|steal|burn|beat|anger|angry|lust|drunk|prison|sorrow)', low)
            if 3 <= len(lines) <= 8 and good and not bad: out.append({'t': t, 'ch': ch, 'id': sid})
    return out

def build(OUT, COURSE, GUIDE_STAGES, GUIDE_URL, GUIDE_VIDEO, arts, DOMAIN):
    A = OUT / 'app'; A.mkdir(exist_ok=True)
    for f in SRC.iterdir():
        if f.suffix in ('.css', '.js', '.svg', '.png'): shutil.copy(f, A / f.name)
    cs = courses(COURSE, GUIDE_STAGES, GUIDE_URL, GUIDE_VIDEO)
    json.dump(cs, open(A / 'courses.json', 'w'), ensure_ascii=False)
    # what the server functions need to sell a course (no lesson content here: the repository is public)
    srv = {c['id']: {'title': c['title'], 'amount': int(float(c['price'].strip('£')) * 100), 'currency': 'gbp',
                     'lessons': [l['id'] for st in c['stages'] for l in st['lessons'] if not l.get('free')]} for c in cs if c.get('price')}
    (ROOT / 'functions' / '_lib').mkdir(parents=True, exist_ok=True)
    json.dump(srv, open(ROOT / 'functions' / '_lib' / 'courses.json', 'w'), ensure_ascii=False, indent=1)
    json.dump([{'slug': a['slug'], 'title': a['title'], 'desc': a.get('description', '')[:140]} for a in arts], open(A / 'articles.json', 'w'), ensure_ascii=False)
    json.dump(verses(OUT / 'library'), open(A / 'verses.json', 'w'), ensure_ascii=False)
    json.dump({'name': 'Sadhama · Vipassana & Dhamma', 'short_name': 'Sadhama', 'id': '/app/', 'start_url': '/app/', 'scope': '/', 'display': 'standalone',
               'background_color': '#fbf4ea', 'theme_color': '#fbf4ea', 'orientation': 'portrait',
               'description': 'Meditation timer with a Burmese gong, guided loving-kindness, courses, the Buddha\'s words read aloud, and Ask Ananda. From Sadhama, Hardwick.',
               'categories': ['health', 'lifestyle', 'education'],
               'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
                         {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}],
               'shortcuts': [{'name': 'Sit now', 'url': '/app/#meditate'}, {'name': 'Library', 'url': '/app/#library'}, {'name': 'Ask Ananda', 'url': '/app/#ask'}]},
              open(A / 'manifest.webmanifest', 'w'), ensure_ascii=False, indent=1)
    I = icons()
    v = __import__('hashlib').md5(((SRC / 'app.js').read_bytes() + (SRC / 'app.css').read_bytes())).hexdigest()[:8]
    page = f'''<!doctype html><html lang="en-GB"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Sadhama · Vipassana & Dhamma</title><meta name="description" content="The Sadhama app: meditation timer, loving-kindness, courses, the Dhamma library read aloud and Ask Ananda.">
<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#fbf4ea"><link rel="apple-touch-icon" href="apple-touch-icon.png"><link rel="icon" href="icon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="default"><meta name="apple-mobile-web-app-title" content="Sadhama">
<link rel="canonical" href="{DOMAIN}/app/"><link rel="stylesheet" href="app.css?v={v}"></head><body>
<header class="top"><span class="logo">{I['wheel']}</span><span><b>Sadhama</b><small>Vipassana &amp; Dhamma</small></span><span class="sp"></span>
<a class="tbtn" href="../retreats.html" target="_blank" rel="noopener" aria-label="Retreats at Hardwick" title="Retreats at Hardwick">✦</a></header>

<main id="v-today" class="view"><div class="pad">
<div class="hello"><span class="wheel">{I['wheel']}</span><div><h1 id="hello-t">Welcome</h1><p id="hello-d"></p></div></div>
<div class="card install" id="install" hidden><span>{I['lotus']}</span><div style="flex:1"><b style="font:600 15px var(--sans)">Keep Sadhama on your home screen</b><div class="small">Opens like an app, works offline, no app store needed.</div></div><button class="chip main" id="install-btn" style="padding:8px 14px">Install</button><button class="tbtn" id="install-x" aria-label="Not now" style="border:0;background:none">×</button></div>
<section class="card"><h2>A verse for today</h2><p class="verse" id="verse">…</p><p class="verse-src" id="verse-src"><span></span><a href="#" id="verse-read" data-go="library" data-src="../read.html#dhammapada-all">Read or listen →</a></p><span class="orn">{I['sun']}</span></section>
<section class="card"><h2>Sit now</h2><p style="margin:0">A Burmese gong to begin and end. Choose your time.</p><div class="sitrow"><button class="chip" data-sit="10">10 min</button><button class="chip main" data-sit="20">20 min</button><button class="chip" data-sit="30">30 min</button></div>
<p class="small" style="margin:13px 0 0">Or <a href="#" data-go="meditate" data-src="../timer.html?guided=metta-1&amp;intro=1">sit with Dmitry's guided loving-kindness</a>.</p><span class="orn">{I['kolovrat']}</span></section>
<section class="card"><h2>Carry on</h2><div id="continue"></div></section>
<section class="card"><h2>Ask Ananda</h2><p style="margin:0 0 13px">A question about the practice? Ananda answers from Dmitry's teaching and the suttas.</p><form class="askbox" id="askform"><input id="askq" placeholder="e.g. What do I do with a wandering mind?" aria-label="Your question"><button class="chip main" style="padding:10px 16px">Ask</button></form></section>
<section class="card"><h2>Your week</h2><p class="stat" id="week"></p></section>
<section class="card" style="text-align:center;background:var(--brand);color:#fff;border:0"><span class="orn" style="color:#fff;opacity:.15">{I['stupa']}</span><h2 style="color:#fff">Sit with us at Hardwick</h2><p style="margin:0 0 13px">Seven days of noble silence by the Thames, beneath an old oak.</p><a class="btn ghost" style="border-color:#fff;color:#fff" href="../retreats.html" target="_blank" rel="noopener">See the retreats</a></section>
<p class="small" style="text-align:center;margin:21px 0 0">Everything here is offered freely, as dāna. <a href="https://www.paypal.com/ncp/payment/8DJ7EV2FSQ4JC" target="_blank" rel="noopener">Give dāna</a></p>
</div></main>
<section id="v-meditate" class="view frame" hidden></section>
<main id="v-courses" class="view" hidden></main>
<section id="v-library" class="view frame" hidden></section>
<section id="v-ask" class="view frame" hidden></section>
<nav class="tabs" aria-label="App sections">
<button data-tab="today" aria-current="page">{I['wheel']}<span>Today</span></button>
<button data-tab="meditate">{I['kolovrat']}<span>Meditate</span></button>
<button data-tab="courses">{I['lotus']}<span>Courses</span></button>
<button data-tab="library">{I['stupa']}<span>Library</span></button>
<button data-tab="ask">{I['ask']}<span>Ask</span></button></nav>
<div class="toast" id="toast" hidden role="status"></div>
<script>window.APP_ICONS={json.dumps({k: I[k] for k in ('lotus', 'stupa', 'leaf', 'kolovrat', 'sun', 'wheel')})};</script><script src="app.js?v={v}"></script></body></html>'''
    (A / 'index.html').write_text(page)
    # service worker: network first for pages (always fresh), cache first for fonts, icons and the library text; offline fallback
    sw = '''const C='sadhama-v1';const SHELL=['/app/','/app/app.css','/app/app.js','/app/verses.json','/app/courses.json','/app/articles.json','/app/icon-192.png','/timer.html','/library.html','/ask-ananda.html','/read.html','/assets/site.css','/assets/site.js','/assets/timer.js','/assets/reader.js','/assets/ananda.js','/assets/ananda-data.json','/library/catalog.json'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('sadhama-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
 const isStatic=/\\/(assets\\/(fonts|gong|guided)|library)\\/|\\.(png|jpe?g|webp|svg|woff2)$/.test(u.pathname);
 if(isStatic){e.respondWith(caches.match(r,{ignoreSearch:/\\.(js|css)$/.test(u.pathname)?false:true}).then(hit=>hit||fetch(r).then(res=>{if(res.ok&&res.status===200&&!r.headers.has('range')){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res})));return}
 e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(hit=>hit||caches.match('/app/'))));});'''
    (OUT / 'sw.js').write_text(sw)
