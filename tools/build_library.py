#!/usr/bin/env python3
"""Build the 8-collection Dhamma library (Bhikkhu Sujato, CC0) for vipassanaretreat.com.
Outputs: out/library/<book>/<chunk>.json (HTML for the online reader + TTS),
         out/library/<book>/index.json, out/downloads/<book>.epub and .txt
"""
import json, re, sys, html, zipfile, uuid
from pathlib import Path

SRC = Path(sys.argv[1]); OUT = Path(sys.argv[2])
TR = SRC / 'translation/en'; H = SRC / 'html/pli/ms'
HIDX = {f.name[:-len('_html.json')]: f for f in H.rglob('*_html.json')}
SUJ = 'Bhikkhu Sujato'

# basket: sutta | vinaya ; mode: dirs | each | group:N | prefix | all | vibhanga
BOOKS_ALL = [
  dict(slug='digha-nikaya', code='dn', base='sujato/sutta/dn', tr=SUJ, basket='sutta', mode='each', title='Dīgha Nikāya', en='The Long Discourses',
       blurb='34 long discourses, including the Mahāsatipaṭṭhāna Sutta (DN 22) and the Buddha\'s last days (DN 16).'),
  dict(slug='majjhima-nikaya', code='mn', base='sujato/sutta/mn', tr=SUJ, basket='sutta', mode='group:10', title='Majjhima Nikāya', en='The Middle Discourses',
       blurb='152 discourses of middle length, among them the Satipaṭṭhāna Sutta (MN 10), the heart of vipassana practice.'),
  dict(slug='samyutta-nikaya', code='sn', base='sujato/sutta/sn', tr=SUJ, basket='sutta', mode='dirs', title='Saṁyutta Nikāya', en='The Linked Discourses',
       blurb='Short discourses grouped by theme — including the Satipaṭṭhāna and Ānāpāna saṁyuttas that the vipassana method comes from.'),
  dict(slug='anguttara-nikaya', code='an', base='sujato/sutta/an', tr=SUJ, basket='sutta', mode='dirs', title='Aṅguttara Nikāya', en='The Numbered Discourses',
       blurb='Teachings arranged by number, from the Ones to the Elevens: practical, direct guidance for daily life and practice.'),
  dict(slug='khuddakapatha', code='kp', base='sujato/sutta/kn/kp', tr=SUJ, basket='sutta', mode='all', title='Khuddakapāṭha', en='The Short Passages',
       blurb='Nine short texts chanted daily across the Theravāda world, including the Mettā and Maṅgala Suttas.'),
  dict(slug='dhammapada', code='dhp', base='sujato/sutta/kn/dhp', tr=SUJ, basket='sutta', mode='all', title='Dhammapada', en='Sayings of the Dhamma',
       blurb='423 verses on mind, heart and the path. The most-loved book of the Pāḷi canon.'),
  dict(slug='udana', code='ud', base='sujato/sutta/kn/ud', tr=SUJ, basket='sutta', mode='dirs', title='Udāna', en='Heartfelt Sayings',
       blurb='Short stories that end in an inspired utterance of the Buddha.'),
  dict(slug='itivuttaka', code='iti', base='sujato/sutta/kn/iti', tr=SUJ, basket='sutta', mode='dirs', title='Itivuttaka', en='So It Was Said',
       blurb='112 short teachings in prose and verse, remembered by the lay disciple Khujjuttarā.'),
  dict(slug='sutta-nipata', code='snp', base='sujato/sutta/kn/snp', tr=SUJ, basket='sutta', mode='dirs', title='Sutta Nipāta', en='The Anthology of Discourses',
       blurb='Some of the oldest teachings, including the Mettā Sutta and the Maṅgala Sutta (Blessings).'),
  dict(slug='theragatha', code='thag', base='sujato/sutta/kn/thag', tr=SUJ, basket='sutta', mode='all', title='Theragāthā', en='Verses of the Senior Monks',
       blurb='Poems of awakening by the early monks — honest, vivid, often set in forest and mountain.'),
  dict(slug='therigatha', code='thig', base='sujato/sutta/kn/thig', tr=SUJ, basket='sutta', mode='all', title='Therīgāthā', en='Verses of the Senior Nuns',
       blurb='The world’s oldest collection of women’s spiritual poetry.'),
  dict(slug='jataka', code='ja', base='sujato/sutta/kn/ja', tr=SUJ, basket='sutta', mode='group:10', title='Jātaka', en='Stories of Past Lives',
       blurb='The Bodhisatta\'s past lives in verse. The English translation is still in progress: these are the stories translated so far.'),
  dict(slug='cariyapitaka', code='cp', base='sujato/sutta/kn/cp', tr=SUJ, basket='sutta', mode='all', title='Cariyāpiṭaka', en='The Basket of Conduct',
       blurb='How the Bodhisatta fulfilled the perfections, told in verse.'),
  dict(slug='milindapanha', code='mil', base='kelly/sutta/kn/mil', tr='John Kelly', basket='sutta', mode='prefix', title='Milindapañha', en='Milinda\'s Questions',
       blurb='King Milinda questions the monk Nāgasena. Part of the Khuddaka Nikāya in the Burmese canon.'),
  dict(slug='bhikkhu-vibhanga', code='bu', base='brahmali/vinaya/pli-tv-bu-vb', pm='brahmali/vinaya/pli-tv-bu-pm_translation-en-brahmali.json', tr='Bhikkhu Brahmali', basket='vinaya', mode='vibhanga', title='Bhikkhu Vibhaṅga', en='The Monks\' Rules and Their Analysis',
       blurb='The 227 rules of the Pātimokkha for monks, with the stories of how each rule came to be.'),
  dict(slug='bhikkhuni-vibhanga', code='bi', base='brahmali/vinaya/pli-tv-bi-vb', pm='brahmali/vinaya/pli-tv-bi-pm_translation-en-brahmali.json', tr='Bhikkhu Brahmali', basket='vinaya', mode='vibhanga', title='Bhikkhunī Vibhaṅga', en='The Nuns\' Rules and Their Analysis',
       blurb='The rules of the Pātimokkha for nuns, with their origin stories.'),
  dict(slug='khandhaka', code='kd', base='brahmali/vinaya/pli-tv-kd', tr='Bhikkhu Brahmali', basket='vinaya', mode='each', title='Khandhaka', en='The Chapters on Legal Topics',
       blurb='How the Saṅgha lives together: ordination, the rains retreat, robes, meals, and the early councils.'),
  dict(slug='parivara', code='pvr', base='brahmali/vinaya/pli-tv-pvr', tr='Bhikkhu Brahmali', basket='vinaya', mode='prefix', title='Parivāra', en='The Compendium',
       blurb='A study guide and summary of the whole Vinaya.'),
]
BOOKS = [b for b in BOOKS_ALL if b['basket'] != 'vinaya']  # Vinaya held back for now (Dmitry, Nov 2026)
VB = dict(pj='Expulsion (Pārājika)', ss='Suspension (Saṅghādisesa)', ay='Undetermined (Aniyata)', np='Relinquishment (Nissaggiya Pācittiya)',
          pc='Confession (Pācittiya)', pd='Acknowledgement (Pāṭidesanīya)', sk='Training rules (Sekhiya)', as_='Settling legal issues (Adhikaraṇasamatha)')

def natkey(p):
    return [int(x) if x.isdigit() else x for x in re.split(r'(\d+)', p.name)]

def seg_html(v):
    """Escape a translation segment, then keep the few inline tags SuttaCentral uses inside the text:
    <j> = a line break inside a verse line, <b>/<em> = emphasis, <i lang='pi'> = a Pali word. Links are dropped (text kept)."""
    v = re.sub(r'<a\b[^>]*>|</a>', '', v)
    v = re.sub(r' {2,}', ' ', v)
    e = html.escape(v)
    e = re.sub(r'—\s*&lt;j&gt;\s*', '—<br/>', e)
    e = re.sub(r'\s*&lt;j&gt;\s*', ' <br/>', e)
    e = re.sub(r'&lt;(/?)(b|em|strong)&gt;', r'<\1\2>', e)
    e = re.sub(r"&lt;i lang=&#x27;pi&#x27;(?: translate=&#x27;no&#x27;)?&gt;(.*?)&lt;/i&gt;", r'<i lang="pi" translate="no">\1</i>', e)
    return e

def tidy(t):
    """Old scanned translations (Kern's Lotus Sutra): restore missing spaces after punctuation and verse numbers, collapse double spaces."""
    t = t.replace('everlasti.ngly', 'everlastingly')
    t = re.sub(r'(?<=[a-z\u00c0-\u024f])([,;:])(?=[A-Za-z])', r'\1 ', t)
    t = re.sub(r'(?<=\b\d)\.(?=[A-Z])|(?<=\d\d)\.(?=[A-Z])', '. ', t)
    t = re.sub(r'(?<=[a-z])([.!?])(?=[A-Z][a-z])', r'\1 ', t)
    return re.sub(r' {2,}', ' ', t).strip()

def segments(tfile):
    tr = json.load(open(tfile))
    sid = tfile.name.split('_')[0]
    hf = HIDX.get(sid)
    hm = json.load(open(hf)) if hf else {}
    parts = []
    for k, v in tr.items():
        tmpl = hm.get(k, '{}')
        parts.append(tmpl.replace('{}', seg_html(v)))
    body = ''.join(parts)
    for _ in range(3):   # untranslated segments leave empty lines, headings and verse blocks behind
        body = re.sub(r"<span class='verse-line'>\s*</span>|<h\d[^>]*>\s*</h\d>|<li[^>]*>\s*</li>|<p[^>]*>\s*</p>|<blockquote[^>]*>\s*</blockquote>|<ul>\s*</ul>", '', body)
    body = re.sub(r"<p class='endsutta'>\s*</p>", '', body)
    body = re.sub(r"=''([^'])", r"='\1", body)
    body = re.sub(r"(class='[^']*')'", r'\1', body)
    title = ''
    m = re.search(r"<h1[^>]*>(.*?)</h1>", body)
    if m: title = re.sub('<[^>]+>', '', m.group(1)).strip()
    return sid, title, body

def chunks_for(b):
    base = TR / b['base']; m = b['mode']
    files = lambda d: sorted(d.glob('*.json'), key=natkey)
    if m == 'dirs':
        subdirs = sorted([d for d in base.iterdir() if d.is_dir()], key=natkey)
        if subdirs:
            for d in subdirs: yield d.name, files(d)
        else: yield 'all', files(base)
    elif m == 'each':
        for f in files(base): yield f.name.split('_')[0].replace('pli-tv-', ''), [f]
    elif m.startswith('group:'):
        n = int(m[6:]); fs = files(base)
        for i in range(0, len(fs), n): yield f"{b['code']}{i//n+1}", fs[i:i+n]
    elif m == 'prefix':
        groups = {}
        for f in files(base):
            sid = f.name.split('_')[0]; k = re.match(r'(.*?\d+(?:\.\d+)?)', sid.replace('pli-tv-', '')).group(1)
            k = re.sub(r'^(pvr\d+)\..*', r'\1', k); groups.setdefault(k, []).append(f)
        for k, fs in groups.items(): yield k, fs
    elif m == 'vibhanga':
        yield 'pm', [TR / b['pm']]
        for cls in ['pj', 'ss', 'ay', 'np', 'pc', 'pd', 'sk']:
            d = base / f"{base.name}-{cls}"
            if d.exists(): yield cls, files(d)
        rest = files(base)
        if rest: yield 'as', rest
    else:
        yield 'all', files(base)

def text_of(h):
    t = re.sub(r'</(p|h\d|li|header|blockquote|div|section)>', '\n', h)
    t = re.sub(r'<br\s*/?>', '\n', t)
    t = html.unescape(re.sub('<[^>]+>', '', t))
    return re.sub(r'\n\s*\n+', '\n\n', t).strip()

SN_NAMES = ['With Gods', 'Gods', 'Kosala', 'Māra', 'Nuns', 'Brahmā', 'Brahmins', 'Vaṅgīsa', 'Forest', 'Native Spirits', 'Sakka', 'Causation', 'Comprehension', 'Elements', 'Transmigration', 'Kassapa', 'Possessions, Honor, and Popularity', 'Rāhula', 'Lakkhaṇa', 'Similes', 'Monks', 'Aggregates', 'Rādha', 'Views', 'Entering', 'Arising', 'Corruptions', 'Sāriputta', 'Dragons', 'Phoenixes', 'Centaurs', 'Cloud Gods', 'Vacchagotta', 'Absorption', 'The Six Sense Fields', 'Feeling', 'Females', 'Jambukhādaka', 'Sāmaṇḍaka', 'Moggallāna', 'Citta', 'Chiefs', 'The Unconditioned', 'The Undeclared Points', 'The Path', 'Awakening Factors', 'Mindfulness Meditation', 'Faculties', 'Right Efforts', 'Powers', 'Bases of Psychic Power', 'Anuruddha', 'Absorptions', 'Breath Meditation', 'Stream-Entry', 'Truths']
def chunk_label(b, name, suttas):
    c = b['code']
    if c == 'sn': return f"SN {name[2:]} · {SN_NAMES[int(name[2:])-1]}"
    if c == 'an': return f"Book of the {['','Ones','Twos','Threes','Fours','Fives','Sixes','Sevens','Eights','Nines','Tens','Elevens'][int(name[2:])]}"
    if b['mode'] == 'each' and suttas: return f"{re.sub(r'([a-z])(\d)', r'\1 \2', suttas[0][0].replace('pli-tv-','')).upper()} · {suttas[0][1]}"
    if b['mode'].startswith('group:') and suttas:
        f, l = suttas[0][0], suttas[-1][0]
        num = lambda x: re.sub(r'\D', '', x)
        return f"{c.upper()} {num(f)}–{num(l)}" if f != l else f"{c.upper()} {num(f)}"
    if b['mode'] == 'vibhanga':
        return 'Pātimokkha (the rules recited)' if name == 'pm' else VB['as_' if name == 'as' else name]
    if c == 'mil': return f"Milinda {name[3:]}" + (f" · {re.sub(r'^\d+\. ', '', suttas[0][1])}" if suttas and suttas[0][1] else '')
    if c == 'pvr': return f"Parivāra {name[3:]}" + (f" · {suttas[0][1]}" if suttas and suttas[0][1] else '')
    if name.startswith('vagga'): return f"Chapter {name[5:]}"
    return b['en']

def epub(b, chapters, path):
    uid = str(uuid.uuid5(uuid.NAMESPACE_URL, 'vipassanaretreat.com/' + b['slug']))
    z = zipfile.ZipFile(path, 'w')
    z.writestr('mimetype', 'application/epub+zip', compress_type=zipfile.ZIP_STORED)
    z.writestr('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    items, spine, nav = [], [], []
    css = 'body{font-family:serif;line-height:1.5}h1{font-size:1.3em}.verse,.rule{margin-left:1em}'
    z.writestr('OEBPS/style.css', css, compress_type=zipfile.ZIP_DEFLATED)
    for i, (label, body) in enumerate(chapters):
        fn = f'c{i:03d}.xhtml'
        xb = re.sub(r'<br>', '<br/>', body)
        xb = re.sub(r"<(\w+)([^>]*?)(?<!/)>", lambda m: m.group(0), xb)
        doc = f'<?xml version="1.0" encoding="utf-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml"><head><title>{html.escape(label)}</title><link rel="stylesheet" href="style.css"/></head><body><h1>{html.escape(label)}</h1>{xb}</body></html>'
        z.writestr('OEBPS/' + fn, doc, compress_type=zipfile.ZIP_DEFLATED)
        items.append(f'<item id="c{i}" href="{fn}" media-type="application/xhtml+xml"/>'); spine.append(f'<itemref idref="c{i}"/>')
        nav.append(f'<li><a href="{fn}">{html.escape(label)}</a></li>')
    z.writestr('OEBPS/nav.xhtml', f'<?xml version="1.0" encoding="utf-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><h1>Contents</h1><ol>{"".join(nav)}</ol></nav></body></html>', compress_type=zipfile.ZIP_DEFLATED)
    opf = f'''<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">urn:uuid:{uid}</dc:identifier><dc:title>{b['title']} — {b['en']}</dc:title><dc:creator>Translated by {b['tr']}</dc:creator><dc:language>en</dc:language><dc:rights>{b.get('rights', 'CC0 Public Domain (SuttaCentral)')}</dc:rights><dc:publisher>vipassanaretreat.com</dc:publisher><meta property="dcterms:modified">2026-11-27T00:00:00Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="css" href="style.css" media-type="text/css"/>{"".join(items)}</manifest><spine>{"".join(spine)}</spine></package>'''
    z.writestr('OEBPS/content.opf', opf, compress_type=zipfile.ZIP_DEFLATED)
    z.close()

catalog = []
for b in BOOKS:
    bdir = OUT / 'library' / b['slug']; bdir.mkdir(parents=True, exist_ok=True)
    (OUT / 'downloads').mkdir(parents=True, exist_ok=True)
    toc, chapters, txt = [], [], [f"{b['title']} — {b['en']}\nTranslated by {b['tr']} (SuttaCentral). Public domain (CC0).\nShared by vipassanaretreat.com\n\n"]
    nsuttas = 0
    for name, files in chunks_for(b):
        parts, suttas = [], []
        for f in files:
            sid, title, body = segments(f)
            parts.append(f"<section id='{sid}'>{body}</section>"); suttas.append([sid, title]); nsuttas += 1
        body = ''.join(parts)
        label = chunk_label(b, name, suttas)
        json.dump({'label': label, 'html': body}, open(bdir / f'{name}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        toc.append({'id': name, 'label': label, 'suttas': suttas})
        chapters.append((label, body)); txt.append(f"\n\n==== {label} ====\n\n" + text_of(body))
    json.dump({'toc': toc}, open(bdir / 'index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    (OUT / 'downloads' / f"{b['slug']}.txt").write_text(''.join(txt))
    epub(b, chapters, OUT / 'downloads' / f"{b['slug']}.epub")
    catalog.append({k: b[k] for k in ('slug', 'code', 'title', 'en', 'blurb', 'tr', 'basket')} | {'chapters': len(toc), 'suttas': nsuttas})
    print(b['slug'], len(toc), nsuttas)

# ---- texts beyond the Pāḷi canon (public-domain translations kept in content/library-extra) ----
EXTRA = [dict(slug='lotus-sutra', code='lotus', file='lotus-kern.json', tr='H. Kern (1884)', rights='Public domain (Sacred Books of the East, vol. 21, 1884)', basket='mahayana', title='Saddharma Puṇḍarīka Sūtra', en='The Lotus Sutra',
              blurb='The most widely revered Mahāyāna sūtra, in 27 chapters: the one vehicle, skilful means, and the parables of the burning house and the prodigal son. Translated from the Sanskrit by Hendrik Kern (Sacred Books of the East, 1884).')]
XDIR = Path(__file__).parent.parent / 'content' / 'library-extra'
ROMAN = lambda t: t
for b in EXTRA:
    data = json.load(open(XDIR / b['file']))
    bdir = OUT / 'library' / b['slug']; bdir.mkdir(parents=True, exist_ok=True)
    toc, chapters, txt = [], [], [f"{b['title']} — {b['en']}\nTranslated by {b['tr']}. Public domain.\nShared by vipassanaretreat.com\n\n"]
    for c in data:
        bl = c['blocks']; k = next((i for i, x in enumerate(bl) if x[1].upper().startswith('CHAPTER')), 0)
        nb = bl[k+1] if k + 1 < len(bl) else None
        name = nb[1].rstrip('.').title() if nb and (nb[0].startswith('h') or (len(nb[1]) < 40 and nb[1].isupper())) else ''
        cid = f"ch{c['ch']}"; sid = f"lotus{c['ch']}"
        label = f"Chapter {c['ch']}" + (f" · {name}" if name else '')
        parts = [f"<header><ul><li class='division'>The Lotus Sutra</li></ul><h1 class='sutta-title'>{html.escape(label)}</h1></header>"]
        for tag, t in bl[k+2 if name else k+1:]:
            t = tidy(t)
            parts.append(f"<h2>{html.escape(t)}</h2>" if tag != 'p' else f"<p>{html.escape(t)}</p>")
        body = f"<section id='{sid}'>{''.join(parts)}</section>"
        json.dump({'label': label, 'html': body}, open(bdir / f'{cid}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        toc.append({'id': cid, 'label': label, 'suttas': [[sid, name]]}); chapters.append((label, body)); txt.append(f"\n\n==== {label} ====\n\n" + text_of(body))
    json.dump({'toc': toc}, open(bdir / 'index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    (OUT / 'downloads' / f"{b['slug']}.txt").write_text(''.join(txt))
    epub(b, chapters, OUT / 'downloads' / f"{b['slug']}.epub")
    catalog.append({k: b[k] for k in ('slug', 'code', 'title', 'en', 'blurb', 'tr', 'basket')} | {'chapters': len(toc), 'suttas': len(toc)})
    print(b['slug'], len(toc))
json.dump(catalog, open(OUT / 'library' / 'catalog.json', 'w'), ensure_ascii=False, indent=1)
