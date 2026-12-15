#!/usr/bin/env python3
"""Pre-record the Dhamma library in George's voice (Kokoro-82M bm_george, Apache-2.0), one MP3 per chapter (chunk),
plus the start and end time of every spoken block, so the library player starts at once and can jump to any
paragraph without waiting. Same approach as the article read-aloud (tools/build_audio.py).

The spoken blocks are picked exactly as the reader does it (src/reader.js, openChunk):
    text.querySelectorAll('h1, h2, p, li:not(.division):not(.subdivision)')
      .filter(el => el.textContent.trim() && !el.closest('header ul') && !el.parentElement.closest('p, li'))
so block N in the recording is block N on the page.

Normally run by GitHub Actions (.github/workflows/library-audio.yml), which splits the work into jobs:

    build_library_audio.py plan --books all --max-hours 4 [--repo-only] [--force]   # JSON list of jobs (chunks still to record)
    build_library_audio.py render --book majjhima-nikaya --chunks mn1,mn11 --out out --base https://audio.example.com [--budget-min 320]
    build_library_audio.py manifest                                                 # public/assets/library-audio.json
    build_library_audio.py blocks dhammapada all                                    # how many spoken blocks a chunk has

render writes out/r2/library/<book>/<chunk>-<hash>.mp3 (for Cloudflare R2) and out/site/library/<book>/<chunk>.audio.json
({hash, voice, dur, start[], end[], url}). With no --base the MP3 goes to out/site/audio/library/<book>/ instead, to be
served from the site itself (only sensible for a small book such as the Dhammapada: Cloudflare Pages allows 25 MiB a file).
Only chunks whose text changed are recorded again (the hash covers the text, the voice and REV; bump REV to re-record all).
Needs: pip install kokoro-onnx soundfile beautifulsoup4, ffmpeg; the model files download from GitHub to $KOKORO_DIR."""
import hashlib, json, os, re, subprocess, sys, tempfile, time, unicodedata
from pathlib import Path

ROOT = Path(__file__).parent.parent
PUB = ROOT / 'public'
LIB = PUB / 'library'
KDIR = Path(os.environ.get('KOKORO_DIR', Path.home() / '.cache' / 'kokoro'))
VOICE, SR, KBPS = 'bm_george', 24000, '40k'
REV = '1'
GAIN = 1.4           # the same fixed level for every chapter (and every part of a long one), so loudness never jumps
GAP_SENT, GAP_PARA, GAP_HEAD = 0.18, 0.6, 0.85
CPS = 14.5           # characters spoken per second by George at speed 1 (for planning only)
RTF = 0.6            # render seconds per second of audio on a GitHub runner (for planning only; measured, with margin)
ORDER = ['dhammapada', 'majjhima-nikaya', 'samyutta-nikaya', 'anguttara-nikaya', 'digha-nikaya',
         'khuddakapatha', 'udana', 'itivuttaka', 'sutta-nipata', 'theragatha', 'therigatha', 'jataka', 'cariyapitaka',
         'milindapanha', 'lotus-sutra']
REPO_BOOKS = {'dhammapada'}   # small enough to live in the site itself while R2 is not set up
URLS = {'kokoro-v1.0.onnx': 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx',
        'voices-v1.0.bin': 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin'}

# ---------- Pāḷi: plain, sayable spellings (the same rules as src/reader.js and tools/build_audio.py, plus common names) ----------
SAY = [(r'\bbhikkhun[iī]s\b', 'bikkoonees'), (r'\bbhikkhun[iī]\b', 'bikkoonee'), (r'\bbhikkhus\b', 'bikkoos'), (r'\bbhikkhu\b', 'bikkoo'),
       (r'\bsaṅgh', 'sangh'), (r'\bnibbān', 'nibbaan'), (r'\btathāgat', 'tathaagat'), (r'\bsāvatth[iī]', 'saavatthee'), (r'\bjhān', 'jhaan'),
       (r'\bdukkh', 'dookk'), (r'\bsatipaṭṭhān', 'satipattaan'), (r'\bānāpān', 'aanaapaan'), (r'\bmettā\b', 'metta'), (r'\bdāna\b', 'daana'),
       (r'\bvipassanā\b', 'vipassana'), (r'\bsādhu\b', 'saadhu'), (r'\bpāḷi\b', 'paali'), (r'\bDhammapada\b', 'Dhamma pada'),
       # people
       (r'\bsāriputt', 'saariputt'), (r'\bmoggallān', 'moggallaan'), (r'\bĀnand', 'Aanand'), (r'\bAnanda\b', 'Aananda'),
       (r'\bMahākassap', 'Mahaa kassap'), (r'\bAnuruddh', 'Anooruddh'), (r'\bDevadatt', 'Dayvadatt'),
       (r'\bRāhul', 'Raahool'), (r'\bUpāli\b', 'Oopaalee'), (r'\bMahāpajāpat[iī]', 'Mahaa pajaapatee'), 
       (r'\bAnāthapiṇḍik', 'Anaata pindik'), (r'\bVisākh', 'Visaakh'), (r'\bPasenad[iī]', 'Pasenadee'), (r'\bBimbisār', 'Bimbisaar'),
       (r'\bAjātasatt', 'Ajaatasatt'), (r'\bAṅgulimāl', 'Angoolimaal'), (r'\bMār(a|a’s)\b', 'Maar\\1'), (r'\bBrahmā\b', 'Brahmaa'),
       (r'\bSakk(a|a’s)\b', 'Sakk\\1'), (r'\bVacchagott', 'Vatchagott'), (r'\bPoṭṭhapād', 'Pottapaad'), (r'\bNāgasen', 'Naagasen'),
       (r'\bKhem(ā)\b', 'Khaymaa'), (r'\bUppalavaṇṇ', 'Uppala vann'), (r'\bPuṇṇ', 'Poonn'), (r'\bSubhūt', 'Soobhoot'),
       (r'\bKoṇḍañañ', 'Kondanny'), (r'\bSujat', 'Soojat'), (r'\bSuddhodan', 'Sooddhodan'), (r'\bYasodhar', 'Yasodhar'),
       # places
       (r'\bRājagah', 'Raajagah'), (r'\bVesāl[iī]', 'Vaysaalee'), (r'\bKapilavatth', 'Kapilavatt'), (r'\bKosamb[iī]', 'Kosambee'),
       (r'\bBārāṇas[iī]', 'Baaraanasee'), (r'\bJetavan', 'Jaytavan'), (r'\bVeḷuvan', 'Vayloovan'),
       (r'\bKusinār', 'Koosinaar'), (r'\bUruvel', 'Ooroovel'), (r'\bGijjhakūṭ', 'Gijjhakoot'), 
       (r'\bSakya', 'Saakya'), (r'\bSakyan', 'Saakyan'), (r'\bKuru\b', 'Kooroo'), (r'\bNāland', 'Naaland'),
       (r'\bPāṭaliputt', 'Paataliputt'), (r'\bCamp(ā)\b', 'Champaa'), (r'\bGaṅg', 'Gang'), (r'\bAciravat[iī]', 'Achiravatee'),
       # terms
       (r'\bsutta\b', 'soota'), (r'\bsuttas\b', 'sootas'), 
       (r'\bnāg(a|as)\b', 'naag\\1'), (r'\bdev(a|as)\b', 'dayv\\1'), (r'\bkamm(a)\b', 'kamm\\1'),
       (r'\bsamādh', 'samaadh'), (r'\bpaññ', 'panny'), (r'\bvedan(ā)', 'vaydanaa'), (r'\bsaṅkhār', 'sankhaar'), (r'\bviññāṇ', 'vinnyaan'),
       (r'\bupekkh', 'oopekkh'), (r'\bkaruṇ', 'karoon'), (r'\bmudit', 'moodit'), (r'\bsīl', 'seel'), (r'\bpāramī', 'paaramee'),
       (r'\bpaccekabuddh', 'pachchayka buddh')]
SAY = [(re.compile(p, re.I), t) for p, t in SAY]

def sayable(t):
    for pat, to in SAY:
        def rep(m, to=to):
            r = m.expand(to)
            return (r[0].upper() + r[1:]) if m.group(0)[0].isupper() else r
        t = pat.sub(rep, t)
    t = t.replace('ññ', 'ny').replace('Ññ', 'Ny').replace('ṅ', 'ng').replace('Ṅ', 'Ng').replace('ñ', 'ny').replace('Ñ', 'Ny')
    t = re.sub(r'[ṁṃ]', 'm', t).replace('Ṁ', 'M').replace('Ṃ', 'M')
    t = unicodedata.normalize('NFC', ''.join(c for c in unicodedata.normalize('NFD', t) if unicodedata.category(c) != 'Mn'))
    t = t.replace('→', '').replace('↗', '').replace('×', ' times').replace('–', ', ').replace('—', ', ').replace('…', '.')
    t = re.sub(r'\s+([,.;:!?])', r'\1', t)
    return re.sub(r'\s+', ' ', t).strip()

def sentences(t, limit=280):
    parts = re.findall(r'[^.!?;:]+[.!?;:]*["’”)]*\s*', t) or [t]
    fine = []
    for p in parts:                     # a very long stretch with no full stop: break it at commas
        if len(p) <= 340: fine.append(p); continue
        cur = ''
        for q in re.findall(r'[^,]+,?\s*', p):
            if cur and len(cur) + len(q) > limit: fine.append(cur); cur = ''
            cur += q
        if cur: fine.append(cur)
    out = []
    for p in fine:
        if out and len(out[-1]) + len(p) < limit: out[-1] += p
        else: out.append(p)
    return [p.strip() for p in out if re.search(r'[A-Za-z0-9]', p)]

# ---------- spoken blocks, exactly as the reader picks them ----------
BLOCKISH = {'p', 'div', 'li', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4', 'blockquote', 'section', 'article', 'header', 'br', 'tr', 'td'}

def spoken_text(el):
    """Like the reader's innerText, collapsed: block-level children and verse lines are separated by a space."""
    from bs4 import NavigableString, Comment
    out = []
    def walk(n):
        for c in n.children:
            if isinstance(c, Comment): continue
            if isinstance(c, NavigableString): out.append(str(c)); continue
            sep = c.name in BLOCKISH or 'verse-line' in (c.get('class') or [])
            if sep: out.append(' ')
            if c.name != 'br': walk(c)
            if sep: out.append(' ')
    walk(el)
    return re.sub(r'\s+', ' ', ''.join(out)).strip()

def blocks_of(html):
    from bs4 import BeautifulSoup
    soup = BeautifulSoup(html, 'html.parser')
    res = []
    for el in soup.find_all(['h1', 'h2', 'p', 'li']):
        cls = el.get('class') or []
        if el.name == 'li' and ('division' in cls or 'subdivision' in cls): continue
        if not el.get_text().strip(): continue
        if any(u.name == 'ul' and u.find_parent('header') is not None for u in el.parents): continue   # el.closest('header ul')
        if el.parent is not None and (el.parent.name in ('p', 'li') or el.parent.find_parent(['p', 'li'])): continue
        res.append(spoken_text(el))
    return res

def chunk_html(book, cid): return json.loads((LIB / book / f'{cid}.json').read_text())['html']
def toc_of(book): return json.loads((LIB / book / 'index.json').read_text())['toc']
def catalog(): return {c['slug']: c for c in json.loads((LIB / 'catalog.json').read_text())}
def text_hash(blocks): return hashlib.sha1(('\n'.join([REV, VOICE] + blocks)).encode()).hexdigest()[:16]
def recorded(book, cid):
    try: return json.loads((LIB / book / f'{cid}.audio.json').read_text())
    except Exception: return None

# ---------- plan: which chunks still need recording, packed into jobs that fit well inside 6 hours ----------
# A chapter too long for one job is split into parts (block ranges) recorded in parallel and joined by `merge`.
def plan(books, max_hours, force, repo_only):
    cat = catalog()
    books = ORDER if books in ('', 'all') else [b.strip() for b in books.split(',') if b.strip()]
    books = [b for b in ORDER if b in books and b in cat] + [b for b in books if b not in ORDER and b in cat]
    if repo_only: books = [b for b in books if b in REPO_BOOKS]
    jobs, total = [], 0.0
    for book in books:
        todo = []
        for c in toc_of(book):
            bl = blocks_of(chunk_html(book, c['id']))
            old = recorded(book, c['id'])
            if not force and old and old.get('hash') == text_hash(bl): continue
            lens = [len(x) for x in bl]; hrs = sum(lens) / CPS / 3600 * RTF
            if hrs <= max_hours: todo.append((c['id'], hrs)); continue
            n = int(hrs // max_hours) + 1; per = sum(lens) / n; a, acc, k = 0, 0, 1
            for i, L in enumerate(lens):            # n parts of about equal length, cut between blocks
                acc += L
                if k < n and acc >= per * k and i + 1 < len(lens):
                    todo.append((f"{c['id']}@{a}-{i + 1}", sum(lens[a:i + 1]) / CPS / 3600 * RTF)); a, k = i + 1, k + 1
            todo.append((f"{c['id']}@{a}-{len(lens)}", sum(lens[a:]) / CPS / 3600 * RTF))
        groups, cur, h = [], [], 0.0
        for cid, hrs in todo:
            if cur and h + hrs > max_hours: groups.append((cur, h)); cur, h = [], 0.0
            cur.append(cid); h += hrs
        if cur: groups.append((cur, h))
        for k, (g, h) in enumerate(groups):
            jobs.append({'id': f'{book}-{k + 1}', 'name': f'{cat[book]["title"]} {k + 1}/{len(groups)}', 'book': book,
                         'chunks': ','.join(g), 'est_render_h': round(h, 2)})
            total += h / RTF
    # the shortest job goes first, so a problem with the upload shows up within minutes, not hours
    if len(jobs) > 1: k = min(range(len(jobs)), key=lambda i: jobs[i]['est_render_h']); jobs.insert(0, jobs.pop(k))
    print(f'{len(jobs)} jobs, about {total:.1f} hours of audio to record', file=sys.stderr)
    return jobs

# ---------- render ----------
def model():
    KDIR.mkdir(parents=True, exist_ok=True)
    for f, u in URLS.items():
        if not (KDIR / f).exists():
            print('downloading', f, flush=True); subprocess.run(['curl', '-sSfL', '--retry', '4', '-o', str(KDIR / f), u], check=True)
    from kokoro_onnx import Kokoro
    return Kokoro(str(KDIR / 'kokoro-v1.0.onnx'), str(KDIR / 'voices-v1.0.bin'))

def encode(pcm_f32, dest, book, label):
    import numpy as np
    with tempfile.NamedTemporaryFile(suffix='.raw', delete=False) as f:
        f.write((np.clip(pcm_f32, -1, 1) * 32767).astype('<i2').tobytes()); raw = f.name
    cat = catalog()[book]; dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', raw, '-c:a', 'libmp3lame', '-b:a', KBPS,
                    '-id3v2_version', '3', '-metadata', f'title={cat["title"]} · {label}', '-metadata', 'artist=Read by George',
                    '-metadata', 'album=Vipassana Retreat UK · Dhamma library', '-metadata', f'comment=tr. {cat.get("tr", "Bhikkhu Sujato")}',
                    str(dest)], check=True)
    os.unlink(raw)

def speak(k, bl, first):
    """Record blocks; returns float32 audio and the start/end time of each block. `first` is the index of bl[0] in the chunk."""
    import numpy as np
    pcm, starts, ends, t = [], [], [], 0.0
    for i, text in enumerate(bl):
        starts.append(round(t, 2))
        sents = sentences(sayable(text))
        for j, s in enumerate(sents):
            try: a, sr = k.create(s, voice=VOICE, speed=1.0, lang='en-gb')
            except Exception as e: print(f'  skipped a sentence in block {first + i}: {e}', flush=True); continue
            assert sr == SR
            pcm.append(a.astype(np.float32)); t += len(a) / SR
            if j < len(sents) - 1: pcm.append(np.zeros(int(GAP_SENT * SR), np.float32)); t += GAP_SENT
        ends.append(round(t, 2))
        gap = GAP_HEAD if first + i == 0 or (len(text) < 70 and not text.endswith('.')) else GAP_PARA
        pcm.append(np.zeros(int(gap * SR), np.float32)); t += gap
    audio = np.concatenate(pcm) if pcm else np.zeros(SR, np.float32)
    return audio, starts, ends

def finish(book, cid, h, dur, starts, ends, name, out, base):
    url = f'{base.rstrip("/")}/library/{book}/{name}' if base else f'/audio/library/{book}/{name}'
    j = out / 'site' / 'library' / book / f'{cid}.audio.json'; j.parent.mkdir(parents=True, exist_ok=True)
    j.write_text(json.dumps({'hash': h, 'voice': 'George', 'dur': round(dur, 2), 'start': starts, 'end': ends, 'url': url}, separators=(',', ':')))

def mp3_dest(out, base, book, name):
    return (out / 'r2' / 'library' / book / name) if base else (out / 'site' / 'audio' / 'library' / book / name)

def render_chunk(k, book, cid, label, out, base):
    import numpy as np
    part = cid.split('@')[1] if '@' in cid else None; cid = cid.split('@')[0]
    whole = blocks_of(chunk_html(book, cid)); h = text_hash(whole)
    if part:                           # one part of a long chapter: kept apart until `merge` joins the parts
        a, b = map(int, part.split('-'))
        audio, starts, ends = speak(k, whole[a:b], a)
        audio = audio * GAIN
        d = out / 'parts' / book / cid; dest = d / f'{a:06d}.mp3'
        encode(audio, dest, book, label)
        (d / f'{a:06d}.json').write_text(json.dumps({'hash': h, 'a': a, 'b': b, 'n': len(whole), 'samples': len(audio), 'start': starts, 'end': ends}))
        return len(audio) / SR, dest.stat().st_size
    audio, starts, ends = speak(k, whole, 0)
    audio = audio * GAIN
    name = f'{cid}-{h[:8]}.mp3'; dest = mp3_dest(out, base, book, name)
    encode(audio, dest, book, label)
    finish(book, cid, h, len(audio) / SR, starts, ends, name, out, base)
    return len(audio) / SR, dest.stat().st_size

def render(book, chunks, out, base, budget_min):
    t0 = time.time(); k = model()
    labels = {c['id']: c['label'] for c in toc_of(book)}
    done = 0
    for cid in chunks:
        if (time.time() - t0) / 60 > budget_min:
            print(f'::warning::time budget reached: {len(chunks) - done} chapters left for the next run', flush=True); break
        s = time.time(); d, size = render_chunk(k, book, cid, labels.get(cid.split('@')[0], cid), out, base)
        print(f'{book}/{cid}: {d / 60:.1f} min of audio in {(time.time() - s) / 60:.1f} min, {size / 1e6:.1f} MB', flush=True)
        if not base and size > 25 * 1024 * 1024: print('::warning::this file is over the 25 MiB Cloudflare Pages limit; set up R2', flush=True)
        done += 1

def merge(src, out, base):
    """Join the parts of long chapters (recorded by several jobs) into one MP3 each, with one timing list."""
    for d in sorted(p for p in (src / 'parts').glob('*/*') if p.is_dir()) if (src / 'parts').exists() else []:
        book, cid = d.parent.name, d.name
        parts = [json.loads(f.read_text()) for f in sorted(d.glob('*.json'))]
        h = parts[0]['hash']
        if any(p['hash'] != h for p in parts) or sorted((p['a'], p['b']) for p in parts) != [(p['a'], p['b']) for p in parts] \
           or parts[0]['a'] != 0 or parts[-1]['b'] != parts[0]['n'] or any(parts[i]['b'] != parts[i + 1]['a'] for i in range(len(parts) - 1)):
            print(f'::warning::{book}/{cid}: some parts are missing; it will be recorded again next run', flush=True); continue
        starts, ends, off = [], [], 0.0
        for p in parts:
            starts += [round(x + off, 2) for x in p['start']]; ends += [round(x + off, 2) for x in p['end']]
            off += p['samples'] / SR
        name = f'{cid}-{h[:8]}.mp3'; dest = mp3_dest(out, base, book, name); dest.parent.mkdir(parents=True, exist_ok=True)
        lst = d / 'list.txt'; lst.write_text(''.join(f"file '{f.resolve()}'\n" for f in sorted(d.glob('*.mp3'))))
        label = {c['id']: c['label'] for c in toc_of(book)}.get(cid, cid); cat = catalog()[book]
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(lst), '-c', 'copy', '-id3v2_version', '3',
                        '-metadata', f'title={cat["title"]} · {label}', '-metadata', 'artist=Read by George',
                        '-metadata', 'album=Vipassana Retreat UK · Dhamma library', str(dest)], check=True)
        finish(book, cid, h, off, starts, ends, name, out, base)
        print(f'joined {book}/{cid} from {len(parts)} parts: {off / 3600:.1f} h', flush=True)

# ---------- manifest: which chunks have a recording (the reader reads this) ----------
def manifest():
    m, used = {}, set()
    for book in sorted(p.name for p in LIB.iterdir() if p.is_dir()):
        for f in sorted((LIB / book).glob('*.audio.json')):
            j = json.loads(f.read_text()); cid = f.name[:-len('.audio.json')]
            m.setdefault(book, {})[cid] = {'h': j['hash'][:8], 'd': round(j['dur'])}
            used.add(j['url'])
    (PUB / 'assets' / 'library-audio.json').write_text(json.dumps(m, separators=(',', ':')))
    # recordings kept in the site itself that nothing points to any more
    for f in (PUB / 'audio' / 'library').rglob('*.mp3') if (PUB / 'audio' / 'library').exists() else []:
        if '/' + str(f.relative_to(PUB)) not in used: f.unlink(); print('removed old', f)
    n = sum(len(v) for v in m.values()); hrs = sum(x['d'] for v in m.values() for x in v.values()) / 3600
    print(f'library audio: {n} chapters recorded, {hrs:.1f} hours')

def arg(name, default=None):
    a = sys.argv
    return a[a.index(name) + 1] if name in a and a.index(name) + 1 < len(a) else default

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'plan':
        print(json.dumps(plan(arg('--books', 'all'), float(arg('--max-hours', '4')), '--force' in sys.argv, '--repo-only' in sys.argv)))
    elif cmd == 'render':
        render(arg('--book'), [c for c in arg('--chunks', '').split(',') if c], Path(arg('--out', 'out')), (arg('--base', '') or '').strip(), float(arg('--budget-min', '320')))
    elif cmd == 'merge':
        merge(Path(arg('--in', 'incoming')), Path(arg('--out', 'out')), (arg('--base', '') or '').strip())
    elif cmd == 'manifest':
        manifest()
    elif cmd == 'blocks':
        bl = blocks_of(chunk_html(sys.argv[2], sys.argv[3])); print(len(bl))
        if '-v' in sys.argv:
            for i, b in enumerate(bl): print(i, sayable(b)[:120])
    else:
        print(__doc__)
