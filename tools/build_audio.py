#!/usr/bin/env python3
"""Render the read-aloud audio for articles: one recording per article in George's voice (Kokoro bm_george),
with the start and end time of every spoken block, so the article player starts at once and can jump to any
paragraph without waiting.

Run after tools/build_site.py (it writes tools/article_blocks.json), then run build_site.py again so the
pages pick up the new audio:

    python3 tools/build_site.py public && python3 tools/build_audio.py public && python3 tools/build_site.py public

Only articles whose text changed are rendered again (about 1x real time on 2 CPU cores, so allow ~10 minutes
for a new article). Needs: pip install kokoro-onnx soundfile, ffmpeg, and the model files from
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 (kokoro-v1.0.onnx, voices-v1.0.bin)
in $KOKORO_DIR (default ~/.cache/kokoro). Kokoro-82M is Apache-2.0.
Optional: list slugs after the output folder to render only those, or --force to render everything again."""
import json, os, re, subprocess, sys, tempfile, time, unicodedata
from pathlib import Path
import numpy as np

ROOT = Path(__file__).parent.parent
OUT = ROOT / (sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('-') else 'public')
ONLY = [a for a in sys.argv[2:] if not a.startswith('-')]
FORCE = '--force' in sys.argv
AUDIO = OUT / 'audio' / 'articles'
KDIR = Path(os.environ.get('KOKORO_DIR', Path.home() / '.cache' / 'kokoro'))
VOICE, SR = 'bm_george', 24000
GAP_SENT, GAP_PARA, GAP_HEAD = 0.18, 0.6, 0.85
URLS = {'kokoro-v1.0.onnx': 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx',
        'voices-v1.0.bin': 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin'}

# Pāḷi and other words the voice would stumble on: give a plain, sayable spelling (same idea as the library reader)
SAY = [(r'\bbhikkhun[iī]s?\b', 'bikkoonee'), (r'\bbhikkhus\b', 'bikkoos'), (r'\bbhikkhu\b', 'bikkoo'), (r'\bsaṅgh', 'sangh'), (r'\bnibbān', 'nibbaan'),
       (r'\btathāgat', 'tathaagat'), (r'\bsāvatth[iī]', 'saavatthee'), (r'\bjhān', 'jhaan'), (r'\bdukkh', 'dookk'), (r'\bsatipaṭṭhān', 'satipattaan'),
       (r'\bānāpān', 'aanaapaan'), (r'\bmettā\b', 'metta'), (r'\bdāna\b', 'daana'), (r'\bSujato\b', 'Soojaato'), (r'\bvipassanā\b', 'vipassana'),
       (r'\bAnanda\b', 'Aananda'), (r'\bĀnanda\b', 'Aananda'), (r'\bMahasi\b', 'Mahaasee'), (r'\bSayadaw\b', 'Sayadaw'), (r'\bDhammapada\b', 'Dhamma pada'),
       (r'\bsādhu\b', 'saadhu'), (r'\bpāḷi\b', 'paali'), (r'\bPāḷi\b', 'Paali')]
def sayable(t):
    for pat, to in SAY:
        t = re.sub(pat, lambda m: (to[0].upper() + to[1:]) if m.group(0)[0].isupper() else to, t, flags=re.I)
    t = t.replace('ṅ', 'ng').replace('ñ', 'ny').replace('ṁ', 'm').replace('ṃ', 'm')
    t = unicodedata.normalize('NFC', ''.join(c for c in unicodedata.normalize('NFD', t) if unicodedata.category(c) != 'Mn'))
    t = t.replace('→', '').replace('↗', '').replace('×', ' times').replace('–', ', ').replace('—', ', ')
    return re.sub(r'\s+', ' ', t).strip()

def sentences(t, limit=280):
    parts = re.findall(r'[^.!?;:]+[.!?;:]*["’”)]*\s*', t) or [t]
    out = []
    for p in parts:
        if out and len(out[-1]) + len(p) < limit: out[-1] += p
        else: out.append(p)
    return [p.strip() for p in out if re.search(r'[A-Za-z0-9]', p)]

def model():
    KDIR.mkdir(parents=True, exist_ok=True)
    for f, u in URLS.items():
        if not (KDIR / f).exists():
            print('downloading', f); subprocess.run(['curl', '-sSL', '-o', str(KDIR / f), u], check=True)
    from kokoro_onnx import Kokoro
    return Kokoro(str(KDIR / 'kokoro-v1.0.onnx'), str(KDIR / 'voices-v1.0.bin'))

def render(k, slug, blocks, h):
    pcm, starts, ends, t = [], [], [], 0.0
    for i, text in enumerate(blocks):
        starts.append(round(t, 2))
        sents = sentences(sayable(text))
        for j, s in enumerate(sents):
            a, sr = k.create(s, voice=VOICE, speed=1.0, lang='en-gb'); assert sr == SR
            pcm.append(a.astype(np.float32)); t += len(a) / SR
            if j < len(sents) - 1: pcm.append(np.zeros(int(GAP_SENT * SR), np.float32)); t += GAP_SENT
        ends.append(round(t, 2))
        gap = GAP_HEAD if i == 0 or len(text) < 70 and not text.endswith('.') else GAP_PARA
        pcm.append(np.zeros(int(gap * SR), np.float32)); t += gap
    audio = np.concatenate(pcm)
    pk = np.abs(audio).max() or 1; audio = audio / pk * 0.89
    with tempfile.NamedTemporaryFile(suffix='.raw', delete=False) as f:
        f.write((audio * 32767).astype('<i2').tobytes()); raw = f.name
    AUDIO.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', raw, '-c:a', 'libmp3lame', '-b:a', '48k',
                    '-id3v2_version', '3', '-metadata', 'artist=Dmitry Glazkov · read by George', '-metadata', 'album=Vipassana Retreat UK',
                    str(AUDIO / f'{slug}.mp3')], check=True)
    os.unlink(raw)
    (AUDIO / f'{slug}.json').write_text(json.dumps({'hash': h, 'voice': 'George', 'dur': round(t, 2), 'start': starts, 'end': ends}))
    return t

def main():
    man = json.loads((ROOT / 'tools' / 'article_blocks.json').read_text())
    todo = []
    for slug, m in man.items():
        if ONLY and slug not in ONLY: continue
        try: old = json.loads((AUDIO / f'{slug}.json').read_text())
        except Exception: old = None
        if FORCE or not old or old.get('hash') != m['hash'] or not (AUDIO / f'{slug}.mp3').exists(): todo.append(slug)
    if not todo: print('article audio: all up to date'); return
    k = model()
    for slug in todo:
        t0 = time.time(); d = render(k, slug, man[slug]['blocks'], man[slug]['hash'])
        print(f'{slug}: {d / 60:.1f} min of audio in {(time.time() - t0) / 60:.1f} min', flush=True)
    # remove audio for articles that no longer exist
    for f in AUDIO.glob('*.*'):
        if f.stem not in man: f.unlink()

if __name__ == '__main__':
    main()
