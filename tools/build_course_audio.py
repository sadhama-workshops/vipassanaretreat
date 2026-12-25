#!/usr/bin/env python3
"""Read-aloud audio for the text of the course lessons, in George's voice (Kokoro-82M bm_george, Apache-2.0): one MP3 per
lesson plus the start time of every paragraph, so the player in the app starts at once and can jump to any paragraph.

Lesson texts live in Cloudflare KV (sadhama-courses, "<course>/<lesson>"), not in this public repository, and so does their audio:
    MP3   → private R2 bucket sadhama-courses, "<course>/<lesson>-read-<hash>.mp3" (served by /api/media, same lock as the lesson)
    times → KV "read/<course>/<lesson>" {hash, file, dur, start[]}
Lessons built into the site (the free loving-kindness course) keep theirs in public/audio/courses/.
/api/lesson only offers a recording whose hash matches the text, so an edited lesson never plays the old words:
**run this after changing any lesson text.** Only lessons whose text changed are recorded again.

    build_course_audio.py plan                          # what still needs recording
    build_course_audio.py render [--only course[/lesson]] [--budget-min 9] [--shard 1/2] [--threads 2]
    build_course_audio.py blocks                        # number of spoken paragraphs per lesson (JSON, to compare with a browser)
For a built-in lesson: build_site.py, then render, then build_site.py again.

Needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID, pip install kokoro-onnx soundfile beautifulsoup4 html5lib, and ffmpeg.
Sentences are cached in $KOKORO_DIR/sentences, so a small edit, or a text shared by several courses, is quick."""
import hashlib, json, os, re, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from build_library_audio import KDIR, SR, VOICE, URLS, sayable, sentences, spoken_text

ROOT = Path(__file__).parent.parent
SITE = ROOT / 'public' / 'audio' / 'courses'
BUCKET = NAMESPACE = 'sadhama-courses'
REV = '1'            # bump to record everything again
MIN_CHARS = 160      # a one-line caption under a video needs no player
GAP_SENT, GAP_PARA, GAP_HEAD, GAIN = 0.18, 0.6, 0.85, 1.4
CPS, RTF = 14.5, 0.35
DRAFTS_LAST = {'whole-self', 'whole-self-pitta', 'breath-of-your-nature', 'breath-kapha', 'breath-pitta', 'breath-vata', 'serenity-pitta'}

# ---------- Cloudflare ----------
def api(path, method='GET', data=None, ct=None):
    r = urllib.request.Request(f"https://api.cloudflare.com/client/v4/accounts/{os.environ['CLOUDFLARE_ACCOUNT_ID']}{path}", data=data, method=method,
                               headers={'Authorization': 'Bearer ' + os.environ['CLOUDFLARE_API_TOKEN'], **({'Content-Type': ct} if ct else {})})
    for n in range(5):
        try: return urllib.request.urlopen(r, timeout=180).read()
        except urllib.error.HTTPError as e:
            if e.code == 404 or (e.code < 500 and e.code != 429) or n == 4: raise
        except Exception:
            if n == 4: raise
        time.sleep(2 ** n)
_ns = None
def kv(key, value=None):
    global _ns
    if not _ns: _ns = next(n['id'] for n in json.loads(api('/storage/kv/namespaces?per_page=100'))['result'] if n['title'] == NAMESPACE)
    p = f"/storage/kv/namespaces/{_ns}/values/{urllib.parse.quote(key, safe='')}"
    if value is not None: return api(p, 'PUT', json.dumps(value, ensure_ascii=False).encode(), 'application/json')
    try: return json.loads(api(p))
    except urllib.error.HTTPError as e:
        if e.code == 404: return None
        raise
r2 = lambda key, method, data=None: api(f"/r2/buckets/{BUCKET}/objects/{urllib.parse.quote(key, safe='/')}", method, data, 'audio/mpeg' if data else None)

# ---------- the words ----------
LEAF = ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li']
def blocks_of(html):
    """The spoken paragraphs, picked exactly as readBlocks() does it in src/app/app.js, so block N here is block N on the page."""
    from bs4 import BeautifulSoup
    out = []
    def pick(el):
        if el.name in LEAF or not el.find(LEAF):
            if el.get_text().strip(): out.append(spoken_text(el))
        else:
            for c in el.find_all(True, recursive=False): pick(c)
    pick(BeautifulSoup(f'<div>{html}</div>', 'html5lib').body.div)
    return out
def text_hash(parts): return hashlib.sha1('\n'.join(parts).encode()).hexdigest()[:16]      # the same in functions/api/lesson.js
def built_in_parts(l):   # as openLesson() writes them
    return [''.join(f'<p>{p}</p>' for p in re.split(r'\n\n+', l.get('text') or ''))] + ([l['after']] if l.get('after') else [])

def lessons():
    """Every lesson with something to read: {course, id, title, free, parts, blocks, hash, builtin}"""
    out, jobs = [], []
    b = json.loads((ROOT / 'public' / 'app' / 'courses.json').read_text()); built = b if isinstance(b, list) else b['courses']
    for c in built + [x for x in kv('catalog')['courses'] if x['id'] not in {y['id'] for y in built}]:
        for l in (l for s in c.get('stages') or [] for l in s['lessons']):
            jobs.append((c, l, c in built and bool(l.get('text') or l.get('audio'))))
    plan = json.loads((ROOT / 'functions/_lib/free_plan.json').read_text())      # lessons added there; a borrowed one keeps its own recording
    jobs += [({'id': cid, 'amount': 1}, dict(l, id=lid, free=True), False) for cid, p in plan.items() if isinstance(p, dict) for lid, l in p.get('add', {}).items() if not l.get('from')]
    with ThreadPoolExecutor(8) as p: bodies = list(p.map(lambda j: None if j[2] else kv(f"{j[0]['id']}/{j[1]['id']}"), jobs))
    for (c, l, bi), body in zip(jobs, bodies):
        parts = built_in_parts(l) if bi else [x['html'] for x in (body or {}).get('blocks') or [] if x.get('t') == 'html' and x.get('html')]
        bl = [t for p in parts for t in blocks_of(p)]
        if sum(map(len, bl)) < MIN_CHARS: continue
        out.append({'course': c['id'], 'id': l['id'], 'title': l['title'], 'free': bool(l.get('free')) or not c.get('amount', 1), 'blocks': bl, 'hash': text_hash(parts), 'builtin': bi})
    # what people can open today comes first: free lessons, then paid ones, then the draft courses
    return sorted(out, key=lambda x: (x['course'] in DRAFTS_LAST, not x['builtin'], not x['free']))
def recorded(l):
    if l['builtin']:
        try: return json.loads((SITE / f"{l['id']}.json").read_text())
        except Exception: return None
    return kv(f"read/{l['course']}/{l['id']}")
def todo(only):
    L = [l for l in lessons() if not only or f"{l['course']}/{l['id']}".startswith(only)]
    with ThreadPoolExecutor(8) as p: R = list(p.map(recorded, L))
    return [dict(l, old=r) for l, r in zip(L, R) if not r or r['hash'] != l['hash'] or r.get('rev') != REV]

# ---------- saying them well: how yoga, Ayurveda and Pāḷi words sound (IPA), where the voice would guess wrong ----------
IPA = {k: v for k, v in (x.split() for x in '''
pranayama pɹˌɑːnəjˈɑːmə|pranayamas pɹˌɑːnəjˈɑːməz|kapha kˈʌfə|kaphas kˈʌfəz|asana ˈɑːsənə|asanas ˈɑːsənəz|ayurveda ˌɑːjʊəvˈeɪdə|ayurvedic ˌɑːjʊəvˈeɪdɪk
bandha bˈʌndə|bandhas bˈʌndəz|mulabandha mˌuːləbˈʌndə|mula mˈuːlə|hatha hˈʌtə|uddiyana ˌʊdiːjˈɑːnə|udiyana ˌʊdiːjˈɑːnə|uddyiana ˌʊdiːjˈɑːnə|samadhi səmˈɑːdi
savasana ʃəvˈɑːsənə|shavasana ʃəvˈɑːsənə|savasanas ʃəvˈɑːsənəz|sattva sˈʌtvə|sattvic sˈʌtvɪk|tamas tˈʌməs|tamasic təmˈasɪk|rajas ɹˈʌdʒəs|rajasic ɹədʒˈasɪk
bhastrika bˈʌstɹɪkə|patanjali pətˈʌndʒəli|samhita sˈʌmhɪtə|shitali ʃˈiːtəli|sitkari sˈiːtkəɹi|turmeric tˈɜːməɹɪk|pradipika pɹədˈiːpɪkə|muhurta mʊhˈʊətə
kundalini kˌʊndəlˈiːni|kapalabhati kəpˌɑːləbˈɑːti|hridaya hɹˈɪdəjə|hridayam hɹˈɪdəjəm|prakriti pɹˈʌkɹɪti|vikriti vˈɪkɹɪti|dinacharya dˌɪnətʃˈɑːɹjə|dinachayra dˌɪnətʃˈɑːɹjə
kumbhaka kˈʊmbəkə|jalandhara dʒˌɑːləndˈɑːɹə|pratyahara pɹˌʌtjəhˈɑːɹə|sadhana sˈɑːdənə|kriya kɹˈiːjə|kriyas kɹˈiːjəz|udvartana ʊdvˈɑːtənə|agnisara ˌʌɡnɪsˈɑːɹə
trikatu tɹˈɪkətˌuː|nirodha nɪɹˈəʊdə|yogananda jˌəʊɡənˈʌndə|sushumna sʊʃˈʊmnə|vinyasa vɪnjˈɑːsə|agni ˈʌɡni|gheranda ɡˈeɪɹəndə|surya sˈʊəɹjə|namaskar nˌʌməskˈɑː
vayu vˈɑːjuː|nadi nˈɑːdi|nadis nˈɑːdiz|dhatus dˈɑːtuːz|churna tʃˈʊənə|ahimsa əhˈɪmsə|ashwagandha ˌʌʃwəɡˈʌndə|upanishads ʊpˈʌnɪʃˌʌdz|kevala kˈeɪvələ|kirtan kˈɪətən
muladhara mˌuːlədˈɑːɹə|dhauti dˈaʊti|haritaki həɹˈiːtəki|amalaki ˈɑːmələki|puraka pˈuːɹəkə|rechaka ɹˈeɪtʃəkə|recaka ɹˈeɪtʃəkə|padmasana pədmˈɑːsənə|mudra mˈuːdɹə|mudras mˈuːdɹəz
jyotish dʒjˈəʊtɪʃ|charaka tʃˈʌɹəkə|vyayama vjɑːjˈɑːmə|ujayi uːdʒˈaɪi|ujjayi uːdʒˈaɪi|neti nˈeɪti|manipura mˌʌnɪpˈuːɹə|dhyana djˈɑːnə|dharana dˈɑːɹənə|dhamma dˈʌmə
dakshina dˈʌkʃɪnə|sahasrara sˌʌhəsɹˈɑːɹə|nauli nˈaʊli|yama jˈʌmə|gandusha ɡəndˈuːʃə|nasya nˈʌsjə|triphala tɹˈɪfələ|tapas tˈʌpəs|panchakarma pˌʌntʃəkˈɑːmə|aum ˈəʊm
yogic jˈəʊɡɪk|kombucha kɒmbˈuːtʃə|celiac sˈiːliˌak|courgettes kɔːʒˈɛts|anapanasati ˌɑːnɑːpˌɑːnəsˈʌti
'''.replace('\n', '|').split('|') if x.strip())}
EXPAND = [(r'\b[Ee]\.?g\.(?=\s)', 'for example,'), (r'\b[Ii]\.e\.(?=\s)', 'that is,'), (r'\betc\.', 'etcetera.'), (r'\bIBS\b', 'I.B.S.'), (r'\s&\s', ' and '),
          (r'(\d)\s*[-–]\s*(\d)', r'\1 to \2'), (r'\s*/\s*(?=[A-Za-z])', ' or '), (r'https?://\S+|www\.\S+', '')]
def say(t):
    for a, b in EXPAND: t = re.sub(a, b, t)
    return re.sub(r'\s+', ' ', re.sub(r'[^\w\s.,;:!?\'"’‘“”()%°£$€+&/=-]', ' ', sayable(t))).strip()

class Voice:
    def __init__(self, threads):
        import onnxruntime as rt
        from kokoro_onnx import Kokoro
        KDIR.mkdir(parents=True, exist_ok=True)
        for f, u in URLS.items():
            if not (KDIR / f).exists(): subprocess.run(['curl', '-sSfL', '--retry', '4', '-o', str(KDIR / f), u], check=True)
        o = rt.SessionOptions(); o.intra_op_num_threads = threads
        self.k = Kokoro.from_session(rt.InferenceSession(str(KDIR / 'kokoro-v1.0.onnx'), o, providers=['CPUExecutionProvider']), str(KDIR / 'voices-v1.0.bin'))
        self.cache = KDIR / 'sentences'; self.cache.mkdir(exist_ok=True); self.guess = {}
    def phonemes(self, s):
        ph = self.k.tokenizer.phonemize(s, 'en-gb')
        for w in sorted({x.lower() for x in re.findall(r'[A-Za-z]+', s)} & IPA.keys(), key=len, reverse=True):
            if w not in self.guess:   # what the voice would say, with the stress marks optional, as a whole word
                g = re.sub('[ˈˌ]', '', self.k.tokenizer.phonemize(w, 'en-gb').strip())
                self.guess[w] = re.compile(r'(?<![^\W])[ˈˌ]?' + '[ˈˌ]?'.join(map(re.escape, g)) + r'([ɹz]?)(?!\w)')
            ph = self.guess[w].sub(lambda m: IPA[w] + m.group(1), ph)
        return ph
    def speak(self, s):
        import numpy as np
        ph = self.phonemes(s); f = self.cache / (hashlib.sha1(f'{VOICE}|{ph}'.encode()).hexdigest() + '.npy')
        if f.exists(): return np.load(f).astype(np.float32) / 32767
        a, sr = self.k.create(ph, voice=VOICE, speed=1.0, lang='en-gb', is_phonemes=True); assert sr == SR
        tmp = f.with_suffix(f'.{os.getpid()}.tmp.npy'); np.save(tmp, (np.clip(a, -1, 1) * 32767).astype('<i2')); tmp.rename(f)
        return a.astype(np.float32)

def render(v, l):
    import numpy as np
    pcm, start, t = [], [], 0.0
    def add(a): nonlocal t; pcm.append(a); t += len(a) / SR
    gap = lambda s: add(np.zeros(int(s * SR), np.float32))
    same = lambda a, b: re.sub(r'\W', '', a.lower()) in re.sub(r'\W', '', b.lower())
    if not same(l['title'], l['blocks'][0][:len(l['title']) + 20]): add(v.speak(say(l['title']))); gap(GAP_HEAD)     # which lesson this is, when one follows another
    for i, text in enumerate(l['blocks']):
        start.append(round(t, 2)); S = sentences(say(text))
        for j, s in enumerate(S):
            add(v.speak(s))
            if j < len(S) - 1: gap(GAP_SENT)
        if S: gap(GAP_HEAD if len(text) < 70 and not text.endswith('.') else GAP_PARA)
    with tempfile.TemporaryDirectory() as d:
        raw, mp3 = Path(d) / 'a.raw', Path(d) / 'a.mp3'
        raw.write_bytes((np.clip(np.concatenate(pcm) * GAIN, -1, 1) * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', str(raw), '-c:a', 'libmp3lame', '-b:a', '48k', '-id3v2_version', '3',
                        '-metadata', f"title={l['title']}", '-metadata', 'artist=Sadhama · read by George', str(mp3)], check=True)
        data = mp3.read_bytes()
    meta = {'hash': l['hash'], 'rev': REV, 'file': f"{l['id']}-read-{l['hash'][:8]}.mp3", 'dur': round(t, 2), 'start': start}
    if l['builtin']:
        SITE.mkdir(parents=True, exist_ok=True); [f.unlink() for f in SITE.glob(f"{l['id']}-read-*.mp3")]
        (SITE / meta['file']).write_bytes(data); (SITE / f"{l['id']}.json").write_text(json.dumps(meta))
    else:
        r2(f"{l['course']}/{meta['file']}", 'PUT', data); kv(f"read/{l['course']}/{l['id']}", meta)
        old = (l.get('old') or {}).get('file')
        if old and old != meta['file'] and re.fullmatch(r'[a-z0-9-]+-read-[0-9a-f]{8}\.mp3', old): r2(f"{l['course']}/{old}", 'DELETE')
    return t

def main():
    a = sys.argv[1:]; opt = lambda k, d: a[a.index(k) + 1] if k in a else d
    if a[:1] == ['blocks']: print(json.dumps({f"{l['course']}/{l['id']}": len(l['blocks']) for l in lessons()})); return
    T = todo(opt('--only', '')); i, n = map(int, opt('--shard', '1/1').split('/')); T = T[i - 1::n]
    hrs = sum(len(b) for l in T for b in l['blocks']) / CPS / 3600
    print(f'{len(T)} lessons to record, about {hrs:.1f} hours of audio', flush=True)
    if a[:1] != ['render'] or not T: return
    end = time.time() + 60 * float(opt('--budget-min', '600')); v = Voice(int(opt('--threads', '4')))
    for k, l in enumerate(T):
        if time.time() > end: print(f'time is up: {len(T) - k} left, run again to carry on'); return
        t0 = time.time(); d = render(v, l); print(f"{l['course']}/{l['id']}: {d / 60:.1f} min of audio in {(time.time() - t0) / 60:.1f} min", flush=True)

if __name__ == '__main__': main()
