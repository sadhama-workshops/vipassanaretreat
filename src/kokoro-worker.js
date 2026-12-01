/* Kokoro natural voices (George etc.), running on the listener's own device.
   Model: onnx-community/Kokoro-82M-v1.0-ONNX (Apache-2.0), cached by the browser after the first download. */
import { KokoroTTS, phonemize } from './kokoro/kokoro.web.js';
const post = (m, t) => self.postMessage(m, t || []);
let tts = null, loading = null, epoch = 0, busy = Promise.resolve();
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



// ---- resumable download of the 90 MB model: saved piece by piece, so it carries on after the phone sleeps or goes offline ----
const MODEL_URL = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/onnx/model_quantized.onnx';
const PIECE = 4 * 1048576;
let dlRun = null, wake = null;
const sleep = ms => new Promise(r => { const t = setTimeout(r, ms); wake = () => { clearTimeout(t); r(); }; });
async function haveModel() { try { return !!(await (await caches.open('transformers-cache')).match(MODEL_URL)); } catch (e) { return false; } }
function download(id) {
  if (dlRun) return dlRun;
  dlRun = (async () => {
    if (await haveModel()) return;
    const parts = await caches.open('kokoro-download');
    let total = 0, fails = 0;
    const meta = await parts.match('https://kokoro.local/total'); if (meta) total = +(await meta.text());
    for (;;) {
      try {
        if (!total) {
          const r = await fetch(MODEL_URL, { headers: { Range: 'bytes=0-0' } });
          total = +((r.headers.get('Content-Range') || '').split('/')[1] || 0);
          if (!total && r.status === 200) total = +(r.headers.get('Content-Length') || 0);
          if (!total) { const h = await fetch(MODEL_URL, { method: 'HEAD' }); total = +(h.headers.get('Content-Length') || 0); }
          if (total && total < 1e6) total = 0;
          if (!total) throw new Error('size unknown');
          await parts.put('https://kokoro.local/total', new Response(String(total)));
        }
        const n = Math.ceil(total / PIECE); let got = 0; const missing = [];
        for (let i = 0; i < n; i++) { const hit = await parts.match('https://kokoro.local/p' + i); if (hit) got += +(hit.headers.get('X-Len') || 0); else missing.push(i); }
        post({ type: 'progress', id, dl: true, loaded: got, total });
        for (const i of missing) {
          const a = i * PIECE, b = Math.min(total, a + PIECE) - 1;
          const r = await fetch(MODEL_URL, { headers: { Range: `bytes=${a}-${b}` } });
          if (r.status !== 206 && r.status !== 200) throw new Error('HTTP ' + r.status);
          let buf = await r.arrayBuffer();
          if (r.status === 200) buf = buf.slice(a, b + 1);          // server ignored the range
          if (buf.byteLength !== b - a + 1) throw new Error('short piece');
          await parts.put('https://kokoro.local/p' + i, new Response(buf, { headers: { 'X-Len': String(buf.byteLength) } }));
          got += buf.byteLength; fails = 0;
          post({ type: 'progress', id, dl: true, loaded: got, total });
        }
        const blobs = []; for (let i = 0; i < n; i++) blobs.push(await (await parts.match('https://kokoro.local/p' + i)).blob());
        const whole = new Blob(blobs, { type: 'application/octet-stream' });
        await (await caches.open('transformers-cache')).put(MODEL_URL, new Response(whole, { headers: { 'Content-Length': String(total), 'Content-Type': 'application/octet-stream' } }));
        await caches.delete('kokoro-download');
        post({ type: 'downloaded', id });
        return;
      } catch (e) {
        fails++;
        post({ type: 'progress', id, dl: true, waiting: true, message: String(e && e.message || e) });
        await sleep(Math.min(30000, 2000 * fails));   // try again by itself; 'resume' wakes it straight away
      }
    }
  })().finally(() => { dlRun = null; });
  return dlRun;
}

async function load(id) {
  if (tts) return tts;
  if (!loading) loading = (async () => {
    await download(id);
    post({ type: 'progress', id, preparing: true });
    let lastT = 0;
    const opts = { dtype: 'q8', device: 'wasm',   // about 90 MB, the same on every device
      progress_callback: () => {} };
    tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', opts);
    return tts;
  })();
  return loading;
}
// English through espeak (British), Pāḷi words through paliIPA
async function phonemesFor(text) {
  const parts = text.split(/([\wāīūṭḍṇṅñṃṁḷĀĪŪṬḌṆṄÑṂṀḶ’']+)/); let out = '', buf = '';
  const flush = async () => {
    const m = buf.match(/^\s*([,.;:!?]+)/); if (m) { out += m[1]; buf = buf.slice(m[0].length); }
    if (/[a-z0-9]/i.test(buf)) out += ' ' + await phonemize(buf.trim(), 'b');
    else if (/[.,;:!?]/.test(buf)) out += buf.replace(/[^.,;:!?]/g, '');
    buf = '';
  };
  for (const w of parts) {
    if (w && isPali(w)) { const p = paliIPA(w.replace(/[’']s$/, '')); if (!p) { buf += w; continue; }
      await flush(); out += ' ' + p.replace(/oʊ/g, 'əʊ') + (/[’']s$/.test(w) ? 'z' : ''); }
    else buf += w;
  }
  await flush(); return out.trim();
}
// split long paragraphs into sentence groups the model can take (about 400 phonemes each)
function pieces(ph) {
  const sents = ph.match(/[^.!?;]+[.!?;]*\s*/g) || [ph]; const out = []; let cur = '';
  for (const s of sents) {
    if ((cur + s).length > 400 && cur) { out.push(cur); cur = ''; }
    if (s.length > 400) { for (const c of s.match(/[^,]+,?\s*/g) || [s]) { if ((cur + c).length > 400 && cur) { out.push(cur); cur = ''; } cur += c; } }
    else cur += s;
  }
  if (cur.trim()) out.push(cur); return out;
}
function wav(chunks, rate, padSec) {
  const pad = Math.round(rate * padSec), n = chunks.reduce((a, c) => a + c.length, 0) + pad;
  const v = new DataView(new ArrayBuffer(44 + n * 2));
  const s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s(8, 'WAVE'); s(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 2, true);
  let o = 44; for (const c of chunks) for (let i = 0; i < c.length; i++, o += 2) v.setInt16(o, Math.max(-1, Math.min(1, c[i])) * 32767, true);
  return v.buffer;
}
async function speak(voice, text, rate, pause) {
  const t = await load(); const ph = await phonemesFor(text); const chunks = []; let sr = 24000;
  for (const p of pieces(ph)) {
    const { input_ids } = t.tokenizer(p, { truncation: true });
    const a = await t.generate_from_ids(input_ids, { voice, speed: 0.95 * rate });
    chunks.push(a.audio); sr = a.sampling_rate; chunks.push(new Float32Array(Math.round(sr * 0.12)));
  }
  return wav(chunks, sr, pause);
}
self.onmessage = e => {
  const m = e.data;
  if (m.type === 'epoch') { epoch = m.n; return; }
  if (m.type === 'resume') { if (wake) wake(); return; }
  if (m.type === 'download') { download(m.id).then(() => {}, () => {}); return; }
  if (m.type === 'have') { haveModel().then(h => post({ type: 'have', id: m.id, have: h })); return; }
  busy = busy.then(async () => {
    try {
      if (m.type === 'load') { await load(m.id); post({ type: 'ready', id: m.id }); }
      else if (m.type === 'have') post({ type: 'have', id: m.id, have: await haveModel() });
      else if (m.type === 'speak') {
        if ((m.epoch ?? epoch) < epoch) { post({ type: 'error', id: m.id, message: 'cancelled' }); return; }
        const buf = await speak(m.voice, m.text, m.rate, m.pause ?? 0.45);
        post({ type: 'audio', id: m.id, buf }, [buf]);
      }
    } catch (err) { post({ type: 'error', id: m.id, message: String(err && err.message || err) }); }
  });
};
