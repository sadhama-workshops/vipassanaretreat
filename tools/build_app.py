"""Builds the Sadhama app (installable web app) into public/app/ and the service worker into public/sw.js."""
import json, re, html, shutil
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'src' / 'app'

def svg_inner(name):
    s = (SRC / name).read_text()
    return re.sub(r'^<svg[^>]*>|</svg>$', '', s.strip())

def icons():
    I = json.load(open(SRC / 'icons.json'))
    emb = (SRC / 'unity-emblem.svg').read_text()
    I['emblem'] = emb.replace('<svg ', '<svg aria-hidden="true" ', 1)
    I['logo'] = (SRC / 'unity-logo.svg').read_text()   # official Unity Wheel (v24, male), themeable
    I['main'] = (SRC / 'unity-main.svg').read_text().replace('<svg ', '<svg aria-hidden="true" ', 1)   # main logo: white on orange
    I['wheel'] = I['wheelrobe'].replace('<svg ', '<svg aria-hidden="true" ', 1)   # gold on Tibetan maroon
    B = json.loads((SRC / 'bank-symbols.json').read_text())   # symbols from Dima's Design Brain bank, chosen for their meaning
    for k, v in B.items(): I['b_' + k] = v
    I['kb'] = (ROOT / 'src' / 'knotband.html').read_text()
    I['ask'] = I['knot']; I['leaf'] = I['lotus']; I['kolovrat'] = I['solar']
    return I

def lesson_links(t):
    # links inside lesson text open the right tab of the app instead of leaving it
    t = re.sub(r'href="read\.html#([^"]+)"', r'href="#" data-go="library" data-src="../read.html#\1"', t)
    return re.sub(r'href="timer\.html\?([^"]+)"', r'href="#" data-go="meditate" data-src="../timer.html?\1"', t)

V, A, VT, R = 'Video', 'Audio', 'Video and reading', 'Reading'
GUIDE_LESSONS = [
    ('Start here · free', [
        ('cg01', 'Introduction to the Practice of Insight Meditation', VT),
        ('cg02', 'Karma of Prosperity and Loving-Kindness Meditation', VT),
        ('cg03', 'Loving-Kindness (Mettā) Guided Meditation 1', A),
        ('cg04', 'Yoga Strategy: the Method of the Six Priorities', VT)]),
    ('Foundations', [
        ('cg05', 'Insight Vipassana Day 1: Dhamma Talk 1', A),
        ('cg06', 'Setting Up the Workflow', VT),
        ('cg07', 'Practice Instructions', VT),
        ('cg08', 'Guided Meditation 1', V),
        ('cg09', 'Yoga Practice Guidelines, Health Contraindications and Restrictions', R),
        ('cg10', 'Yoga for Meditation: 1st Practice', V),
        ('cg11', 'Insight Vipassana Day 2: Evening Q&A', A),
        ('cg12', 'Embracing Loving-Kindness: Mettā Meditation 2', A)]),
    ('Going deeper', [
        ('cg13', 'Obstacles of Meditation are Hindrances of Life', VT),
        ('cg14', 'Guided Meditation 2', VT),
        ('cg15', 'Yoga for Meditation: 2nd Practice', VT),
        ('cg16', 'Insight Vipassana Day 2: Dhamma Talk 2, Mindfulness and Meditation', A),
        ('cg17', 'Embracing Loving-Kindness: Mettā Meditation 3', A),
        ('cg18', 'Yoga for Meditation: 3rd Practice', V),
        ('cg19', 'Insight Vipassana Day 2: Dhamma Talk 3', A),
        ('cg20', 'Insight Vipassana Day 3: Dhamma Talk 4', A),
        ('cg21', 'Insight Vipassana Day 4: Dhamma Talk 7', A)]),
    ('Advancing your practice', [
        ('cg22', 'Guided Meditation Introducing the 4th Object', VT),
        ('cg23', 'Insight Vipassana Day 3: Dhamma Talk 5', A),
        ('cg24', 'Advancing Your Yoga Skills for Meditation: Yoga Set 4', VT),
        ('cg25', 'Insight Vipassana Day 4: Dhamma Talk 6', A),
        ('cg26', 'Advancing Your Meditation: Introducing the 5th Object', VT),
        ('cg27', 'Insight Vipassana Day 5: Dhamma Talk 8', A),
        ('cg28', 'Insight Vipassana Day 5: Dhamma Talk 9', A),
        ('cg29', 'Insight Vipassana Day 6: Dhamma Talk 10', A),
        ('cg30', 'Insight Vipassana Day 6: Dhamma Talk 11', A),
        ('cg31', 'Insight Vipassana Day 7: Dhamma Talk 12', A)]),
]

def courses(COURSE, GUIDE_STAGES, GUIDE_URL, GUIDE_VIDEO):
    fm = lambda d: f"{round(d / 60)} min" if d >= 90 else f"{round(d)} sec"
    lk = {'id': 'loving-kindness', 'title': 'A short course in loving-kindness', 'icon': 'lotus', 'cover': '#d9a13b', 'ink': '#6b1f24',
          'sub': 'Six sessions recorded live on retreat at Hardwick · free',
          'desc': 'Every evening on retreat, as the sun goes down over the meadow, we put the noting aside and practise mettā. These are the real recordings: three evening talks, three guided meditations and three short teachings. Take one a day, or the one you need.',
          'stages': [{'title': 'Six sessions', 'lessons': [
              {'id': f'lk{L["n"]}', 'n': L['n'], 'title': L['title'], 'kind': L['kind'], 'from': L['from'], 'free': True,
               'text': lesson_links(L['text']), 'timer': L.get('timer'),
               'dur': fm(sum(d for _, _, d in L['audio'])),
               'audio': [{'label': lbl, 'src': f'../assets/guided/{f}.mp3', 'dur': fm(d)} for f, lbl, d in L['audio']]} for L in COURSE]}]}
    gid = 'complete-guide'
    # The real lesson list, in the same order as on Gurucan (course 663a0b8af24b5f00112e9c85). Only titles live here:
    # every lesson's video, audio and text is in Cloudflare KV (COURSE_CONTENT) and its audio in R2 (COURSE_MEDIA).
    stages = []
    for k, (title, items) in enumerate(GUIDE_LESSONS):
        stages.append({'title': title, 'lessons': [{'id': lid, 'title': t, 'kind': kind, 'free': k == 0} for lid, t, kind in items]})
    guide = {'id': gid, 'title': 'The Complete Guide to Vipassana Meditation', 'icon': 'wheel', 'price': '£88', 'fallback': GUIDE_URL,
             'cover': '#6b1f24', 'ink': '#e3b75a',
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

IMPORT_PAGE = r"""<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Course import · Sadhama</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:34px auto;padding:0 21px;color:#2a1d16;background:#efe7d6}
input,button{font:inherit;padding:8px 13px;border-radius:8px;border:1px solid #b9a98f}button{background:#6b1f24;color:#fff;border:0;cursor:pointer}button:disabled{opacity:.5}
pre{white-space:pre-wrap;background:#fff8ec;padding:13px;border-radius:8px;font-size:13px}label{display:block;margin:5px 0}</style></head><body>
<h1>Course import</h1><p>Moves the courses staged from Gurucan into the app: lessons into KV, then audio, videos, pictures and PDFs into R2.
Paste the ADMIN_KEY from Cloudflare (it stays in this tab only).</p>
<p><input id="k" type="password" placeholder="ADMIN_KEY" autocomplete="off" style="width:60%"> <button id="check">1. Check what is staged</button></p>
<div id="list"></div><p><button id="apply" disabled>2. Import the ticked courses</button> <a href="/app/?drafts#courses" style="margin-left:13px">Open the Courses tab, drafts included →</a></p><pre id="out"></pre>
<script>const $=i=>document.getElementById(i),out=$('out'),log=t=>{out.textContent+=t+'\n';out.scrollIntoView({block:'end'})};$('k').value=sessionStorage.getItem('ak')||'';
const H=()=>{sessionStorage.setItem('ak',$('k').value);return{'X-Admin-Key':$('k').value,'Content-Type':'application/json'}};
const post=async b=>{for(let t=0;t<3;t++){try{const r=await fetch('/api/admin/apply',{method:'POST',headers:H(),body:JSON.stringify(b)});const j=await r.json();if(r.ok)return j;log('  … '+(j.error||r.status)+(t<2?', trying again':''))}catch(e){log('  … '+e.message)}}return null};
$('check').onclick=async()=>{out.textContent='';const r=await fetch('/api/admin/apply',{headers:H()});const j=await r.json();
 if(!r.ok){log('Error: '+(j.error||r.status));return}log('Storage connected: '+JSON.stringify(j.bindings));
 $('list').innerHTML=j.staged.map(c=>`<label><input type="checkbox" checked value="${c.id}"> <b>${c.title}</b> · ${c.price} · ${c.lessons} lessons · ${c.files} files</label>`).join('')||'<p>Nothing staged.</p>';
 j.staged.forEach(c=>{log(c.title+' ('+c.id+')');c.sample.forEach(x=>log('  '+x))});$('apply').disabled=!j.staged.length};
$('apply').onclick=async()=>{$('apply').disabled=true;let fail=0;
 for(const cb of document.querySelectorAll('#list input:checked')){const c=cb.value;log('\n'+c+': writing lessons…');const j=await post({course:c});if(!j){fail++;continue}
  log('  '+j.lessons+' lessons written. Copying '+j.files.length+' files…');
  for(const f of j.files){const x=await post(Object.assign({course:c},f));if(x)log('  ✓ '+f.file+' '+(x.size/1048576).toFixed(1)+' MB'+(x.skipped?' (already there)':''));else{fail++;log('  ✗ '+f.file+' FAILED')}}}
 log('\nDone'+(fail?', with '+fail+' failures: press 2 again to retry them (finished files are skipped).':'.'));$('apply').disabled=false};</script></body></html>"""

def build(OUT, COURSE, GUIDE_STAGES, GUIDE_URL, GUIDE_VIDEO, arts, DOMAIN):
    A = OUT / 'app'; A.mkdir(exist_ok=True)
    for f in SRC.iterdir():
        if f.suffix in ('.css', '.js', '.svg', '.png', '.webp'): shutil.copy(f, A / f.name)
    if (SRC / 'fonts').exists(): shutil.copytree(SRC / 'fonts', A / 'fonts', dirs_exist_ok=True)
    cs = courses(COURSE, GUIDE_STAGES, GUIDE_URL, GUIDE_VIDEO)
    json.dump(cs, open(A / 'courses.json', 'w'), ensure_ascii=False)
    # what the server functions need to sell a course (no lesson content here: the repository is public)
    srv = {c['id']: {'title': c['title'], 'amount': int(float(c['price'].strip('£')) * 100), 'currency': 'gbp',
                     'lessons': [l['id'] for st in c['stages'] for l in st['lessons'] if not l.get('free')],
                     'free': [l['id'] for st in c['stages'] for l in st['lessons'] if l.get('free')]} for c in cs if c.get('price')}
    (ROOT / 'functions' / '_lib').mkdir(parents=True, exist_ok=True)
    json.dump(srv, open(ROOT / 'functions' / '_lib' / 'courses.json', 'w'), ensure_ascii=False, indent=1)
    json.dump([{'slug': a['slug'], 'title': a['title'], 'desc': a.get('description', '')[:140]} for a in arts], open(A / 'articles.json', 'w'), ensure_ascii=False)
    json.dump(verses(OUT / 'library'), open(A / 'verses.json', 'w'), ensure_ascii=False)
    shutil.copy(SRC / 'quotes.json', A / 'quotes.json')
    json.dump({'name': 'Sadhama · Vipassana & Dhamma', 'short_name': 'Sadhama', 'id': '/app/', 'start_url': '/app/', 'scope': '/', 'display': 'standalone',
               'background_color': '#efe7d6', 'theme_color': '#efe7d6', 'orientation': 'portrait',
               'description': 'Meditation timer with a Burmese gong, guided loving-kindness, courses, the Buddha\'s words read aloud, and Ask Ananda. From Sadhama, Hardwick.',
               'categories': ['health', 'lifestyle', 'education'],
               'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
                         {'src': 'maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}],
               'shortcuts': [{'name': 'Sit now', 'url': '/app/#meditate'}, {'name': 'Library', 'url': '/app/#library'}, {'name': 'Ask Ananda', 'url': '/app/#ask'}]},
              open(A / 'manifest.webmanifest', 'w'), ensure_ascii=False, indent=1)
    I = icons()
    v = __import__('hashlib').md5(((SRC / 'app.js').read_bytes() + (SRC / 'app.css').read_bytes())).hexdigest()[:8]
    page = f'''<!doctype html><html lang="en-GB"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Sadhama · Vipassana & Dhamma</title><meta name="description" content="The Sadhama app: meditation timer, loving-kindness, courses, the Dhamma library read aloud and Ask Ananda.">
<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#efe7d6" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#1d140f" media="(prefers-color-scheme: dark)">
<link rel="apple-touch-icon" href="apple-touch-icon.png"><link rel="icon" href="icon-192.png">
<link rel="preload" href="fonts/cormorant-garamond-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="fonts/source-sans-3-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="default"><meta name="apple-mobile-web-app-title" content="Sadhama">
<link rel="canonical" href="{DOMAIN}/app/"><link rel="stylesheet" href="app.css?v={v}"><style>/* critical layout, kept inline so a stale stylesheet can never break it */.kb{{display:flex;align-items:center;justify-content:center;gap:13px;margin:0 auto;padding:21px 0}}.kb .k{{width:26px;height:26px;flex:none}}.kb .c{{width:42px;height:42px}}.kb i{{flex:1;height:2px}}.kb b{{width:8px;height:8px;flex:none;border-radius:50%}}nav.tabs{{display:grid;grid-template-columns:repeat(6,minmax(0,1fr))}}nav.tabs button{{min-width:0;overflow:hidden}}nav.tabs button span:last-child{{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}}</style></head><body>
<header class="top"><span class="badge" role="img" aria-label="Sadhama">{I['main']}</span>
<span class="lockup"><span class="word" role="img" aria-label="Sadhama">{(SRC / 'sadhama-word.svg').read_text()}</span><small>Vipassana &amp; Dhamma</small></span><span class="sp"></span>
<button class="tbtn" id="me-btn" aria-label="Your practice: favourites, reminders, bell, downloads" title="Your practice">{I['logo']}</button><a class="tbtn" href="../retreats.html" target="_blank" rel="noopener" aria-label="Retreats at Hardwick" title="Retreats at Hardwick">{I['stupa']}</a></header>

<main id="v-today" class="view"><div class="pad">
<div class="hello"><span class="emblem logo">{I['logo']}</span><h1 id="hello-t">Welcome</h1><p id="hello-d"></p></div>{I['kb']}<div data-tip="welcome"></div>
<div class="card install" id="install" hidden><span>{I['sun']}</span><div style="flex:1"><b style="font:600 16px var(--sans)">Keep Sadhama on your home screen</b><div class="small">Opens like an app, works offline, no app store needed.</div></div><button class="chip main" id="install-btn" style="padding:8px 16px">Install</button><button class="tbtn" id="install-x" aria-label="Not now" style="border:0;background:none;color:var(--soft)">×</button></div>
<section class="card"><button class="fav" id="verse-fav" aria-pressed="false" aria-label="Keep this thought in favourites">♡</button><h2>A thought for today</h2><p class="verse" id="verse">…</p><p class="verse-why" id="verse-why" hidden></p><p class="verse-src" id="verse-src"><span></span><a href="#" id="verse-read" data-go="library" data-src="../read.html#dhammapada-all">Read or listen →</a></p><span class="orn" title="Thunder wheel: protection, the power of the Thunderer">{I['b_thunder']}</span></section>
<section class="card"><h2>Sit now</h2><p>A Burmese gong to begin and end. Choose your time.</p><div class="sitrow"><button class="chip" data-sit="10">10 min</button><button class="chip main" data-sit="20">20 min</button><button class="chip" data-sit="30">30 min</button></div>
<p class="small" style="margin:13px 0 0">Or <a href="#" data-go="meditate" data-src="../timer.html?guided=metta-1&amp;intro=1">sit with Dmitry's guided loving-kindness</a>.</p><span class="orn" title="Stupa: the seated Buddha, the five elements">{I['b_stupa']}</span></section>
<section class="card"><h2>Carry on</h2><div id="continue"></div></section>
<section class="card"><h2>Ask Ananda</h2><p style="margin:0 0 13px">A question about the practice? Ananda answers from Dmitry's teaching and the suttas.</p><form class="askbox" id="askform"><input id="askq" placeholder="e.g. What do I do with a wandering mind?" aria-label="Your question"><button class="chip main" style="padding:10px 18px">Ask</button></form><span class="orn knot" title="Endless knot, turning right: wisdom and compassion interwoven">{I['b_knot_right']}</span></section>
<section class="card" id="notes-card" hidden><span class="orn" title="Treasure vase: the inexhaustible teaching">{I['b_vase']}</span><h2>My notes</h2><p id="notes-last" class="small"></p><button class="btn ghost" id="notes-open" style="margin-top:8px">Open my notes</button></section>
<section class="card"><span class="orn" title="Sown field: the seeded earth">{I['b_sownfield']}</span><h2>Your week</h2><p class="stat" id="week"></p></section>
{I['kb']}<section class="card robe"><img class="tiger" src="tiger.webp" alt="" aria-hidden="true" title="The painted tiger from the Sadhama sauna: guardian of the taiga and of practice"><h2>Sit with us at Hardwick</h2><p style="margin:0 0 13px;font:500 21px/1.35 var(--serif)">Seven days of noble silence by the Thames, beneath an old oak.</p><a class="btn ghost" href="../retreats.html" target="_blank" rel="noopener">See the retreats</a></section>
<p class="small" style="text-align:center;margin:21px 0 0">Everything here is offered freely, as dāna. <a href="https://www.paypal.com/ncp/payment/8DJ7EV2FSQ4JC" target="_blank" rel="noopener">Give dāna</a></p>
</div></main>
<section id="v-meditate" class="view frame" hidden></section>
<main id="v-courses" class="view" hidden></main>
<section id="v-library" class="view frame" hidden></section>
<section id="v-ask" class="view frame" hidden></section>
<main id="v-me" class="view" hidden></main>
<main id="v-notes" class="view" hidden></main>
<main id="v-bell" class="view" hidden></main>
<nav class="tabs" aria-label="App sections">
<button data-tab="today" aria-current="page">{I['sun']}<span>Today</span></button>
<button data-tab="meditate">{I['solar']}<span>Meditate</span></button>
<button data-tab="courses">{I['lotus']}<span>Courses</span></button>
<button data-tab="library">{I['stupa']}<span>Library</span></button>
<button data-tab="notes"><span class="tico"><b class="ncount" id="notes-count" hidden></b><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3.5h10l4 4V20.5H5z"/><path d="M15 3.5v4h4"/><path d="M8.5 12h7M8.5 15.5h7M8.5 8.5h3"/></svg></span><span>Notes</span></button>
<button data-tab="ask">{I['b_knot_right_tab']}<span>Ask</span></button></nav>
<div class="toast" id="toast" hidden role="status"></div>
<script>window.APP_ICONS={json.dumps({k: I[k] for k in ('lotus', 'stupa', 'leaf', 'kolovrat', 'sun', 'wheel', 'solar', 'knot', 'emblem', 'b_thunder')})};</script><script src="../assets/notes.js?v={v}"></script><script src="../assets/tips.js?v={v}"></script><script src="app.js?v={v}"></script></body></html>'''
    (A / 'index.html').write_text(page)
    # admin only: check and apply a course import staged from the Gurucan admin (see functions/api/admin/)
    (A / 'course-import.html').write_text(IMPORT_PAGE)
    # service worker: network first for pages (always fresh), cache first for fonts, icons and the library text; offline fallback
    sw = '''const C='sadhama-v17',OFF='sadhama-offline';const SHELL=['/app/','/app/app.css','/app/app.js','/app/verses.json','/app/quotes.json','/app/courses.json','/app/articles.json','/app/icon-192.png','/app/plait.svg','/app/unity-main.svg','/app/fonts/cormorant-garamond-latin-600-normal.woff2','/app/fonts/source-sans-3-latin-400-normal.woff2','/timer.html','/library.html','/ask-ananda.html','/read.html','/assets/site.css','/assets/site.js','/assets/timer.js','/assets/reader.js','/assets/ananda.js','/assets/ananda-data.json','/library/catalog.json','/assets/gong/gong-soft.mp3'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('sadhama-v')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()).then(refreshOffline))});
async function refreshOffline(){try{const c=await caches.open('sadhama-offline');for(const r of await c.keys()){if(new URL(r.url).pathname.startsWith('/library/')){const res=await fetch(r.url,{cache:'no-cache'});if(res.ok)await c.put(r,res)}}}catch(e){}}
// audio from the cache must answer "Range" requests with 206, or iPhones will not play it offline
async function ranged(r,res){const range=r.headers.get('range');if(!range||!res)return res;const buf=await res.arrayBuffer(),n=buf.byteLength;
 const m=/bytes=(\\d*)-(\\d*)/.exec(range);let a=m&&m[1]?+m[1]:0,b=m&&m[2]?+m[2]:n-1;if(b>=n)b=n-1;
 return new Response(buf.slice(a,b+1),{status:206,headers:{'Content-Type':res.headers.get('Content-Type')||'audio/mpeg','Content-Range':`bytes ${a}-${b}/${n}`,'Content-Length':String(b-a+1),'Accept-Ranges':'bytes'}})}
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
 const isStatic=/\\/(assets\\/(fonts|gong|guided)|library|app\\/fonts)\\/|\\.(png|jpe?g|webp|svg|woff2|mp3)$/.test(u.pathname);
 if(isStatic){e.respondWith(caches.match(u.pathname.endsWith('.mp3')?u.href.split('#')[0]:r,{ignoreSearch:true}).then(hit=>hit?ranged(r,hit):fetch(r).then(res=>{if(res.ok&&res.status===200&&!r.headers.has('range')){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res})));return}
 e.respondWith(fetch(r,/\\.(css|js)$/.test(u.pathname)?{cache:'no-cache'}:{}).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(hit=>hit||caches.match('/app/'))));});
// opt-in reminders and bells (switched on by the person in the app)
const MSG={bell:{title:'Bell of mindfulness',body:'Stop for a moment. Three mindful breaths.',url:'/app/#bell',tag:'bell'},
 reminder:{title:'Time to sit',body:'Your daily sit is waiting. Even ten minutes is good.',url:'/app/#meditate',tag:'reminder'}};
self.addEventListener('push',e=>{e.waitUntil((async()=>{let kind='bell';try{const id=(await (await caches.open('sadhama-prefs')).match('/push-id'))?.headers.get('x-id');
 if(id){const j=await (await fetch('/api/push/last?id='+encodeURIComponent(id))).json();kind=j.kind||kind}}catch(x){}
 const m=MSG[kind]||MSG.bell;return self.registration.showNotification(m.title,{body:m.body,tag:m.tag,icon:'/app/icon-192.png',badge:'/app/icon-192.png',data:{url:m.url},silent:false})})())});
self.addEventListener('notificationclick',e=>{e.notification.close();const url=e.notification.data&&e.notification.data.url||'/app/';
 e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(ws=>{for(const w of ws){if(w.url.includes('/app/')){w.navigate(url);return w.focus()}}return clients.openWindow(url)}))});'''
    (OUT / 'sw.js').write_text(sw)
