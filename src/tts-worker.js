/* Natural-voice reader: Piper neural voices running on the listener's own device.
   onnxruntime-web (MIT) and piper_phonemize/espeak-ng (GPL-3, source: github.com/rhasspy/piper-phonemize)
   are served from /assets/tts/. Voice models come from Hugging Face (rhasspy/piper-voices, MIT) and are
   kept in the browser cache after the first download. */
const BASE = new URL('tts/', self.location.href).href;
importScripts(BASE + 'ort.wasm.min.js', BASE + 'piper_phonemize.js');
ort.env.wasm.numThreads = 1;              // no cross-origin isolation needed
ort.env.wasm.wasmPaths = BASE;

const HOSTS = ['https://huggingface.co/rhasspy/piper-voices/resolve/main/',
               'https://huggingface.co/diffusionstudio/piper-voices/resolve/main/'];
const CACHE = 'piper-voices-v1';
let session = null, config = null, voiceKey = null, phon = null, phonReusable = true, printCb = null;

const post = (m, t) => self.postMessage(m, t || []);

async function cachedFetch(path, base, id, kind) {
  const cache = await caches.open(CACHE).catch(() => null);
  const key = 'https://voices.local/' + path;
  if (cache) { const hit = await cache.match(key); if (hit) return hit.arrayBuffer(); }
  let res = null, err = null;
  for (const h of (base ? [base] : HOSTS)) {
    try { res = await fetch(h + path); if (res.ok) break; err = new Error('HTTP ' + res.status); res = null; } catch (e) { err = e; }
  }
  if (!res) throw err || new Error('download failed');
  const total = +(res.headers.get('Content-Length') || 0);
  const reader = res.body.getReader(); const chunks = []; let got = 0, last = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    chunks.push(value); got += value.length;
    if (kind === 'model' && Date.now() - last > 250) { last = Date.now(); post({ type: 'progress', id, loaded: got, total }); }
  }
  const blob = new Blob(chunks);
  if (cache) { try { await cache.put(key, new Response(blob)); } catch (e) {} }
  return blob.arrayBuffer();
}

async function loadVoice(path, base, id) {
  if (voiceKey === path && session) return;
  session = null; config = null;
  const cfg = await cachedFetch(path + '.json', base, id, 'config');
  config = JSON.parse(new TextDecoder().decode(cfg));
  const model = await cachedFetch(path, base, id, 'model');
  post({ type: 'progress', id, loaded: 1, total: 1, preparing: true });
  session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
  voiceKey = path;
}

async function phonModule() {
  if (phon && phonReusable) return phon;
  phon = await createPiperPhonemize({
    print: d => { const cb = printCb; printCb = null; if (cb) cb(d); },
    printErr: () => {},
    locateFile: f => BASE + f,
  });
  return phon;
}
async function phonemize(text) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const m = await phonModule();
    const ids = await new Promise(resolve => {
      const timer = setTimeout(() => { printCb = null; resolve(null); }, 8000);
      printCb = d => { clearTimeout(timer); try { resolve(JSON.parse(d).phoneme_ids); } catch (e) { resolve(null); } };
      try { m.callMain(['-l', config.espeak.voice, '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']); }
      catch (e) { clearTimeout(timer); printCb = null; resolve(null); }
    });
    if (ids) return ids;
    phonReusable = false; phon = null;   // module could not be reused: make a fresh one each time
  }
  throw new Error('phonemizer failed');
}

function wav(pcm, rate, padSec) {
  const pad = Math.round(rate * padSec), n = pcm.length + pad;
  const v = new DataView(new ArrayBuffer(44 + n * 2));
  const s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s(8, 'WAVE'); s(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 2, true);
  let peak = 0; for (let i = 0; i < pcm.length; i++) peak = Math.max(peak, Math.abs(pcm[i]));
  const g = peak > 0 ? Math.min(3, 0.89 / peak) : 1;      // gentle normalisation
  for (let i = 0; i < pcm.length; i++) { const x = Math.max(-1, Math.min(1, pcm[i] * g)); v.setInt16(44 + i * 2, x * 32767, true); }
  return v.buffer;
}

// Pāḷi → IPA (as Piper/espeak phoneme symbols), Theravāda pronunciation, aspiration softened for English voices
const PALI_WORDS = new Set(('dhamma dhammas dukkha sangha sutta suttas metta karuna mudita upekkha anicca anatta kamma nibbana samadhi sati samatha vipassana jhana jhanas bhikkhu bhikkhus bhikkhuni bhikkhunis tathagata dana sila panna pali piti sukha nimitta kilesa kilesas tanha avijja vedana sankhara sankharas khandha khandhas arahant arahants paticca samuppada satipatthana anapanasati brahmavihara brahmaviharas parami paramis bodhisatta theravada sadhu uposatha vinaya abhidhamma pitaka nikaya').split(' '));
const PALI_MARK = /[āīūṭḍṇṅñṃṁḷĀĪŪṬḌṆṄÑṂṀḶ]/;
function isPali(w) { return PALI_MARK.test(w) || PALI_WORDS.has(w.toLowerCase()); }
const CONS = [['kh','k'],['gh','ɡ'],['ch','tʃ'],['jh','dʒ'],['ṭh','t'],['ḍh','d'],['th','t'],['dh','d'],['ph','p'],['bh','b'],
  ['k','k'],['g','ɡ'],['ṅ','ŋ'],['c','tʃ'],['j','dʒ'],['ñ','nj'],['ṭ','t'],['ḍ','d'],['ṇ','n'],['t','t'],['d','d'],['n','n'],['p','p'],['b','b'],['m','m'],
  ['y','j'],['r','ɹ'],['l','l'],['ḷ','l'],['v','v'],['s','s'],['h','h'],['ṃ','ŋ'],['ṁ','ŋ']];
const VOW = {a:['ʌ','ə'], ā:['ɑː','ɑː'], i:['ɪ','ɪ'], ī:['iː','iː'], u:['ʊ','ʊ'], ū:['uː','uː'], e:['eɪ','eɪ'], o:['oʊ','oʊ']};
function paliIPA(word) {
  let w = word.normalize('NFC').toLowerCase().replace(/[^a-zāīūṭḍṇṅñṃṁḷ]/g, '');
  // tokenise into consonant units and vowels
  const t = []; let i = 0;
  while (i < w.length) {
    const v = w[i]; if (VOW[v]) { t.push({v}); i++; continue; }
    const c = CONS.find(([k]) => w.startsWith(k, i)); if (c) { t.push({c: c[1], k: c[0]}); i += c[0].length; } else i++;
  }
  // syllables: onset consonants + vowel + (coda decided later)
  const syl = []; let onset = [];
  t.forEach((x, n) => { if (x.v) { syl.push({on: onset, v: x.v, coda: []}); onset = []; } else onset.push(x); });
  if (!syl.length) return null;
  syl[syl.length - 1].coda = onset;               // trailing consonants
  for (let n = 0; n < syl.length - 1; n++) {       // move all but the last onset consonant to the previous coda
    const on = syl[n + 1].on; if (on.length > 1) { syl[n].coda = on.slice(0, -1); syl[n + 1].on = on.slice(-1); }
  }
  for (const s of syl) { const last = s.on; }
  const heavy = s => ['ā','ī','ū','e','o'].includes(s.v) || s.coda.length > 0;
  let st = 0; const L = syl.length;
  if (L >= 3) st = heavy(syl[L - 2]) ? L - 2 : L - 3; else st = 0;
  const out = [];
  syl.forEach((s, n) => {
    if (n === st) out.push('ˈ');
    s.on.forEach(c => out.push(...c.c.split(/(?=ː)/)));
    let vv = VOW[s.v][n === st ? 0 : 1];
    if (s.coda.length && s.v === 'e') vv = 'ɛ'; if (s.coda.length && s.v === 'o') vv = 'ɔ';
    out.push(vv);
    s.coda.forEach((c, k) => { const nxt = syl[n + 1] && syl[n + 1].on[0];
      const gem = k === s.coda.length - 1 && nxt && nxt.c === c.c;
      out.push(gem ? ({'tʃ': 't', 'dʒ': 'd', 'nj': 'n'}[c.c] || c.c) : c.c); });
  });
  return out.join('');
}

// Mixed text: English through espeak, Pāḷi words through paliIPA, spliced at phoneme-id level
const PALI_SPLIT = /([\wāīūṭḍṇṅñṃṁḷĀĪŪṬḌṆṄÑṂṀḶ’']+)/;
async function phonemizeMixed(text) {
  const parts = text.split(PALI_SPLIT); const map = config.phoneme_id_map;
  if (!parts.some(w => w && isPali(w))) return phonemize(text);
  const id = ch => (map[ch] || [])[0];
  const BOS = id('^'), EOS = id('$'), PAD = id('_'), SP = id(' ');
  const out = [BOS, PAD]; let buf = '', lastSpace = true;
  const push = ch => { const x = id(ch); if (x != null) { out.push(x, PAD); lastSpace = ch === ' '; } };
  const flush = async () => {
    const m = buf.match(/^\s*([,.;:!?]+)/);
    if (m && !lastSpace) { [...m[1]].forEach(push); buf = buf.slice(m[0].length); }
    if (/[a-z0-9]/i.test(buf)) {
      if (!lastSpace) push(' ');
      let ids = await phonemize(buf.trim());
      if (ids[0] === BOS) ids = ids.slice(ids[1] === PAD ? 2 : 1);
      if (ids[ids.length - 1] === EOS) ids = ids.slice(0, -1);
      out.push(...ids); lastSpace = false;
    } else if (/[.,;:!?]/.test(buf)) [...buf.replace(/[^.,;:!?]/g, '')].forEach(push);
    buf = '';
  };
  for (const w of parts) {
    if (w && isPali(w)) {
      const ipa = paliIPA(w.replace(/[’']s$/, ''));
      if (!ipa) { buf += w; continue; }
      await flush(); if (!lastSpace) push(' ');
      [...ipa].forEach(push);
      if (/[’']s$/.test(w)) push('z');
    } else buf += w;
  }
  await flush(); out.push(EOS);
  return out;
}

async function speak(text, rate, pause) {
  const ids = await phonemizeMixed(text);
  const inf = config.inference || {};
  const feeds = {
    input: new ort.Tensor('int64', ids, [1, ids.length]),
    input_lengths: new ort.Tensor('int64', [ids.length]),
    scales: new ort.Tensor('float32', [inf.noise_scale ?? 0.667, (inf.length_scale ?? 1) / (rate || 1), inf.noise_w ?? 0.8]),
  };
  if (config.num_speakers > 1) feeds.sid = new ort.Tensor('int64', [0]);
  const out = await session.run(feeds);
  return wav(out.output.data, config.audio.sample_rate, pause);
}

let busy = Promise.resolve(), epoch = 0;
self.onmessage = e => {
  const m = e.data;
  if (m.type === 'epoch') { epoch = m.n; return; }   // skip work that is no longer wanted
  busy = busy.then(async () => {
    try {
      if (m.type === 'load') { await loadVoice(m.path, m.base, m.id); post({ type: 'ready', id: m.id }); }
      else if (m.type === 'speak') {
        if ((m.epoch ?? epoch) < epoch) { post({ type: 'error', id: m.id, message: 'cancelled' }); return; }
        await loadVoice(m.path, m.base, m.id);
        const buf = await speak(m.text, m.rate, m.pause ?? 0.45);
        post({ type: 'audio', id: m.id, buf }, [buf]);
      }
      else if (m.type === 'stored') {
        const cache = await caches.open(CACHE); const keys = await cache.keys();
        post({ type: 'stored', id: m.id, paths: keys.map(k => k.url.replace('https://voices.local/', '')) });
      }
    } catch (err) { post({ type: 'error', id: m.id, message: String(err && err.message || err) }); }
  });
};
