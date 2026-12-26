"""Landing page of the course Back to Ease (yoga and Ayurveda for lower back pain): https://sadhama.com/back-to-ease/
Dima, 26th December 2026: the page lives on sadhama.com. vipassanaretreat.com/back-to-ease redirects there (public/_redirects).
This file writes three things:
  content/sadhama/back-to-ease.html   the words: ONE Custom HTML block of the sadhama.com page. After a change, paste it there (WordPress connector)
  public/assets/back-course.css, .js  look and buttons, loaded by that page: they change with a normal push (bump A)
The course itself lives in Cloudflare KV under the id foundation-for-growth. The lesson texts are paid and never go in this repo:
this page only describes them. The sample clip and the lunge pictures come from lesson l04, which is free.
Dima's story: his own words from the February 2026 interview and his Russian bio, lightly tidied."""
import html, json, re
from pathlib import Path

COURSE = 'foundation-for-growth'
PAGE = 'https://sadhama.com/back-to-ease/'
SITE = 'https://vipassanaretreat.com'
PRICE, N, FREE = 38, 11, 2
A = 1   # version of back-course.css and .js
V = 2   # picture version: Cloudflare keeps pictures for 30 days, so change this when a picture changes
APP = f'https://vipassanaretreat.com/app/?c={COURSE}#courses'
CLIP = f'{SITE}/api/media?course={COURSE}&lesson=l04&file=l04-psoas-turn-first-side.mp4'
YT = 'fDkU21npsCw'

QUOTES = [('Karen S.', 'Practice of Peace retreat', 'I learnt so much in a simple, practical and humourous way.'),
          ('Tracy E.', 'Practice of Peace retreat', 'Dimitri is an excellent teacher, knowledgeable and funny'),
          ('Sahra W.', 'Insight Vipassana retreat', 'I am now doing daily meditation and trying to fit yoga in when I can as a result.')]

MOMENTS = [('Before you get up', 'You swing your legs out of bed and the back says no.', 'A ten-minute stretch you do in bed, under the blanket if you like.'),
           ('Four in the afternoon', 'You have been in the chair since lunch, and the lower back begins to pull.', 'One short stretch for each side. Two to four minutes, then back to your day.'),
           ('A sore evening', 'You don\'t want exercise. You want warmth.', 'A cloth soaked in hot oil, or the Shakti mat, until the back feels hot.'),
           ('A scan in the drawer', 'It says “bulging disc”, and nobody explained what to do with it.', 'Three questions for your doctor, and how to work with each side.')]

STAGES = [
 ('Begin here', 'seated-first-side', 'Dmitry sitting with the legs wide, bending sideways over one leg and looking up under the arm', True, [
  ('Look After Your Back First', 'Where to begin when it is sore today, when it comes and goes, or when it is fine and you want to keep it so. And when to see a doctor.'),
  ('Quick Relief: Four Stretches for the Lower Back', 'The psoas and the side of the back. Ten short clips, one for each side, so you can open one and do it with me.')]),
 ('Build the support', 'half-bridge', 'Dmitry in a low half bridge: lying on his back, feet on the floor, the hips lifted', False, [
  ('Breath & Backbone', 'A 22-minute guided practice and a talk: let the breath make the spine longer, and build the muscles that hold it.'),
  ('Hara Kriya', 'A 13-minute practice for the navel centre, with a self-test.'),
  ('A Bulging Disc: Find Your Side', 'Which side to strengthen, which side to stretch, and what to leave out.')]),
 ('Warm oil and circulation', 'pouring-oil', 'Golden oil poured into a ring of dough on the lower back', False, [
  ('Choosing and Warming Your Oil', 'Sesame, coconut or a herbal oil: which one for you, and how hot.'),
  ('Spine Vasti at Home', 'For two people. A pool of hot oil on the lower back, inside a ring of dough, in seven steps with pictures.'),
  ('The Warm Oil Cloth', 'For one person. Muslin, a bowl of oil and half an hour.'),
  ('The Shakti Mat', 'How to lie on it until the back feels hot, and who should leave it out.')]),
 ('Make it yours', 'side-of-the-back', 'Dmitry sitting with one leg long, bending sideways over it with one arm over the head', False, [
  ('Wake Up the Back Before You Get Up', 'The class you do in bed.'),
  ('Your 40-Day Plan', 'What to do each day, each week, and on the days when it hurts.')])]

FAQ = [
 ('Is it for beginners?', 'Yes. Every stretch has an easier version, and you are asked to use only half of the capacity you have today. If something feels difficult, you lean towards it, or you skip it.'),
 ('How much time do I need?', 'The heart of it is one 22-minute practice a day. On a busy day, one stretch takes two to four minutes. Little and often is better than a long session once a week.'),
 ('Do I need any equipment?', 'A mat or a carpet, and a folded blanket for the knee. For the oil lessons: oil, a piece of muslin, and flour for the dough. The Shakti mat is optional, and you buy it yourself.'),
 ('I live alone. Can I do the oil?', 'Yes. The spine vasti needs a helper, but the warm oil cloth is made for doing by yourself.'),
 ('I have a bulging or slipped disc. Is it safe for me?', 'Please ask your doctor or physiotherapist first. There is a lesson about bulging discs that helps you ask the right questions, and it tells you which exercises to leave out.'),
 ('Will it take my pain away?', 'I can\'t promise that. Every back is different. What I can give you are simple tools, step by step. Begin with the two free lessons and see how your own back answers.'),
 ('How long do I have access?', 'For life, with one payment. You watch it in the Sadhama app on your phone, tablet or computer, and you can download lessons and use them offline.'),
 ('What if it isn\'t for me?', 'Write to <a href="mailto:info@sadhama.com">info@sadhama.com</a> within 14 days of buying and we will refund you in full, as long as you have opened no more than a quarter of the paid lessons (2 of the 9).')]

CSS = '''/* the landing page of Back to Ease on sadhama.com; written by tools/back_page.py. Everything is scoped to .bk */
body:has(.bk) .entry-header,body:has(.bk) .page-header{display:none}
body:has(.bk){overflow-x:clip}
.entry-content>.bk,.bk{--g:clamp(26px,5vw,55px);--ink:#231f20;--soft:#5f5652;--line:#f0dcc6;--paper:#fff;--mist:#fdf6ef;--sun:#f15a29;--sun-deep:#b8380a;--btn:linear-gradient(90deg,#d4500c,#c92a0c);
 --sans:Roboto,-apple-system,"Segoe UI",sans-serif;--serif:"Roboto Condensed",Roboto,"Segoe UI",sans-serif;
 width:100vw;max-width:100vw!important;margin:0 calc(50% - 50vw)!important;color:var(--ink);font:400 18px/1.618 var(--sans)}
.bk *{box-sizing:border-box;min-width:0}
.entry-content .bk p,.entry-content .bk li{line-height:1.618}.entry-content .bk p{margin:0 0 1em}
.bk p,.bk li{font-size:inherit}
.bk h1,.bk h2,.bk h3,.entry-content .bk h2,.entry-content .bk h3{font-family:var(--serif);font-weight:700;color:var(--ink);line-height:1.13;text-wrap:balance;margin:0 0 .5em;letter-spacing:0}
.entry-content .bk h2,.bk h2{font-size:clamp(28px,3.6vw,42px)}.entry-content .bk h3,.bk h3{font-size:24px}
.bk a{color:var(--sun-deep);text-underline-offset:3px}
.bk .wrap{max-width:1160px;margin:0 auto;padding:0 max(5vw,18px)}
.bk .band{padding:clamp(42px,6vw,89px) 0}.bk .mist{background:var(--mist)}
.bk .oak{background:var(--btn);color:#fff}.bk .oak a:not(.btn){color:#fff}
.bk .band h2::after{content:"";display:block;width:144px;aspect-ratio:12.9;margin-top:.32em;background:linear-gradient(90deg,#f79610,#f7310f);-webkit-mask:url(https://vipassanaretreat.com/assets/orn/brush-line.png) no-repeat left/100% 100%;mask:url(https://vipassanaretreat.com/assets/orn/brush-line.png) no-repeat left/100% 100%}
.entry-content .bk .lede{font-size:clamp(19px,1.9vw,22px);line-height:1.5;color:var(--soft);max-width:44em}
.bk .muted{color:var(--soft)}.entry-content .bk .small{font-size:15px}
.bk .btn{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 26px;border-radius:999px;font:600 17px var(--sans);text-decoration:none;border:0;cursor:pointer;white-space:nowrap}
.bk .btn.book{background:var(--btn);color:#fff}.bk .btn.book:hover{filter:brightness(1.08)}
.bk .btn.ghost{background:#fff;color:var(--sun-deep);border:1.5px solid currentColor}
.bk .oak .btn.book{background:#fff;color:var(--sun-deep)}
.bk :focus-visible{outline:3px solid var(--sun);outline-offset:2px}
.bk .ticks{list-style:none;padding:0;margin:0;display:grid;gap:10px}.bk .ticks li{padding-left:28px;position:relative}
.bk .ticks li::before{content:"";position:absolute;left:4px;top:.6em;width:10px;height:10px;border-radius:50%;background:var(--sun)}.bk .cg-not li::before{background:#d8c3ad}
.bk .faq details{border-bottom:1px solid var(--line);padding:6px 0}
.bk .faq summary{cursor:pointer;font:600 18px/1.4 var(--sans);padding:12px 32px 12px 0;list-style:none;position:relative;min-height:44px}
.bk .faq summary::-webkit-details-marker{display:none}.bk .faq summary::after{content:"+";position:absolute;right:4px;top:8px;font-size:24px;color:var(--sun-deep)}.bk .faq [open] summary::after{content:"\\2013"}
.bk .faq p{color:var(--soft)}
.bk .cg-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr));gap:26px}
.bk .cg-card{background:#fff;border:1px solid var(--line);border-radius:18px;padding:clamp(21px,3vw,34px)}
.bk .cg-price{max-width:560px;margin:0 auto;background:#fff;border:2px solid var(--sun);border-radius:21px;padding:clamp(26px,4vw,42px)}
.entry-content .bk .amt{font:700 55px/1.1 var(--serif);margin:0}.bk .cg-price .ticks{margin:26px 0}.entry-content .bk .cg-guar{font-size:15px;margin-top:21px}
.bk .cg-video{position:relative;aspect-ratio:16/9;border-radius:18px;overflow:hidden;background:#000}
.bk .cg-video img,.bk .cg-video iframe{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border:0}
.bk .cg-video button{position:absolute;inset:0;width:100%;height:100%;background:none;border:0;cursor:pointer;display:grid;place-items:center;color:#fff}
.bk .cg-video span{display:grid;place-items:center;width:84px;height:84px;border-radius:50%;background:var(--sun);font-size:30px;padding-left:6px}
.bk .cg-sticky{position:fixed;left:0;right:0;bottom:0;z-index:40;display:flex;gap:16px;align-items:center;justify-content:center;padding:10px 16px calc(10px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid var(--line);transform:translateY(110%);visibility:hidden;transition:transform .25s,visibility .25s}
.bk .cg-sticky.on{transform:none;visibility:visible}.entry-content .bk .cg-sticky p{margin:0;font-size:16px}
@media(max-width:600px){.bk .cg-sticky p{display:none}.bk .cg-sticky .btn{width:100%}}
.bk h2{max-width:22ch}.bk .mid h2,.bk .mid .lede{margin-inline:auto;text-align:center}
.bk-hero{padding:clamp(26px,5vw,68px) 0 clamp(34px,6vw,68px)}
.bk-hero .wrap,.bk-68{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.618fr);gap:var(--g);align-items:center}
.bk-68.flip{grid-template-columns:minmax(0,1.618fr) minmax(0,1fr)}
.bk-hero h1{font-size:clamp(46px,6.4vw,84px);line-height:1;margin:.12em 0 .2em}
.bk-hero h1 small{display:block;font-size:clamp(21px,2.2vw,28px);line-height:1.25;font-weight:500;color:var(--sun-deep);margin-top:.5em;letter-spacing:0}
.bk-k{font:600 13px var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--sun-deep);margin:0 0 8px}
.bk img{display:block;width:100%;height:auto;border-radius:18px}
.bk figure{margin:0}.bk figcaption{font:15px/1.45 var(--sans);color:var(--soft);margin-top:10px}.bk figcaption b{color:var(--ink);display:block;font-size:17px}
.bk-cta{display:flex;flex-wrap:wrap;gap:12px 20px;align-items:center;margin:26px 0 0}
.bk-facts{list-style:none;margin:26px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:6px 20px;font:15px var(--sans);color:var(--soft)}
.bk-facts li::before{content:"✓ ";color:var(--sun)}
.bk-rows{margin:34px 0 0;border-top:1px solid var(--line)}
.bk-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.618fr);gap:8px var(--g);padding:26px 0;border-bottom:1px solid var(--line)}
.bk-row h3{margin:0;font-size:clamp(21px,2.4vw,27px)}.bk-row p{margin:0}.bk-row p+p{margin-top:6px;font-weight:600}
.bk-three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:26px;margin-top:34px}
.bk-three img{aspect-ratio:4/3;object-fit:cover}
.bk-three h3{margin:18px 0 6px}.bk-three p{margin:0}
.bk video{display:block;width:100%;aspect-ratio:16/9;border-radius:18px;background:#000}
.bk-story p:not(.bk-k){font:400 clamp(18px,1.7vw,20px)/1.618 var(--serif);max-width:62ch}
.bk-stage{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.618fr);gap:var(--g);align-items:start;padding:42px 0;border-top:1px solid var(--line)}
.bk-stage>img{aspect-ratio:1.5;object-fit:cover;object-position:0 50%}
.bk-stage h3{margin:0 0 6px;font-size:clamp(23px,2.7vw,30px)}
.bk-stage ol{list-style:none;margin:0;padding:0}.bk-stage li{padding:14px 0}.bk-stage li+li{border-top:1px solid var(--line)}
.bk-stage li b{display:block;font-size:18px}.bk-stage li span{color:var(--soft)}
.bk-tag{display:inline-block;font:600 13px var(--sans);color:#fff;background:#b4520f;border-radius:99px;padding:4px 12px;margin-left:10px;vertical-align:middle;letter-spacing:0}
.bk-half{text-align:center}.bk-half p.big{font:500 clamp(28px,4.4vw,50px)/1.2 var(--serif);max-width:20ch;margin:0 auto 18px;text-wrap:balance}.bk-half p{max-width:54ch;margin-inline:auto}
.bk-quotes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:26px;margin-top:26px}
.bk-quotes blockquote{margin:0;padding:26px;border:1px solid var(--line);border-radius:18px;background:var(--paper);display:flex;flex-direction:column;justify-content:space-between}
.bk-quotes blockquote p{font:italic 19px/1.5 var(--serif);margin:0 0 14px}.bk-quotes cite{font:600 14px var(--sans);color:var(--soft)}
.bk .cg-price .btn{width:100%}.bk .cg-price .btn+.btn{margin-top:12px}.bk-err{color:#a3230c;font:15px var(--sans);margin:10px 0 0}
.bk .cg-price .amt{color:var(--sun-deep)}.bk .cg-price{border-color:var(--sun)}
.bk .cg-sticky p{white-space:nowrap}
@media(max-width:820px){.bk-hero .wrap,.bk-68,.bk-68.flip,.bk-stage,.bk-row{grid-template-columns:minmax(0,1fr)}.bk-hero figure{order:-1}
.bk-three{grid-template-columns:minmax(0,1fr)}.bk-quotes{grid-template-columns:minmax(0,1fr)}.bk-stage{gap:21px;padding:34px 0}.bk-cta .btn{width:100%}}
.bk .cg-video{width:100%}.entry-content .bk .oak p{margin-inline:auto;text-align:center;max-width:44em}
.entry-content .bk figure+h3,.entry-content .bk img+h3{margin-top:21px}
'''


def pic(name, alt, small=False, eager=False):
    return f'<img src="{SITE}/img/back/{name}{"-sm" if small else ""}.webp?v={V}" alt="{html.escape(alt)}"{"" if eager else " loading=lazy"}>'


def build(org, author):
    said = ' '.join(r['text'] for r in json.loads((Path(__file__).parent.parent / 'content/reviews.json').read_text()))
    for n, _, q in QUOTES:
        assert q in said, f'review line of {n} is not word for word'
    assert sum(len(s[4]) for s in STAGES) == N
    third = True
    free = '<a class="btn book" href="%s">Start the 2 free lessons</a>' % APP
    buy = lambda cls='btn ghost', label=f'Get the full course · £{PRICE}': f'<button type="button" class="{cls}" data-buy>{label}</button>'
    fig3 = lambda items: '<div class="bk-three">' + ''.join(f'<figure>{pic(n, a, third)}<figcaption><b>{b}</b>{t}</figcaption></figure>' for n, a, b, t in items) + '</div>'
    moments = ''.join(f'<div class="bk-row"><h3>{a}</h3><div><p>{b}</p><p>{c}</p></div></div>' for a, b, c in MOMENTS)
    stages = ''.join(f'<div class="bk-stage">{pic(im, alt, True)}<div><h3>{t}{"<span class=bk-tag>Free</span>" if fr else ""}</h3><ol>'
                     + ''.join(f'<li><b>{html.escape(a)}</b><span>{b}</span></li>' for a, b in ls) + '</ol></div></div>' for t, im, alt, fr, ls in STAGES)
    quotes = ''.join(f'<blockquote><p>“{html.escape(q)}”</p><cite>{n} · {r}</cite></blockquote>' for n, r, q in QUOTES)
    faq = ''.join(f'<details class="faq-item"><summary>{q}</summary><p>{a}</p></details>' for q, a in FAQ)
    body = f'''<div class="bk">
<section class="bk-hero"><div class="wrap"><div>
<p class="bk-k">Online course with Dmitry Glazkov</p>
<h1>Back to Ease<small>Yoga and Ayurveda for lower back pain</small></h1>
<p class="lede">Short stretches, a daily breath practice and hot oil, for a back that complains after a day in the chair or first thing in the morning.</p>
<div class="bk-cta">{free}<a href="#join">Full course · £{PRICE}</a></div>
<ul class="bk-facts"><li>{N} lessons</li><li>Suits beginners</li><li>One payment, lifetime access</li></ul>
</div><figure>{pic("by-the-river", "Dmitry in a low lunge on the grass by the river, leading two people through the stretch", eager=True)}</figure></div></section>

<section class="band mist"><div class="wrap"><h2>When does your back speak to you?</h2>
<p class="lede">A back rarely asks for one big heroic effort. It asks for small things, done often. So there is something here for each part of the day.</p>
<div class="bk-rows">{moments}</div></div></section>

<section class="band" id="try"><div class="wrap bk-68"><div><p class="bk-k">Try it now, one minute</p><h2>Where is the pain? In the back. So where do we stretch? In the front.</h2>
<p>The psoas is a deep muscle. It begins at your lower vertebrae and ends at the top of the thigh bone. When you sit, it stays shortened, hour after hour. Then you stand up, and it pulls on your lower back.</p>
<p>Knee down on something soft. Let the hips move forward and down, then turn a little. Stay at half of what you could do. A sharp pain means stop.</p></div>
<div><video controls playsinline preload="none" poster="{SITE}/img/back/clip.webp?v={V}" src="{CLIP}" aria-label="A one-minute low lunge with a turn, first side, with Dmitry"></video>
<p class="small muted" style="margin:10px 0 0">From the free lesson Quick Relief. The second side is waiting for you there.</p></div></div></section>

<section class="band mist bk-story"><div class="wrap bk-68 flip"><div><p class="bk-k">Why I made this course</p><h2>I fell in the Siberian snow</h2>
<p>Years ago I went snowboarding in Siberia with friends. A couple of days on the train, then a drive through the night, to high mountains where the snow can be seven metres deep. On the way, through the falling snow, I saw the name of a village on a road sign. It was the village where my father was born. I had never been there.</p>
<p>On that trip I fell on my tailbone, and a severe pain came into my lower back.</p>
<p>That was the moment I thought: I need to start doing something for my body. So I came to yoga, to protect my back and my spine. Later came Ayurveda, with its oil and its warmth.</p>
<p>I have kept my lower back healthy with these principles and this method. They are what I share with you in this course.</p>
<p class="small muted" style="font:14px/1.5 var(--sans)">This is my own experience. Your back is yours, so go at its pace.</p></div>
<figure><img src="{SITE}/img/dmitry-portrait-sm.jpg" alt="Dmitry Glazkov smiling at Hardwick House" loading=lazy><figcaption><b>Dmitry Glazkov</b>Yoga, Ayurveda and meditation teacher, co-founder of Sadhama</figcaption></figure></div></section>

<section class="band"><div class="wrap"><h2>Stretch. Strengthen. Warm.</h2><p class="lede">Three simple things, and each one helps the others.</p>
<div class="bk-three">
<div>{pic("wake-2-stretch", "Dmitry in a long lunge, one hand on the front knee, turning towards the front leg", third)}<h3>Stretch</h3><p>Make space in the muscles that pull on the lower back when you sit all day: the psoas and the side of the back.</p></div>
<div>{pic("lengthen", "Dmitry lying on his front, arms long in front of him, the chest slightly raised", third)}<h3>Strengthen</h3><p>Build the support around the spine, so the back has something to rest on. The breath leads, and the muscles follow.</p></div>
<div>{pic("squeeze-cloth", "Two hands squeeze an oil-soaked muslin cloth over a small bowl of oil standing in hot water", third)}<h3>Warm</h3><p>In Ayurveda the lower back is a home of Vata: dry, cold and restless. Its medicine is hot, oily, slow and regular.</p></div>
</div></div></section>

<section class="band oak bk-half"><div class="wrap"><p class="big">Use 50% of your capacity. The capacity you have today, not yesterday.</p>
<p>It is one of the best pieces of advice from Ayurveda. You will see me in the full posture, and you don\'t have to look like me. Lean towards it, rest your hands on your knee, or skip it today. Steadily and safely, not in one burst.</p></div></section>

<section class="band" id="inside"><div class="wrap"><h2>What is in the course</h2><p class="lede">{N} lessons with videos, pictures and texts. Most of the texts can also be listened to, so you can lie down and close your eyes.</p>
{stages}
<div class="bk-cta" style="justify-content:center">{free}{buy()}</div></div></section>

<section class="band mist"><div class="wrap"><h2>A look inside</h2><p class="lede">One low lunge in three steps, from the free lesson.</p>
{fig3([("arm-1-reach", "Dmitry in a low lunge, one arm stretched up and over", "Reach", "The arm goes up and away, and the whole side of the body grows long."),
       ("arm-2-lift-the-chest", "Dmitry in the low lunge, chest lifted, looking up", "Lift the chest", "Look up, if your neck likes it. Or stay where it is comfortable."),
       ("arm-3-turn", "Dmitry in the low lunge, one hand on the floor, looking back over the shoulder", "Look back", "Can you see the heel of your back leg? Relax the hips down.")])}
<p class="lede" style="margin-top:55px">And hot oil at home, step by step.</p>
{fig3([("warming-oil", "A small bowl of golden oil standing in a pan of hot water", "Warm it through water", "Hot, but not burning. Your wrist tells you when it is right."),
       ("dough-seamless", "Two hands open a strip of dough into a long oval ring", "Open the dough into a ring", "One piece, without a seam, so the oil stays where it should."),
       ("cloth-on-back", "A person lying on the belly with an oil-soaked cloth across the lower back", "Or use a simple cloth", "By yourself. Hot, warm, cool, change.")])}
<p class="small muted" style="margin:21px 0 0">The pictures of the oil, the dough and the cloth are illustrations made for the course.</p></div></section>

<section class="band"><div class="wrap bk-68"><div><p class="bk-k">From our Kerala retreat</p><h2>“I\'m like a spring lamb at the moment”</h2>
<p>He is a scientist, and he came to our Ayurvedic retreat in Kerala with a painful knee that became inflamed every week or so. In this film he tells you how he felt after the treatments there.</p>
<p>It was his knee, not his back, and it was done in a clinic. Hot oil is at the heart of Ayurvedic treatment, for the knee and for the back. In the course you learn a simple version for home.</p></div>
<div class="cg-video" data-yt="{YT}"><img src="https://i.ytimg.com/vi/{YT}/hqdefault.jpg" alt="A guest of our Kerala retreat talking about his knee" loading="lazy"><button type="button" aria-label="Play the guest\'s story"><span>▶</span></button></div></div></section>

<section class="band mist"><div class="wrap"><h2>Is it for you?</h2><div class="cg-two" style="margin-top:26px">
<div class="cg-card"><h3>Yes, if…</h3><ul class="ticks"><li>your lower back is stiff, tired or sore, and it comes and goes</li><li>you sit a lot, for work or for meditation</li><li>your back is fine today and you want to keep it so</li><li>you prefer a few minutes a day to an hour at the gym</li></ul></div>
<div class="cg-card"><h3>See a doctor first, if…</h3><ul class="ticks cg-not"><li>the pain came after an accident, or came on suddenly and is severe</li><li>it runs down the leg, or you feel numb or weak</li><li>it has not improved after a few weeks</li><li>you are pregnant, or have osteoporosis, a slipped disc, a recent fracture or an operation</li></ul>
<p class="small muted" style="margin:16px 0 0">New numbness between the legs, weakness in both legs, or new trouble with the bladder or bowel: go to A&amp;E. <a href="https://www.nhs.uk/conditions/back-pain/" target="_blank" rel="noopener">NHS advice on back pain</a>. This course is self-care and does not replace a doctor.</p></div></div></div></section>

<section class="band"><div class="wrap"><h2>What our guests say</h2><p class="lede">This course is new, so nobody has reviewed it yet. These lines are from people who have practised with us on retreat.</p>
<div class="bk-quotes">{quotes}</div><p style="margin-top:22px">★ 4.9 from over 250 guest reviews on Google, BookRetreats and WeTravel. <a href="{SITE}/testimonials">Read more reviews</a></p></div></section>

<section class="band mist" id="join"><div class="wrap"><div class="cg-price"><p class="bk-k">Back to Ease</p><p class="amt">£{PRICE}</p><p class="small muted" style="margin:0">One payment · no subscription · yours for life</p>
<ul class="ticks"><li>Four short stretches for the day, one clip for each side</li><li>Two guided practices, 22 and 13 minutes, with talks</li><li>Hot oil at home: with a helper, or by yourself</li><li>The Shakti mat, and a lesson about bulging discs</li><li>A stretch before you get up, and a plan for 40 days</li></ul>
{buy('btn book', 'Get the full course')}<a class="btn ghost" href="{APP}">Start the 2 free lessons</a>
<p class="cg-guar"><b>Our promise.</b> If it isn\'t right for you, write to us within 14 days of buying and we will refund you in full, as long as you have opened no more than a quarter of the paid lessons (2 of the 9).</p>
<p class="small muted" style="margin:14px 0 0">A question first? <a href="mailto:info@sadhama.com">info@sadhama.com</a></p></div></div></section>

<section class="band"><div class="wrap" style="max-width:820px"><h2>Questions</h2><div class="faq">{faq}</div></div></section>

<section class="band oak bk-half"><div class="wrap"><p class="big">Little and often. The back likes little and often.</p><p>Put one hand on your lower back. Take three slow breaths and feel the hand move. You have begun.</p><p style="margin-top:26px">{free}</p></div></section>
<div class="cg-sticky" id="cg-sticky" aria-hidden="true"><p><b>Back to Ease</b> · £{PRICE}, 2 lessons free</p>{free}</div></div>'''
    js = '''(()=>{const v=document.querySelector('.bk .cg-video');v.querySelector('button').addEventListener('click',()=>{v.innerHTML='<iframe src="https://www.youtube-nocookie.com/embed/'+v.dataset.yt+'?autoplay=1&rel=0" title="A guest of our Kerala retreat" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>'});
// buying opens Stripe straight from this page; "Back" on Stripe returns here
document.querySelectorAll('[data-buy]').forEach(b=>b.addEventListener('click',async()=>{const was=b.textContent;b.disabled=true;b.textContent='Opening secure checkout…';
let msg='Checkout could not open. Please check your connection and try again.';
try{const r=await fetch('SITE/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({course:'COURSE',back:location.href})}),j=await r.json().catch(()=>({}));if(j.url){location.href=j.url;return}msg='Checkout could not open. Please try again, or write to info@sadhama.com.'}catch(e){}
b.disabled=false;b.textContent=was;let p=b.parentNode.querySelector('.bk-err');if(!p){p=document.createElement('p');p.className='bk-err';p.setAttribute('role','alert');b.after(p)}p.textContent=msg}));
addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
const s=document.getElementById('cg-sticky'),h=document.querySelector('.bk-hero'),j=document.getElementById('join');if('IntersectionObserver' in window){let hv=true,jv=false;const up=()=>{const on=!hv&&!jv;s.classList.toggle('on',on);s.setAttribute('aria-hidden',!on);s.inert=!on};s.inert=true;
new IntersectionObserver(e=>{hv=e[0].isIntersecting;up()}).observe(h);new IntersectionObserver(e=>{jv=e[0].isIntersecting;up()}).observe(j)}
const l=document.createElement('script');l.type='application/ld+json';l.textContent=JSON.stringify(LD);document.head.append(l)})();'''.replace('COURSE', COURSE).replace('SITE', SITE)
    desc = f'An online course for lower back pain: short yoga stretches, a daily breath practice and hot oil at home, with Dmitry Glazkov. {N} lessons, £{PRICE}. The first two are free.'
    ld = [{"@context": "https://schema.org", "@type": "Course", "name": "Back to Ease: Yoga and Ayurveda for Lower Back Pain", "description": desc, "provider": org, "instructor": author, "inLanguage": "en",
           "url": PAGE, "image": f"{SITE}/img/back-to-ease-cover.jpg",
           "offers": {"@type": "Offer", "price": str(PRICE), "priceCurrency": "GBP", "category": "Paid", "url": PAGE, "availability": "https://schema.org/InStock"},
           "hasCourseInstance": {"@type": "CourseInstance", "courseMode": "online", "courseWorkload": "P40D"}},
          {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": re.sub('<[^>]+>', '', a)}} for q, a in FAQ]}]
    root = Path(__file__).parent.parent
    (root / 'public/assets/back-course.css').write_text(CSS)
    (root / 'public/assets/back-course.js').write_text(js.replace('LD)', json.dumps(ld, ensure_ascii=True) + ')'))
    out = root / 'content/sadhama/back-to-ease.html'; out.parent.mkdir(exist_ok=True)
    out.write_text('<!-- wp:html -->\n' + f'<link rel="stylesheet" href="{SITE}/assets/back-course.css?v={A}">\n' + re.sub(r'\n{2,}', '\n', body) + f'\n<script defer src="{SITE}/assets/back-course.js?v={A}"></script>\n<!-- /wp:html -->\n')
