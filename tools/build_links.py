"""Builds public/links.html: the Instagram 'link in bio' page. Edit the offers here, then run
   python3 tools/build_links.py   (build_site.py also runs it). Photos: public/img/links/, always shown whole.
   'until' (YYYY-MM-DD) hides a link by itself after that day."""
import html, struct
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
UTM = 'utm_source=instagram&utm_medium=bio&utm_campaign=links'
S, V = 'https://sadhama.com/', 'https://vipassanaretreat.com/'
WT = 'https://www.wetravel.com/trips/'

RETREATS = [
 ('sweat', 'Sweat & Serenity', '28th–31st May', 'Sweat lodge, yoga and Ayurveda. £325', S+'sweatandserenity/', '2027-05-28'),
 ('flow', 'Natural Flow', '23rd–25th July', 'Yoga, fire walk and live music. £270', S+'naturalflow/', '2027-07-23'),
 ('peace', 'Practice of Peace', '27th–30th August', 'Gentle silence, a soft first step. £325', S+'practiceofpeace/', '2027-08-27'),
 ('supper', 'Reset & Restore', '2027 dates soon', 'Twilight supper club at Hardwick House. £85', S+'reset-and-restore-monthly-wellbeing-club/', ''),
]
ABROAD = [
 ('thailand', 'Vipassana in Thailand', '25th–31st January 2027', 'Seven silent days on Koh Phangan', WT+'thailand-vipassana-silent-meditation-retreat-in-koh-phangan-sadhama-rewild-retreats-7915926147', '2027-01-24'),
 ('kerala', 'Kerala Ayurvedic cleanse', '28th Dec – 11th Jan', 'New Year panchakarma in India. From £1,200', S+'new-year-cleanse-kerala/', '2026-12-27'),
]
# Newest article, shown at the top from 'from' to 'until' (YYYY-MM-DD)
ARTICLE = ('tongue-scraping', 'New article', 'Tongue scraping and the Ayurvedic morning routine', 'What matters more than brushing your teeth? Plus the 7-day course for your morning', S+'tongue-scraping/', '2026-12-29', '2027-01-26')
ONLINE = [
 ('vitality', 'Personal Vitality', '5 lessons free, then £88', 'Seven days of yoga, food and breath for your dosha', S+'personalvitality/', ''),
 ('guide', 'Complete Guide to Vipassana', '4 lessons free, then £88', 'Our silent retreat teaching, step by step at home', S+'vipassana-course/', ''),
 ('back', 'Back to Ease', '2 lessons free, then £38', 'Yoga and Ayurveda for lower back pain', V+'back-to-ease', ''),
 ('wellbeing', 'Ayurveda for Your Wellbeing', '5 lessons free, then £88', 'Learn all three doshas, for you and your home', V+'app/?c=ayurveda-for-wellbeing#courses', ''),
 ('teachers', 'Ayurveda for Teachers', '4 lessons free, then £99', 'Learn all three doshas, for the students in your class', V+'app/?c=ayurveda-for-yoga-teachers#courses', ''),
 ('classes', 'Yoga classes & all courses', 'Single classes too', 'Everything we teach online, in one place', S+'online-programmes-2/', ''),
]
MORE = [
 ('sadhama.com', 'All our retreats, and our story', S),
 ('vipassanaretreat.com', 'Silent retreats, articles and Dhamma library', V),
 ('Guest reviews in full', '4.9 ★ from 250+ guests', V+'testimonials'),
 ('Hire our sauna and tents', 'For your own gathering', S+'rental/'),
 ('Write to us', 'info@sadhama.com', 'mailto:info@sadhama.com'),
]
SOCIAL = [('Instagram', 'https://www.instagram.com/sadhamayoga/'), ('YouTube', 'https://www.youtube.com/channel/UCWyHUGYlJ9egYGGUe-HIUsQ'), ('Facebook', 'https://www.facebook.com/sadhamayoga/')]

def u(url):
    if url.startswith('mailto:'): return url
    base, _, frag = url.partition('#')
    return html.escape(base + ('&' if '?' in base else '?') + UTM + ('#' + frag if frag else ''))

def size(name):
    """width and height of a JPEG, so the page never jumps and photos keep their own shape"""
    b = (ROOT / 'public/img/links' / f'{name}.jpg').read_bytes(); i = 2
    while True:
        m, n = b[i+1], struct.unpack('>H', b[i+2:i+4])[0]
        if 0xC0 <= m <= 0xCF and m not in (0xC4, 0xC8, 0xCC):
            h, w = struct.unpack('>HH', b[i+5:i+9]); return f'width="{w}" height="{h}"'
        i += 2 + n

def pic(name, alt='', lazy=True): return f'<img src="img/links/{name}.jpg" {size(name)} alt="{html.escape(alt)}"{" loading=lazy" if lazy else ""}>'
def unt(d): return f' data-until="{d}"' if d else ''
def rows(items):
    return '<ul class="rows">' + ''.join(f'<li{unt(d)}><a class="row" href="{u(l)}"><span class="ph">{pic(p)}</span><span class="tx"><b>{html.escape(t)}</b><em>{html.escape(w)}</em><span>{html.escape(s)}</span></span></a></li>' for p, t, w, s, l, d in items) + '</ul>'

CSS = '''
@font-face{font-family:Newsreader;font-weight:200 800;font-display:swap;src:url(assets/fonts/newsreader-latin-opsz-normal.woff2) format("woff2")}
@font-face{font-family:Newsreader;font-weight:200 800;font-display:swap;src:url(assets/fonts/newsreader-latin-ext-opsz-normal.woff2) format("woff2");unicode-range:U+0100-02BA,U+1E00-1EFF}
@font-face{font-family:"Instrument Sans";font-weight:400;font-display:swap;src:url(assets/fonts/instrument-sans-latin-400-normal.woff2) format("woff2")}
@font-face{font-family:"Instrument Sans";font-weight:600;font-display:swap;src:url(assets/fonts/instrument-sans-latin-600-normal.woff2) format("woff2")}
:root{color-scheme:only light;--ink:#231f20;--soft:#5f5652;--deep:#b8380a;--line:#f0dcc6;--bg:#fffcf7;--brand:linear-gradient(90deg,#f79610,#f7310f)}
*{box-sizing:border-box}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:400 16px/1.5 "Instrument Sans",system-ui,sans-serif}
a{color:inherit;text-decoration:none}img{display:block;max-width:100%;height:auto}[hidden]{display:none!important}
a:focus-visible{outline:3px solid #f7310f;outline-offset:3px}
.frieze{height:34px;background:var(--brand);-webkit-mask:url(assets/orn/sayagata.svg) repeat-x center/34px 34px;mask:url(assets/orn/sayagata.svg) repeat-x center/34px 34px}
main,header{max-width:520px;margin:0 auto;padding:0 18px}
header{text-align:center;padding-top:21px}
header .logo{width:200px;margin:0 auto}
h1{font:500 25.4px/1.2 Newsreader,Georgia,serif;margin:13px auto 0;max-width:15em;text-wrap:balance}
header p{margin:8px auto 0;color:var(--soft);max-width:34ch;text-wrap:balance}
nav{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:21px 0 0}
nav a{display:grid;place-items:center;min-height:47px;border:1.5px solid #f3a35c;border-radius:999px;font-weight:600;background:#fff}
h2{font:500 32.4px/1.15 Newsreader,Georgia,serif;margin:0 auto 21px;width:fit-content;text-align:center;scroll-margin-top:21px}
h2::after{content:"";display:block;width:61.8%;aspect-ratio:12.9;margin:8px auto 0;background:var(--brand);-webkit-mask:url(assets/orn/brush-line.png) center/100% 100% no-repeat;mask:url(assets/orn/brush-line.png) center/100% 100% no-repeat}
h3{font:500 25.4px/1.2 Newsreader,Georgia,serif;margin:34px 0 13px;text-align:center}
.feature{display:block;background:#fff;border:1.5px solid #f3a35c;border-radius:21px;overflow:hidden}
.feature .in{display:block;padding:21px;text-align:center}
.feature .in>span:not(.btn){text-wrap:balance;display:block}
.feature b{display:block;font:500 32.4px/1.15 Newsreader,Georgia,serif}
.feature .d{display:block;margin:8px 0;color:var(--deep);font-weight:600}
.feature .d span{display:block}
.btn{display:grid;place-items:center;min-height:55px;margin-top:21px;padding:8px 21px;border-radius:999px;background:linear-gradient(90deg,#d4500c,#c92a0c);color:#fff;font-weight:600;font-size:18px}
.rows{list-style:none;margin:13px 0 0;padding:0;display:grid;gap:13px}
.row{display:grid;grid-template-columns:38.2fr 61.8fr;gap:13px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:13px;padding:8px}
.row img{width:100%;border-radius:8px}
.tx{display:block;padding-right:5px}.tx b{display:block;font:500 20px/1.2 Newsreader,Georgia,serif}
.tx em{display:block;font-style:normal;font-weight:600;color:var(--deep);font-size:15px;margin-top:3px;line-height:1.35}
.tx span{display:block;color:var(--soft);font-size:15px;line-height:1.35;margin-top:3px}
.free{display:block;text-align:center;padding:34px 21px;border-radius:21px;background:#fdeedd}
.free b{display:block;font:500 25.4px/1.2 Newsreader,Georgia,serif;text-wrap:balance}.free>span:not(.btn){display:block;margin-top:8px;text-wrap:balance}
.two{display:grid;grid-template-columns:1fr 1fr;gap:13px;margin-top:13px}
.two a,.gift{display:block;border:1px solid var(--line);border-radius:13px;background:#fff;padding:21px 13px;text-align:center}
.two b,.gift b{display:block;font:500 20px/1.2 Newsreader,Georgia,serif}.two span,.gift span{display:block;color:var(--soft);font-size:15px;line-height:1.35;margin-top:5px}
.gift{margin-top:21px;padding:13px;border-color:#f3a35c}
.more{list-style:none;margin:21px 0 0;padding:0;border-top:1px solid var(--line)}
.more a{display:block;padding:13px 5px;border-bottom:1px solid var(--line);text-align:center}
.more b{display:block;font-weight:600}.more span{display:block;color:var(--soft);font-size:15px}
.us img{border-radius:21px}
.kb{display:flex;align-items:center;justify-content:center;gap:13px;padding:34px 0}
.kb .k{width:26px;height:26px;flex:none;color:#ef6b1a;--lb:var(--bg)}.kb .c{width:42px;height:42px}
.kb i{flex:1;height:2px;background:linear-gradient(90deg,transparent,#f79610 38.2%,#f7310f)}.kb i:last-child{background:linear-gradient(270deg,transparent,#f79610 38.2%,#f7310f)}
.kb b{width:8px;height:8px;flex:none;border-radius:50%;background:var(--brand)}
footer{margin-top:34px;text-align:center}footer p{margin:0 0 21px;display:flex;justify-content:center;gap:21px;font-weight:600}footer p a{padding:13px 5px}
@media(max-width:350px){nav{gap:5px}nav a{font-size:15px}}
'''
JS = "var t=new Date(),d=new Date(t-t.getTimezoneOffset()*6e4).toISOString().slice(0,10);document.querySelectorAll('[data-until]').forEach(function(e){if(d>e.dataset.until)e.hidden=true});document.querySelectorAll('[data-from]').forEach(function(e){if(d>=e.dataset.from&&!(e.dataset.until&&d>e.dataset.until))e.hidden=false})"

def build(out):
    kb = (ROOT / 'src/knotband.html').read_text()
    p, t, w, sub, l, fr, un = ARTICLE
    art = f'<ul class="rows" data-from="{fr}" data-until="{un}" hidden><li><a class="row" href="{u(l)}"><span class="ph">{pic(p, "Dmitry smiling with his copper tongue scraper", False)}</span><span class="tx"><em>{html.escape(t)}</em><b>{html.escape(w)}</b><span>{html.escape(sub)}</span></span></a></li></ul>'
    lst = ''.join(f'<li><a href="{u(l)}"><b>{html.escape(t)}</b><span>{html.escape(s)}</span></a></li>' for t, s, l in MORE)
    vip = [('31st May – 6th June', '2027-05-31'), ('26th July – 1st August', '2027-07-26'), ('30th August – 5th September', '2027-08-30')]
    page = f'''<!DOCTYPE html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sadhama: retreats, courses and free practice</title>
<meta name="description" content="Every Sadhama retreat, online course and free practice in one place.">
<meta name="robots" content="noindex,follow"><meta name="theme-color" content="#fffcf7">
<meta property="og:title" content="Sadhama: retreats, courses and free practice"><meta property="og:image" content="https://vipassanaretreat.com/img/links/vipassana.jpg">
<link rel="icon" href="assets/favicon.png"><link rel="apple-touch-icon" href="assets/apple-touch-icon.png"><style>{CSS}</style></head><body>
<div class="frieze" role="presentation"></div>
<header><img class="logo" src="assets/sadhama-logo-colour-lg.png" width="320" height="198" alt="Sadhama">
<h1>Yoga, silence and Ayurveda by the river Thames</h1><p>Retreats with Dmitry and Karen, and practice to take home</p>
<nav aria-label="Jump to"><a href="#retreats">Retreats</a><a href="#free">Free</a><a href="#online">Online</a></nav>
{art}
<a class="gift" data-until="2026-12-25" href="{u(S+'christmas-retreat-gift/')}"><b>Give a retreat this Christmas</b><span>With a gift confirmation by email, ready to print</span></a></header>
{kb}
<main><section><h2 id="retreats">Retreats in 2027</h2>
<a class="feature" href="{u(V+'retreats')}">{pic('vipassana', 'White marquee under an old oak in the dawn mist at Hardwick', False)}<span class="in"><b>Insight Vipassana</b><span>Seven days of silent meditation at Hardwick</span><span class="d">{''.join(f'<span{unt(d)}>{t}</span>' for t, d in vip)}</span><span>£149, with the teaching offered for dāna (donation)</span><span class="btn">See the silent retreats</span></span></a>
{rows(RETREATS)}
<div data-until="{max(x[5] for x in ABROAD)}"><h3>This winter, further away</h3>{rows(ABROAD)}</div></section>
{kb}
<section><h2 id="free">Start free</h2>
<a class="free" href="{u(S+'dosha/')}"><b>What is out of balance in you right now?</b><span>Take the Ayurveda check-in and get five things to do about it this week</span><span class="btn">Start the 3-minute quiz</span></a>
<div class="two"><a href="{u(V+'app/')}"><b>Sadhama app</b><span>Meditation timer, library and daily practice</span></a><a href="{u(V+'loving-kindness')}"><b>Loving-kindness</b><span>A short guided course with Dmitry</span></a></div></section>
{kb}
<section><h2 id="online">Online courses</h2>{rows(ONLINE)}</section>
{kb}
<section class="us"><h2>Dmitry &amp; Karen</h2>{pic('karen-dmitry', 'Karen and Dmitry by the river Thames at Hardwick')}<ul class="more">{lst}</ul></section></main>
<footer><p>{''.join(f'<a href="{l}">{n}</a>' for n, l in SOCIAL)}</p><div class="frieze" role="presentation"></div></footer>
<script>{JS}</script></body></html>
'''
    (Path(out) / 'links.html').write_text(page)

if __name__ == '__main__': build(ROOT / 'public')
