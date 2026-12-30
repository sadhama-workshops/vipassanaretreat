#!/usr/bin/env python3
"""Generate vipassanaretreat.com as a static site into out/."""
import hashlib
import datetime
import json, re, html, sys, shutil, os
from pathlib import Path
import markdown
import back_page   # landing page of the course Back to Ease

ROOT = Path(__file__).parent.parent; OUT = ROOT / (sys.argv[1] if len(sys.argv) > 1 else 'out'); SRC = ROOT / 'src'; CONTENT = ROOT / 'content'
DOMAIN = 'https://vipassanaretreat.com'
sys.path.insert(0, str(CONTENT)); from ananda_qa import QA

WT = dict(env='https://www.wetravel.com', uid='202227', vip='68342383', thai='7915926147', peace='6139477701')
CHECKOUT = f"https://www.wetravel.com/checkout_embed?uuid={WT['vip']}"
TRIP = 'https://sadhama.wetravel.com/trips/insight-vipassana-silent-meditation-retreats-2026-sadhama-rewild-retreats-68342383'
PROFILE = 'https://www.wetravel.com/users/sadhama'
# Brevo subscription form link (Brevo > Contacts > Forms > your form > Share > link). Empty = sign-up hidden.
BREVO_FORM_URL = 'https://3cda042e.sibforms.com/serve/MUIFAFoC-7B41FIhIknUzWi_EUL8s3z2sYQtNM_B_DoOpqzE-NmmmIELIeGLVuX0svfNNv3IqSGmLw_usAlpmUi1TFNDGW-NdusISRrS0lIUueimXwtAMefntX5Ws7QGxRKr2xcBnGlteih456aRNd4Vgfo1QSX6BYnDFNl0jzzkavaqBGnZ071pFqX61oRiUc4U4OYOFQdzvQm3'
DATES = [('2027-05-31', '2027-06-06', '31 May – 6 June'), ('2027-07-26', '2027-08-01', '26 July – 1 August'), ('2027-08-30', '2027-09-05', '30 August – 5 September')]
import json as _j
_BANK = _j.loads((SRC / 'app' / 'bank-symbols.json').read_text())
THUNDER = _BANK['thunder']; KNOT_R = _BANK['knot_right']
KB_FOOT = (SRC / 'knotband.html').read_text().replace('class="kb"', 'class="kb kb-foot"', 1)
APP_PROMPT = ('<aside class="appcta"><img src="app/unity-main.svg" width="55" height="55" alt="" loading="lazy">'
  '<div><span class="appcta-k">The Sadhama app</span><h3>Keep your notes with you</h3>'
  '<p>Select any words as you read or listen and tap <b>Save to my notes</b>. In the free Sadhama app they gather in one place, '
  'with your favourites, the thought for today and the bell of mindfulness, and they can sync across your devices.</p>'
  '<a class="btn book" href="app/">Open the app</a> <span class="small muted appcta-n">Free · no app store · add it to your home screen</span></div></aside>')
NAV = [('retreats.html', 'Retreats & booking'), ('testimonials.html', 'Reviews'), ('gallery.html', 'Gallery'), ('articles.html', 'Articles'), ('ask-ananda.html', 'Ask Ananda'), ('library.html', 'Dhamma library'), ('timer.html', 'Meditation timer'), ('courses.html', 'Courses & yoga'), ('teacher.html', 'Teacher')]

def book_btn(label='Book your place', cls='btn book', extra='', uuid=None):
    u = uuid or WT['vip']
    return (f'<a class="{cls} wtrvl-checkout_button" data-env="{WT["env"]}" data-version="v0.4" data-uid="{WT["uid"]}" '
            f'data-uuid="{u}" href="https://www.wetravel.com/checkout_embed?uuid={u}" rel="noopener"{extra}>{label}</a>')

LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="var(--oak)"/><path d="M5 21c4-3 7-4 11-4s7 1 11 4v3H5z" fill="var(--sky)"/><path d="M10 21l6-8 6 8z" fill="#fff"/><circle cx="23" cy="10" r="2.6" fill="var(--sun)"/></svg>'

def rel(href, depth):
    """Map site-absolute content links to relative static paths."""
    m = {'/': 'index.html', '/retreats/': 'retreats.html', '/teacher/': 'teacher.html', '/ask-ananda/': 'ask-ananda.html',
         '/library/': 'library.html', '/articles/': 'articles.html', '/testimonials/': 'testimonials.html', '/gallery/': 'gallery.html'}
    if href.startswith('http') or href.startswith('#') or href.startswith('mailto:'): return href
    h = m.get(href)
    if h is None:
        h = href.lstrip('/')
        h = h.replace('library/read.html', 'read.html')
    return '../' * depth + h

def fix_links(s, depth):
    return re.sub(r'href="(/[^"]*)"', lambda m: f'href="{rel(m.group(1), depth)}"', s)

NEWSLETTER = '''<section class="nl-band" data-nl hidden><div class="wrap nl-in"><div><h2>Retreat news and Dhamma letters</h2><p>New dates, early-bird places and short teachings from Dmitry, a few times a year. No spam; unsubscribe any time.</p></div>
<form class="nl-form" novalidate><label class="sr" for="nl-e1">Email address</label><input id="nl-e1" type="email" name="EMAIL" placeholder="Your email" autocomplete="email" required><button class="btn book" type="submit">Subscribe</button><p class="nl-msg small" role="status"></p></form></div></section>
<aside class="nl-pop" id="nl-pop" aria-labelledby="nl-t" hidden data-nl><button type="button" class="nl-x" aria-label="Close">×</button>
<p class="nl-t" id="nl-t">Retreat news, now and then</p><p class="small">New dates and a short Dhamma letter from Dmitry, a few times a year.</p>
<form class="nl-form" novalidate><label class="sr" for="nl-e2">Email address</label><input id="nl-e2" type="email" name="EMAIL" placeholder="Your email" autocomplete="email" required><button class="btn ghost" type="submit">Subscribe</button><p class="nl-msg small" role="status"></p></form>
<button type="button" class="nl-later small">No thanks</button></aside>'''

def page(path, title, desc, body, active='', image='oak-marquee-dawn', jsonld=None, scripts='', depth=0, canonical=None, extra_head=''):
    up = '../' * depth
    if title.endswith(' | Vipassana Retreat UK') and len(title) > 60:   # Google cuts titles at about 60 characters: keep the words that match the search
        title = title[:-len(' | Vipassana Retreat UK')]
    canon = canonical or (DOMAIN + '/' + (path if path != 'index.html' else ''))
    nav = ''.join(f'<a href="{up}{h}"{" aria-current=page" if h == active else ""}>{t}</a>' for h, t in NAV)
    # a quiet "share feedback" band on every page that has no feedback form of its own
    fbx = '' if 'data-fb=' in body else ('<section class="band fbx-band"><div class="wrap" style="max-width:820px"><details class="fbx"><summary><span class="fbx-k">Help us improve</span>'
           '<span class="fbx-t">Share feedback, an idea or a mistake you spotted</span></summary>'
           + feedback_html(title.split(' | ')[0], ['What do you love here, or what is missing?', 'Any ideas that would help your practice, or a mistake you spotted?'], heading='Your feedback') + '</details></div></section>')
    ld = ''.join(f'<script type="application/ld+json">{json.dumps(j, ensure_ascii=False)}</script>' for j in (jsonld or []))
    doc = f'''<!DOCTYPE html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{canon}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Vipassana Retreat UK">
<meta property="og:title" content="{html.escape(title)}"><meta property="og:description" content="{html.escape(desc)}">
<meta property="og:url" content="{canon}"><meta property="og:image" content="{DOMAIN}/img/{image}.jpg">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#1f3a2e">
<link rel="preload" href="{up}assets/fonts/newsreader-latin-opsz-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="{up}assets/fonts/instrument-sans-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" type="image/png" href="{up}assets/favicon.png"><link rel="apple-touch-icon" href="{up}assets/apple-touch-icon.png">
<link rel="stylesheet" href="{up}assets/site.css">{extra_head}{ld}
</head><body>
<header class="top"><div class="wrap"><a class="brand" href="{up}index.html"><img src="{up}assets/sadhama-logo-colour.png" width="91" height="56" alt="Sadhama"><span>Vipassana Retreat</span></a>
<button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
<nav class="nav" id="nav" aria-label="Main">{nav}</nav></div></header>
<main id="main">{fix_links(body, depth)}</main>
{NEWSLETTER}
{fbx}{KB_FOOT}<footer><div class="wrap"><div class="cols">
<div><img src="{up}assets/sadhama-logo-colour-lg.png" width="160" height="99" alt="Sadhama" style="margin-bottom:14px"><p>Silent Insight Vipassana retreats in nature, on the River Thames at Hardwick Estate, Oxfordshire. Run by <a href="https://sadhama.com" rel="noopener">Sadhama</a>.</p></div>
<div><h4>Retreats</h4><ul><li><a href="{up}retreats.html">2027 dates &amp; booking</a></li><li><a href="{up}articles/what-is-a-vipassana-retreat.html">What is a vipassana retreat?</a></li><li><a href="{up}articles/silent-retreat-near-london.html">Silent retreat near London</a></li><li><a href="https://sadhama.com" rel="noopener">Yoga, sweat lodge &amp; other retreats ↗</a></li><li><a href="https://sadhama.com/online-programmes-2/" rel="noopener">Sadhama online courses ↗</a></li></ul></div>
<div><h4>Learn</h4><ul><li><a href="{up}ask-ananda.html">Ask Ananda</a></li><li><a href="{up}library.html">Dhamma library</a></li><li><a href="{up}timer.html">Meditation timer</a></li><li><a href="{up}loving-kindness.html">Loving-kindness course</a></li><li><a href="{up}courses.html">Online courses &amp; yoga classes</a></li><li><a href="{up}complete-guide.html">Complete Guide to Vipassana (online course)</a></li><li><a href="https://sadhama.com/back-to-ease/">Back to Ease (online course for the lower back)</a></li><li><a href="{up}articles.html">All articles</a></li><li><a href="/app/">The Sadhama app</a></li></ul></div>
<div><h4>Contact</h4><ul><li><a href="mailto:info@sadhama.com">info@sadhama.com</a></li><li>Hardwick Estate, Whitchurch-on-Thames, RG8 7RD</li><li><a href="mailto:info@sadhama.com">Write to us</a></li></ul>{social_html('social foot-social')}</div>
</div><p class="small" style="margin-top:28px;opacity:.75">Sutta translations by Bhikkhu Sujato, SuttaCentral, dedicated to the public domain (CC0). Photographs © Sadhama.</p></div></footer>
{book_btn('Book a retreat', 'btn book float-book')}
<script>window.NL_ACTION={json.dumps(BREVO_FORM_URL)};</script><script src="{up}assets/site.js"></script><script src="{up}assets/notes.js?v=3" defer></script><script src="{up}assets/tips.js?v=1" defer></script>{scripts}
<script src="https://cdn.wetravel.com/widgets/embed_checkout.js"></script>
</body></html>'''
    p = OUT / path; p.parent.mkdir(parents=True, exist_ok=True); p.write_text(doc)

def img(name, alt, cls='', sizes='100vw', depth=0, eager=False):
    up = '../' * depth
    return (f'<img src="{up}img/{name}.jpg" srcset="{up}img/{name}-sm.jpg 800w, {up}img/{name}.jpg 1800w" sizes="{sizes}" '
            f'alt="{html.escape(alt)}" {"" if eager else "loading=lazy "}decoding="async"{(" class=" + chr(34) + cls + chr(34)) if cls else ""}>')

SMILE = 'fb-group-smiling'
ALT = {'oak-marquee-dawn': 'Meditators in a white marquee beneath an old oak at dawn, mist over the Thames valley',
       'marquee-dawn': 'The meditation marquee in a misty meadow at Hardwick Estate, early morning',
       'lily-pond-mist': 'Mist over still water with lily pads and reeds at dawn',
       'dmitry-teaching': 'Dmitry Glazkov giving a Dhamma talk to meditators in the meadow',
       'circle-dmitry': 'Retreat participants standing in a circle with arms around each other, the teacher smiling',
       'circle-meadow': 'Meditators standing in a circle in the meadow, eyes closed',
       'morning-stretch': 'Retreat group raising their arms together in the morning sun',
       'group-meadow': 'Retreat group standing arm in arm in a meadow with the Chiltern hills behind',
       'group-hills': 'Retreat participants arm in arm in front of rolling green hills',
       'group-panorama': 'A large retreat group in a half circle beside the marquee on the last morning',
       'riverside-talk': 'Teacher and guests sitting in a circle on the bank of the River Thames',
       'sauna-dmitry': 'Dmitry relaxing in the riverside wooden sauna',
       'dmitry-in-tree': 'Dmitry Glazkov meditating inside an ancient tree',
       'dmitry-portrait': 'Dmitry Glazkov, Sadhama\'s Insight Vipassana teacher, smiling at Hardwick House',
       'forest-meditator': 'A man meditating alone at the foot of a tall beech tree in the woods',
       'karen-chef': 'Karen Buckland, Sadhama co-founder and chef, finishing plates of food at Hardwick House'}
ALT.update(json.loads((CONTENT / 'fb_alts.json').read_text()))
# from Dima's best retreat photos ("guardian selection" on his Mac, 15th December 2026)
ALT.update({'stupa-pose': 'Dmitry leading yoga in stupa pose in the meadow at Hardwick, hands joined above the head',
            'hollow-oak-sit': 'Retreat group meditating in the long grass beneath the great hollow oak at Hardwick',
            'meadow-salute': 'Smiling yogis raising their arms to the sky in the summer meadow',
            'circle-dmitry-hero': 'Dmitry smiling in a closing circle of retreat guests, arms around each other in the meadow'})

# ---------- articles ----------
def load_articles():
    arts = []
    for f in sorted((CONTENT / 'articles').glob('*.md')):
        raw = f.read_text(); fm, body = raw.split('---', 2)[1:]
        meta = dict(re.findall(r'^(\w+):\s*(.*)$', fm, flags=re.M)); meta['slug'] = f.stem; meta['md'] = body.strip()
        words = len(re.findall(r'\w+', body)); meta['mins'] = max(3, round(words / 220))
        arts.append(meta)
    order = ['what-is-a-vipassana-retreat', 'first-silent-retreat-what-to-expect', 'silent-retreat-near-london', 'vipassana-for-beginners',
             'goenka-10-day-vs-7-day-insight-retreat', 'what-to-bring-silent-retreat', 'vipassana-retreat-cost-dana', 'noting-meditation-rising-falling',
             'walking-meditation-how-to', 'pain-while-meditating', 'five-hindrances-meditation', 'how-to-stop-overthinking', 'meditation-for-anger', 'what-is-equanimity', 'four-noble-truths', 'loving-kindness-metta-meditation', 'keep-practising-after-retreat']
    arts.sort(key=lambda a: order.index(a['slug']) if a['slug'] in order else 99)
    return arts

def card(a, depth=0):
    up = '../' * depth
    return (f'<article class="card"><a class="stretch" href="{up}articles/{a["slug"]}.html">{img(a["image"], ALT.get(a["image"], ""), sizes="(max-width:600px) 100vw, 400px", depth=depth)}'
            f'<div class="body"><h3>{html.escape(a["title"])}</h3><p>{html.escape(a["description"])}</p><span class="more">Read · {a["mins"]} min</span></div></a></article>')

AUTHOR = {"@type": "Person", "name": "Dmitry Glazkov", "url": DOMAIN + "/teacher.html"}
ORG = {"@type": "Organization", "name": "Sadhama Rewild Retreats", "url": "https://sadhama.com", "email": "info@sadhama.com", "logo": DOMAIN + "/assets/sadhama-logo-colour-lg.png"}

# ---------- read-aloud audio for articles ----------
# Spoken blocks: the title, then every h2/h3/p/li in the article body that isn't nested in another p or li.
# Each gets data-ai="N"; tools/build_audio.py renders one George recording per article from the same list.
AUDIO_DIR = 'audio/articles'
_TAG = re.compile(r'<(/?)([a-zA-Z0-9]+)([^>]*)>')
def tag_blocks(body_html):
    out, texts, stack, cur, pos, n = [], [], [], None, 0, 1
    for m in _TAG.finditer(body_html):
        chunk = body_html[pos:m.start()]; out.append(chunk)
        if cur is not None: cur[1].append(chunk)
        closing, tag, attrs = m.group(1), m.group(2).lower(), m.group(3)
        tok = m.group(0)
        if not closing and tag in ('h2', 'h3', 'p', 'li') and not any(t in ('p', 'li') for t in stack) and cur is None:
            tok = f'<{tag} data-ai="{n}"{attrs}>'; cur = (tag, [], len(stack)); n += 1
        if not closing and not attrs.rstrip().endswith('/') and tag not in ('br', 'img', 'hr'): stack.append(tag)
        elif closing:
            if stack and stack[-1] == tag: stack.pop()
            if cur is not None and tag == cur[0] and len(stack) == cur[2]:
                texts.append(html.unescape(re.sub(r'<[^>]+>', '', ''.join(cur[1]))).strip()); cur = None
        out.append(tok); pos = m.end()
    out.append(body_html[pos:])
    return ''.join(out), texts

def spoken_texts(title, texts):
    t = [title] + [re.sub(r'\s+', ' ', x) for x in texts]
    return t

def audio_info(slug, spoken):
    h = hashlib.sha1(json.dumps(spoken).encode()).hexdigest()[:12]
    f = OUT / AUDIO_DIR / f'{slug}.json'
    try: meta = json.loads(f.read_text())
    except Exception: meta = None
    return h, (meta if meta and meta.get('hash') == h else None)

def build_articles(arts):
    manifest = {}
    for i, a in enumerate(arts):
        body_html, texts = tag_blocks(markdown.markdown(a['md'], extensions=['tables']))
        spoken = spoken_texts(a['title'], texts); ah, ameta = audio_info(a['slug'], spoken)
        manifest[a['slug']] = {'hash': ah, 'blocks': spoken}
        listen = (f'<div class="art-listen" id="art-listen" data-audio="/{AUDIO_DIR}/{a["slug"]}.mp3?v={ah}" data-times="/{AUDIO_DIR}/{a["slug"]}.json?v={ah}" data-dur="{ameta["dur"]:.0f}">'
                  f'<button class="btn ghost" type="button" id="art-play">▶ Listen · {max(1, round(ameta["dur"] / 60))} min</button>'
                  f'<span class="small muted">Read aloud by George, a natural British voice. Tap any paragraph to hear it.</span></div>') if ameta else ''
        related = [x for x in arts if x['slug'] != a['slug']][i % 4: i % 4 + 3]
        body = f'''<div class="band"><div class="wrap"><div class="article">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/articles/">Articles</a></nav>
<h1 data-ai="0">{html.escape(a["title"])}</h1>
<p class="meta">By <a href="/teacher/">Dmitry Glazkov</a>, vipassana teacher · {a["mins"]} min read</p>{listen}
{img(a["image"], ALT.get(a["image"], ""), sizes="(max-width:760px) 100vw, 720px", depth=1, eager=True).replace("<img ", "<img style=\"border-radius:14px;aspect-ratio:16/9;object-fit:cover;width:100%;margin-bottom:28px\" ")}
<div class="prose">{body_html}</div><div class="endmark" title="Thunder wheel: protection on the path">{THUNDER}</div>
<div class="cta-box"><p>Practise this with a teacher, in silence, by the river. Seven days at Hardwick, 2027.</p>{book_btn("Book a place")}</div>
<p class="muted small" style="margin-top:18px">Have a question about the practice? <a href="/ask-ananda/">Ask Ananda</a>, our Dhamma assistant.</p>
</div></div></div>
<section class="band mist"><div class="wrap"><h2>Keep reading</h2><div class="grid">{"".join(card(r, 1) for r in related)}</div></div></section>'''
        ld = [{"@context": "https://schema.org", "@type": "Article", "headline": a['title'], "description": a['description'], "author": AUTHOR,
               "publisher": ORG, "datePublished": a['date'], "dateModified": a.get('updated', a['date']), "image": f"{DOMAIN}/img/{a['image']}.jpg",
               "mainEntityOfPage": f"{DOMAIN}/articles/{a['slug']}.html", "keywords": a['keyword']},
              {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
                  {"@type": "ListItem", "position": 1, "name": "Home", "item": DOMAIN + "/"},
                  {"@type": "ListItem", "position": 2, "name": "Articles", "item": DOMAIN + "/articles.html"},
                  {"@type": "ListItem", "position": 3, "name": a['title']}]}]
        page(f'articles/{a["slug"]}.html', a.get('seo_title') or (a['title'] + ' | Vipassana Retreat UK'), a['description'], body, 'articles.html', a['image'], ld, depth=1,
             scripts=(f'<script src="../assets/article-audio.js?v={hashlib.md5((SRC / "article-audio.js").read_bytes()).hexdigest()[:8]}"></script>' if ameta else ''))
    (ROOT / 'tools' / 'article_blocks.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1))
    body = f'''<section class="page-hero">{img("fb-river-sunset", ALT["fb-river-sunset"], eager=True)}<div class="wrap"><h1>Articles on silent retreat and vipassana practice</h1>
<p>Practical guides from Dmitry's retreat talks: what to expect, how to practise, and how to keep going at home.</p></div></section>
<section class="band"><div class="wrap"><div class="grid">{"".join(card(a) for a in arts)}</div></div></section>'''
    page('articles.html', 'Vipassana & Silent Retreat Articles | Vipassana Retreat UK', 'Guides to silent meditation retreats and vipassana practice: first retreat, what to bring, noting and walking meditation, pain, the hindrances, mettā.', body, 'articles.html', 'lily-pond-mist')

# ---------- FAQ ----------
FAQ = [
 ('What is a vipassana retreat?', 'A residential silent meditation retreat where you train in insight meditation, vipassana, based on the Buddha\'s four foundations of mindfulness. Our retreats follow the Mahasi Sayadaw noting tradition: sitting and walking meditation, Dhamma talks and teacher interviews, in noble silence.'),
 ('Can beginners attend?', 'Yes. Every group includes first-timers. The technique is taught step by step from the first evening, sittings are 45 minutes, alternating with walking meditation, and there is gentle yoga each morning.'),
 ('How much does a silent retreat cost in the UK?', 'Prices vary widely: wellness retreats usually cost several hundred pounds or more, while traditional retreats offer the teaching for donation. Ours: the organisational fee is £149 (deposit £75), covering plant-based meals and camping. The teaching is offered for dāna: you give what you feel moved to give at the end. A few reduced-cost seva places are available on application.'),
 ('Where are the retreats held?', 'At Hardwick Estate, Whitchurch-on-Thames, South Oxfordshire (RG8 7RD), on the River Thames in the Chilterns. About 40 minutes by train from London Paddington, or 20 minutes from Junction 12 of the M4.'),
 ('Where do I sleep?', 'You camp in the riverside campsite: bring your own tent, campervan or caravan, or rent a pre-erected tent or a bell tent with a framed bed when you book. Tents are single occupancy. There are hot showers and a riverside sauna.'),
 ('Do I need to be Buddhist?', 'No. Vipassana is a universal method of observing your own experience. It needs no belief system, and people of any religion or none practise it.'),
 ('How is it different from a Goenka 10-day course?', 'Both come from the Satipaṭṭhāna. Goenka courses use breath at the nostrils and body scanning over ten days; we teach rising-and-falling noting with formal walking meditation, live teacher talks and interviews, and daily yoga, over seven days.'),
 ('How do I book?', 'Booking is through WeTravel: press "Book your place", choose your date and accommodation, and pay a £75 deposit to secure your place.'),
]
def faq_html(items):
    return '<div class="faq">' + ''.join(f'<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>' for q, a in items) + '</div>'
FAQ_LD = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]}

def event_ld(s, e, label):
    return {"@context": "https://schema.org", "@type": "Event", "name": f"7-Day Insight Vipassana Silent Meditation Retreat ({label} 2027)",
            "startDate": s, "endDate": e, "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode", "eventStatus": "https://schema.org/EventScheduled",
            "location": {"@type": "Place", "name": "Hardwick Estate", "address": {"@type": "PostalAddress", "streetAddress": "Hardwick Estate", "addressLocality": "Whitchurch-on-Thames", "postalCode": "RG8 7RD", "addressRegion": "Oxfordshire", "addressCountry": "GB"}},
            "image": [f"{DOMAIN}/img/oak-marquee-dawn.jpg"], "description": "Seven days of silent Insight Vipassana meditation in nature on the River Thames: sitting and walking meditation, daily yoga, Dhamma talks, plant-based Ayurvedic food. Teaching offered for dāna.",
            "offers": {"@type": "Offer", "price": "149", "priceCurrency": "GBP", "url": TRIP, "availability": "https://schema.org/InStock", "validFrom": "2026-11-27"},
            "organizer": ORG, "performer": AUTHOR}

def quotes_html():
    return '<div class="bda">' + ''.join(f'<div><span class="kicker">{k}</span>{story_quote(n, q, big=True)}</div>' for k, n, q in HOME) + '</div>'

from video_reviews import VIDEO_REVIEWS   # guests on film, see content/video_reviews.py
def video_reviews_html(items=None, heading='Guests on film', lede='', n=None, cls='band'):
    """Row of portrait films with our own stills (img/films). The player loads only when someone presses play.
    Before a film is public on YouTube its short captioned clip (films/<k>.mp4) plays from our own site; a film with
    neither stays hidden until its day. A film with no YouTube id yet plays its clip. The section shows as soon as one film can be played."""
    vs = [v for v in (items or VIDEO_REVIEWS) if v['yt'] or (OUT / 'films' / f'{v["k"]}.mp4').exists()][:n]
    if not vs: return ''
    def card(v):
        clip = f' data-clip="/films/{v["k"]}.mp4"' if (OUT / 'films' / f'{v["k"]}.mp4').exists() else ''
        nm = html.escape(v['name'])
        return (f'<li class="vr"{"" if clip else " hidden"} data-from="{(v["live"] + "T17:30:00Z") if v["yt"] else ""}"><button type="button" class="vr-p" data-yt="{v["yt"]}"{clip} aria-label="Play {html.escape(v.get('label') or v['name'] + '’s story')}">'
            f'<img src="/img/films/{v["k"]}.jpg" width="540" height="960" loading="lazy" decoding="async" alt="{html.escape(v.get("alt") or v["name"] + " at Hardwick Estate")}"><span class="vr-c"><span class="vr-q">“{html.escape(v["quote"])}”</span><span class="vr-n"><b>{nm}</b>{html.escape(v["about"])}</span></span><span class="vr-i" aria-hidden="true"></span></button></li>')
    vs.sort(key=lambda v: not (OUT / 'films' / f'{v["k"]}.mp4').exists())
    hide = '' if any((OUT / 'films' / f'{v["k"]}.mp4').exists() for v in vs) else ' hidden'
    return (f'<section class="{cls} vrs" id="films"{hide}><div class="wrap"><div class="vr-h"><div><h2>{heading}</h2>' + (f'<p class="lede">{lede}</p>' if lede else '')
            + f'</div><div class="vr-nav"><button type="button" aria-label="Earlier films" data-d="-1">‹</button><button type="button" aria-label="More films" data-d="1">›</button></div></div>'
            + f'<ul class="vr-row" tabindex="0" aria-label="Guest films">{"".join(card(v) for v in vs)}</ul></div></section>' + VR_JS)
VR_JS = """<script>document.querySelectorAll('.vrs:not([data-on])').forEach(s=>{s.dataset.on=1;const r=s.querySelector('.vr-row');let n=0;
const live=l=>Date.parse(l.dataset.from)<=Date.now();
s.querySelectorAll('.vr').forEach(l=>{l.hidden=!live(l)&&!l.querySelector('.vr-p').dataset.clip;if(!l.hidden)n++});s.hidden=!n;
const nav=s.querySelector('.vr-nav'),b=[...nav.children],upd=()=>{nav.hidden=r.scrollWidth<=r.clientWidth+4;b[0].disabled=r.scrollLeft<4;b[1].disabled=r.scrollLeft+r.clientWidth>r.scrollWidth-4};
r.addEventListener('scroll',upd,{passive:true});addEventListener('resize',upd);upd();
b.forEach(x=>x.onclick=()=>r.scrollBy({left:x.dataset.d*r.clientWidth*.8,behavior:'smooth'}));
r.addEventListener('click',e=>{const p=e.target.closest('.vr-p');if(!p)return;document.querySelectorAll('.vr-f').forEach(f=>{f.previousElementSibling.hidden=false;f.remove()});
let f;if(p.dataset.clip&&!live(p.closest('.vr'))){f=document.createElement('video');f.controls=f.autoplay=f.playsInline=true;f.src=p.dataset.clip;f.poster=p.querySelector('img').src;f.onended=()=>{p.hidden=false;f.remove()}}
else{f=document.createElement('iframe');f.src='https://www.youtube-nocookie.com/embed/'+p.dataset.yt+'?autoplay=1&rel=0&playsinline=1';f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true}
f.className='vr-f';f.title=p.getAttribute('aria-label').replace('Play ','');p.hidden=true;p.after(f);f.focus()})})</script>"""

TIMETABLE = [('4:30', 'Wake up'), ('5:00', 'Sitting meditation'), ('5:45', 'Meditative yoga'), ('6:45', 'Sitting meditation'), ('7:30', 'Breakfast, shower, mindful work'),
             ('9:00', 'Meditation instructions'), ('10:00', 'Walking meditation'), ('10:45', 'Sitting meditation'), ('11:30', 'Lunch and rest'),
             ('13:30', 'Sitting meditation'), ('14:15', 'Walking meditation'), ('15:00', 'Meditation instructions'), ('15:45', 'Walking meditation · teacher interviews'),
             ('16:30', 'Sitting meditation · teacher interviews'), ('17:15', 'Drinks, rest, shower'), ('19:00', 'Dhamma talk, Q&A or loving-kindness'),
             ('20:00', 'Walking meditation'), ('20:30', 'Sitting meditation'), ('21:00', 'Rest')]
def timetable_html():
    return '<ul class="timetable">' + ''.join(f'<li><time>{t}</time><span>{html.escape(x)}</span></li>' for t, x in TIMETABLE) + '</ul>'

def dates_html():
    return '<div class="grid">' + ''.join(f'<div class="date-card"><span class="yr">7-day Insight Vipassana · 2027</span><span class="when">{lbl}</span><span class="muted">Hardwick Estate, Oxfordshire · £149 + dāna</span>{book_btn("Book this date")}</div>' for s, e, lbl in DATES) + '</div>'

# ---------- home ----------
WHY = [
 ("My mind never switches off", "Rest for a nervous system that is always on.", "I was overworked, burnt out, stressed, depressed, and never switched off properly. I gained a true mindset shift with new habits formed.", "Alex G."),
 ("I need to put the phone down", "Five days with your phone handed in, and nothing to scroll.", "The peace of being without a phone was amazing and gave me a proper reset.", "Elise S."),
 ("Life has piled up", "Space to step back and see your life from a different angle.", "A retreat can give you the time you really need to disconnect from everyday life and see everything from a different perspective.", "Dawid K."),
 ("I've lost touch with myself", "Silence, the river and the old oaks do much of the work.", "Being surrounded by nature was wonderful for nourishing the soul and reconnecting with myself.", "Guest, BookRetreats"),
 ("I've never meditated", "Even better: a clean slate. You learn step by step, with the teacher beside you every day.", "Even as a beginner in meditation, the guidance, kindness, and support I received throughout the retreat helped me feel grounded and never lost.", "Estela S."),
 ("I want something that lasts", "A simple method you can keep using at home.", "I now use the tools every day, and I feel the change immediately.", "Guest, BookRetreats"),
]
def why_html():
    cards = ''.join(f'<article class="why-c"><h3>“{html.escape(t)}”</h3><p class="why-a">{html.escape(a)}</p><blockquote><p>{html.escape(q)}</p><cite>{html.escape(n)}</cite></blockquote></article>' for t, a, q, n in WHY)
    return f'<div class="why">{cards}</div>'
WHY_SECTION = '''<section class="band"><div class="wrap"><h2>Why people come to sit in silence</h2>
<p class="lede" style="margin-bottom:26px">Before they arrive, guests tell us much the same few things. Here is what they wrote afterwards.</p>''' + "{why}" + '''
<p class="small" style="margin-top:22px">Research agrees: a study of 195 people on a one-week vipassana retreat found less anxiety and depression and more mindfulness, still there a month later. <a href="https://link.springer.com/article/10.1007/s12671-017-0682-5" rel="noopener">Read the study</a>.</p></div></section>'''

def build_home(arts):
    body = f'''<section class="hero">{img("oak-marquee-dawn", ALT["oak-marquee-dawn"], eager=True)}<div class="wrap">
<h1>Silent vipassana retreats in nature, an hour from London</h1>
<p>Seven days to rest a busy mind, put the phone away and discover the peace of a quiet, clear mind. Noble silence, insight meditation and gentle care in a meadow on the River Thames, with the teaching offered for donation.</p>
<div class="ctas">{book_btn()}<a class="btn light" href="/retreats/">See 2027 dates</a></div></div></section>
<div class="frieze diag" aria-hidden="true" style="margin-top:26px"></div>

<section class="band"><div class="wrap"><h2>2027 retreat dates</h2><p class="lede" style="margin-bottom:24px">Three 7-day Insight Vipassana retreats at Hardwick Estate, South Oxfordshire, in early summer, high summer and the turning of the season. Each has five full days of silence, and every group welcomes first-timers.</p>{dates_html()}<p class="small muted" style="margin-top:18px">Not ready for seven days? Sadhama also offers gentler, shorter retreats, yoga, sweat lodge and international retreats, and online courses, at <a href="https://sadhama.com" rel="noopener">sadhama.com</a>.</p></div></section>

<section class="band mist"><div class="wrap split"><div>
<h2>Rest for a mind that never switches off</h2>
<p class="lede">Vipassanā means seeing clearly. For one week the bell keeps time, your phone rests in a drawer, and you learn to meet thoughts, feelings and sensations without being swept along by them. Nothing in your life has to change first. You simply learn a kinder, clearer way of holding what is already there.</p>
<ul class="ticks"><li>Sitting and walking meditation with gentle mental noting, as monks practise it in Burma and Thailand</li><li>Gentle yoga each morning, so the body can sit with ease</li><li>Dhamma talks twice a day, loving-kindness in the evening, and personal interviews with the teacher</li><li>Five full days of noble silence, in a marquee beneath an old oak</li></ul>
<p style="margin-top:20px"><a href="/articles/what-is-a-vipassana-retreat.html">What is a vipassana retreat? →</a></p></div>
{img(SMILE, ALT[SMILE], sizes="(max-width:820px) 100vw, 600px")}</div></section>

<section class="band"><div class="wrap split">{img("fb-sauna-autumn", ALT["fb-sauna-autumn"], sizes="(max-width:820px) 100vw, 560px").replace("<img ", "<img style=\"aspect-ratio:4/5;object-fit:cover\" ")}<div>
<h2>Serious practice, gently held</h2>
<p class="lede">What makes a Sadhama vipassana different is the combination: an authentic practice and the original retreat schedule, as it is kept in the monasteries, held with real softness. You work hard on the cushion, and everything else is taken care of.</p>
<ul class="ticks"><li><b>Nourishing food.</b> Karen's Ayurvedic plant-based cooking, much of it grown organically on the estate. Guests call it “another level”.</li><li><b>A wood-fired sauna by the river.</b> Warm your bones after a long day of sitting, then cool off with a dip in the Thames.</li><li><b>Caring hands on site.</b> Lomi lomi massage, Thai yoga massage, kinesiology and pravilo with our trusted therapists, for backs and hips that have been sitting all week.</li><li><b>The land itself.</b> Dawn mist on the river, swallows over the meadow, the ancient oaks of Hardwick. Nature does much of the work.</li></ul>
<p style="margin-top:18px"><a href="/retreats/#care">The wellbeing side of the retreat →</a></p></div></div></section>

<section class="band mist"><div class="wrap split"><div>
<h2>Never meditated? That can be an advantage</h2>
<p class="lede">Every group has first-timers, and they often do very well. With a clean slate there is nothing to unlearn and no other techniques to mix in. You simply follow what you are shown.</p>
<blockquote class="pull"><p>“Sometimes even the beginners’ clean slate has its benefits. When you don’t know other techniques, you just do what you’re told, and it’s easier to go.”</p><cite>Dmitry, from a retreat talk</cite></blockquote>
<ul class="ticks"><li>You learn an authentic, time-tested method from the very beginning, one step each day</li><li>Meditation instructions and Dhamma talks twice a day, at 9am and 3pm, and loving-kindness meditation in the evening</li><li>Personal interviews with the teacher, to ask questions and clear up anything unclear</li><li>This is how vipassana has always been passed on in the monasteries of Burma and Thailand</li></ul>
<p style="margin-top:18px"><a href="/articles/vipassana-for-beginners.html">Vipassana for beginners →</a></p></div>
{img("fb-interview", ALT["fb-interview"], sizes="(max-width:820px) 100vw, 600px")}</div></section>

<section class="band"><div class="wrap"><h2>What's included</h2><p class="lede" style="margin-bottom:22px">One simple price for food and camping. The teaching itself is offered for dāna, a donation you give at the end, as vipassana has been offered for 2,500 years.</p>
<div class="inc"><div><h3>Included in £149</h3><ul class="ticks"><li>Six nights by the river: pitch your own tent, or add a rental tent or bell tent at checkout</li><li>All meditation sessions, instructions and Dhamma talks</li><li>Personal interviews with the teacher</li><li>Morning meditative yoga</li><li>Ayurvedic plant-based breakfast and lunch, a warming evening drink, herbal teas</li><li>The riverside sauna and wild swimming in the Thames</li><li>Hot showers, toilets and parking</li></ul></div>
<div><h3>Optional extras</h3><ul class="ticks"><li>A pre-erected tent or a canvas bell tent, from essential comfort to deluxe glamping with a proper bed</li><li>Massage and bodywork with our on-site therapists, booked on arrival</li><li>Dāna for the teaching: whatever you feel moved to give</li></ul><p style="margin-top:18px">{book_btn("See dates and book")}</p></div></div></div></section>

<section class="band oak"><div class="wrap"><h2>From people who have sat with us</h2>
<div class="stats" style="margin-bottom:28px"><div><b>4.9</b><span>average from 250+ guest reviews</span></div><div><b>35+</b><span>retreats run by Sadhama</span></div><div><b>1,700+</b><span>participants</span></div></div>
{quotes_html()}<h3 class="mt">What guests mention most</h3>{themes_html(4)}<p style="margin-top:34px"><a class="btn light" href="/testimonials/">Read their stories</a></p></div></section>
{video_reviews_html(items=[v for v in VIDEO_REVIEWS if v["cat"]=="vipassana" and not v.get("inner")], heading="Hear it from them", lede="Seven days of silence by the Thames, in their own words.")}{(SRC / 'knotband.html').read_text()}

<section class="band"><div class="wrap split">{img("fb-teacher-smile", ALT["fb-teacher-smile"], sizes="(max-width:820px) 100vw, 600px")}<div>
<h2>Ask Ananda, your Dhamma assistant</h2>
<p class="lede">Questions about sleepiness, pain, a wandering mind, the precepts, or what to bring? Ananda answers from Dmitry's retreat talks, in his words.</p>
<p><a class="btn ghost" href="/ask-ananda/">Ask a question</a></p></div></div></section>

<section class="band mist"><div class="wrap split"><div>
<h2>A free library of the Buddha's words</h2>
<p class="lede">The Pāḷi Canon, from the Long and Middle Discourses to the Khuddaka Nikāya, plus the Lotus Sutra, in public-domain translations. Read online, download as an ebook, or press Listen and have them read aloud.</p>
<p><a class="btn ghost" href="/library/">Open the library</a></p></div>
{img("fb-river-dawn", ALT["fb-river-dawn"], sizes="(max-width:820px) 100vw, 600px")}</div></section>

<section class="band"><div class="wrap split">{img("forest-meditator", ALT["forest-meditator"], sizes="(max-width:820px) 100vw, 600px").replace("<img ", "<img style=\"aspect-ratio:4/5;object-fit:cover;object-position:50% 70%\" ")}<div>
<h2>Sit at home with the Hardwick gong</h2>
<p class="lede">Our free meditation timer brings a little of the retreat home. One deep Burmese gong to begin, quiet in between, three gongs to close.</p>
<ul class="ticks"><li>Choose any length, add soft interval gongs, and a moment to settle in first</li><li>Sit with Dmitry's guided loving-kindness from the retreat, with or without his talk first</li><li>Keeps going with your phone locked, with pause and end on the lock screen</li><li>Quietly counts your sits and your streak, on your device only</li></ul>
<p style="margin-top:18px"><a class="btn ghost" href="/timer.html">Open the timer</a> <a href="/loving-kindness.html" style="margin-left:12px">Or take the free loving-kindness course →</a></p></div></div></section>

{dana_html()}

<section class="band mist"><div class="wrap" style="max-width:860px"><h2>Vipassana in the UK: your options</h2><p class="lede" style="margin-bottom:22px">Vipassana has been taught in Britain for decades, and every traditional option offers the teaching for donation. They differ in length, method and how much contact you have with a teacher.</p>
<div class="tbl"><table><thead><tr><th>Where</th><th>Tradition</th><th>Length</th><th>Teacher contact</th></tr></thead><tbody>
<tr><td>Dhamma Dīpa (Herefordshire), Dhamma Sukhakārī (Suffolk)</td><td>Goenka</td><td>10 days</td><td>Recorded talks; assistant teachers answer questions</td></tr>
<tr><td>International Meditation Centre (Wiltshire)</td><td>Sayagyi U Ba Khin</td><td>10 days</td><td>Teacher-led courses</td></tr>
<tr><td>Amaravati (Hertfordshire)</td><td>Thai Forest monastery</td><td>Weekends to 10 days</td><td>Monks, nuns and lay teachers</td></tr>
<tr><td><b>Our retreat at Hardwick (Oxfordshire)</b></td><td>Mahasi Insight Vipassana</td><td>7 days</td><td>Live Dhamma talks and personal interviews with Dmitry</td></tr>
</tbody></table></div>
<p class="small muted" style="margin-top:14px">More detail: <a href="articles/silent-retreat-uk-guide.html">silent retreats in the UK</a>, <a href="articles/goenka-10-day-vs-7-day-insight-retreat.html">Goenka 10-day vs a 7-day insight retreat</a> and <a href="articles/vipassana-retreat-cost-dana.html">what vipassana costs in the UK</a>.</p></div></section>
<section class="band"><div class="wrap"><h2>Guides for your practice</h2><div class="grid">{"".join(card(a) for a in arts[:6])}</div>
<p style="margin-top:22px"><a href="/articles/">All articles →</a></p></div></section>

<section class="band mist"><div class="wrap" style="max-width:860px"><h2>Questions people ask</h2>{faq_html(FAQ)}</div></section>
<section class="band"><div class="wrap cta-box" style="margin:0 auto;max-width:1100px"><p>Come carrying the noise of life. Leave a little quieter, with a practice to take home.</p>{book_btn()}</div></section>'''
    ld = [FAQ_LD, {"@context": "https://schema.org", "@type": "WebSite", "name": "Vipassana Retreat UK", "url": DOMAIN + "/"},
          ORG | {"@context": "https://schema.org", "sameAs": ["https://sadhama.com", "https://www.instagram.com/sadhamayoga/", PROFILE]}] + [event_ld(*d) for d in DATES]
    page('index.html', 'Silent Meditation Retreat UK: Vipassana near London', 'Silent 7-day vipassana meditation retreats on the River Thames in Oxfordshire, 40 minutes from London. 2027 dates, teaching for donation. Beginners welcome.', body, '', 'oak-marquee-dawn', ld)

# ---------- retreats ----------
def stars(n):
    return '<span class="stars" aria-label="%d out of 5 stars">%s</span>' % (n, '★' * n)

REVIEWS = json.loads((CONTENT / 'reviews.json').read_text())

from review_stories import STORIES, PULLS, TOPICS, HOME   # which guest lines we show large, see content/review_stories.py
_flat = lambda t: re.sub(r'\s+', ' ', t).strip()
def said(name, line):
    """A line may be shown only if this guest really wrote it, word for word."""
    r = next((r for r in REVIEWS if r['name'] == name and _flat(line) in _flat(r['text'])), None)
    if not r: sys.exit(f'review_stories.py: {name} did not write: {line}')
    return r
def story_quote(name, line, big=False):
    r = said(name, line)
    return f'<blockquote class="{"sq big" if big else "sq"}"><p>“{html.escape(line)}”</p><cite><b>{html.escape(name)}</b> {html.escape(r["retreat"].replace(" Silent Retreat", ""))}, {r["date"][:3]} {r["date"][-4:]}</cite></blockquote>'
def stories_html():
    out = ''
    for k, (title, intro, photo, big, small) in enumerate(STORIES):
        out += (f'<article class="st{" flip" if k % 2 else ""}" data-p="{photo}">{img(photo, ALT[photo], sizes="(max-width:820px) 100vw, 460px")}<div><h3>{title}</h3><p class="st-i">{intro}</p>{story_quote(*big, big=True)}'
                f'<div class="st-s">{"".join(story_quote(*q) for q in small)}</div></div></article>')
    return f'<div class="sts">{out}</div>'

def review_card(r, clamp=True):
    pull = PULLS.get((r['name'], r['date']))
    if pull and _flat(pull) not in _flat(r['text']): sys.exit(f'review_stories.py: {r["name"]} did not write: {pull}')
    tops = ' '.join(k for k, _, pat in TOPICS if re.search(pat, r['text'], re.I))
    paras = ''.join(f'<p>{html.escape(p)}</p>' for p in r['text'].split('\n') if p.strip())
    return (f'<article class="rv{" clamp" if clamp else ""}" data-cat="{r["cat"]}" data-t="{tops}"><header>{stars(r["stars"])}<span class="rv-src">{r["src"]}</span></header>'
            + (f'<p class="rv-pull">“{html.escape(pull)}”</p>' if pull else '') + f'<div class="rv-text">{paras}</div><div class="rv-by"><b>{html.escape(r["name"])}</b><span>{html.escape(r["retreat"])}{(" · " + html.escape(r["date"])) if r["date"] else ""}</span></div></article>')

THEMES = [
 ("Nourished", "food|karen", "the food, cooked with love by Karen", "gorgeous food, tranquility of mind"),
 ("At one with nature", "river|nature|oak|dawn|meadow|forest", "the river, the meadow and the old oaks", "totally at one with nature"),
 ("Peace and calm", "peace|calm|stillness|tranquil", "a deep, quiet peace", "I spent the whole week in tranquil peace"),
 ("Life-changing", "life[- ]chang|transform|profound", "a change that stayed with them", "Amazing, life changing"),
 ("Rested and reset", r"burn ?out|exhaust|rest(ed|ful)?\b|recharg|reset", "rest for a tired body and mind", "both restful and recharging"),
 ("Safe and held", "safe|held|judg", "a kind space, free of judgement", "a warm, safe and thoughtful environment"),
]
def themes_html(limit=None):
    n = len(REVIEWS)
    rows = []
    for t, pat, line, q in THEMES:
        c = sum(1 for r in REVIEWS if re.search(pat, r['text'], re.I))
        rows.append((c, t, line, q))
    rows.sort(reverse=True)
    rows = rows[:limit] if limit else rows
    tiles = ''.join(f'<div class="th"><b>{c}</b><span class="th-t">{html.escape(t)}</span><span class="th-l">reviews mention {html.escape(line)}</span><span class="th-q">“{html.escape(q)}”</span></div>' for c, t, line, q in rows)
    return f'<div class="themes">{tiles}</div><p class="small muted" style="margin-top:10px">From {n} guest reviews on Google, BookRetreats and WeTravel.</p>'

BR_SCORES = [('Teachers', 4.91), ('Location', 4.91), ('Value', 4.89), ('Accuracy', 4.89), ('Food', 4.88), ('Communication', 4.85), ('Accommodation', 4.71)]
def scores_html():
    return '<div class="scores">' + ''.join(f'<div class="score"><span>{k}</span><span class="bar"><i style="width:{(v/5)*100:.1f}%"></i></span><b>{v:.2f}</b></div>' for k, v in BR_SCORES) + '</div>'

RATINGS = '<div class="ratings"><span><b>★ 5.0</b> Google</span><span><b>★ 4.85</b> 85 BookRetreats reviews</span><span><b>★ 4.9</b> 167 WeTravel reviews</span></div>'

def build_retreats():
    top = [r for r in REVIEWS if r['cat'] == 'vipassana' and len(r['text']) > 160][:6]
    radio = ''.join(f'<label class="pick"><input type="radio" name="d" {"checked" if i == 0 else ""}><span><b>{lbl}</b> 2027</span></label>' for i, (s, e, lbl) in enumerate(DATES))
    body = f'''<section class="page-hero">{img("marquee-dawn", ALT["marquee-dawn"], eager=True)}<div class="wrap"><p class="kicker" style="text-shadow:0 1px 14px rgba(30,15,0,.6)">Insight Vipassana</p><h1>7-Day Silent Meditation Retreat in Nature, UK</h1>
<p>Hardwick Estate on the River Thames, Oxfordshire · 40 minutes from London · Five full days of noble silence · Teaching offered for dāna</p>{RATINGS}</div></section>
<nav class="secnav scroll" aria-label="On this page"><div class="wrap"><a href="#overview">Overview</a><a href="#included">What's included</a><a href="#program">Program</a><a href="#tradition">Tradition</a><a href="#food">Food</a><a href="#care">Sauna & therapies</a><a href="#stay">Accommodation</a><a href="#teachers">Teachers</a><a href="#reviews">Reviews</a><a href="#location">Location</a><a href="#faq">FAQ</a></div></nav>
<div class="wrap listing"><div class="main">

<section id="overview" class="sec"><h2>A week to rest, see clearly and find real peace of mind</h2>
<p class="lede">An ancient method, simple in principle and profound in practice. For one week you live in silence by the Thames, your phone switched off, your meals cooked for you, your tired body cared for. All that is left to do is the one thing we rarely make time for: to sit, to walk, and to see the mind clearly.</p>
<div class="hl"><div><b>Five days of silence</b><span>The rare peace of total quiet, with personal teacher interviews.</span></div><div><b>Authentic method</b><span>The noting practice that monks follow in the monasteries of Burma and Thailand.</span></div><div><b>Yoga every morning</b><span>Prepares the body so you can sit with less pain.</span></div><div><b>Wild nature</b><span>Meadow, ancient oaks, river swimming and a riverside sauna.</span></div><div><b>Ayurvedic food</b><span>Organic, plant-based, much of it grown on the estate.</span></div><div><b>Offered for dāna</b><span>£149 covers food and camping; give what you wish for the teaching.</span></div></div>
<h3>Who this retreat is for</h3><ul class="ticks"><li><b>If your mind never switches off:</b> burnout, stress, worry, or a full head you can't put down.</li><li><b>If you're at a turning point:</b> a big birthday, a loss, a decision, a new chapter.</li><li><b>If you need a break from screens:</b> five days with your phone handed in.</li><li><b>Complete beginners:</b> a clean slate is an advantage. You learn the authentic method step by step, with daily guidance and personal interviews. Experienced meditators are welcome too.</li><li>People who've done a Goenka 10-day course and want to try the noting method, with a live teacher.</li><li>Adults 18+. If you have a mental health condition, please tell us when you book.</li></ul>
<h3>What you may take home</h3><ul class="ticks"><li>A calmer, clearer mind and better concentration</li><li>Less reactivity to stress, worry and difficult emotions</li><li>The skill of stepping back from thoughts instead of drowning in them</li><li>A daily practice you can keep at home</li><li>A deep rest for the nervous system, and a full digital detox</li></ul></section>
<section class="sec"><h2>The land</h2><p>Hardwick is a quiet estate of hay meadows, ancient oaks and woodland on a bend of the Thames. Swallows skim the meadow at dusk, mist lifts off the river at dawn, and on a clear night the moon lays a path across the water. You will hear more birdsong than traffic.</p>
<div class="mosaic">{img("fb-hardwick-meadow", ALT["fb-hardwick-meadow"], sizes="(max-width:820px) 50vw, 360px")}{img("fb-autumn-reflections", ALT["fb-autumn-reflections"], sizes="(max-width:820px) 50vw, 360px")}{img("fb-buttercup-oak", ALT["fb-buttercup-oak"], sizes="(max-width:820px) 50vw, 360px")}{img("fb-moon-river", ALT["fb-moon-river"], sizes="(max-width:820px) 50vw, 360px")}{img("fb-marquee-sunset", ALT["fb-marquee-sunset"], sizes="(max-width:820px) 50vw, 360px")}{img("fb-river-twilight", ALT["fb-river-twilight"], sizes="(max-width:820px) 50vw, 360px")}</div></section>

<section id="included" class="sec"><h2>What's included</h2><div class="grid two" style="align-items:start"><ul class="ticks">
<li>6 nights on the riverside campsite: pitch your own tent, or add a rental tent or bell tent at checkout</li><li>All sitting and walking meditations</li><li>Daily morning yoga</li><li>Dhamma talks and personal teacher interviews</li><li>Ayurvedic plant-based meals and teas</li><li>Riverside sauna every evening</li><li>Wild swimming in the Thames</li><li>Hot showers, toilets and parking</li><li>Support before and after the retreat</li></ul>
<div><h3 style="margin-top:0">Not included</h3><ul class="ticks muted"><li>Travel to Hardwick</li><li>Tent hire (add at checkout), bedding</li><li>Cutlery and crockery: bring your own</li><li>Yoga mat and sitting blanket (a few to borrow)</li><li>Massage and bodywork with our on-site therapists (bring cash)</li></ul><p class="small"><a href="/articles/what-to-bring-silent-retreat.html">Full packing list →</a></p></div></div></section>

<section id="program" class="sec"><h2>Program</h2>
<ol class="days"><li><b>Day 1</b> Arrive from the afternoon, settle into your tent, orientation and first talk. Noble silence begins in the evening.</li><li><b>Days 2–6</b> Five days of silent practice: sitting and walking meditation, yoga, Dhamma talks, interviews. One new meditation object each day.</li><li><b>Day 7</b> Closing talk on taking the practice home, silence ends, sharing circle, sauna and departure.</li></ol>
<h3>A day on retreat</h3><p class="muted">A bell instead of a clock. The schedule replicates monastery life and is designed for continuity of practice.</p>{timetable_html()}</section>

<section id="tradition" class="sec"><div class="frieze slim" aria-hidden="true" style="margin:0 0 22px"></div><h2>Why the Mahasi tradition?</h2>
<p>The method we teach comes from Mahasi Sayadaw (1904–1982), the Burmese master who opened insight meditation to monks and lay people alike, and who helped edit the scriptures at the Sixth Buddhist Council. Today it is the most widely practised vipassana tradition in Burma and Thailand: the practice monks do themselves, and the one they study at the main Buddhist universities. It rests directly on the Buddha's own teaching on mindfulness, the Satipaṭṭhāna Sutta, and it comes with a clear map of how insight unfolds.</p>
<blockquote class="pull"><p>“If you want to learn the traditional meditation that unfailingly delivers, this is the one. It has been delivering for thousands of years.”</p><cite>Dmitry</cite></blockquote>
<p>In the UK most people know vipassana through the Goenka courses. Dmitry has practised the Mahasi method for years, with 21-day and month-long retreats in Thailand, and wanted to bring this potent insight tradition home to England, taught live by a teacher you can sit down and talk with. <a href="/articles/goenka-10-day-vs-7-day-insight-retreat.html">How it compares with a Goenka course →</a></p></section>

<section id="food" class="sec split">{img("fb-meal-laughter", ALT["fb-meal-laughter"], sizes="(max-width:820px) 100vw, 480px")}<div><h2>Food</h2><p>Fresh, organic, plant-based meals, cooked by Karen and her kitchen crew on the Ayurvedic principle of food as medicine. Much of the fruit and vegetables come from Tolhurst Organic, the stock-free farm on the estate, often picked the same morning. Expect warming dals and seasonal stews, bright salads, golden porridge at dawn and herbal teas through the day: sattvic food that supports your meditation and leaves you nourished, light and steady.</p><p>Following the tradition, breakfast and lunch are the main meals, and the evening brings a warming drink rather than a full supper, which keeps the mind clear for the evening sit.</p><p class="muted">Tell us about allergies and intolerances when you book.</p></div></section>

<section id="care" class="sec split">{img("fb-sauna-sign", ALT["fb-sauna-sign"], sizes="(max-width:820px) 100vw, 480px").replace("<img ", "<img style=\"aspect-ratio:4/5;object-fit:cover;object-position:62% 50%\" ")}<div><h2>Sauna, river and caring hands</h2>
<p>Long days of sitting ask a lot of the body, so we built in softness. Our hand-built wood-fired sauna stands close to the river: warm your bones, then step down for a cool dip in the Thames, or simply sit outside wrapped in a towel and listen to the water.</p>
<p>Our trusted therapists stay on site through the retreat, and treatments are held in silence:</p>
<ul class="ticks"><li><b>Lomi lomi and deep tissue massage</b> with Greta, long flowing strokes that ease the back and shoulders</li><li><b>Thai yoga massage</b> with Bara, gentle stretching and pressure along the energy lines</li><li><b>Kinesiology</b> with Lara, gentle muscle testing to find where the body is holding on, and help it let go</li><li><b>Pravilo</b> with Tibi, suspension stretching that decompresses a stiff spine</li></ul>
<p class="muted small">About £35 for 30 minutes or £70 for an hour, booked when you arrive and paid to the therapist. Bring cash, as your phone will be switched off.</p></div></section>
<div class="mosaic three">{img("fb-after-sauna", ALT["fb-after-sauna"], sizes="(max-width:820px) 100vw, 320px")}{img("fb-sauna-window", ALT["fb-sauna-window"], sizes="(max-width:820px) 100vw, 320px")}{img("fb-river-dip", ALT["fb-river-dip"], sizes="(max-width:820px) 100vw, 320px")}</div>

<section id="stay" class="sec"><h2>Accommodation</h2><p>You stay in our secluded riverside campsite, with hot showers, composting toilets and fresh running water, a short walk from the meditation marquee. Tents are single occupancy, so everyone has their own space for silence. Nights by the river can be cool even in summer, so bring a hot water bottle and more warm socks than you think you need.</p>
<div class="pk"><div><b>Your own tent, campervan or caravan</b><span>Included in the £149</span></div><div><b>Private pre-erected tent</b><span>Small or medium, add at checkout</span></div><div><b>Canvas bell tent · Essential comfort</b><span>Add at checkout</span></div><div><b>Deluxe glamping bell tent</b><span>With a framed bed, add at checkout</span></div></div>
<div class="mosaic three">{img("fb-belltent-riverside", ALT["fb-belltent-riverside"], sizes="(max-width:820px) 100vw, 320px")}{img("fb-belltents-valley", ALT["fb-belltents-valley"], sizes="(max-width:820px) 100vw, 320px")}{img("fb-hanging-chair", ALT["fb-hanging-chair"], sizes="(max-width:820px) 100vw, 320px")}</div>
<p class="small muted">No dogs, please. The retreat is free from alcohol, drugs and intoxicants.</p></section>

<section id="teachers" class="sec"><h2>Your teachers</h2><div class="team">
<div>{img("dmitry-teaching", ALT["dmitry-teaching"], sizes="200px")}<b>Dmitry Glazkov</b><span>Insight Vipassana teacher, yoga and Ayurveda. Sits a month-long retreat every year and teaches at Indriya in Thailand. <a href="/teacher/">More</a></span></div>
<div>{img("karen-chef", ALT["karen-chef"], sizes="200px").replace("<img ", "<img style=\"object-position:62% 20%\" ")}<b>Karen Buckland</b><span>Co-founder of Sadhama and plant-based chef with 15+ years of experience, cooking Ayurvedically.</span></div>
<div>{img("morning-stretch", ALT["morning-stretch"], sizes="200px")}<b>Bara Cechova</b><span>Leads the morning meditative yoga and bodywork.</span></div></div></section>

{video_reviews_html(items=[v for v in VIDEO_REVIEWS if v["cat"]=="vipassana"], heading="Guests on film", cls="sec")}
<section id="reviews" class="sec"><h2>What guests say</h2><div class="rv-top"><div class="big"><b>4.85</b><span>{stars(5)}</span><span class="muted small">85 reviews on BookRetreats</span></div>{scores_html()}</div>
<div class="rv-grid">{"".join(review_card(r) for r in top)}</div><p><a class="btn ghost" href="/testimonials/">Read all {len(REVIEWS)} reviews</a></p></section>

<section id="location" class="sec"><h2>Location and travel</h2><p>Hardwick Estate, Whitchurch-on-Thames, RG8 7RD: a community-run rural estate in the Chilterns, with ancient oaks, wildflower meadows and a clean stretch of the upper Thames. Easy to reach, yet deeply held in wild nature.</p>
<ul class="ticks"><li><b>Train:</b> about 40 minutes from London Paddington to Reading or Pangbourne, then a short taxi</li><li><b>Car:</b> 20 minutes from Junction 12 of the M4, parking on site</li><li><b>Air:</b> London Heathrow is about an hour by car</li></ul></section>

<section id="faq" class="sec"><h2>FAQ</h2>{faq_html(FAQ + RETREAT_FAQ)}<p class="small muted" style="margin-top:14px">Still comparing? Read our teacher's guide to <a href="articles/silent-retreat-uk-guide">silent retreats in the UK</a>.</p></section>
</div>

<aside class="bookbox" aria-label="Book this retreat"><div class="bb-in"><span class="muted small">7 days / 6 nights</span><div class="price">£149 <small>+ dāna</small></div><span class="small muted">Organisational fee · deposit £75</span>
<fieldset><legend class="small">Choose your dates</legend>{radio}</fieldset>{book_btn("Book now")}
<ul class="small bb-list"><li>Secure your place with a £75 deposit</li><li>Balance due about a month before</li><li>Tents and bell tents can be added at checkout</li><li>Reduced-cost seva places on application</li></ul><p class="small muted" style="margin:0">Questions? info@sadhama.com</p></div></aside>
</div>

<section class="band mist"><div class="wrap"><h2>More silent retreats with Dmitry</h2><div class="grid two" style="align-items:start">
<div class="date-card"><span class="yr">Thailand · 7 days</span><span class="when">25–31 January 2027</span><p style="margin:0"><b>Insight Vipassana Silent Retreat, Koh Phangan.</b> The same Insight Vipassana practice, at the Indriya Retreat Centre by the sea on Koh Phangan, Thailand. From $350 (deposit $100).</p>{book_btn("Book Thailand", uuid=WT["thai"])}</div>
<div class="date-card"><span class="yr">Hardwick · 4 days of gentle silence</span><span class="when">27–30 August 2027</span><p style="margin:0"><b>Practice of Peace.</b> Gentle meditation, yoga, forest bathing, sauna and plenty of time for yourself over the August bank holiday. A soft first step towards a 7 or 10-day vipassana.</p>{book_btn("Book Practice of Peace", uuid=WT["peace"])}</div>
</div>{SADHAMA_MORE}</div></section>'''
    thai = event_ld('2027-01-25', '2027-01-31', 'Thailand January')
    thai.update(name='7-Day Insight Vipassana Silent Meditation Retreat, Koh Phangan, Thailand (January 2027)', image=[f'{DOMAIN}/img/dmitry-portrait.jpg'],
                description='Seven days of silent Insight Vipassana meditation with Dmitry Glazkov at the Indriya Retreat Centre by the sea on Koh Phangan, Thailand.', location={"@type": "Place", "name": "Indriya Retreat Centre", "address": {"@type": "PostalAddress", "streetAddress": "66/9 Moo 5", "addressLocality": "Koh Phangan", "addressRegion": "Surat Thani", "postalCode": "84280", "addressCountry": "TH"}},
                offers={"@type": "Offer", "price": "350", "priceCurrency": "USD", "url": "https://www.wetravel.com/trips/thailand-vipassana-silent-meditation-retreat-in-koh-phangan-sadhama-rewild-retreats-7915926147", "availability": "https://schema.org/InStock", "validFrom": "2026-11-27"})
    peace = event_ld('2027-08-27', '2027-08-30', 'August')
    peace.update(name='Practice of Peace: 4-Day Gentle Silent Retreat (August 2027)', description='Four days of gentle silence at Hardwick Estate: simple meditation, yoga, forest bathing, riverside sauna and Ayurvedic food.')
    peace['offers'] = {"@type": "Offer", "price": "325", "priceCurrency": "GBP", "url": "https://www.wetravel.com/trips/practice-of-peace-gentle-silence-creative-rest-2027-sadhama-rewild-retreats-6139477701", "availability": "https://schema.org/InStock", "validFrom": "2026-11-27"}
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ + RETREAT_FAQ]}
    ld = [faq_ld] + [event_ld(*d) for d in DATES] + [thai, peace]
    page('retreats.html', '7-Day Silent Retreat UK 2027: Vipassana Meditation Dates', '7-day silent vipassana retreats at Hardwick Estate, Oxfordshire: 31st May, 26th July, 30th August 2027. £149 fee, teaching for dāna. 250+ reviews averaging 4.9.', body, 'retreats.html', 'marquee-dawn', ld)

RETREAT_FAQ = [
 ('Is this a silent retreat or a meditation retreat?', 'Both. It is a silent meditation retreat in the Insight Vipassana tradition: seven days of sitting and walking meditation in noble silence, with Dhamma talks, teacher interviews and gentle morning yoga. If you are searching for a silent retreat in the UK that teaches you a real method, rather than simply being quiet, this is it.'),
 ('Do I need to have meditated before?', 'No. Many guests come to their first silent retreat with no experience at all. The noting technique is taught step by step from the first evening, and you can ask the teacher anything in your interviews.'),
 ('Can I use my phone?', 'Phones are switched off and put away for the whole retreat. Give your family the retreat contact details for emergencies. Most people find this the greatest gift of the week.'),
 ('Can I share a tent with my partner or a friend?', 'No. On this retreat tents are single occupancy, so each person has their own space for silence and practice.'),
 ('What if I arrive late or need to leave early?', 'Please plan to stay for the whole retreat: the technique is taught step by step and the schedule is designed for continuity. If something unavoidable comes up, tell us before you book.'),
 ('Is a silent retreat suitable if I have mental health difficulties?', 'Often yes, but not always. If you have a mental health condition, or are going through a crisis, please tell us when you book so we can talk it through first.'),
 ('How much should I give as dāna?', 'Whatever you feel moved to give, based on what the week gave you and what you can afford. There is no fixed amount and nobody checks.'),
]

def build_testimonials():
    n = {k: sum(1 for r in REVIEWS if k in ('all', r['cat'])) for k in ('all', 'vipassana', 'peace', 'meditation')}
    cats = [('all', 'All'), ('vipassana', 'Insight Vipassana'), ('peace', 'Practice of Peace'), ('meditation', 'Other retreats')]
    chip = lambda a, k, t, on: f'<button type="button" class="chip{" on" if on else ""}" aria-pressed="{"true" if on else "false"}" data-{a}="{k}">{t}</button>'
    chips = ''.join(chip('f', k, f'{t} <small>{n[k]}</small>', k == 'all') for k, t in cats)
    topics = chip('t', '', 'Anything', True) + ''.join(chip('t', k, t, False) for k, t, _ in TOPICS)
    body = f'''<section class="page-hero under">{img("fb-group-marquee", ALT["fb-group-marquee"], eager=True)}<div class="wrap"><h1>Reviews from our silent retreats</h1><p>What it is like to sit here, told by the people who did.</p>{RATINGS}</div></section>
{video_reviews_html(heading="Guests on film", lede="Press play and hear it in their own voices.")}
<section class="band mist"><div class="wrap"><h2>A week in their words</h2><p class="lede">From the nerves before the first bell to the first days back at home.</p>{stories_html()}</div></section>
<section class="band"><div class="wrap"><h2>What guests mention most</h2><p class="lede" style="margin-bottom:34px">Karen’s cooking comes up more than anything else.</p>{themes_html()}<div class="rv-top"><div class="big"><b>4.85</b><span>{stars(5)}</span><span class="muted small">BookRetreats, Insight Vipassana UK</span></div>{scores_html()}</div></div></section>
<section class="band mist" id="all"><div class="wrap"><h2>Find a review that sounds like you</h2><p class="lede">{len(REVIEWS)} written reviews. Choose a retreat, or what you would most like to know about.</p>
<div class="chips" role="group" aria-label="Which retreat">{chips}</div><div class="chips soft" role="group" aria-label="What it is about">{topics}</div><p class="small muted" id="rvn" aria-live="polite"></p>
<div class="rv-grid" id="rvs">{"".join(review_card(r, False) for r in REVIEWS)}</div><p class="rv-more"><button type="button" class="btn ghost" id="rvm" hidden>Show more reviews</button></p>
<p class="muted small" style="margin-top:21px">Reviews rated 4 or 5 stars on Google, BookRetreats and WeTravel, in the guests’ own spelling, with first name and initial.</p></div></section>
<section class="band"><div class="wrap cta-box" style="margin:0 auto;max-width:1100px"><p>Ready to experience it yourself? Seven days by the Thames, 2027.</p>{book_btn()}</div></section>'''
    page('testimonials.html', 'Vipassana Retreat Reviews & Testimonials | Vipassana Retreat UK', f'Watch and read guest stories from our silent Insight Vipassana retreats in Oxfordshire: over 250 reviews, averaging 4.9 on Google, BookRetreats and WeTravel.', body, 'testimonials.html', 'group-panorama', scripts=RV_JS)
RV_JS = """<script>{const g=document.getElementById('rvs'),all=[...g.children],more=document.getElementById('rvm'),num=document.getElementById('rvn');let f='all',t='',max=9;
const trim=()=>all.forEach(r=>{if(r.hidden||r.dataset.ok)return;r.dataset.ok=1;const x=r.querySelector('.rv-text');r.classList.add('clamp');if(x.scrollHeight<=x.clientHeight+4){r.classList.remove('clamp');return}
const b=document.createElement('button');b.type='button';b.className='rv-b';b.textContent='Read more';b.setAttribute('aria-expanded','false');b.onclick=()=>{const c=r.classList.toggle('clamp');b.textContent=c?'Read more':'Show less';b.setAttribute('aria-expanded',String(!c))};x.after(b)});
const draw=()=>{const m=all.filter(r=>(f==='all'||r.dataset.cat===f)&&(!t||r.dataset.t.split(' ').includes(t)));all.forEach(r=>r.hidden=true);m.slice(0,max).forEach(r=>r.hidden=false);more.hidden=m.length<=max;num.textContent=m.length?'Showing '+Math.min(max,m.length)+' of '+m.length:'No reviews match both choices yet. Try “All”.';trim()};
document.querySelectorAll('#all .chip').forEach(c=>c.onclick=()=>{[...c.parentElement.children].forEach(x=>{x.classList.toggle('on',x===c);x.setAttribute('aria-pressed',String(x===c))});if('f' in c.dataset)f=c.dataset.f;else t=c.dataset.t;max=9;draw()});
more.onclick=()=>{const k=max;max+=9;draw();const n=all.filter(r=>!r.hidden)[k];if(n){n.tabIndex=-1;n.focus({preventScroll:true})}};draw()}</script>"""

GALLERY = []  # filled at build time from img/gallery-*.jpg plus the core photos
def drop_repeats(names):
    """The same photo saved under two names (or in two sizes) shows once: compares a small fingerprint of each picture."""
    try: from PIL import Image
    except ImportError: sys.exit('The gallery check needs Pillow: pip install pillow')
    kept = []
    for n in names:
        px = Image.open(OUT / 'img' / f'{n}.jpg').convert('L').resize((17, 16)).tobytes()
        fp = [px[y * 17 + x] > px[y * 17 + x + 1] for y in range(16) for x in range(16)]
        twin = next((k for k, f in kept if sum(a != b for a, b in zip(f, fp)) < 40), None)
        if twin: print(f'gallery: {n} left out, same picture as {twin}')
        else: kept.append((n, fp))
    return [n for n, _ in kept]
def build_gallery():
    names = sorted(p.stem for p in (OUT / 'img').glob('*.jpg') if not p.stem.endswith('-sm'))
    # near-identical to group-hills; tree photo is for the teacher page only; the rest are second shots of a moment already in the gallery
    skip = {'group-meadow', 'dmitry-in-tree', 'marquee-dawn', 'circle-meadow', 'fb-teaching'}
    pics = list(dict.fromkeys([n for n in names if n.startswith('fb-')] + [n for n in ALT if n in names]))
    pics = drop_repeats([n for n in pics if n not in skip])
    tl = [f'<a class="tile" href="img/{n}.jpg">{img(n, ALT.get(n, "Insight Vipassana retreat at Hardwick Estate"), sizes="(max-width:600px) 50vw, 300px")}</a>' for n in pics]
    THERAPY = [('therapy-shoulders', 'A therapist gently releasing a guest\'s shoulders on a blanket in the meadow at Hardwick, a Buddha statue beside them'),
               ('therapy-head', 'A calm head massage in the treatment tent at Hardwick, the guest resting with eyes closed')]
    for k, (n, alt) in enumerate(THERAPY):
        tl.insert(3 + k * 5, f'<a class="tile" href="img/{n}.jpg">{img(n, alt, sizes="(max-width:600px) 50vw, 300px")}</a>')
    tiles = ''.join(t.replace('<a class="tile" ', f'<a class="tile" data-i="{i}" ', 1) for i, t in enumerate(tl))
    body = f'''<section class="page-hero">{img("oak-marquee-dawn", ALT["oak-marquee-dawn"], eager=True)}<div class="wrap"><h1>Gallery</h1><p>Dawn mist, the old oaks, the river and the sauna, the marquee in the meadow, and the people who sat with us.</p></div></section>
<section class="band"><div class="wrap"><div class="gal" id="gal">{tiles}</div></div></section>
<div class="lb" id="lb" hidden><button type="button" class="lb-x" aria-label="Close">×</button><button type="button" class="lb-p" aria-label="Previous photo">‹</button><img alt=""><button type="button" class="lb-n" aria-label="Next photo">›</button></div>
<section class="band mist"><div class="wrap cta-box" style="margin:0 auto;max-width:1100px"><p>Come and sit in the meadow with us in 2027.</p>{book_btn()}</div></section>'''
    js = """<script>{const lb=document.getElementById('lb'),im=lb.querySelector('img'),t=[...document.querySelectorAll('#gal .tile')];let i=0;
const show=k=>{i=(k+t.length)%t.length;im.src=t[i].getAttribute('href');im.alt=t[i].querySelector('img').alt;lb.hidden=false;};
t.forEach((a,k)=>a.addEventListener('click',e=>{e.preventDefault();show(k);}));
lb.querySelector('.lb-x').onclick=()=>lb.hidden=true;lb.querySelector('.lb-p').onclick=()=>show(i-1);lb.querySelector('.lb-n').onclick=()=>show(i+1);
lb.addEventListener('click',e=>{if(e.target===lb)lb.hidden=true;});document.addEventListener('keydown',e=>{if(lb.hidden)return;if(e.key==='Escape')lb.hidden=true;if(e.key==='ArrowLeft')show(i-1);if(e.key==='ArrowRight')show(i+1);});}</script>"""
    page('gallery.html', 'Photo Gallery: Silent Vipassana Retreat on the Thames | Vipassana Retreat UK', 'Photos from our silent Insight Vipassana retreats at Hardwick Estate, Oxfordshire: meditation in the meadow, the old oak, the river and the retreat community.', body, 'gallery.html', 'oak-marquee-dawn', scripts=js)


# ---------- teacher ----------
def build_teacher():
    body = f'''<section class="page-hero stack">{img("circle-dmitry-hero", ALT["circle-dmitry-hero"], eager=True).replace("<img ", "<img style=\"object-position:50% 24%\" ")}<div class="wrap"><h1>Dmitry Glazkov, vipassana teacher</h1><p>“I don't offer my personal experience; I give tools so that your unique personality can see its own inner wisdom.”</p></div></section>
<section class="band"><div class="wrap split"><div class="prose" style="font-size:19px">
<p>Dmitry teaches Insight Vipassana in the tradition of Mahasi Sayadaw, alongside yoga and Ayurveda. He has practised for more than sixteen years and taught for over eleven, and every year he sits a month-long or 21-day intensive retreat himself.</p>
<p>For several years he taught yoga on the vipassana retreats of Anthony Markwell, a former Buddhist monk and the founder of the Indriya Retreat Centre on Koh Phangan, Thailand, and he now leads his own retreats there. In England he founded <a href="https://sadhama.com" rel="noopener">Sadhama</a> with his wife, Karen Buckland, on the community-led Hardwick Estate in South Oxfordshire. Together they have run more than 35 retreats for over 1,700 participants.</p>
<p>Born in the Tian Shan mountains on the Kazakhstan–China border, Dmitry studied in Russia and Prague, walked 2,000 km to Santiago, and trained in Kundalini and Hatha yoga and in Ayurveda before giving his life to the Dhamma. For five years he taught yoga and meditation to people experiencing homelessness with Crisis Skylight.</p>
<p>Guests describe his teaching as humour and wisdom together: clear, grounded, compassionate, and lived. He loves the original suttas. As he says, “If you don't study the diamond itself, how are you going to know what diamond is?”</p>
<p>In the Dhamma, he says, he is more of a friend than a guru: someone a few steps ahead, helping you with yours.</p></div>
{img("dmitry-portrait-lamp", ALT["dmitry-portrait"], sizes="(max-width:820px) 100vw, 560px").replace("<img ", "<img style=\"aspect-ratio:2156/1725;object-fit:contain;height:auto\" ")}</div></section>
<section class="band path"><div class="wrap split"><div class="prose" style="font-size:19px"><h2>The path to the Dhamma</h2><p>As a teenager in Siberia, Dmitry read philosophy and wrote poetry. Even then he sensed that the answer to human struggle must be very close, “as close as your nose”: the breath.</p><p>That intuition led him to study the breath across traditions, Taoist, yogic, Christian and Gnostic, then to train properly in Kundalini and Hatha yoga and prāṇāyāma. On the ghats of Varanasi, watching a storm on the far bank of the Ganga while his own side lay perfectly still, something turned within him.</p><blockquote class="pull">“What I have received is much more than I gave.”<cite> Dmitry</cite></blockquote><p>Two ten-day silent retreats drew him from fiery Kundalini practice to the cool clarity of vipassana. Since then he has sat at least one 21-day or month-long retreat every year, many with Anthony Markwell at Indriya in Thailand, and his deepest insight came on one of them.</p><p>He stepped away from business to give his life to the Dhamma, and in 2019 founded Sadhama with Karen, beginning with three days of meditation inside a hollow oak at Hardwick.</p><p><a class="btn ghost" href="https://sadhama.com/dmitry/" rel="noopener">Read Dmitry's full journey on sadhama.com</a></p></div>
{img("dmitry-in-tree", ALT["dmitry-in-tree"], sizes="(max-width:820px) 100vw, 480px").replace("<img ", "<img style=\"aspect-ratio:2400/1572;object-fit:contain;height:auto;align-self:center\" ")}</div></section>
<section class="band mist"><div class="wrap split">{img("karen-chef", ALT["karen-chef"], sizes="(max-width:820px) 100vw, 600px")}<div><h2>Karen Buckland</h2>
<p class="lede">Co-founder of Sadhama and the heart of the kitchen.</p><p>Karen is a plant-based chef with more than fifteen years of experience in vegan fine dining and festival catering. She cooks according to Ayurvedic principles, food as medicine, using organic produce grown on the estate. Guests regularly call the food "another level".</p></div></div></section>
<section class="band"><div class="wrap cta-box" style="max-width:1100px;margin:0 auto"><p>Sit with Dmitry by the Thames in 2027.</p>{book_btn()}</div></section>'''
    ld = [{"@context": "https://schema.org", "@type": "Person", "name": "Dmitry Glazkov", "jobTitle": "Vipassana meditation teacher", "worksFor": ORG, "url": DOMAIN + "/teacher.html", "image": DOMAIN + "/img/dmitry-portrait.jpg"}]
    page('teacher.html', 'Dmitry Glazkov, Vipassana Teacher | Vipassana Retreat UK', 'Meet Dmitry Glazkov, Insight Vipassana teacher, who leads silent retreats at Hardwick Estate, Oxfordshire, and in Thailand.', body, 'teacher.html', 'dmitry-portrait', ld)

# ---------- the shop: every course and single yoga class from the app (src/shop.js, also embedded on sadhama.com) ----------
SHOP_FAQ = [
    ('Where do I watch the lessons after I buy?', 'In the Sadhama app, which opens straight after payment. It works in any browser on your phone, tablet or computer, and you can add it to your home screen. Nothing to download from an app store.'),
    ('Can I use it on more than one device?', 'Yes. Sign in to the app with your email and your courses follow you to every device. If you ever lose access, "Already bought it?" in the app sends your key to the email you paid with.'),
    ('Can I use the courses offline?', 'Yes. In the app, tap "Download for offline" on a course and its talks, readings and pictures stay on your phone, to use on retreat, on a flight or anywhere without signal. Videos on YouTube still need a connection; videos hosted in the app can be saved too.'),
    ('How long do I keep it?', 'For life. One payment, no subscription. Each course and class is yours to practise as often as you like.'),
    ('What if it is not right for me?', 'Write to info@sadhama.com within 14 days of buying and we will refund you in full, as long as you have opened no more than a quarter of the paid lessons. For a single class: as long as you haven\'t started it yet.'),
    ('Should I buy single classes or the pass?', 'Buy a single class to try one practice. The all-classes pass gives you every yoga class, including each new one as it arrives, and pays for itself after about fifteen classes.'),
    ('I bought a course on Gurucan. How do I move it?', 'Write to info@sadhama.com with the email you used and we will open the same course for you in the app, at no cost.'),
]
def build_shop():
    body = f'''<section class="page-hero under whole"><div class="ph-frame">{img("stupa-pose", ALT["stupa-pose"], eager=True)}<div class="wrap ph-over"><h1>Online courses and yoga classes</h1><p>Meditation, yoga, breath and Ayurveda with Dmitry and Karen, to practise at home in the Sadhama app. Start with the free lessons.</p></div></div></section>
<section class="band"><div class="wrap"><div data-sadhama-shop></div></div></section>
<section class="band mist"><div class="wrap" style="max-width:820px"><h2>Questions</h2>{faq_html(SHOP_FAQ)}</div></section>
<section class="band"><div class="wrap cta-box" style="max-width:1100px;margin:0 auto"><p>Practise with Dmitry in person, on a silent retreat by the Thames.</p>{book_btn('See retreat dates')}</div></section>'''
    ld = [{"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in SHOP_FAQ]}]
    page('courses.html', 'Online Meditation, Yoga & Ayurveda Courses | Sadhama', 'Online vipassana, yoga, breath and Ayurveda courses and yoga classes with Dmitry Glazkov and Karen Buckland. Free first lessons, lifetime access, 14-day refund.',
         body, 'courses.html', 'stupa-pose', ld, scripts='<script src="assets/shop.js?v=6" defer></script>')

# ---------- ask ananda ----------
def build_ananda():
    data = [{k: e[k] for k in ('id', 'q', 'k', 'a', 'refs')} for e in QA]
    for d in data: d['refs'] = [[l, rel(h, 0)] for l, h in d['refs']]
    (OUT / 'assets' / 'ananda-data.json').write_text(json.dumps(data, ensure_ascii=False))
    starters = ['I keep falling asleep when I meditate. What can I do?', 'How do I deal with knee or back pain while sitting?', 'My mind keeps wandering. Am I doing it wrong?', 'What does "note, know, let go" mean?', 'Can a beginner come on a silent retreat?', 'How do I keep practising after the retreat?']
    chips = ''.join(f'<button type="button" class="chip" data-q="{html.escape(s)}">{html.escape(s)}</button>' for s in starters)
    body = f'''<section class="band" style="padding-top:clamp(28px,4vw,48px)"><div class="wrap ananda">
<div class="ananda-head"><span class="ah-knot" title="Endless knot, turning right: wisdom and compassion interwoven">{KNOT_R}</span><div><h1>Ask Ananda</h1><p class="lede">A Dhamma assistant that answers from Dmitry's retreat talks, in his words. Ask about the practice, the teaching or the retreat.</p></div></div>
<div data-tip="ask"></div><div class="chat" id="chat" aria-live="polite"><div class="msg bot"><div class="who">Ananda</div><div class="bubble"><p>Welcome. Arrive for a moment. Hearing is occurring… Good.</p><p>What would you like to ask about the practice?</p></div></div></div>
<form class="ask" id="ask" autocomplete="off"><label for="q" class="sr">Your question</label><input id="q" name="q" type="text" placeholder="Ask about meditation, the Dhamma or the retreat…" maxlength="300" required><button class="btn book" type="submit">Ask</button></form>
<div class="chips" id="chips">{chips}</div>
<p class="muted small">Ananda chooses the closest answer from a curated collection of Dmitry's teachings. It is not a live AI and can't discuss your personal situation in depth. For anything about your health, please speak to a professional. For the retreat, write to info@sadhama.com.</p>
{APP_PROMPT}
</div></section>'''
    head = '''<style>.ananda{max-width:820px}.chat{display:flex;flex-direction:column;gap:16px;margin:24px 0 18px;min-height:220px}
.msg .who{font:600 13px var(--sans);color:var(--soft);margin:0 0 4px 4px}.msg .bubble{background:var(--paper);border:1px solid var(--line);border-radius:18px 18px 18px 6px;padding:16px 18px;font-family:var(--serif);font-size:19px;line-height:1.55;max-width:100%}
.msg .bubble p:last-child{margin-bottom:0}.msg.me{align-self:flex-end;max-width:85%}.msg.me .bubble{background:var(--oak);color:light-dark(#fff,#0e1714);border:0;border-radius:18px 18px 6px 18px;font-family:var(--sans);font-size:16px}.msg.me .who{text-align:right}
.refs{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.refs a{font:600 14px var(--sans);background:var(--mist);border-radius:999px;padding:8px 14px;text-decoration:none;min-height:36px;display:inline-flex;align-items:center}
.ask{display:flex;gap:10px;position:sticky;bottom:12px;background:var(--bg);padding:8px 0}.ask input{flex:1;min-height:52px;border-radius:999px;border:1.5px solid var(--line);background:var(--paper);color:var(--ink);font:16px var(--sans);padding:0 20px}
.ask input:focus{border-color:var(--oak);outline:none;box-shadow:0 0 0 3px color-mix(in srgb,var(--oak) 25%,transparent)}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 18px}.chip{font:15px var(--sans);border:1px solid var(--line);background:var(--paper);color:var(--ink);border-radius:999px;padding:10px 14px;cursor:pointer;min-height:44px;text-align:left}.chip:hover{border-color:var(--oak);color:var(--oak)}
.also{margin-top:14px;font:14px var(--sans);color:var(--soft)}.also .chip{font-size:14px;padding:8px 12px;min-height:40px;margin:6px 6px 0 0}
.typing span{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--soft);margin-right:4px;animation:b 1s infinite}.typing span:nth-child(2){animation-delay:.15s}.typing span:nth-child(3){animation-delay:.3s}@keyframes b{50%{opacity:.25}}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
@media(max-width:600px){.msg .bubble{font-size:17px}}</style>'''
    body += '<section class="band"><div class="wrap" style="max-width:820px">' + feedback_html('Ask Ananda', ['Did Ananda answer your question?', 'What would you like Ananda to know about?']) + '</div></section>' + dana_html()
    page('ask-ananda.html', 'Ask Ananda: Vipassana & Dhamma Questions Answered | Vipassana Retreat UK', 'Ask Ananda, a Dhamma assistant answering meditation questions from vipassana teacher Dmitry Glazkov\'s retreat talks: sleepiness, pain, noting, emotions.', body, 'ask-ananda.html', 'riverside-talk', scripts='<script src="assets/ananda.js"></script>', extra_head=head)

# ---------- library ----------
def build_library():
    CARRY_JS = "<script>(function(){try{var l=JSON.parse(localStorage.getItem('rv-last'));if(!l||!l.slug)return;var e=function(i){return document.getElementById(i)};\ne('carry-go').href='read.html#'+encodeURIComponent(l.slug+'-'+l.chunk);e('carry-t').textContent=l.title||l.book;\nvar p=l.n?Math.round(100*(l.s||0)/l.n):null;e('carry-s').textContent=(l.title&&l.title!==l.book?l.book+' · ':'')+l.label+(p?' · '+p+'% through the chapter':'');e('carry').hidden=false}catch(x){}})()</script>"
    cat = json.loads((OUT / 'library' / 'catalog.json').read_text())
    for c in cat: c['epub'] = (OUT / 'downloads' / (c['slug'] + '.epub')).exists()
    # books recorded in George's voice (tools/build_library_audio.py; the manifest is rewritten here so it always matches the files)
    import build_library_audio; build_library_audio.manifest()
    recm = json.loads((OUT / 'assets' / 'library-audio.json').read_text())
    def recorded(c):
        toc = json.loads((OUT / 'library' / c['slug'] / 'index.json').read_text())['toc']
        return bool(toc) and all(t['id'] in recm.get(c['slug'], {}) for t in toc)
    (OUT / 'library' / 'catalog.json').write_text(json.dumps(cat, ensure_ascii=False, indent=1))
    def sizes(c):   # what saving the book offline takes: its text, and George's recordings where there are any
        t = sum(f.stat().st_size for f in (OUT / 'library' / c['slug']).glob('*.json'))
        a = sum((OUT / 'audio' / 'library' / c['slug'] / f"{k}-{v['h']}.mp3").stat().st_size for k, v in recm.get(c['slug'], {}).items() if (OUT / 'audio' / 'library' / c['slug'] / f"{k}-{v['h']}.mp3").exists())
        return max(1, round(t / 1e6)), round(a / 1e6)
    def card(c): return f'''<article class="card book"><div class="body"><span class="muted small">{c["en"]} · {c["suttas"]} {"chapters" if c.get("basket") == "mahayana" else "texts"}</span><h3>{c["title"]}</h3><p>{html.escape(c["blurb"])}</p>
<div class="book-actions"><a class="btn ghost" href="read.html#{c["slug"]}">Read online</a><a class="btn ghost" href="read.html#{c["slug"]}" data-listen="1">▶ Listen</a><button type="button" class="btn ghost" data-off="{c["slug"]}" data-tmb="{sizes(c)[0]}" data-amb="{sizes(c)[1]}" hidden>⤓ Save offline</button></div>
<div class="small off-note" data-offn="{c["slug"]}" hidden></div>
<p class="small rec-note" data-book="{c["slug"]}" data-ch="{c["chapters"]}"{"" if recorded(c) else " hidden"}>Listen: recorded in George's natural British voice, or choose another voice</p>
<p class="small" style="margin-top:6px">Download: {(chr(60)+'a href="downloads/'+c["slug"]+'.epub" download>EPUB</a> · ') if c.get("epub") else ""}<a href="downloads/{c["slug"]}.txt" download>Text</a> · <span class="muted">tr. {html.escape(c.get("tr", "Bhikkhu Sujato"))}</span></p></div></article>'''
    KN = {'khuddakapatha', 'dhammapada', 'udana', 'itivuttaka', 'sutta-nipata', 'theragatha', 'therigatha', 'jataka', 'cariyapitaka', 'milindapanha'}
    grp = lambda f: '<div class="grid">' + ''.join(card(c) for c in cat if f(c)) + '</div>'
    shelves = f'''<h2 id="sutta">Sutta Piṭaka · the Basket of Discourses</h2><p class="lede">The Buddha's teachings. The four great Nikāyas first, then the Khuddaka Nikāya, the "minor collection".</p>
{grp(lambda c: c.get("basket", "sutta") == "sutta" and c["slug"] not in KN)}
<h3 style="margin-top:34px">Khuddaka Nikāya · the Minor Collection</h3>{grp(lambda c: c["slug"] in KN)}
<h2 id="beyond" style="margin-top:55px">Beyond the Pāḷi Canon</h2><p class="lede">A treasured text from the Mahāyāna tradition, for those who want to read more widely.</p>
{grp(lambda c: c.get("basket") == "mahayana")}'''
    body = f'''<section class="page-hero">{img("lily-pond-mist", ALT["lily-pond-mist"], eager=True)}<div class="eyes-hero" aria-hidden="true"></div><div class="wrap"><h1>The Dhamma library</h1><p>The Buddha's discourses from the Pāḷi Canon, and the Lotus Sutra. Read online, download, or listen aloud.</p></div></section>
<section class="band lib-band"><div class="eyes-wm" aria-hidden="true"></div><div class="wrap"><div data-tip="library"></div><div id="carry" class="carry" hidden><span class="carry-k">Carry on where you left off</span><a class="carry-go" id="carry-go" href="read.html"><span class="carry-play" aria-hidden="true">▶</span><span><b id="carry-t"></b><span id="carry-s"></span></span></a></div>
{CARRY_JS}
<p class="lede" style="margin-bottom:28px">These are the original teachings from the Pāḷi Canon that Dmitry draws on in his Dhamma talks, in the clearest modern translations that their translators dedicated to the public domain: Bhikkhu Sujato for the discourses. Free for everyone, forever.</p>{APP_PROMPT}
<p class="small"><a href="#sutta">Sutta Piṭaka</a> · <a href="#beyond">Beyond the Pāḷi Canon</a></p>
{shelves}
<script>fetch('assets/library-audio.json',{{cache:'no-cache'}}).then(function(r){{return r.json()}}).then(function(m){{document.querySelectorAll('.rec-note[hidden]').forEach(function(e){{if(Object.keys(m[e.dataset.book]||{{}}).length>=+e.dataset.ch)e.hidden=false}})}}).catch(function(){{}})</script>
<p class="muted small" style="margin-top:24px">Pāḷi Canon translations by Bhikkhu Sujato and John Kelly (Milindapañha), from <a href="https://suttacentral.net" rel="noopener">SuttaCentral</a>, CC0 public domain. Lotus Sutra translated by H. Kern (1884), public domain. "Listen" plays George's recording where a book has been recorded (it starts at once and jumps to any paragraph), or reads aloud in natural voices that run in your browser; both keep going with your phone locked. Your place is remembered. Want to sit, not read? Try the <a href="timer.html">meditation timer</a>.</p></div></section>'''
    head = '<style>.rec-note{margin:8px 0 0;color:var(--soft)}.book-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.book-actions .btn{min-height:44px;padding:0 16px;font-size:15px}.off-note p{margin:8px 0 0}.off-note .btn{min-height:40px;padding:0 14px;font-size:14px;margin:4px 4px 0 0}.carry{margin:0 0 34px}.carry-k{display:block;font:600 12px var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--soft);margin-bottom:8px}.carry-go{display:flex;align-items:center;gap:16px;padding:16px 21px;border-radius:16px;background:var(--paper);border:1.5px solid var(--oak);text-decoration:none;color:var(--ink)}.carry-go:hover{box-shadow:0 4px 18px rgba(0,0,0,.08)}.carry-play{flex:none;width:52px;height:52px;border-radius:50%;background:var(--oak);color:light-dark(#fff,#0e1714);display:grid;place-items:center;font-size:20px;padding-left:3px}.carry-go b{display:block;font:600 21px/1.25 var(--serif)}.carry-go span span{display:block;font:14px var(--sans);color:var(--soft);margin-top:3px}html.in-app .carry{margin-top:-8px}.lib-band{position:relative;overflow:hidden}.lib-band>.wrap{position:relative;z-index:1}.eyes-wm{position:absolute;left:50%;top:14px;transform:translateX(-50%);width:min(1180px,96vw);aspect-ratio:3800/1880;background:url(assets/buddha-eyes.svg) center top/contain no-repeat;opacity:.12;pointer-events:none;z-index:0}.eyes-hero{position:absolute;z-index:1;left:50%;bottom:12px;transform:translateX(-50%);width:min(1100px,92vw);aspect-ratio:3800/1880;background:url(assets/buddha-eyes-white.svg) center bottom/contain no-repeat;opacity:.3;pointer-events:none}html:not(.in-app) .lib-band .eyes-wm{display:none}html.in-app .eyes-hero{display:none}html.in-app .lib-band{overflow:visible}html.in-app .page-hero{z-index:1}html.in-app .eyes-wm{top:-168px;width:100vw}</style>'
    ld = [{"@context": "https://schema.org", "@type": "CollectionPage", "name": "Dhamma library", "hasPart": [{"@type": "Book", "name": f"{c['title']} ({c['en']})", "translator": {"@type": "Person", "name": c.get("tr", "Bhikkhu Sujato")}, "license": "https://creativecommons.org/publicdomain/zero/1.0/", "url": f"{DOMAIN}/read.html#{c['slug']}"} for c in cat]}]
    body += '<section class="band"><div class="wrap" style="max-width:820px">' + feedback_html('Dhamma library', ['How are you using the library (reading, listening, downloading)?', 'What would make it better, or which voice did you like best?']) + '</div></section>' + dana_html()
    # save a book on this device: the text, and George's recordings if wanted (assets/offline.js; the app's Downloads shares the same list)
    body += """<script src="assets/offline.js?v=1"></script><script>(function(){var O=window.SadOffline;if(!O||!O.ok)return;
var aud=function(){try{return JSON.parse(localStorage.getItem('app-books-audio')||'[]')}catch(e){return[]}},setAud=function(s,on){var a=aud().filter(function(x){return x!==s});if(on)a.push(s);localStorage.setItem('app-books-audio',JSON.stringify(a))};
document.querySelectorAll('[data-off]').forEach(function(b){var s=b.dataset.off,n=document.querySelector('[data-offn="'+s+'"]'),t=+b.dataset.tmb,a=+b.dataset.amb,busy=false;
 function draw(open){var saved=O.books().indexOf(s)>=0,wa=aud().indexOf(s)>=0;b.hidden=false;b.textContent=saved?'✓ Saved offline':'⤓ Save offline';n.hidden=!open;if(!open)return;
  n.innerHTML=saved?'<p>Saved on this device'+(wa?', with the recordings':'')+'. It opens with no connection.</p><p>'+(a&&!wa?'<button type="button" class="btn ghost" data-a="audio">Add the recordings ('+a+' MB)</button> ':'')+'<button type="button" class="btn ghost" data-a="del">Remove</button></p>'
  :'<p>Keep this book on your device to read'+(a?' and listen':'')+' with no connection.</p><p><button type="button" class="btn ghost" data-a="text">Text only ('+t+' MB)</button> '+(a?'<button type="button" class="btn" data-a="audio">Text and recordings ('+(t+a)+' MB)</button>':'')+'</p>';}
 async function go(withAudio){busy=true;n.innerHTML='<p>Saving… <span data-p>0%</span></p>';try{var fs=await O.bookFiles(s,withAudio);await O.save(fs,function(i,k){var p=n.querySelector('[data-p]');if(p)p.textContent=Math.round(i*100/k)+'%'});O.setBook(s,true);if(withAudio)setAud(s,true);busy=false;draw(true)}
  catch(e){busy=false;n.innerHTML='<p>The download stopped: please check your connection and try again. What was saved stays on this device.</p>'}}
 b.onclick=function(){if(busy)return;draw(n.hidden)};
 n.addEventListener('click',async function(e){var x=e.target.closest('[data-a]');if(!x||busy)return;var k=x.dataset.a;
  if(k==='del'){if(!x.dataset.sure){x.dataset.sure=1;x.textContent='Tap again to remove';return}await O.remove(await O.bookFiles(s,true));O.setBook(s,false);setAud(s,false);draw(true);return}
  go(k==='audio')});
 draw(false)});})();</script>"""
    page('library.html', 'Free Dhamma Library: Read & Listen to the Suttas | Vipassana Retreat UK', 'Read, download or listen to the Pāḷi Canon free: Dīgha, Majjhima, Saṁyutta and Aṅguttara Nikāya, the Dhammapada and Khuddaka Nikāya, plus the Lotus Sutra.', body, 'library.html', 'lily-pond-mist', ld, extra_head=head)
    reader_head = '''<style>.reader{display:grid;grid-template-columns:300px minmax(0,1fr);gap:32px;align-items:start}
.toc{position:sticky;top:84px;max-height:calc(100vh - 98px);overflow:auto;background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:14px}
.toc select{width:100%;min-height:44px;font:15px var(--sans);border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);padding:0 10px;margin-bottom:10px}
.toc ol{list-style:none;margin:0;padding:0;font-size:14px}.toc li a{display:block;padding:7px 8px;border-radius:8px;text-decoration:none;color:var(--ink)}.toc li a:hover,.toc li a.on{background:var(--mist);color:var(--oak)}
.tools{position:sticky;top:72px;z-index:5;display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:var(--bg);padding:10px 0;border-bottom:1px solid var(--line);margin-bottom:18px}
.tools button,.tools select{min-height:44px;border-radius:999px;border:1px solid var(--line);background:var(--paper);color:var(--ink);font:600 14px var(--sans);padding:0 14px;cursor:pointer}
.tools .play{background:var(--sun);color:#fff;border-color:var(--sun)}.tools select{font-weight:400;max-width:200px}
.text{font-family:var(--serif);font-size:var(--fs,20px);line-height:1.65;max-width:70ch}.text header ul{list-style:none;padding:0;margin:2em 0 0;color:var(--soft);font:14px var(--sans)}.text header li{display:inline}.text header li+li::before{content:" · "}
.text h1{font-size:1.5em;margin:.3em 0 .6em}.text h2{font-size:1.25em}.text .verse-line{display:block}.text blockquote{margin:1em 0 1em 1em}.text section{scroll-margin-top:130px}
.text .reading{background:color-mix(in srgb,var(--sun) 18%,transparent);border-radius:6px;box-shadow:0 0 0 6px color-mix(in srgb,var(--sun) 18%,transparent)}
.text p,.text li,.text h1,.text h2{cursor:default}.listening .text p,.listening .text h1{cursor:pointer}
.status{font:14px var(--sans);color:var(--soft)}.dl{font:14px var(--sans)}.tools select#voice{max-width:280px}
.resume{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;background:var(--mist);border-radius:14px;padding:14px 18px;margin:0 0 18px;font:15px var(--sans)}
@media(max-width:900px){.reader{grid-template-columns:minmax(0,1fr)}.toc{position:static;max-height:300px}}
.dlpanel{background:#fff7ec;border:1px solid rgba(239,107,26,.35);border-radius:14px;padding:13px 18px;margin:0 0 18px;font:15px/1.5 var(--sans)}
.dlp-top{display:flex;justify-content:space-between;gap:12px;align-items:baseline}.dlp-top span{font-weight:600;color:#a9541e;font-variant-numeric:tabular-nums}
.dlp-bar{height:8px;border-radius:5px;background:rgba(201,130,46,.2);margin:8px 0 6px;overflow:hidden}.dlp-bar i{display:block;height:100%;width:0;background:linear-gradient(100deg,#f7a21b,#ef6b1a);transition:width .4s}
.dlpanel p{margin:0;font-size:14px;color:#6b5a4a}
.mini-dl{position:absolute;left:0;right:0;top:-24px;height:24px;background:#fff7ec;border:1px solid rgba(239,107,26,.35);border-bottom:0;border-radius:10px 10px 0 0;overflow:hidden;font:600 12.5px/24px var(--sans);color:#7d3326;text-align:center}
.mini-dl i{position:absolute;inset:0 auto 0 0;width:0;background:rgba(245,138,31,.28);transition:width .4s}.mini-dl span{position:relative}
.mini{position:fixed}
.mini2{flex-direction:column;align-items:stretch;gap:8px;padding-top:12px}
.mini2 .mini-row{display:flex;gap:10px;align-items:center;min-width:0}
.mini2 .mini-btns{justify-content:space-between}
.mini-bar{position:absolute;left:14px;right:14px;top:5px;height:4px;border-radius:3px;background:rgba(255,255,255,.18);cursor:pointer}
.mini-bar::before{content:"";position:absolute;inset:-8px 0}
.mini-bar i{display:block;height:100%;width:0;border-radius:3px;background:var(--sun,#f7a21b);transition:width .4s}
.mini-prog{opacity:.6!important;font-size:12px!important}
.mini-chips{display:flex;gap:6px}
.mini .chipbtn{width:auto;height:30px;border-radius:15px;padding:0 11px;font:600 13px var(--sans)}
.mini .chipbtn.on{background:var(--sun,#f7a21b);color:#2a1a0e}
.textwrap{position:relative}
.text [data-i]{cursor:pointer;border-radius:6px;transition:background .2s}
.text [data-i]:hover{background:rgba(247,162,27,.07)}
.fromhere{position:absolute;z-index:5;border:0;border-radius:20px;padding:9px 16px;background:linear-gradient(100deg,#f79610,#ee6418);color:#fff;font:600 14px var(--sans);box-shadow:0 6px 18px rgba(125,51,38,.25);cursor:pointer}
.toast{position:fixed;left:50%;transform:translateX(-50%);top:84px;z-index:60;background:#2a1a0e;color:#fff;border-radius:22px;padding:10px 18px;font:14px var(--sans);box-shadow:0 8px 24px rgba(0,0,0,.2);max-width:calc(100% - 30px)}
.backto{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(max(14px,env(safe-area-inset-bottom)) + 150px);z-index:55;border:0;border-radius:20px;padding:9px 16px;background:#fff;color:#7d3326;font:600 14px var(--sans);box-shadow:0 6px 18px rgba(0,0,0,.18);cursor:pointer}
body.has-mini{padding-bottom:170px}
.listening .tools{display:none}.listening .text section{scroll-margin-top:84px}
.listening .tools.open{display:flex;position:fixed;left:50%;transform:translateX(-50%);top:auto;bottom:calc(var(--mh,150px) + max(14px,env(safe-area-inset-bottom)) + 10px);z-index:51;width:min(640px,calc(100% - 20px));margin:0;padding:13px 15px;background:var(--bg);border:1px solid var(--line);border-radius:18px;box-shadow:0 10px 30px rgba(42,26,14,.2)}
.listening .tools.open #play,.listening .tools.open #stop{display:none}
@media(max-width:480px){.mini2 .mini-btns button{width:42px;height:42px}.mini2 .mini-main{width:50px;height:50px}}</style>'''
    rbody = '''<section class="band" style="padding-top:28px"><div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/library/">Library</a> › <span id="crumb">Reader</span></nav>
<h1 id="bookTitle">Dhamma library</h1><p class="muted" id="bookSub"></p>
<div data-tip="player"></div><div class="reader"><aside class="toc" aria-label="Contents"><label class="small muted" for="chapter">Chapter</label><select id="chapter"></select><ol id="suttas"></ol></aside>
<div><div class="tools" role="toolbar" aria-label="Reading tools"><button class="play" id="play" type="button">▶ Listen</button><button id="stop" type="button">■ Stop</button>
<select id="rate" aria-label="Reading speed"><option value=".75">Slow</option><option value=".9" selected>Gentle</option><option value="1">Normal</option><option value="1.15">Faster</option><option value="1.3">Quick</option><option value="1.5">Quickest</option></select>
<select id="voice" aria-label="Voice"></select><button id="sample" type="button" aria-label="Hear this voice">Try voice</button><button id="smaller" type="button" aria-label="Smaller text">A−</button><button id="bigger" type="button" aria-label="Larger text">A+</button>
<span class="dl" id="dl"></span><span class="status" id="status"></span></div>
<p class="small muted" id="tts-note" style="margin:6px 0 14px"></p>
<div class="dlpanel" id="dlpanel" hidden role="status" aria-live="polite"><div class="dlp-top"><strong id="dlp-title">Downloading George's voice</strong><span id="dlp-pct"></span></div><div class="dlp-bar"><i id="dlp-fill"></i></div><p id="dlp-note"></p></div>
<div class="resume" id="resume" hidden><span>Welcome back. Carry on from <strong data-where></strong>?</span><button type="button" class="btn">▶ Continue listening</button></div>
<div class="textwrap"><article class="text" id="text"><p class="muted">Loading…</p></article><button class="fromhere" id="fromhere" type="button" hidden>▶ Read from here</button></div>
<p class="small muted" style="margin-top:14px">Tip: tap a paragraph to jump there, double-tap to start reading from it. On a keyboard: space to play or pause, ← → to move a paragraph.</p>
<p class="muted small" style="margin-top:32px">Translated by Bhikkhu Sujato (SuttaCentral), public domain. Recorded chapters: George (Kokoro-82M), recorded in advance. Other natural voices: Kokoro and Piper, running in your browser.</p></div></div></div></section>
'''+APP_PROMPT+'''<audio id="player" playsinline preload="auto"></audio>
<div class="toast" id="toast" hidden role="status"></div><button class="backto" id="backto" type="button" hidden>↓ Back to where I'm reading</button>
<div class="mini mini2" id="mini" hidden role="region" aria-label="Now playing"><div class="mini-dl" id="mini-dl" hidden><i></i><span></span></div>
<div class="mini-bar" id="mini-bar" role="slider" aria-label="Position in chapter" title="Tap to jump"><i></i></div>
<div class="mini-row"><div class="mini-info"><strong id="mini-title">Dhamma library</strong><span id="mini-status"></span><span id="mini-prog" class="mini-prog"></span></div>
<div class="mini-chips"><button id="mini-speed" class="chipbtn" type="button" aria-label="Reading speed">.9×</button><button id="mini-sleep" class="chipbtn" type="button" aria-label="Sleep timer">☾</button><button id="mini-set" class="chipbtn" type="button" aria-label="Voice and text settings" aria-expanded="false" title="Voice, speed and text size">⚙</button><button id="mini-note" class="chipbtn mini-note" type="button" aria-label="Save what is being read to my notes" title="Save this to my notes">✎ Save</button></div></div>
<div class="mini-btns"><button id="mini-prev" type="button" aria-label="Previous text">⏮</button><button id="mini-back" type="button" aria-label="Back one paragraph">↺</button><button id="mini-play" class="mini-main" type="button" aria-label="Pause">❚❚</button><button id="mini-fwd" type="button" aria-label="Forward one paragraph">↻</button><button id="mini-next" type="button" aria-label="Next text">⏭</button><button id="mini-stop" type="button" aria-label="Stop">■</button></div></div>'''
    page('read.html', 'Read the Suttas Online | Vipassana Retreat UK', 'Read and listen to the Buddha\'s discourses online in Bhikkhu Sujato\'s public-domain translation.', rbody, 'library.html', 'lily-pond-mist', scripts=f'<script src="assets/reader.js?v={hashlib.md5(open(ROOT / "src" / "reader.js", "rb").read()).hexdigest()[:8]}"></script>', extra_head=reader_head)

SADHAMA_MORE = ('<div class="more-sadhama"><h3>More from Sadhama</h3><p>Looking for something shorter or gentler, or a different way in? Sadhama also runs '
  '<a href="https://sadhama.com/practiceofpeace/" rel="noopener">Practice of Peace</a>, four days of gentle silence and self-care; '
  '<a href="https://sadhama.com/naturalflow/" rel="noopener">Natural Flow</a> and <a href="https://sadhama.com/reset-and-restore-monthly-wellbeing-club/" rel="noopener">Reset &amp; Restore</a> gatherings in nature; '
  'the <a href="https://sadhama.com/sweatandserenity/" rel="noopener">Sweat &amp; Serenity</a> sweat lodge retreat; '
  'retreats abroad, from Thailand to an <a href="https://sadhama.com/new-year-cleanse-kerala/" rel="noopener">Ayurvedic cleanse in Kerala</a>; '
  'and a range of <a href="https://sadhama.com/online-programmes-2/" rel="noopener">online courses</a>. '
  '<a href="https://sadhama.com" rel="noopener">Visit sadhama.com →</a></p></div>')

# ---------- shared blocks: dāna, feedback, course offer ----------
DANA_URL = 'https://www.paypal.com/ncp/payment/8DJ7EV2FSQ4JC'
def dana_html(lead='The meditation timer, the library, Ask Ananda and our short loving-kindness course are free to use. Our longer online courses are paid. On our Vipassana retreats the teaching is offered for dāna, as vipassana has been offered for 2,500 years. If something here has helped you, you can give a little back, so others can find it too.'):
    return (f'<section class="band dana" id="dana"><div class="wrap dana-in"><div><h2>Keep the Dhamma flowing</h2><p>{lead}</p>'
            '<blockquote class="pull"><p>“The highest gift is the Dhamma. Your dāna is for others to also access it, to come and experience what you experienced, and maybe better. You can’t put a price tag on Dhamma, so give what is meaningful to you.”</p><cite>Dmitry, closing talk of the May 2026 retreat</cite></blockquote></div>'
            f'<div class="dana-cta"><a class="btn book" href="{DANA_URL}" target="_blank" rel="noopener">Give dāna</a><span class="small muted">Any amount, securely through PayPal</span></div></div></section>')

def dana_story_html(course):
    # the closing page of a free course, the same words as in the app (content/dana_stories.json)
    D = json.loads((ROOT / 'content' / 'dana_stories.json').read_text()); d = D.get(course) or D[D['default']]; e = lambda t: html.escape(t, quote=False)
    return ('<article class="lk-l lk-dana" id="dana"><p class="lk-meta">Before you go, a story</p>' f'<h2>{e(d["title"])}</h2><blockquote class="pull">' + ''.join(f'<p>{e(p)}</p>' for p in d['story']) + f'<cite>{e(d["from"])}</cite></blockquote>'
            f'<p><b>{e(d["ask"])}</b></p><p>{e(d["bridge"])}</p><div class="sutta"><p>{e(d["sutta"])}</p><p class="c">{e(d["ref"])}, translated by Bhikkhu Sujato. <a href="{d["link"]}">Read or listen to it in our library</a></p></div>'
            f'<p>{e(D["invite"])}</p><div class="dana-cta"><a class="btn book" href="{DANA_URL}" target="_blank" rel="noopener">Give dāna</a><span class="small muted">Any amount, securely through PayPal</span></div><p class="small muted">{e(D["either"])}</p></article>')

def feedback_html(topic, questions, heading='How was it for you?'):
    qs = ''.join(f'<label class="fb-q"><span>{html.escape(q)}</span><textarea rows="2" name="q{i}" data-q="{html.escape(q)}"></textarea></label>' for i, q in enumerate(questions))
    return (f'<form class="fb" data-fb="{html.escape(topic)}" novalidate><h2>{heading}</h2><p class="muted">Your feedback helps us shape what we share next. Answer as much or as little as you like.</p>'
            '<div class="fb-stars" role="radiogroup" aria-label="Your rating">' + ''.join(f'<button type="button" data-v="{n}" aria-label="{n} out of 5">★</button>' for n in range(1, 6)) + '</div>'
            f'{qs}<label class="fb-q"><span>Your name or email (optional, if you would like a reply)</span><input type="text" name="who" autocomplete="email"></label>'
            '<button class="btn" type="submit">Send feedback</button><p class="small muted fb-msg" role="status"></p></form>')

GUIDE_URL = 'https://vipassanaretreat.com/app/?c=complete-guide#courses'
def guide_offer_html():
    return ('<section class="lk-l guide"><p class="lk-meta">Ready to go deeper?</p><h2>The Complete Guide to Vipassana Meditation</h2>'
            '<p>Dmitry\'s full online course, recorded straight after a 21-day intensive retreat: learn insight meditation step by step at home, at your own pace, with yoga to make sitting easy.</p>'
            '<ul class="ticks"><li>The roots and meaning of insight meditation, and how to set up your practice</li><li>Clear meditation instructions, and the attitude that makes them work</li><li>Four guided meditations, adding one object at a time, up to the fifth object for the adventurous</li><li>Three Vipassana Yoga sets for pain-free sitting, each recorded after a month-long retreat</li><li>The hindrances: why the obstacles of meditation are the obstacles of life</li><li>A closing lesson on the karma of prosperity, with a loving-kindness meditation</li></ul>'
            f'<p><a class="btn book" href="complete-guide.html">Discover the Complete Guide · £88</a> <a href="https://sadhama.com/online-programmes-2/" rel="noopener" style="margin-left:12px">All Sadhama online courses →</a></p></section>')

# ---------- Complete Guide to Vipassana Meditation (online course sales page) ----------
GUIDE_PAGE = 'complete-guide.html'
GUIDE_VIDEO = 'ye0U6QKSZhs'
SOCIAL = [('Instagram', 'https://www.instagram.com/sadhamayoga/',
           '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.3" fill="currentColor"/></svg>'),
          ('Facebook', 'https://www.facebook.com/sadhamayoga/',
           '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H8v3h2.6V21z"/></svg>'),
          ('YouTube', 'https://www.youtube.com/channel/UCWyHUGYlJ9egYGGUe-HIUsQ',
           '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3z"/></svg>')]
def social_html(cls='social'):
    return f'<p class="{cls}">' + ''.join(f'<a href="{u}" rel="noopener" target="_blank" aria-label="Sadhama on {n}">{svg}<span>{n}</span></a>' for n, u, svg in SOCIAL) + '</p>'

GUIDE_STAGES = [
    ('Free', 'The 4 free lessons', 'Open the app and begin straight away. No card needed.', [
        ('Introduction to Vipassana', 'Where insight meditation comes from, what it is for, and why it needs no belief, only honest looking.'),
        ('Practice instructions', 'What to notice, how to note it, and the attitude that makes the practice work.'),
        ('Your first guided meditation', 'Sit with Dmitry and put the instructions into practice straight away.'),
        ('Guided mettā meditation', 'Loving-kindness, recorded live on retreat. Lovely as an evening practice.')]),
    ('Video', 'The video course', 'Daily instructions recorded by Dmitry straight after his own 21-day intensive retreat.', [
        ('Satipaṭṭhāna vipassana sitting meditation', 'Noting, rising and falling, and the attitude that makes the instructions work.'),
        ('Walking meditation', 'Carrying mindfulness into movement, just as on retreat.'),
        ('Loving-kindness (mettā) and the karma of prosperity', 'Softening the heart alongside the precision of insight, with a Dhamma talk on generosity and intention.'),
        ('Meditation in daily life, and the hindrances', 'Desire, ill will, sleepiness, restlessness and doubt, and how to meet each one, on the cushion and off it.')]),
    ('Audio', 'The retreat audio library', 'Full recordings from a 7-day Insight Vipassana retreat, just as they were shared in the meditation hall.', [
        ('12 progressive Dhamma talks', 'More than 12 hours of teaching, following the arc of a real retreat.'),
        ('Q&A sessions', 'The questions retreat participants actually asked, and Dmitry\'s answers.'),
        ('4 guided mettā meditations', 'Recorded live on retreat, to sit with at home.'),
        ('Sutta readings', 'The original words of the Buddha that the practice rests on.')]),
    ('Yoga', 'Yoga for meditators', 'Four progressive Hatha yoga sets, each recorded after one of Dmitry\'s own long retreats.', [
        ('The Yoga Strategy: the method of the six priorities', 'Which muscles to strengthen, which to stretch, and how to build a stable, healthy posture.'),
        ('Prepare the body for longer sits', 'Open the hips and settle the back.'),
        ('Support hips, knees and lower back', 'Practise safely, with guidelines and contraindications.'),
        ('Release physical and emotional tension', 'A body that feels like a friend rather than an obstacle.'),
        ('A daily sequence to keep', 'A short practice to support your sitting for good.')]),
]
GUIDE_QUOTES = [
    ('John M.', 'Dmitry is an excellent teacher and it is clear that he lives what he teaches. The authenticity is obvious.'),
    ('Karen S.', 'I feel the teachings will stay with me for a lifetime. I learnt so much in a simple, practical and humorous way.'),
    ('Sahra W.', 'I am now doing daily meditation and trying to fit yoga in when I can as a result. It has helped me to let go and make peace with a lot of things.'),
    ('Isabella H.', 'Wasn\'t sure I could manage seven days of silence and meditation, but the retreat is done in a way that it never felt too much.'),
]
GUIDE_FAQ = [
    ('I have never meditated. Is this for me?', 'Yes. The course starts from the very beginning and adds one step at a time. Experienced meditators also use it to refresh the method and go deeper with the fourth and fifth objects.'),
    ('Do I need to be a Buddhist, or believe anything?', 'No. Vipassana is a practical training of attention: you simply look at what is happening, as it is. People of every faith, and of none, practise it.'),
    ('How much time does it take?', 'The core lessons are a 7-day journey, then you keep coming back: the talks, guided meditations and yoga become a daily practice. Twenty to forty minutes a day is a lovely start. The course is yours for life.'),
    ('Do I need to pay to try it?', 'No. The first 4 lessons are free. Just open the app and begin. You only pay if you choose to continue.'),
    ('I have a stiff back, knees or hips. Can I do the yoga?', 'The yoga is gentle and made for meditators. A whole lesson covers contraindications and how to adapt each practice. If you have a medical condition, check with your doctor first.'),
    ('How do I access the course?', 'In the Sadhama app, which opens in any browser on your phone, tablet or computer, with nothing to install. If a video or audio won\'t play, try another browser, or write to us and we will sort it out. If you bought the course on Gurucan before, write to us with the email you used and we will open it for you in the app, at no cost.'),
    ('Is it the same as coming on retreat?', 'Nothing quite replaces a week of silence by the river. But the course teaches the same method we use on retreat, so it is perfect preparation, and the best way to keep your practice alive afterwards.'),
    ('What if it isn\'t for me?', 'Try the 4 free lessons first. If you buy and the course isn\'t right for you, write to <a href="mailto:info@sadhama.com">info@sadhama.com</a> within 14 days of buying and we will refund you in full, as long as you have opened no more than a quarter of the paid lessons (6 of the 27).'),
    ('I have a question before I join.', 'Write to us at <a href="mailto:info@sadhama.com">info@sadhama.com</a>. Dmitry or Karen will answer personally.'),
]
GUIDE_HEAD = '''<style>
.cg-hero{position:relative;color:#fff;overflow:hidden;min-height:min(86vh,720px);display:grid;align-items:end}
.cg-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 35%}
.cg-hero::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(10,25,20,.75) 0%,rgba(10,25,20,.35) 70%),linear-gradient(180deg,rgba(10,25,20,0) 40%,rgba(10,25,20,.7) 100%)}
.cg-hero .wrap{position:relative;z-index:1;padding-block:clamp(40px,8vw,90px)}
.cg-hero h1{color:#fff;font-size:clamp(36px,6vw,64px);line-height:1.05;margin:.15em 0 .3em;max-width:16ch}
.cg-hero .lede{color:#f3efe6;max-width:40ch;font-size:clamp(18px,2.2vw,22px)}
.cg-kicker{font:600 13px var(--sans);letter-spacing:.12em;text-transform:uppercase;opacity:.9}
.cg-cta{display:flex;flex-wrap:wrap;gap:12px 18px;align-items:center;margin-top:22px}
.cg-cta a.link{color:#fff;font:15px var(--sans)}
.cg-facts{display:flex;flex-wrap:wrap;gap:8px 22px;margin:22px 0 0;padding:0;list-style:none;font:14px var(--sans);opacity:.95}
.cg-facts li::before{content:"✓ ";color:var(--sun)}
.cg-trust{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:18px;text-align:center}
.cg-trust b{display:block;font:600 clamp(26px,3.4vw,36px) var(--serif);color:var(--oak)}
.cg-trust span{font:14px var(--sans);color:var(--soft)}
.cg-video{position:relative;aspect-ratio:16/9;border-radius:20px;overflow:hidden;background:#000;max-width:900px;margin:0 auto;box-shadow:0 20px 50px rgba(20,40,30,.2)}
.cg-video img,.cg-video iframe{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border:0}
.cg-video button{position:absolute;inset:0;width:100%;background:none;border:0;cursor:pointer;display:grid;place-items:center;color:#fff}
.cg-video button span{display:grid;place-items:center;width:84px;height:84px;border-radius:50%;background:var(--sun);font-size:30px;padding-left:6px;box-shadow:0 8px 30px rgba(0,0,0,.35);transition:transform .2s}
.cg-video button:hover span{transform:scale(1.07)}
.cg-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:22px}
.cg-card{background:var(--paper);border:1px solid var(--line);border-radius:20px;padding:clamp(20px,3vw,30px)}
.cg-card h3{margin-top:0}
.cg-not li::before{background:var(--line)!important}
.cg-pillars{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:22px}
.cg-pillars .cg-card p:last-child{margin-bottom:0}
.cg-num{font:600 13px var(--sans);color:var(--sun-deep);letter-spacing:.08em;text-transform:uppercase}
.cg-stage{border:1px solid var(--line);border-radius:18px;background:var(--paper);margin:0 0 14px;overflow:hidden}
.cg-stage summary{position:relative;cursor:pointer;list-style:none;padding:20px 56px 20px 24px;display:flex;gap:16px;align-items:baseline;flex-wrap:wrap}
.cg-stage summary::-webkit-details-marker{display:none}
.cg-stage summary h3{margin:0;font-size:clamp(20px,2.6vw,24px)}
.cg-stage summary p{margin:4px 0 0;color:var(--soft);flex-basis:100%;font-size:16px}
.cg-stage summary::after{content:"+";position:absolute;right:24px;top:16px;font:400 26px var(--sans);color:var(--oak)}
.cg-stage[open] summary::after{content:"–"}
.cg-stage ol{margin:0;padding:0 24px 20px 24px;list-style:none;counter-reset:none}
.cg-stage li{padding:12px 0;border-top:1px solid var(--line)}
.cg-stage li b{display:block;font-weight:600}
.cg-stage li span{color:var(--soft);font-size:16px}
.cg-table{width:100%;border-collapse:collapse;font:16px/1.5 var(--sans)}.cg-table th,.cg-table td{text-align:left;padding:13px 16px;border-bottom:1px solid var(--line);vertical-align:top}.cg-table th{font-weight:600;color:var(--oak)}.cg-table td:nth-child(2){font-weight:600;color:var(--sun-deep);white-space:nowrap}.cg-table tr:last-child td{border-bottom:0}
.cg-help-btn{position:fixed;right:16px;bottom:84px;z-index:46;display:flex;align-items:center;gap:8px;background:var(--paper);color:var(--ink,#222);border:1px solid var(--line);border-radius:999px;padding:10px 16px;font:600 14px var(--sans);box-shadow:0 8px 26px rgba(20,40,30,.16);cursor:pointer}
.cg-help-btn:hover{border-color:var(--sun-deep)}
.cg-help{position:fixed;right:16px;bottom:136px;z-index:47;width:min(380px,calc(100vw - 32px));max-height:min(70vh,560px);display:flex;flex-direction:column;background:var(--paper);border:1px solid var(--line);border-radius:18px;box-shadow:0 20px 50px rgba(20,40,30,.22);overflow:hidden}
.cg-help[hidden]{display:none}
.cg-help header{display:flex;justify-content:space-between;align-items:center;padding:16px 16px 10px;border-bottom:1px solid var(--line)}
.cg-help header b{font:600 17px var(--serif)}
.cg-help header button{background:none;border:0;font-size:22px;cursor:pointer;line-height:1;color:var(--soft)}
.cg-help .body{padding:16px;overflow:auto;font:15px/1.55 var(--sans)}
.cg-help .chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}
.cg-help .chips button{border:1px solid var(--line);background:var(--mist);border-radius:999px;padding:6px 12px;font:13px var(--sans);cursor:pointer}
.cg-help .chips button:hover{border-color:var(--sun-deep)}
.cg-help form{display:flex;gap:8px;padding:12px 16px;border-top:1px solid var(--line)}
.cg-help input{flex:1;min-width:0;padding:10px 12px;border:1px solid var(--line);border-radius:12px;font:15px var(--sans)}
.cg-help form button{border:0;border-radius:12px;padding:10px 14px;background:var(--sun);color:#fff;font:600 14px var(--sans);cursor:pointer}
.cg-help .ans{background:var(--mist);border-radius:14px;padding:12px 14px;margin:0 0 12px}
.cg-help .ans p{margin:0 0 8px}.cg-help .ans p:last-child{margin:0}
.cg-help .q{font-weight:600;margin:0 0 6px}
.cg-help .foot{font-size:13px;color:var(--soft);margin:4px 0 0}
@media(max-width:560px){.cg-help-btn span{display:none}.cg-help-btn{padding:12px}}
.cg-quotes{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px}
.cg-quotes blockquote{margin:0;background:var(--paper);border-radius:18px;padding:22px;border:1px solid var(--line)}
.cg-quotes blockquote p{font:italic 18px/1.5 var(--serif);margin:0 0 10px}
.cg-quotes cite{font:600 14px var(--sans);font-style:normal;color:var(--soft)}
.cg-price{max-width:560px;margin:0 auto;background:var(--paper);border:2px solid var(--oak);border-radius:24px;padding:clamp(24px,4vw,40px);text-align:center;box-shadow:0 20px 50px rgba(20,40,30,.12)}
.cg-price .amt{font:600 clamp(48px,7vw,64px)/1 var(--serif);color:var(--oak);margin:.2em 0 .1em}
.cg-price .ticks{text-align:left;margin:22px 0}
.cg-price .btn{width:100%;justify-content:center;font-size:18px}
.cg-guar{margin:16px 0 0;padding:14px 16px;border-radius:14px;background:var(--mist);font:15px/1.5 var(--sans)}
.cg-free{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:18px}
.cg-free a.cg-card{text-decoration:none;color:inherit;display:block}
.cg-free a.cg-card:hover{border-color:var(--oak)}
.cg-sticky{position:fixed;left:0;right:0;bottom:0;z-index:45;background:var(--paper);border-top:1px solid var(--line);box-shadow:0 -8px 24px rgba(20,40,30,.12);padding:10px max(16px,env(safe-area-inset-left)) max(10px,env(safe-area-inset-bottom));display:flex;gap:12px;align-items:center;justify-content:center;transform:translateY(110%);transition:transform .3s}
.cg-sticky.on{transform:none}
.cg-sticky p{margin:0;font:15px var(--sans)}
.cg-sticky .btn{min-height:44px;padding:10px 18px}
@media(max-width:560px){.cg-sticky p{display:none}.cg-sticky .btn{flex:1;justify-content:center}}
body:has(.cg-sticky) .float-book{display:none}
</style>'''

def build_guide():
    stages = ''
    for i, (lbl, name, sub, lessons) in enumerate(GUIDE_STAGES):
        lis = ''.join(f'<li><b>{t}</b><span>{d}</span></li>' for t, d in lessons)
        stages += (f'<details class="cg-stage"{" open" if i == 0 else ""}><summary><span class="cg-num">{lbl}</span><h3>{name}</h3><p>{sub} · {len(lessons)} parts</p></summary><ol>{lis}</ol></details>')
    quotes = ''.join(f'<blockquote><p>“{html.escape(q)}”</p><cite>{n} · Insight Vipassana retreat</cite></blockquote>' for n, q in GUIDE_QUOTES)
    faq = ''.join(f'<details class="faq-item"><summary>{q}</summary><p>{a}</p></details>' for q, a in GUIDE_FAQ)
    buy = lambda label='Start the course · £88', cls='btn book': f'<a class="{cls}" href="{GUIDE_URL}" target="_blank" rel="noopener">{label}</a>'
    body = (
f'<section class="cg-hero split">{img("dmitry-teaching", ALT["dmitry-teaching"], eager=True)}<div class="wrap">'
'<p class="cg-kicker">Online course with Dmitry Glazkov</p>'
'<h1>The Complete Guide to Vipassana Meditation</h1>'
'<p class="lede">Keep the retreat alive in your daily life. Learn insight meditation at home, step by step, with more than 12 hours of Dhamma talks recorded live on retreat. The first 4 lessons are free.</p>'
f'<div class="cg-cta">{buy("Start the 4 free lessons")}<a class="link" href="#join">Full course · £88</a><a class="link" href="#watch">▶ Watch the introduction</a></div>'
'<ul class="cg-facts"><li>4 lessons free</li><li>12+ hours of retreat Dhamma talks</li><li>4 guided mettā meditations</li><li>4 yoga sets for meditators</li><li>14-day refund</li></ul>'
'</div></section>'

'<section class="band" style="padding-block:clamp(28px,4vw,44px)"><div class="wrap cg-trust">'
'<div><b>16+ years</b><span>Dmitry\'s own practice</span></div><div><b>35+</b><span>retreats led</span></div>'
'<div><b>1,700+</b><span>people taught</span></div><div><b>★ 4.9</b><span>from 280+ retreat reviews</span></div></div></section>'

'<section class="band mist" id="watch"><div class="wrap">'
'<h2 style="text-align:center">A quiet way in</h2><p class="lede" style="text-align:center;max-width:60ch;margin:0 auto 28px">Many of us know we would feel better if we meditated. Few of us were ever shown how, clearly, by someone who practises deeply themselves. This course is that teaching, made to sit with at home.</p>'
f'<div class="cg-video" data-yt="{GUIDE_VIDEO}"><img src="https://i.ytimg.com/vi/{GUIDE_VIDEO}/hqdefault.jpg" alt="Dmitry introducing the Complete Guide to Vipassana Meditation" loading="lazy">'
'<button type="button" aria-label="Play the introduction video"><span>▶</span></button></div>'
'</div></section>'

'<section class="band"><div class="wrap"><h2>Is this course for you?</h2><div class="cg-two">'
'<div class="cg-card"><h3>It is, if…</h3><ul class="ticks">'
'<li>you would like a calmer, clearer mind, and a practice that actually lasts</li>'
'<li>you have tried apps, but want a real method and a real teacher</li>'
'<li>you are curious about vipassana but not ready for a week of silence yet</li>'
'<li>you have sat a retreat (with us, or a 10-day course elsewhere) and want to keep going at home</li>'
'<li>sitting is uncomfortable, and you would like it not to be</li></ul></div>'
'<div class="cg-card"><h3>Perhaps not, if…</h3><ul class="ticks cg-not">'
'<li>you are looking for a quick fix or a relaxation track</li>'
'<li>you would rather be told what to experience than look for yourself</li>'
'<li>you are going through a mental health crisis: please speak to your doctor first, and write to us if you would like to talk it through</li></ul>'
'<p class="small muted" style="margin:16px 0 0">No belief is needed, and no experience. Just a willingness to look honestly.</p></div>'
'</div></div></section>'

'<section class="band mist"><div class="wrap"><h2>What students often notice</h2>'
'<p class="lede" style="max-width:62ch">Insight meditation is not about escaping life. It is about seeing it clearly. With regular practice, people tell us they find:</p>'
'<div class="cg-pillars" style="margin-top:22px">'
'<div class="cg-card"><h3>Less stress, more space</h3><p>Worries still come, but they no longer run the show. There is room to breathe around them.</p></div>'
'<div class="cg-card"><h3>A clearer head</h3><p>Better focus, kinder decisions, less noise. You learn to see thoughts as thoughts.</p></div>'
'<div class="cg-card"><h3>At home in the body</h3><p>Pain-free sitting, steadier energy, and a body that feels like a friend rather than an obstacle.</p></div>'
'<div class="cg-card"><h3>Emotional balance</h3><p>Difficult feelings are met with patience instead of fear, and they pass more easily.</p></div>'
'</div></div></section>'

'<section class="band"><div class="wrap"><h2>Why this course works</h2><div class="cg-pillars">'
'<div class="cg-card"><p class="cg-num">One</p><h3>An authentic method</h3><p>Dmitry teaches the insight tradition that is the most widely practised in Burma and Thailand: the one monks themselves practise and study at the great Buddhist universities. Nothing watered down, nothing invented.</p></div>'
'<div class="cg-card"><p class="cg-num">Two</p><h3>The retreat, in your ears</h3><p>Alongside the step-by-step video lessons you get the full talks, Q&amp;As and mettā meditations from a 7-day retreat, so you hear the teaching just as it was given in the meditation hall.</p></div>'
'<div class="cg-card"><p class="cg-num">Three</p><h3>Yoga made for meditators</h3><p>Four yoga sets, each recorded after one of Dmitry\'s own long retreats, and the six-priorities method to protect hips, knees and lower back, so you can sit with ease.</p></div>'
'</div></div></section>'

f'<section class="band mist" id="curriculum"><div class="wrap" style="max-width:860px"><h2>What\'s inside</h2><p class="lede">Begin with 4 free lessons, then the video course, the retreat audio library and the yoga. Open each part to see inside.</p>{stages}'
f'<p style="text-align:center;margin-top:26px">{buy()}</p></div></section>'

'<section class="band"><div class="wrap split">'
f'{img("circle-dmitry", ALT["circle-dmitry"], sizes="(max-width:820px) 100vw, 560px")}'
'<div><p class="cg-kicker" style="color:var(--sun-deep)">Your teacher</p><h2>Dmitry Glazkov</h2>'
'<p>Dmitry has practised vipassana for more than sixteen years and taught for over eleven. Every year he sits a month-long or 21-day intensive retreat himself. He recorded this course straight after one of them, meditating up to sixteen hours a day, while the practice was at its freshest.</p>'
'<p>He teaches at the Indriya Retreat Centre in Thailand, and with his wife Karen founded Sadhama, where they have welcomed more than 1,700 people on retreat by the River Thames.</p>'
'<p>“I don\'t offer my personal experience,” he says. “I give tools, so that your own unique personality can see its own inner wisdom.”</p>'
'<p><a href="teacher.html">More about Dmitry →</a></p></div></div></section>'

f'<section class="band mist"><div class="wrap"><h2>What 280+ retreat guests say about Dmitry\'s teaching</h2><p class="small muted" style="margin:-6px 0 22px">★ 5.0 on Google · 4.85 on BookRetreats (85 reviews) · 4.9 on WeTravel (167 reviews), teachers rated 4.91 / 5. From guests on our silent retreats, where Dmitry teaches the same method.</p>'
'<div class="cg-card" style="padding:0;overflow-x:auto;margin-bottom:26px"><table class="cg-table"><thead><tr><th>What guests notice most</th><th>Reviews</th><th>In their words</th></tr></thead><tbody>'
'<tr><td>Deep knowledge and experience</td><td>25</td><td>“His sense of humour and wisdom really shines through.” Will D.</td></tr>'
'<tr><td>Patient, supportive guidance</td><td>25</td><td>“Even as a beginner… I felt grounded and never lost.” Estela S.</td></tr>'
'<tr><td>Clear, inspiring explanations</td><td>20</td><td>“The teaching was very clear and carefully given.” Claire L.</td></tr>'
'<tr><td>Kind, warm and caring</td><td>16</td><td>“Kind, humorous and humble guidance.” Rachel B.</td></tr>'
'<tr><td>Humble, lives what he teaches</td><td>10</td><td>“It is clear that he lives what he teaches.” John M.</td></tr>'
'<tr><td>Humour and a light touch</td><td>8</td><td>“The teachings are full of humour.” Isabella H.</td></tr>'
'</tbody></table></div><div class="cg-quotes">{quotes}</div>'
'<p style="margin-top:22px"><a href="testimonials.html">Read all 280+ reviews →</a></p></div></section>'

'<section class="band" id="join"><div class="wrap"><div class="cg-price">'
'<p class="cg-kicker" style="color:var(--sun-deep)">The Complete Guide to Vipassana Meditation</p>'
'<p class="amt">£88</p><p class="small muted" style="margin:0">One payment · no subscription · yours for life, at your own pace</p>'
'<ul class="ticks"><li>Daily video instructions and guided meditations with Dmitry</li><li>12 live Dhamma talks (12+ hours), Q&amp;As and sutta readings</li><li>4 guided mettā meditations from a live retreat</li><li>4 progressive yoga sets and the Yoga Strategy</li>'
'<li>The hindrances, and how to work with them in daily life</li><li>One payment, yours for life, on your phone, tablet or computer</li></ul>'
f'{buy("Start the course")}<p class="cg-guar"><b>Our promise.</b> If the course isn\'t right for you, write to us within 14 days of buying and we will refund you in full, as long as you have opened no more than a quarter of the paid lessons (6 of the 27).</p><p class="small muted" style="margin:14px 0 0">Questions first? <a href="mailto:info@sadhama.com">info@sadhama.com</a>. We answer personally.</p>'
'</div></div></section>'

'<section class="band mist"><div class="wrap"><h2>Not quite ready? Start for free</h2><p class="lede" style="max-width:60ch">There is no hurry. Try a little of Dmitry\'s teaching first, and come back whenever it feels right.</p><div class="cg-free">'
 f'<a class="cg-card" href="{GUIDE_URL}" target="_blank" rel="noopener"><h3>The course\'s 4 free lessons</h3><p>An introduction to vipassana, the practice instructions, a guided meditation and a guided mettā.</p><p class="small" style="margin:0;color:var(--sun-deep)">Start free →</p></a>'
 ''
'<a class="cg-card" href="loving-kindness.html"><h3>Loving-kindness course</h3><p>Six free sessions recorded live on retreat: talks and guided mettā.</p><p class="small" style="margin:0;color:var(--sun-deep)">Begin →</p></a>'
'<a class="cg-card" href="timer.html"><h3>Meditation timer</h3><p>Sit at home with the Burmese gong we use at Hardwick.</p><p class="small" style="margin:0;color:var(--sun-deep)">Open the timer →</p></a>'
'<a class="cg-card" href="articles/noting-meditation-rising-falling.html"><h3>Noting meditation</h3><p>A simple written guide to the rising and falling of the belly.</p><p class="small" style="margin:0;color:var(--sun-deep)">Read →</p></a>'
'</div></div></section>'

f'<section class="band"><div class="wrap" style="max-width:820px"><h2>Questions</h2><div class="faq">{faq}</div></div></section>'

'<section class="band mist"><div class="wrap cta-box" style="max-width:820px;margin:0 auto;text-align:center;flex-direction:column;align-items:center">'
'<p>“If you don\'t study the diamond itself, how are you going to know what diamond is?” Begin your practice today.</p>'
f'<p>{buy()}</p><p class="small" style="margin:12px 0 0">Or come and sit with us in person: <a href="retreats.html">silent retreats at Hardwick and in Thailand</a>.</p></div></section>'

+ '<button class="cg-help-btn" id="cg-help-btn" type="button" aria-expanded="false" aria-controls="cg-help">💬 <span>Questions about the course?</span></button>'
'<div class="cg-help" id="cg-help" role="dialog" aria-label="Questions about the course" hidden><header><b>Ask about the course</b><button type="button" id="cg-help-x" aria-label="Close">×</button></header>'
'<div class="body" id="cg-help-body"><p style="margin:0 0 12px">Ask anything about the Complete Guide. Instant answers from Ananda, our course guide, or write to us and Dmitry or Karen will reply personally.</p>'
'<div class="chips"><button type="button">Can I try it for free?</button><button type="button">How long do I have access?</button><button type="button">How do I log in?</button><button type="button">Is it OK for beginners?</button><button type="button">Can I get a refund?</button></div><div id="cg-help-out" aria-live="polite"></div>'
'<p class="foot">Prefer a person? <a href="mailto:info@sadhama.com?subject=Question%20about%20the%20Complete%20Guide%20to%20Vipassana">Email Dmitry &amp; Karen</a> · <a href="ask-ananda.html">Ask about meditation</a></p></div>'
'<form id="cg-help-form"><input id="cg-help-q" type="text" placeholder="Type your question…" aria-label="Your question" autocomplete="off"><button type="submit">Ask</button></form></div>'
+ f'<div class="cg-sticky" id="cg-sticky" aria-hidden="true"><p><b>Complete Guide to Vipassana</b> · £88</p>{buy("Start the course")}</div>')
    js = f'''<script>{{const v=document.querySelector('.cg-video');if(v)v.querySelector('button').addEventListener('click',()=>{{v.innerHTML='<iframe src="https://www.youtube-nocookie.com/embed/{GUIDE_VIDEO}?autoplay=1&rel=0" title="Introduction to the Complete Guide to Vipassana Meditation" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>'}});
const s=document.getElementById('cg-sticky'),h=document.querySelector('.cg-hero'),j=document.getElementById('join');
if(s&&'IntersectionObserver' in window){{let hv=true,jv=false;const up=()=>{{const on=!hv&&!jv;s.classList.toggle('on',on);s.setAttribute('aria-hidden',on?'false':'true')}};
new IntersectionObserver(e=>{{hv=e[0].isIntersecting;up()}}).observe(h);new IntersectionObserver(e=>{{jv=e[0].isIntersecting;up()}}).observe(j)}}}}</script>'''
    js += '''<script>(()=>{const b=document.getElementById('cg-help-btn'),p=document.getElementById('cg-help'),x=document.getElementById('cg-help-x'),f=document.getElementById('cg-help-form'),q=document.getElementById('cg-help-q'),out=document.getElementById('cg-help-out');if(!b)return;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STOP=new Set('a an the and or but if of to in on at for with is are was be am i im me my you your it its this that do does did can could should would how what why when where who which there we our us so as about from by not no just very have has had will into out up get'.split(' '));
const tok=s=>(s.toLowerCase().match(/[a-z0-9£]+/g)||[]).filter(w=>!STOP.has(w)).map(w=>w.length>4?w.replace(/(ing|ed|es|s)$/,''):w);
let D=null;const load=()=>D?Promise.resolve(D):fetch('assets/ananda-data.json').then(r=>r.json()).then(d=>D=d).catch(()=>D=[]);
const score=(t,d)=>{const qs=new Set(tok(d.q+' '+d.k)),as=new Set(tok(d.a));let s=0;t.forEach(w=>{if(qs.has(w))s+=3;else if(as.has(w))s+=1});return s+(d.id.startsWith('course-')?1.5:0)};
const ask=text=>{if(!text.trim())return;load().then(d=>{const t=tok(text);let best=null,bs=0;d.forEach(e=>{const sc=score(t,e);if(sc>bs){bs=sc;best=e}});
let h='<div class="ans"><p class="q">'+esc(text)+'</p>';
if(best&&bs>=3){h+=best.a.split('\\n\\n').map(x=>'<p>'+esc(x)+'</p>').join('');if(best.refs&&best.refs.length)h+='<p>'+best.refs.map(r=>'<a href="'+esc(r[1])+'"'+(r[1].startsWith('http')?' target="_blank" rel="noopener"':'')+'>'+esc(r[0])+' →</a>').join(' · ')+'</p>'}
else h+='<p>I don\\'t have a ready answer for that one. Please <a href="mailto:info@sadhama.com?subject=Question%20about%20the%20Complete%20Guide&body='+encodeURIComponent(text)+'">email Dmitry &amp; Karen</a>, and they will reply personally.</p>';
out.insertAdjacentHTML('afterbegin',h+'</div>')})};
const open=o=>{p.hidden=!o;b.setAttribute('aria-expanded',o);if(o){load();q.focus()}};
b.addEventListener('click',()=>open(p.hidden));x.addEventListener('click',()=>open(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!p.hidden)open(false)});
p.querySelectorAll('.chips button').forEach(c=>c.addEventListener('click',()=>ask(c.textContent)));
f.addEventListener('submit',e=>{e.preventDefault();ask(q.value);q.value=''});})();</script>'''
    ld = [{"@context": "https://schema.org", "@type": "Course", "name": "The Complete Guide to Vipassana Meditation",
           "description": "An online course in insight (vipassana) meditation with Dmitry Glazkov: daily video instructions, 12+ hours of retreat Dhamma talks, 4 guided mettā meditations and 4 yoga sets for meditators. The first 4 lessons are free.",
           "provider": ORG, "instructor": AUTHOR, "inLanguage": "en", "url": DOMAIN + "/" + GUIDE_PAGE, "image": DOMAIN + "/img/dmitry-teaching.jpg",
           "offers": {"@type": "Offer", "price": "88", "priceCurrency": "GBP", "category": "Paid", "url": GUIDE_URL, "availability": "https://schema.org/InStock"},
           "hasCourseInstance": {"@type": "CourseInstance", "courseMode": "online", "courseWorkload": "P7D"}},
          {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": re.sub('<[^>]+>', '', a)}} for q, a in GUIDE_FAQ]}]
    page(GUIDE_PAGE, 'The Complete Guide to Vipassana Meditation: Online Course | Vipassana Retreat UK',
         'Learn insight (vipassana) meditation at home with Dmitry Glazkov: 12+ hours of retreat Dhamma talks, guided meditations, 4 yoga sets. First 4 lessons free.',
         body, GUIDE_PAGE, 'dmitry-teaching', ld, scripts=js, extra_head=GUIDE_HEAD)

# ---------- meditation timer ----------
GUIDED = [
    {"id": "metta-1", "title": "Loving-kindness I · The sun in your heart", "file": "assets/guided/metta-1-guided.mp3", "dur": 1829.568,
     "blurb": "Place the warm sun in your heart and shine it out: to yourself, to someone who has helped you, to everyone sitting with you, to the neighbours, the country and the whole world.",
     "intro": {"file": "assets/guided/metta-1-talk.mp3", "dur": 534.648, "title": "why loving-kindness sits beside vipassana, and the sutta of the Families"}},
    {"id": "metta-2", "title": "Loving-kindness II · Soften and shine", "file": "assets/guided/metta-2-guided.mp3", "dur": 1907.568,
     "blurb": "Relax the whole body, appreciate yourself and forgive yourself, then shine to those you love, to strangers, and even to the troublesome one.",
     "intro": {"file": "assets/guided/metta-2-talk.mp3", "dur": 537.048, "title": "good intentions as the root of karma, and the sutta of the Cauldrons"}},
    {"id": "metta-3", "title": "Loving-kindness III · Forgive and let go", "file": "assets/guided/metta-3-guided.mp3", "dur": 1901.568,
     "blurb": "Climb into the island of well-being in your heart. Forgive yourself, forgive someone you have held a grudge against, and let the warmth spread to all beings.",
     "intro": {"file": "assets/guided/metta-3-talk.mp3", "dur": 511.56, "title": "the four divine abidings, and the sutta of the Spear"}},
]
TIMER_HEAD = '''<style>
.mt-off{margin:10px 0 0}.mt-linkbtn{background:none;border:0;padding:0;color:var(--oak);text-decoration:underline;font:inherit;cursor:pointer}
.mt{max-width:760px;margin:0 auto}.mt-card{scroll-margin-top:90px;background:var(--paper);border:1px solid var(--line);border-radius:22px;padding:clamp(20px,4vw,36px);box-shadow:0 10px 30px rgba(20,40,30,.06)}
.mt-row{margin:0 0 22px}.mt-row>label,.mt-row>.mt-lbl{display:block;font:600 14px var(--sans);letter-spacing:.02em;margin:0 0 10px;color:var(--soft)}
.mt-chips{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.mt-chip{min-height:44px;min-width:56px;padding:0 16px;border-radius:999px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:600 15px var(--sans);cursor:pointer}
.mt-chip[aria-pressed=true]{background:#1f3a2e;border-color:#1f3a2e;color:#fff}
.mt-mode .mt-chip{flex:1;min-height:54px;font-size:16px}
#mt-custom{width:90px;min-height:44px;border-radius:999px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:15px var(--sans);padding:0 14px}
.mt-go{width:100%;min-height:58px;font-size:18px;margin-top:6px}.mt-summary{text-align:center;color:var(--soft);font:15px var(--sans);margin:12px 0 0}
.mt-live{text-align:center}.mt-ring{--p:0;width:min(300px,78vw);aspect-ratio:1;margin:8px auto 22px;border-radius:50%;display:grid;place-items:center;
  background:radial-gradient(closest-side,var(--paper) 86%,transparent 87%),conic-gradient(var(--sun) calc(var(--p)*1%),var(--mist) 0)}
.mt-clock{font:600 clamp(44px,12vw,68px)/1 var(--sans);font-variant-numeric:tabular-nums;letter-spacing:-.02em}.mt-phase{font:15px var(--sans);color:var(--soft);margin-top:8px}
.mt-live .mt-chips{justify-content:center}.mt-done{background:var(--mist);border-radius:16px;padding:16px 20px;margin:0 0 22px;font-size:18px}
.mt-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:22px 0 0}.mt-stats div{background:var(--mist);border-radius:14px;padding:12px;text-align:center}
.mt-stats strong{display:block;font:600 24px var(--sans)}.mt-stats span{font:13px var(--sans);color:var(--soft)}
.mt select{min-height:44px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:15px var(--sans);padding:0 12px;max-width:100%}
@media(max-width:560px){.mt-stats{grid-template-columns:repeat(2,1fr)}}</style>'''

def build_timer():
    files = {f for g in GUIDED for f in (g['file'], (g.get('intro') or {}).get('file')) if f}
    guided_mb = round(sum((OUT / f).stat().st_size for f in files if (OUT / f).exists()) / 1e6)
    def chips(attr, vals, fmt):
        return ''.join(f'<button type="button" class="mt-chip" data-{attr}="{v}" aria-pressed="false">{fmt(v)}</button>' for v in vals)
    guided_pick = ('<label for="mt-guided">Recording</label><select id="mt-guided"></select><p class="small mt-off" id="mt-off" hidden></p>' if GUIDED
                   else '<p class="small muted" style="margin:0">Dmitry’s recording is being added. Choose silent sitting for now.</p>')
    body = (
'<section class="band" style="padding-top:clamp(28px,4vw,48px)"><div class="wrap mt">'
'<h1>Meditation timer with a Burmese gong</h1>'
'<p class="lede">Sit at home the way we sit at Hardwick: one deep gong to begin, quiet in between, three gongs to close. Free, no app, nothing to sign up for.</p>'
'<div data-tip="timer"></div><div class="mt-card">'
'<div class="mt-done" id="mt-done" hidden><p id="mt-done-msg" style="margin:0"></p><p class="small" style="margin:8px 0 0">Enjoying sitting? Learn the full method with Dmitry in <a href="complete-guide.html">the Complete Guide to Vipassana Meditation</a>.</p></div>'
'<div id="mt-form">'
'<div class="mt-row mt-mode"><div class="mt-chips"><button type="button" class="mt-chip" data-mode="silent" aria-pressed="true">Silent sitting</button><button type="button" class="mt-chip" data-mode="guided" aria-pressed="false">Guided loving-kindness</button></div></div>'
'<div class="mt-silent">'
f'<div class="mt-row"><span class="mt-lbl">How long</span><div class="mt-chips">{chips("min", [5,10,15,20,30,45,60], lambda v: f"{v} min")}<label class="sr" for="mt-custom">Custom minutes</label><input id="mt-custom" type="number" min="1" max="240" inputmode="numeric" placeholder="Other"></div></div>'
f'<div class="mt-row"><span class="mt-lbl">Soft gong along the way</span><div class="mt-chips">{chips("interval", [0,5,10,15], lambda v: "None" if not v else f"Every {v} min")}</div></div>'
f'<div class="mt-row"><span class="mt-lbl">To begin</span><div class="mt-chips">{chips("start", [1,3], lambda v: "One gong" if v == 1 else "Three gongs")}</div></div>'
'</div>'
'<div class="mt-guided" hidden>'
'<div class="mt-row"><p style="margin:0 0 12px">The evening mettā we sit together on retreat, recorded at Hardwick in May 2026 as the sun goes down. Three different evenings, each with its own short talk from Dmitry first, if you would like it.</p>'
f'{guided_pick}<p class="small muted" id="mt-gblurb" style="margin:10px 0 0"></p></div>'
f'<div class="mt-row"><span class="mt-lbl">Begin with Dmitry’s talk?</span><div class="mt-chips">{chips("intro", [1,0], lambda v: "Yes, talk first" if v else "No, straight into the meditation")}</div><p class="small muted" id="mt-iblurb" style="margin:8px 0 0"></p></div>'
f'<div class="mt-row"><span class="mt-lbl">Then stay in silence</span><div class="mt-chips">{chips("after", [0,5,10,15], lambda v: "No" if not v else f"{v} min")}</div></div>'
'</div>'
f'<div class="mt-row"><span class="mt-lbl">Settle in first</span><div class="mt-chips">{chips("prep", [0,10,30,60], lambda v: "Start now" if not v else (f"{v} s" if v < 60 else "1 min"))}</div></div>'
'<button class="btn book mt-go" id="mt-go" type="button">Begin</button>'
'<p class="mt-summary" id="mt-summary"></p>'
'<p class="small muted" style="text-align:center;margin:10px 0 0"><button type="button" id="mt-sample" class="mt-chip" style="min-height:36px">Hear the gong</button></p>'
'</div>'
'<div class="mt-live" id="mt-live" hidden><div class="mt-ring" id="mt-ring"><div><div class="mt-clock" id="mt-clock">0:00</div><div class="mt-phase" id="mt-phase">Settling in</div></div></div>'
'<div class="mt-chips"><button type="button" class="mt-chip" id="mt-pause">❚❚ Pause</button><button type="button" class="mt-chip" id="mt-end">End</button></div>'
'<p class="small muted" style="margin:18px 0 0">You can lock your phone. The gongs will still ring, and the lock screen lets you pause or end.</p></div>'
'<div class="mt-stats" id="mt-stats" hidden></div>'
'</div>'
'<audio id="mt-audio" playsinline preload="auto"></audio>'
'<div class="prose" style="margin-top:40px">'
'<h2>How to sit with the timer</h2>'
'<p>Find a seat that keeps your back upright without strain. A cushion, a bench or a chair are all fine; comfort helps you stay. Close your eyes and let the first gong ring all the way out.</p>'
'<p>Then rest your attention on the rising and falling of the belly. When the mind wanders, and it will, simply note it: “thinking, thinking”. Then come back. No fighting, no judging. That coming back is the practice.</p>'
'<p>Begin with fifteen or twenty minutes. Sitting every day does more than one heroic hour once a week. When the closing gongs sound, stay a moment longer. Notice how you feel before you get up.</p>'
'<p>New to the method? Read <a href="articles/noting-meditation-rising-falling.html">noting meditation: rising and falling</a>, or try <a href="articles/walking-meditation-how-to.html">walking meditation</a> between sits. And when you are ready to go deeper, come and <a href="retreats.html">sit with us for seven days by the Thames</a>.</p>'
'<p>Would you like to go deeper into loving-kindness? Our free <a href="loving-kindness.html">short course in loving-kindness</a> gathers all three evening talks and meditations with a few short teachings from the retreat.</p>'
'<p class="small muted">Your sits are counted on this device only; nothing is sent anywhere. The gong is a deep, slow Burmese-style gong, like those that call meditators to the hall in Myanmar, and on our Sadhama silent retreats at Hardwick and in Thailand.</p>'
'</div>' + guide_offer_html() + feedback_html('Meditation timer', ['What do you enjoy about the timer?', 'What would make it better for you?']) + '</div></section>' + dana_html() +
'<div class="mini" id="mini" hidden role="region" aria-label="Meditation in progress"><div class="mini-info"><strong id="mini-title">Meditation</strong><span id="mini-status"></span></div>'
'<div class="mini-btns"><button id="mini-play" class="mini-main" type="button" aria-label="Pause">❚❚</button><button id="mini-stop" type="button" aria-label="End">■</button></div></div>')
    ld = [{"@context": "https://schema.org", "@type": "WebApplication", "name": "Meditation timer with Burmese gong", "url": DOMAIN + "/timer.html",
           "applicationCategory": "HealthApplication", "operatingSystem": "Any (web browser)", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "GBP"},
           "description": "Free online meditation timer with a deep Burmese gong, interval gongs, silent or guided loving-kindness sessions. Works with the screen off.", "publisher": ORG}]
    page('timer.html', 'Free Meditation Timer with Burmese Gong | Vipassana Retreat UK',
         'A free online meditation timer with a deep Burmese gong: choose your time, add interval gongs or a guided loving-kindness sit. Works with your phone locked.',
         body, 'timer.html', 'fb-golden-sunrise', ld, scripts=f'<script>window.MT_GUIDED={json.dumps(GUIDED)};window.MT_GUIDED_MB={guided_mb};</script><script src="assets/offline.js?v=1"></script><script src="assets/timer.js?v=3"></script>', extra_head=TIMER_HEAD)

# ---------- loving-kindness course ----------
# The Benefits of Love (Iti 22), Bhikkhu Sujato's translation, with "monks" for "mendicants" as everywhere on our sites
SUTTA_LOVE = (
    '<h3>The Buddha\'s recipe for happiness</h3>'
    '<p>Doing good can look like a duty, or like something we give up for others. Does it feel that way when you do it? Look at your own mind on an evening when you have wished everybody well. In this short sutta, The Benefits of Love, the Buddha says that "good deeds" is simply another name for happiness, and he looks back over a very long time to show what grew from his own loving-kindness.</p>'
    '<div class="sutta">'
    '<p>This was said by the Buddha, the Perfected One: that is what I heard.</p>'
    '<p>“Monks, don’t fear good deeds. For ‘good deeds’ is a term for happiness, for what is likable, desirable, and agreeable. I recall undergoing for a long time the likable, desirable, and agreeable results of good deeds performed over a long time. Having developed a mind of love for seven years, for seven eons of the cosmos contracting and expanding I didn’t return to this world again. As the eon contracted I went to the realm of sublime luminosity. As it expanded I was reborn in an empty mansion of divinity.</p>'
    '<p>There I was the Divinity, the Great Divinity, the vanquisher, the unvanquished, the universal seer, the wielder of power. I was Sakka, lord of gods, thirty-six times. Many hundreds of times I was a king, a wheel-turning monarch, a just and principled king. My dominion extended to all four sides, I achieved stability in the country, and I possessed the seven treasures. Not to mention regional kingship!</p>'
    '<p>Then I thought, ‘Of what deed of mine is this the fruit and result, that I am now so mighty and powerful?’ Then I thought, ‘It is the fruit and result of three kinds of deeds: giving, self-control, and restraint.’”</p>'
    '<p>The Buddha spoke this matter. On this it is said:</p>'
    '<p class="v">“One should practice only good deeds,<br>whose happy outcome stretches ahead.<br>Giving and moral conduct,<br>developing a mind of love:</p>'
    '<p class="v">having developed these<br>three things yielding happiness,<br>that astute one is reborn<br>in a happy, pleasing world.”</p>'
    '<p>This too is a matter that was spoken by the Blessed One: that is what I heard.</p>'
    '<p class="c">So It Was Said 22, translated by Bhikkhu Sujato. <a href="read.html#itivuttaka-vagga3~iti22">Read or listen to it in our library</a></p></div>'
    '<p>So here is the recipe, and it has only three ingredients: give something, do no harm, and develop a mind of love. You can start all three today.</p>')
COURSE = [
    {"n": 1, "title": "Healing ill will with its opposite", "kind": "Short teaching", "from": "a morning talk on the hindrances, day 2",
     "text": "Anger is fire: it flares up fast, and it burns the one who holds it. Ayurveda heals with opposites, and so does the Buddha. The medicine for ill will is loving-kindness. Dmitry shares how, on one retreat, he couldn't let go of something unjust, and what finally helped.",
     "audio": [("metta-extra-anger", "Listen", 113.568)]},
    {"n": 2, "title": "Evening one: the sun in your heart", "kind": "Talk and guided meditation", "from": "the evening session, day 3",
     "text": "How mettā differs from vipassana (here we work with an image; there we see things as they are), why it is the direct antidote to ill will, and the Buddha's simile of the families (<a href=\"read.html#samyutta-nikaya-sn20\">SN 20.3</a>). Then the meditation: imagine the biggest sun in the sky, place it in your heart, and let it shine in all ten directions, to yourself first and then out to everyone.",
     "audio": [("metta-1-talk", "The talk", 534.648), ("metta-1-guided", "The guided meditation", 1829.568)], "timer": "metta-1"},
    {"n": 3, "title": "Evening two: better than a hundred pots of food", "kind": "Talk and guided meditation", "from": "the evening session, day 4",
     "text": "Every action begins with an intention, so half an hour of sincerely wishing others well is a strong brew of good karma. The Buddha says that loving-kindness developed even for the time it takes to pull a cow's udder is more fruitful than giving away three hundred pots of food (<a href=\"read.html#samyutta-nikaya-sn20\">SN 20.4</a>). And yet we don't do it to gain anything. We do it to make the mind beautiful. In the meditation you soften the body and forgive yourself. In one of the rounds you may also include the troublesome one, if and when you feel ready, when it is not too sore.",
     "audio": [("metta-2-talk", "The talk", 537.048), ("metta-2-guided", "The guided meditation", 1907.568)], "timer": "metta-2",
     "after": SUTTA_LOVE},
    {"n": 4, "title": "Don't hold the hot ember", "kind": "Short teaching", "from": "a morning talk, day 4",
     "text": "Why bring the troublesome person to mind at all? You don't need to go into the story. Just forgive, let go and move on: you are bigger than that. Holding the ember only burns your own hand. And try it next time someone cuts you up in traffic.",
     "audio": [("metta-extra-forgiveness", "Listen", 155.568)]},
    {"n": 5, "title": "Evening three: the spear that cannot be bent", "kind": "Talk and guided meditation", "from": "the evening session, day 5",
     "text": "Loving-kindness, compassion, sympathetic joy and equanimity: the four divine abidings, and why there is nothing to fear in letting go of the old sense of self. A mind well developed in loving-kindness is like a sharp spear: no one can bend it back with a bare hand (<a href=\"read.html#samyutta-nikaya-sn20\">SN 20.5</a>). In the meditation you rest in the island of well-being in your heart, forgive, and release the grudge you have been carrying.",
     "audio": [("metta-3-talk", "The talk", 511.56), ("metta-3-guided", "The guided meditation", 1901.568)], "timer": "metta-3"},
    {"n": 6, "title": "Where the self goes", "kind": "Short teaching", "from": "a day talk, day 3",
     "text": "When the sense of duality falls away, what fills the space? Loving-kindness, compassion, sympathetic joy and equanimity. Generosity becomes natural, because giving to others is giving to yourself.",
     "audio": [("metta-extra-divine-abodes", "Listen", 59.568)]},
]
COURSE_HEAD = '''<style>.lk{max-width:820px;margin:0 auto}.lk-l{background:var(--paper);border:1px solid var(--line);border-radius:20px;padding:clamp(18px,3vw,30px);margin:0 0 18px}
.lk-l h2{margin:.1em 0 .2em;font-size:clamp(22px,3vw,28px)}.lk-meta{font:13px var(--sans);color:var(--soft);letter-spacing:.02em}.lk-n{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--mist);font:600 14px var(--sans);margin-right:8px}
.lk-a{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin:12px 0 0;font:14px var(--sans)}.lk-a span{min-width:170px}.lk-a audio{flex:1;min-width:240px;height:40px}
.lk-done .lk-n{background:var(--sun);color:#fff}.lk-tools{margin:14px 0 0;font:14px var(--sans)}
.lk-l h3{margin:34px 0 8px}.sutta{margin:21px 0;padding:13px 21px;border-left:3px solid var(--sun);background:var(--mist);border-radius:0 13px 13px 0}.sutta .v{font-style:italic;padding-left:21px}.sutta .c{font:14px/1.5 var(--sans);color:var(--soft)}.lk-dana{border-color:var(--sun)}.lk-dana .dana-cta{margin:21px 0}</style>'''

def build_course():
    fm = lambda d: f"{round(d / 60)} min" if d >= 90 else f"{round(d)} sec"
    lessons = ''
    for L in COURSE:
        aud = ''.join(f'<div class="lk-a"><span><b>{lbl}</b> · {fm(d)}</span><audio controls preload="none" src="assets/guided/{f}.mp3" data-track="{f}" data-title="{html.escape(L["title"])}"></audio></div>' for f, lbl, d in L['audio'])
        tool = f'<p class="lk-tools"><a href="timer.html?guided={L["timer"]}&amp;intro=0">Sit with this meditation in the timer →</a></p>' if L.get('timer') else ''
        lessons += (f'<article class="lk-l" id="s{L["n"]}" data-lesson="{L["n"]}"><p class="lk-meta"><span class="lk-n">{L["n"]}</span>{L["kind"]} · from {L["from"]}</p>'
                    f'<h2>{L["title"]}</h2><p>{L["text"]}</p>{aud}{tool}{L.get("after", "")}</article>')
    body = (f'<section class="page-hero">{img("fb-marquee-sunset", ALT["fb-marquee-sunset"], eager=True)}<div class="wrap"><h1>A short course in loving-kindness</h1><p>Six sessions with Dmitry, recorded live on retreat at Hardwick.</p></div></section>'
            '<section class="band"><div class="wrap lk">'
            '<p class="lede">Every evening on retreat, as the sun goes down over the meadow, we put the noting aside for half an hour and practise mettā, loving-kindness. These are the real recordings from our May 2026 retreat: three evening talks, three guided meditations, and three short teachings from the day talks.</p>'
            '<p>Take one session a day, or come back to whichever one you need. Sit comfortably, somewhere you won\'t be disturbed. The recordings were made live in the marquee, so you will hear the birds, the wind and, now and then, a passing shower. Your place in each recording is remembered on this device.</p>'
            f'{lessons}'
            + dana_story_html('loving-kindness') + guide_offer_html() + feedback_html('Loving-kindness course', ['Which session spoke to you most?', 'What did you find most helpful?', 'Was anything unclear, too long or missing?', 'What would you like us to share next?']) +
            '<div class="lk-l" style="background:var(--mist);border:0"><h2>Carry it with you</h2><p>Loving-kindness grows with use. Try it in the queue, in traffic, with the person who annoys you most. May all beings be happy. May all beings be free.</p>'
            f'<p><a class="btn ghost" href="timer.html">Open the meditation timer</a> {book_btn("Sit with us in 2027")}</p></div>'
            '<p class="small muted">Talks and guided meditations by Dmitry Glazkov, Sadhama, recorded in May 2026. Please listen and share freely; do not re-upload elsewhere. Sutta references: Bhikkhu Sujato\'s translation on SuttaCentral.</p>'
            '</div></section>')   # the dāna invitation comes right after the last session (dana_story_html)
    js = '''<script>{const K='lk-pos',get=()=>{try{return JSON.parse(localStorage.getItem(K))||{}}catch(e){return{}}},put=o=>{try{localStorage.setItem(K,JSON.stringify(o))}catch(e){}};
const st=get();document.querySelectorAll('audio[data-track]').forEach(a=>{const id=a.dataset.track,art=a.closest('.lk-l');
if(st[id]&&st[id].done)art.classList.add('lk-done');
a.addEventListener('play',()=>{document.querySelectorAll('audio[data-track]').forEach(o=>{if(o!==a)o.pause()});
 const s=get()[id];if(s&&s.t>5&&!s.done&&a.currentTime<1){try{a.currentTime=s.t}catch(e){}}
 if('mediaSession' in navigator){try{navigator.mediaSession.metadata=new MediaMetadata({title:a.dataset.title,artist:'Dmitry Glazkov · Vipassana Retreat UK',album:'A short course in loving-kindness',artwork:[{src:'assets/cover-timer.jpg',sizes:'512x512',type:'image/jpeg'}]})}catch(e){}}});
let last=0;a.addEventListener('timeupdate',()=>{if(Date.now()-last<4000)return;last=Date.now();const o=get();o[id]=Object.assign(o[id]||{},{t:a.currentTime});put(o)});
a.addEventListener('ended',()=>{const o=get();o[id]={t:0,done:true};put(o);art.classList.add('lk-done');
 const all=[...document.querySelectorAll('audio[data-track]')],n=all[all.indexOf(a)+1];if(n&&n.closest('.lk-l')===art){n.play().catch(()=>{})}});});}</script>'''
    ld = [{"@context": "https://schema.org", "@type": "Course", "name": "A short course in loving-kindness (mettā) meditation", "description": "Six free audio sessions with vipassana teacher Dmitry Glazkov, recorded live on a silent retreat at Hardwick Estate: three evening talks, three guided mettā meditations and three short teachings.",
           "provider": ORG, "inLanguage": "en", "isAccessibleForFree": True, "url": DOMAIN + "/loving-kindness.html",
           "hasCourseInstance": {"@type": "CourseInstance", "courseMode": "online", "courseWorkload": "PT3H"}}]
    page('loving-kindness.html', 'Free Loving-Kindness (Mettā) Meditation Course | Vipassana Retreat UK',
         'Six free loving-kindness audio sessions with vipassana teacher Dmitry Glazkov, recorded live on retreat: evening talks, guided mettā and short teachings.',
         body, '', 'fb-marquee-sunset', ld, scripts=js, extra_head=COURSE_HEAD)

# ---------- the Vikruti check-in (dosha quiz) ----------
# The check-in itself is src/dosha.js, which runs on any page with <div data-sadhama-dosha></div> (its home is sadhama.com/dosha).
# Its questions and result pages (functions/_lib/dosha.json) are served as assets/dosha-data.js; ?v= changes when either changes.
def build_dosha():
    data = (ROOT / 'functions' / '_lib' / 'dosha.json').read_text()
    (OUT / 'assets' / 'dosha-data.js').write_text('window.DOSHA=' + json.dumps(json.loads(data), ensure_ascii=False).replace('</', '<\\/') + ';\n')
    v = hashlib.md5(data.encode() + (SRC / 'dosha.js').read_bytes() + (SRC / 'dosha.css').read_bytes()).hexdigest()[:8]
    page('dosha.html', 'Ayurveda Dosha Check-In: What Is Out of Balance Now? | Sadhama',
         'A free 3-minute Ayurveda check-in for your vikruti, your current state: find out whether Vata, Pitta or Kapha is raised right now, why, and five things to do this week.',
         '<div style="padding:21px 0 0"><div data-sadhama-dosha></div></div>', '', 'meadow-salute', canonical='https://sadhama.com/dosha/',
         scripts=f'<script src="assets/dosha.js?v={v}" defer></script>', extra_head='<style>.float-book,.nl-pop{display:none!important}</style>')
    return v

def build_seo(arts):
    urls = ['', 'retreats.html', 'testimonials.html', 'gallery.html', 'articles.html', 'ask-ananda.html', 'library.html', 'teacher.html', 'read.html', 'timer.html', 'loving-kindness.html', 'complete-guide.html', 'courses.html'] + [f'articles/{a["slug"]}.html' for a in arts]
    # lastmod changes only when a page's visible text changes (tools/lastmod.json keeps a fingerprint per page),
    # so Google can trust it instead of seeing every page "updated" on every build
    lmf = ROOT / 'tools' / 'lastmod.json'; lm = json.loads(lmf.read_text()) if lmf.exists() else {}
    today = datetime.date.today().isoformat()
    for u in urls:
        f = OUT / (u or 'index.html'); txt = re.sub(r'<script.*?</script>|<style.*?</style>|<[^>]+>|\s+', ' ', f.read_text(), flags=re.S) if f.exists() else ''
        fp = hashlib.md5(txt.encode()).hexdigest()
        if lm.get(u, {}).get('fp') != fp: lm[u] = {'fp': fp, 'date': today}
    lmf.write_text(json.dumps(lm, indent=1, sort_keys=True))
    sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'<url><loc>{DOMAIN}/{u}</loc><lastmod>{lm[u]["date"]}</lastmod></url>\n' for u in urls) + '</urlset>\n'
    # knot border 3a between the main sections of the home page (2nd to 6th section)
    kb = (SRC / 'knotband.html').read_text(); ix = OUT / 'index.html'; h = ix.read_text(); parts = h.split('<section class="band')
    if len(parts) > 6 and h.count('class="kb"') < 2:
        h = parts[0] + '<section class="band' + parts[1] + ''.join((kb if 1 <= i <= 5 else '') + '<section class="band' + x for i, x in enumerate(parts[2:], 1))
        ix.write_text(h)
    (OUT / 'sitemap.xml').write_text(sm)
    (OUT / 'robots.txt').write_text(f'User-agent: *\nAllow: /\nDisallow: /cdn-cgi/\nSitemap: {DOMAIN}/sitemap.xml\n')

if __name__ == '__main__':
    (OUT / 'assets').mkdir(parents=True, exist_ok=True)
    os.makedirs(os.path.join(OUT, 'brand'), exist_ok=True)
    for f in os.listdir(os.path.join(SRC, 'brand')): shutil.copy(os.path.join(SRC, 'brand', f), os.path.join(OUT, 'brand', f))
    for f in ('buddha-eyes.svg', 'buddha-eyes-white.svg', 'site.css', 'site.js', 'notes.js', 'tips.js', 'spiral-mask.svg', 'ananda.js', 'reader.js', 'tts-worker.js', 'kokoro-worker.js', 'timer.js', 'article-audio.js', 'hls.light.min.js', 'shop.js', 'shop.css', 'dosha.js', 'dosha.css', 'offline.js'):
        shutil.copy(SRC / f, OUT / 'assets' / f)
    # the shop also runs on sadhama.com, where a page may not say its script is UTF-8: keep shop.js plain ASCII (£, ā… as \\u escapes)
    q = OUT / 'assets' / 'shop.js'; q.write_text(''.join(ch if ord(ch) < 128 else '\\u%04x' % ord(ch) for ch in q.read_text(encoding='utf-8')), encoding='ascii')
    (OUT / 'assets' / 'kokoro').mkdir(exist_ok=True); shutil.copy(SRC / 'kokoro' / 'kokoro.web.js', OUT / 'assets' / 'kokoro' / 'kokoro.web.js')
    ttsv = hashlib.md5((SRC / 'tts-worker.js').read_bytes() + (SRC / 'kokoro-worker.js').read_bytes()).hexdigest()[:8]
    for f in ('reader.js', 'timer.js', 'ananda.js'):
        q = OUT / 'assets' / f; q.write_text(q.read_text().replace('__TTSV__', ttsv))
    arts = load_articles()
    build_home(arts); build_retreats(); build_testimonials(); build_gallery(); build_teacher(); build_articles(arts); build_ananda(); build_library(); build_timer(); build_course(); build_guide(); back_page.build(ORG, AUTHOR); build_shop(); build_dosha(); build_seo(arts)
    import build_links; build_links.build(OUT)
    import build_app; build_app.build(OUT, COURSE, GUIDE_STAGES, GUIDE_URL, GUIDE_VIDEO, arts, DOMAIN)
    # Cloudflare Pages serves /page for /page.html (308): use the clean form in absolute URLs (canonical, og, JSON-LD, sitemap)
    clean = re.compile(r'(https://vipassanaretreat\.com/[^"\'<>\s]*?)\.html')
    # relative internal links too, so Google never meets a redirect inside the site
    rel = re.compile(r'((?:href|data-href)=")(?!https?:|mailto:|tel:|#|//)([^"#?]*?)(index)?\.html([#?][^"]*)?"')
    def _rel(m):
        path = m.group(2) or ''
        if m.group(3) and (path == '' or path.endswith('/')):
            path = path or './'
        else:
            path = path + (m.group(3) or '')
        return f'{m.group(1)}{path}{m.group(4) or ""}"'
    jrel = re.compile(r'"((?:\.\./)*(?:articles/|library/)?[a-z0-9-]+)\.html(#[^"]*)?"')
    for f in list(OUT.rglob('*.html')) + [OUT / 'sitemap.xml']:
        t = f.read_text(encoding='utf-8'); n = clean.sub(r'\1', t)
        if f.suffix == '.html':
            n = rel.sub(_rel, n).replace('href="/retreats/"', 'href="/retreats"').replace('href="/retreats/#', 'href="/retreats#').replace('retreats/#', 'retreats#')
            # Cloudflare's email obfuscation turns mailto links into /cdn-cgi/l/email-protection URLs, which robots.txt blocks
            # and Search Console then reports. The address is public anyway, so tell Cloudflare to leave these links alone.
            if '<!--email_off-->' not in n:
                n = re.sub(r'(<body[^>]*>)', r'\1<!--email_off-->', n, count=1).replace('</body>', '<!--/email_off--></body>', 1)
        if n != t: f.write_text(n, encoding='utf-8')
    for f in [OUT / 'assets' / 'ananda-data.json']:
        t = f.read_text(encoding='utf-8'); n = jrel.sub(lambda m: f'"{m.group(1)}{m.group(2) or ""}"', t)
        if n != t: f.write_text(n, encoding='utf-8')
    print('built', len(arts), 'articles')
