{
  const LIBV = '20261203'; // bump when the library texts are rebuilt
  const $ = id => document.getElementById(id);
  const text = $('text'), chapterSel = $('chapter'), suttasEl = $('suttas'), playBtn = $('play'), stopBtn = $('stop'),
        rateSel = $('rate'), voiceSel = $('voice'), status = $('status'), note = $('tts-note'), audio = $('player');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
                  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const jget = k => { try { return JSON.parse(store.get(k)); } catch (e) { return null; } };

  let CAT = [], book = null, toc = [], chunk = null;
  let blocks = [], segs = [], si = 0, playing = false, paused = false;
  // Recorded chapters: George's voice made in advance (tools/build_library_audio.py), so it starts at once and jumps anywhere.
  // REC lists what is recorded; rec holds the current chapter's timings {dur, start[], end[], url} (one entry per spoken block).
  const GEORGE = 'n:kokoro-bm_george';
  let REC = {}, rec = null, recWanted = null;
  const isRec = () => !!rec && voiceSel.value === GEORGE;

  // ---------- font size ----------
  let fs = parseInt(store.get('rv-fs') || '20', 10);
  const setFs = () => { text.style.setProperty('--fs', fs + 'px'); store.set('rv-fs', fs); };
  $('smaller').onclick = () => { fs = Math.max(15, fs - 2); setFs(); };
  $('bigger').onclick = () => { fs = Math.min(30, fs + 2); setFs(); };
  setFs();

  // ---------- voices ----------
  // Natural voices: Piper neural voices that run on the listener's own device (downloaded once, then cached).
  const NATURAL = [
    ['kokoro-bm_george', 'George', 'British', 'male, warm and well-spoken'],
    ['kokoro-bm_lewis', 'Lewis', 'British', 'male, clear and measured'],
    ['kokoro-bm_daniel', 'Daniel', 'British', 'male, crisp'],
    ['kokoro-bf_emma', 'Emma', 'British', 'female, warm'],
    ['en_GB-cori-medium', 'Cori', 'British', 'female, calm and clear'],
    ['en_GB-jenny_dioco-medium', 'Jenny', 'British', 'female, warm'],
    ['en_GB-alba-medium', 'Alba', 'Scottish', 'female, soft'],
    ['en_GB-alan-medium', 'Alan', 'British', 'male, steady'],
    ['en_GB-northern_english_male-medium', 'Tom', 'Northern English', 'male, gentle'],
    ['en_US-norman-medium', 'Norman', 'American', 'male, deep and slow'],
    ['en_US-john-medium', 'John', 'American', 'male, mature'],
    ['en_US-ryan-medium', 'Ryan', 'American', 'male, bright'],
    ['en_US-lessac-medium', 'Lessac', 'American', 'female, clear'],
    ['en_US-amy-medium', 'Amy', 'American', 'female, friendly'],
    ['en_US-kristin-medium', 'Kristin', 'American', 'female, soft'],
  ];
  const npath = id => { const [lc, name, q] = id.split('-'); return `en/${lc}/${name}/${q}/${id}.onnx`; };
  const canNatural = typeof WebAssembly === 'object' && 'Worker' in window && 'caches' in window && !!audio;
  const tts = 'speechSynthesis' in window ? window.speechSynthesis : null;
  let interim = false, kokHave = null;   // interim: this phone's voice reads while George downloads
  const isNat = () => voiceSel.value.startsWith('n:') && (!interim || isRec());

  const ACC = {'en-GB':'British','en-US':'American','en-AU':'Australian','en-IE':'Irish','en-IN':'Indian','en-ZA':'South African','en-NZ':'New Zealand','en-CA':'Canadian'};
  const quality = v => { const n = v.name; let q = 0;
    if (/natural|neural|premium|enhanced|wavenet|studio|journey/i.test(n)) q += 6; if (/online/i.test(n)) q += 3;
    if (/siri/i.test(n)) q += 4; if (/^Google/i.test(n)) q += 3;
    if (/Daniel|Serena|Kate|Arthur|Martha|Sonia|Ryan|Libby|Maisie|Thomas|Stephanie|Jenny|Aria|Guy|Ava|Andrew|Emma|Brian/i.test(n)) q += 2;
    if (/espeak|robot|Fred|Albert|Bad News|Bells|Boing|Bubbles|Cellos|Jester|Organ|Trinoids|Whisper|Wobble|Zarvox|Junior|Ralph|Superstar|Grandma|Grandpa|Eddy|Flo|Reed|Rocko|Sandy|Shelley/i.test(n)) q -= 10;
    return q; };
  const devVoices = () => (tts ? tts.getVoices() : []).filter(v => /^en/i.test(v.lang) && quality(v) > -5).sort((a, b) => quality(b) - quality(a) || a.name.localeCompare(b.name));
  const devLabel = v => v.name.replace(/^(Microsoft|Google|Apple)\s+/i, '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/ - English.*$/i, '').replace(/Online|Natural/gi, '').trim() + ` (${ACC[v.lang.replace('_', '-')] || v.lang})`;

  const fillVoices = () => {
    const saved = store.get('rv-voice3') || (rec ? GEORGE : canNatural ? (store.get('rv-kok-slow') ? 'n:en_GB-alan-medium' : GEORGE) : '');
    let h = '';
    const label = (id, nm, acc, d) => rec && id === 'kokoro-bm_george' ? 'George · recorded, instant' : `${nm} · ${acc}, ${d}`;
    if (canNatural) h += '<optgroup label="Natural voices · work with the screen off">' +
      NATURAL.map(([id, nm, acc, d]) => `<option value="n:${id}">${label(id, nm, acc, d)}</option>`).join('') + '</optgroup>';
    else if (rec) h += `<optgroup label="Recorded · works with the screen off"><option value="${GEORGE}">George · recorded, instant</option></optgroup>`;
    const dv = devVoices();
    if (dv.length) h += '<optgroup label="This device’s voices · instant, no download">' + dv.map(v => `<option value="d:${esc(v.name)}">${esc(devLabel(v))}</option>`).join('') + '</optgroup>';
    if (!h) { voiceSel.innerHTML = '<option value="d:">Default voice</option>'; return; }
    voiceSel.innerHTML = h;
    if ([...voiceSel.options].some(o => o.value === saved)) voiceSel.value = saved;
    showNote();
  };
  const showNote = () => {
    if (!note) return;
    note.innerHTML = isRec()
      ? "George's recording of this chapter plays straight away, with nothing to download, sounds the same on every phone and carries on with the screen off. Tap any paragraph to jump there. Prefer another voice? Choose it under Voice and this phone reads aloud instead."
      : isNat()
      ? 'Natural voices download once and then live in this browser. George, Lewis, Daniel and Emma are the most lifelike (about 90 MB, best on newer phones); the others are lighter (about 60 MB). Listening carries on with the screen off, and the lock screen gives you play, pause, next and previous. Your place is remembered.'
      : 'Device voices start instantly, but on most phones they stop when the screen turns off. Choose a natural voice to listen with the screen off.';
  };
  fillVoices();
  if (tts) { tts.onvoiceschanged = fillVoices; setTimeout(fillVoices, 800); }
  voiceSel.onchange = () => { store.set('rv-voice3', voiceSel.value); interim = false; if (!isRec()) askHave().then(h => { if (!h) { startGeorgeDownload(); } }); showNote(); if (playing) restartHere(); else progress(); };

  // ---------- natural engine (worker) ----------
  let dl = null, lastProgress = 0;
  // ---- George download panel (big, clear, also on the mini player) ----
  const panel = $('dlpanel'), miniDl = $('mini-dl');
  const fmtLeft = sec => sec < 60 ? `about ${Math.max(5, Math.round(sec / 5) * 5)} seconds left` : `about ${Math.round(sec / 60)} min left`;
  function dlPanel(m) {
    if (!panel) return; panel.hidden = false;
    const name = 'George';
    if (m.waiting) {
      $('dlp-note').textContent = navigator.onLine === false
        ? 'Paused: no internet connection. It will carry on by itself as soon as you are back online.'
        : 'Paused for a moment (the connection dropped or the phone slept). Trying again by itself, nothing is lost.';
      if (miniDl) { miniDl.hidden = false; miniDl.lastChild.textContent = `${name} download paused · resumes by itself`; }
      return;
    }
    const f = m.total ? m.loaded / m.total : 0, pct = Math.floor(f * 100), mb = x => Math.round(x / 1048576);
    if (!dl || m.loaded < dl.last) dl = {t0: Date.now(), b0: m.loaded, last: m.loaded}; dl.last = m.loaded;
    const sec = (Date.now() - dl.t0) / 1000, speed = (m.loaded - dl.b0) / Math.max(sec, .1);
    const eta = speed > 0 && sec > 3 ? fmtLeft((m.total - m.loaded) / speed) : 'working out the time left…';
    $('dlp-title').textContent = `Downloading ${name}'s voice · one time only`;
    $('dlp-pct').textContent = pct + '%';
    $('dlp-fill').style.width = pct + '%';
    $('dlp-note').textContent = `${mb(m.loaded)} of ${mb(m.total)} MB · ${eta}. ` + (interim && playing
      ? "Meanwhile this phone's own voice is reading: keep the screen on, and George takes over when the download is done."
      : 'You can keep reading. If the phone sleeps or loses signal, the download carries on from where it stopped.');
    if (miniDl) { miniDl.hidden = false; miniDl.firstChild.style.width = pct + '%'; miniDl.lastChild.textContent = `Downloading ${name} · ${pct}% · ${eta.replace('about ', '')}`; }
  }
  function georgeReady() {
    if (panel) { $('dlp-title').textContent = "George's voice is ready"; $('dlp-pct').textContent = '100%'; $('dlp-fill').style.width = '100%';
      $('dlp-note').textContent = interim && playing ? 'Switching to George now…' : 'Press ▶ Listen to hear him.'; setTimeout(() => { panel.hidden = true; }, 6000); }
    if (miniDl) { miniDl.lastChild.textContent = 'George is ready'; setTimeout(() => { miniDl.hidden = true; }, 4000); }
    if (interim) { interim = false; if (playing) { if (tts) tts.cancel(); restartHere(); } showNote(); }
  }
  const askHave = () => { if (!voiceSel.value.startsWith('n:kokoro-')) return Promise.resolve(true);
    return ask({type: 'have'}).then(m => (kokHave = !!m.have)).catch(() => (kokHave = false)); };
  const startGeorgeDownload = () => { getWorker('k').postMessage({type: 'download', id: 0}); };
  const checkGeorge = () => { if (canNatural && !isRec()) askHave().then(h => { if (!h) { getWorker('k').postMessage({type: 'have', id: -1}); } }); };
  window.addEventListener('online', () => { if (workers.k) workers.k.postMessage({type: 'resume'}); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && workers.k) workers.k.postMessage({type: 'resume'}); });
  const voiceName = () => { const o = voiceSel.selectedOptions[0]; return o ? o.textContent.split(' · ')[0] : 'the voice'; };
  const showDl = f => { let bar = $('dlbar');
    if (!bar) { bar = document.createElement('div'); bar.id = 'dlbar'; bar.innerHTML = '<i></i>'; status.after(bar); }
    bar.hidden = f == null; if (f != null) bar.firstChild.style.width = Math.round(f * 100) + '%';
    const mb = $('mini-status'); if (mb) mb.style.setProperty('--dl', f == null ? '0%' : Math.round(f * 100) + '%'); };
  let workers = {}, token = 0, waiters = new Map(), gen = new Map(), preparing = false;
  const isKok = () => voiceSel.value.startsWith('n:kokoro-');
  const getWorker = (kind = isKok() ? 'k' : 'p') => {
    if (workers[kind]) return workers[kind];
    const worker = workers[kind] = kind === 'k' ? new Worker('assets/kokoro-worker.js?v=df455d88', {type: 'module'}) : new Worker('assets/tts-worker.js?v=df455d88');
    worker.onmessage = e => {
      const m = e.data, w = waiters.get(m.id);
      if (m.type === 'progress' && m.dl) { dlPanel(m); return; }
      if (m.type === 'downloaded') { kokHave = true; georgeReady(); return; }
      if (m.type === 'progress') {
        if (m.preparing) { setStatus('Getting the voice ready to speak…'); showDl(null); return; }
        const pct = m.total ? Math.round(m.loaded * 100 / m.total) : 0;
        setStatus(`Downloading the voice, just this once… ${pct}%`); showDl(m.total ? m.loaded / m.total : null); preparing = true; return;
      }
      if (!w) return;
      waiters.delete(m.id);
      if (m.type === 'audio') w.resolve(m.buf);
      else if (m.type === 'error') w.reject(new Error(m.message));
      else w.resolve(m);
    };
    worker.onerror = () => { waiters.forEach(w => w.reject(new Error('worker'))); waiters.clear(); };
    return worker;
  };
  let reqId = 0;
  let epoch = 0;
  const vmsg = () => isKok() ? {voice: voiceSel.value.slice(9)} : {path: npath(voiceSel.value.slice(2))};
  const ask = msg => new Promise((resolve, reject) => { const id = ++reqId; waiters.set(id, {resolve, reject}); getWorker().postMessage({...msg, id, epoch}); });
  // finished paragraphs stay in memory (up to ~120 MB), so going back and tapping one plays it at once instead of making it again
  const done = new Map(); let doneBytes = 0; const DONE_MAX = 120e6;
  const keep = (key, b) => { if (done.has(key)) return; done.set(key, b); doneBytes += b.byteLength;
    for (const [k, v] of done) { if (doneBytes <= DONE_MAX) break; done.delete(k); doneBytes -= v.byteLength; ready.delete(k); } };
  const newEpoch = () => { epoch++; Object.values(workers).forEach(w => w.postMessage({type: 'epoch', n: epoch})); gen.clear(); ready.clear(); batch = null; for (const k of done.keys()) ready.add(k); };
  const rate = () => parseFloat(rateSel.value) || 1;
  const ckey = i => `${voiceSel.value}|${rate()}|${book.slug}/${chunk.id}|${i}`;
  // how fast this phone makes speech: seconds of work per second of audio (below 1 = faster than it is read)
  let lastDone = 0; const speed = {v: null, n: 0, voice: ''};
  const noteSpeed = (t0, buf) => { const now = performance.now(), work = (now - Math.max(t0, lastDone)) / 1000; lastDone = now;
    const dur = (buf.byteLength - 44) / (new DataView(buf).getUint32(24, true) * 2); if (dur < 1.5) return;
    if (speed.voice !== voiceSel.value) { speed.voice = voiceSel.value; speed.v = null; speed.n = 0; }
    if (document.hidden) return;   // a sleeping phone slows the work down; don't count that
    const r = work / dur; speed.v = speed.v == null ? r : speed.v * 0.7 + r * 0.3; speed.n++; };
  const synth = i => {
    const key = ckey(i);
    if (!gen.has(key) && done.has(key)) { ready.add(key); gen.set(key, Promise.resolve(done.get(key))); }
    if (!gen.has(key)) { const s = segs[i], t0 = performance.now(); const pr = ask({type: 'speak', ...vmsg(), text: s.text, rate: rate(), pause: s.last ? 0.6 : 0.25});
      pr.then(b => { keep(key, b); ready.add(key); try { noteSpeed(t0, b); } catch (e) {} }, () => {}); gen.set(key, pr); }
    return gen.get(key);
  };
  const readyAhead = () => { let n = 0; for (let k = si + 1; k < segs.length && ready.has(ckey(k)); k++) n++; return n; };
  const prefetch = () => { const ahead = AHEAD; for (let k = 1; k <= ahead && si + k < segs.length; k++) synth(si + k).catch(() => {}); };
  const dropOld = () => { const pre = `${voiceSel.value}|${rate()}|${book.slug}/${chunk.id}|`;
    for (const [k, p] of gen) { const i = +k.split('|').pop(); if (!k.startsWith(pre) || i < si - 2 || i > si + AHEAD + 4) { gen.delete(k); if (!done.has(k)) ready.delete(k); } } };

  // join ready paragraphs into one recording, so playback carries on with the screen off (no page code needed between paragraphs)
  let AHEAD = 150, batch = null, curUrl = null, rebatching = false;   // prepare the rest of the chapter while you listen
  const wavUrl = buf => URL.createObjectURL(new Blob([buf], {type: 'audio/wav'}));
  const joinWav = bufs => {
    const rateHz = new DataView(bufs[0]).getUint32(24, true);
    const total = bufs.reduce((n, b) => n + b.byteLength - 44, 0);
    const out = new Uint8Array(44 + total); out.set(new Uint8Array(bufs[0], 0, 44));
    const v = new DataView(out.buffer); v.setUint32(4, 36 + total, true); v.setUint32(40, total, true);
    let o = 44; for (const b of bufs) { out.set(new Uint8Array(b, 44), o); o += b.byteLength - 44; }
    return {buf: out.buffer, ends: (() => { let t = 0; return bufs.map(b => (t += (b.byteLength - 44) / (rateHz * 2))); })()};
  };
  const ready = new Set();
  // a short silent clip keeps the audio session alive while the next paragraph is being prepared
  const silentUrl = (() => { const r = 8000, n = r; const v = new DataView(new ArrayBuffer(44 + n * 2));
    const s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    s(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s(8, 'WAVE'); s(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, r, true); v.setUint32(28, r * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 2, true);
    return URL.createObjectURL(new Blob([v.buffer], {type: 'audio/wav'})); })();
  const holdSession = () => { if (!audio) return; audio.dataset.kind = 'hold'; audio.loop = true; if (audio.src !== silentUrl) audio.src = silentUrl; audio.play().catch(() => {}); };

  // ---------- library ----------
  const parseHash = () => {
    const h = decodeURIComponent(location.hash.slice(1));
    const b = CAT.find(c => h === c.slug || h.startsWith(c.slug + '-'));
    if (!b) return [null, ''];
    const r = h.startsWith(b.slug + '-') ? h.slice(b.slug.length + 1) : '';
    const [c, sid] = r.split('~');
    return [b, c, sid || ''];
  };

  async function openBook(b, chunkId, blockIdx) {
    if (!book || book.slug !== b.slug) {
      book = b; toc = (await (await fetch(`library/${b.slug}/index.json?v=${LIBV}`)).json()).toc;
      $('bookTitle').textContent = `${b.title}: ${b.en}`;
      $('bookSub').textContent = b.blurb;
      $('crumb').textContent = b.title;
      { const t = `${b.title} (${b.en}): Read & Listen`; document.title = (t + ' | Vipassana Retreat UK').length <= 60 ? t + ' | Vipassana Retreat UK' : t; }
      chapterSel.innerHTML = toc.map(c => `<option value="${esc(c.id)}">${esc(c.label)}</option>`).join('');
      $('dl').innerHTML = `Download ${b.epub ? `<a href="downloads/${b.slug}.epub" download>EPUB</a> · ` : ''}<a href="downloads/${b.slug}.txt" download>Text</a>`;
    }
    const id = chunkId === null ? toc[0].id : toc.some(c => c.id === chunkId) ? chunkId : (store.get('rv-pos-' + b.slug) || toc[0].id);
    await openChunk(toc.some(c => c.id === id) ? id : toc[0].id, blockIdx);
  }

  async function openChunk(id, blockIdx) {
    chunk = toc.find(c => c.id === id); chapterSel.value = id;
    text.innerHTML = '<p class="muted">Loading…</p>';
    const data = await (await fetch(`library/${book.slug}/${id}.json?v=${LIBV}`)).json();
    text.innerHTML = data.html; // generated at build time from the translation, text already escaped
    // ♡ on each text, kept in the same favourites list as the app
    const favs = () => jget('sad-favs') || [];
    text.querySelectorAll('section[id]').forEach(sec => { const h = sec.querySelector('.sutta-title, h1, h2'); if (!h || h.closest('section[id]') !== sec || h.nextElementSibling?.classList.contains('fav-s')) return;
      const fid = `sutta:${book.slug}:${sec.id}`, btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'fav-s'; btn.textContent = '♡'; btn.setAttribute('aria-label', 'Keep in favourites');
      btn.setAttribute('aria-pressed', String(favs().some(f => f.id === fid)));
      btn.onclick = () => { let f = favs(); const had = f.some(x => x.id === fid);
        f = had ? f.filter(x => x.id !== fid) : [{ id: fid, type: 'Sutta', title: h.textContent.trim(), sub: book.title, src: `../read.html#${book.slug}-${id}~${sec.id}`, go: 'library', t: Date.now() }, ...f];
        store.set('sad-favs', JSON.stringify(f.slice(0, 300))); btn.setAttribute('aria-pressed', String(!had)); };
      h.after(btn); });
    suttasEl.innerHTML = chunk.suttas.map(([sid, t]) => `<li><a href="#${esc(book.slug)}-${esc(id)}" data-sid="${esc(sid)}">${esc(sid.toUpperCase())}${t ? ' · ' + esc(t) : ''}</a></li>`).join('');
    store.set('rv-pos-' + book.slug, id);
    const want = `${book.slug}-${id}`;
    if (location.hash.slice(1) !== want) { try { history.replaceState(null, '', '#' + want); } catch (e) {} }
    blocks = [...text.querySelectorAll('h1, h2, p, li:not(.division):not(.subdivision)')].filter(el => el.textContent.trim() && !el.closest('header ul') && !el.parentElement.closest('p, li'));
    blocks.forEach((el, i) => el.dataset.i = i);
    buildSegs();
    rec = null; const rm = (REC[book.slug] || {})[id];
    if (rm) { try { const t = await (await fetch(`library/${book.slug}/${id}.audio.json?h=${rm.h}`)).json();
      if (t && t.url && t.start && t.start.length === blocks.length) rec = t; else console.warn('recording does not match this text; reading on the device'); } catch (e) {} }
    if (rec && store.get('rv-kok-slow')) {   // George was too slow on this phone before; the recording needs no work from it
      store.set('rv-kok-slow', ''); if (!store.get('rv-voice3') || store.get('rv-voice3') === 'n:en_GB-alan-medium') store.set('rv-voice3', GEORGE); }
    fillVoices(); showNote();
    const saved = blockIdx ?? (jget('rv-blk') || {})[`${book.slug}/${id}`];
    const lp = jget('rv-last');
    si = 0;
    if (saved != null && saved > 0) { si = Math.max(0, segs.findIndex(s => s.b >= saved));
      // the exact sentence, if this is where you last listened
      if (blockIdx == null && lp && lp.slug === book.slug && lp.chunk === id && lp.n === segs.length && segs[lp.s] && segs[lp.s].b === saved) si = lp.s;
      mark(false); blocks[segs[si].b]?.scrollIntoView({block: 'center'}); }
    else window.scrollTo({top: 0});
    setStatus((chunk.suttas.length === 1 ? "One text in this chapter" : `${chunk.suttas.length} texts in this chapter`) + (rec ? ` · recorded, ${fmtDur(rec.dur)}` : ''));
    setTimeout(markNoted, 0);
  }

  // speakable segments: one or more per paragraph, at most ~200 characters each
  // Pāḷi words: voices spell out letters with diacritics (ṅ, ā, ṁ…), so give them a plain, sayable spelling
  const PALI = [[/\bbhikkhun[iī]s?\b/gi, m => /s$/i.test(m) ? 'bikkoonees' : 'bikkoonee'], [/\bbhikkhus\b/gi, 'bikkoos'], [/\bbhikkhu\b/gi, 'bikkoo'],
    [/\bsaṅgh/gi, 'sangh'], [/\bnibbān/gi, 'nibbaan'], [/\btathāgat/gi, 'tathaagat'], [/\bsāriputt/gi, 'saariputt'], [/\bmoggallān/gi, 'moggallaan'],
    [/\bsāvatth[iī]/gi, 'saavatthee'], [/\bjhān/gi, 'jhaan'], [/\bdukkh/gi, 'dookk'], [/\bsatipaṭṭhān/gi, 'satipattaan'], [/\bānāpān/gi, 'aanaapaan']];
  const sayable = t => {
    PALI.forEach(([re, to]) => { t = t.replace(re, m => { const r = typeof to === 'function' ? to(m) : to; return m[0] === m[0].toUpperCase() ? r[0].toUpperCase() + r.slice(1) : r; }); });
    return t.replace(/ññ/g, 'ny').replace(/Ññ/g, 'Ny').replace(/ṅ/g, 'ng').replace(/Ṅ/g, 'Ng').replace(/ñ/g, 'ny').replace(/Ñ/g, 'Ny').replace(/[ṁṃ]/g, 'm').replace(/[ṀṂ]/g, 'M')
      .normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');
  };
  const spoken = el => (el.innerText || el.textContent).replace(/\s+/g, ' ').trim();
  // one segment per sentence, so a tap can start from the very sentence; very short ones join the next
  const split = s => (s.match(/[^.!?;:]+[.!?;:]*["’”']?\s*/g) || [s]).reduce((a, x) => { if (a.length && (a[a.length - 1].trim().length < 50 || x.trim().length < 12) && (a[a.length - 1] + x).length < 260) a[a.length - 1] += x; else a.push(x); return a; }, []);
  function buildSegs() {
    segs = [];
    blocks.forEach((el, b) => { const all = spoken(el); let pos = 0;
      const parts = split(all).map(t => t.trim()).filter(t => /[a-z0-9]/i.test(t));
      parts.forEach((t, k) => { const at = all.indexOf(t, pos); if (at >= 0) pos = at + t.length; segs.push({b, o: at < 0 ? pos : at, text: t, last: k === parts.length - 1}); }); });
  }
  // which sentence was tapped: the caret under the finger gives the place in the paragraph's text
  const segAt = (e, el) => {
    let node, off;
    try {
      if (document.caretPositionFromPoint) { const c = document.caretPositionFromPoint(e.clientX, e.clientY); if (c) { node = c.offsetNode; off = c.offset; } }
      else if (document.caretRangeFromPoint) { const c = document.caretRangeFromPoint(e.clientX, e.clientY); if (c) { node = c.startContainer; off = c.startOffset; } }
    } catch (err) {}
    return segAtNode(el, node, off);
  };
  const segAtNode = (el, node, off) => {
    const b = +el.dataset.i, first = segs.findIndex(x => x.b >= b); if (first < 0) return -1;
    try {
      if (!node || !el.contains(node)) return first;
      const r = document.createRange(); r.setStart(el, 0); r.setEnd(node, off);
      const at = r.toString().replace(/\s+/g, ' ').replace(/^\s+/, '').length;
      let i = first; while (i + 1 < segs.length && segs[i + 1].b === b && segs[i + 1].o <= at) i++;
      return i;
    } catch (err) { return first; }
  };

  suttasEl.addEventListener('click', e => {
    const a = e.target.closest('a[data-sid]'); if (!a) return; e.preventDefault();
    const el = document.getElementById(a.dataset.sid); if (!el) return;
    suttasEl.querySelectorAll('a.on').forEach(x => x.classList.remove('on')); a.classList.add('on');
    const first = blocks.findIndex(x => el.contains(x));
    if (playing && first >= 0) jumpToBlock(first); else el.scrollIntoView({behavior: 'smooth', block: 'start'});
  });
  chapterSel.addEventListener('change', async () => { const was = playing; stop(true); await openChunk(chapterSel.value, 0); if (was) start(); });

  // ---------- position memory ----------
  const sectionOf = el => el && el.closest('section[id]');
  const sectionTitle = el => { const s = sectionOf(el); const h = s && s.querySelector('.sutta-title, h1, h2'); return h ? h.textContent.trim() : (chunk ? chunk.label : ''); };
  const savePos = () => {
    if (!book || !chunk || !segs[si]) return;
    const b = segs[si].b, all = jget('rv-blk') || {};
    all[`${book.slug}/${chunk.id}`] = b; store.set('rv-blk', JSON.stringify(all));
    store.set('rv-last', JSON.stringify({slug: book.slug, chunk: chunk.id, b, s: si, n: segs.length, title: sectionTitle(blocks[b]), book: book.title, label: chunk.label, t: Date.now()}));
  };

  // ---------- playback ----------
  const fmtDur = sec => { const m = Math.max(1, Math.round(sec / 60)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
  // ---- recorded chapters ----
  const recBlockAt = t => { const st = rec.start; let lo = 0, hi = st.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (st[mid] <= t + 0.05) lo = mid; else hi = mid - 1; } return lo; };
  // the sleep timer is built into the address (a media fragment), so the player itself stops in time even if the phone freezes the page
  const recSrc = () => { const u = new URL(rec.url, location.href).href; if (!sleep || !sleep.at) return u;
    const from = recWanted != null ? recWanted : audio.currentTime || 0; return `${u}#t=${from.toFixed(2)},${(from + sleepLeft() * rate()).toFixed(2)}`; };
  function recSeek(t) {
    t = Math.max(0, Math.min(t, rec.dur - 0.05));
    if (audio.readyState >= 1 && audio.dataset.kind === 'rec') { try { audio.currentTime = t; recWanted = null; } catch (e) { recWanted = t; } } else recWanted = t;
  }
  // seek: start from the current paragraph; force: load the address again (the sleep timer or speed changed)
  let recTarget = null, recTries = 0;
  const recCheck = (target, my) => setTimeout(() => {
    if (my !== token || !playing || paused || !isRec() || audio.dataset.kind !== 'rec' || recTarget !== target) return;
    const t = audio.currentTime;
    if (t >= target - 1 && t <= target + 8) { recTarget = null; recTries = 0; return; }
    if (recTries++ < 2) { recWanted = target; switching = Date.now(); audio.src = new URL(rec.url, location.href).href + '#t=' + target.toFixed(2);
      audio.play().catch(() => {}); recCheck(target, my); return; }
    // this phone will not jump inside the recording: read from here with the live voice instead
    recTarget = null; recTries = 0; console.warn('recording would not seek'); rec = null; fillVoices(); showNote();
    setStatus('Reading from here with the live voice'); restartHere();
  }, 1500);
  function recPlay(seek = true, force = false) {
    interim = false; if (tts) tts.cancel(); token++;
    if (seek && segs[si]) { recWanted = rec.start[segs[si].b]; recTarget = recWanted; recTries = 0; recCheck(recTarget, token); }
    const base = new URL(rec.url, location.href).href, cur = audio.src || '', same = audio.dataset.kind === 'rec' && cur.split('#')[0] === base;
    if (force || !same || cur.includes('#') !== !!(sleep && sleep.at) || audio.ended) {
      if (recWanted == null && same) recWanted = audio.currentTime;
      switching = Date.now(); audio.loop = false; audio.dataset.kind = 'rec'; audio.src = recSrc(); }
    else if (recWanted != null) recSeek(recWanted);
    try { audio.preservesPitch = true; } catch (e) {}
    audio.defaultPlaybackRate = rate(); audio.playbackRate = rate(); audio.volume = sleepVol();
    mark(); savePos(); updateMedia();
    audio.play().then(() => { if (isRec()) setStatus('Read by George · tap any paragraph to jump there'); },
      e => { if (e && e.name === 'AbortError') return; if (playing && isRec()) { paused = true; setUI(); setStatus('Tap ▶ to carry on listening'); } });
  }
  // back/forward one paragraph (in a recording: back goes to the start of this paragraph first, like a podcast app)
  function stepPara(d) {
    if (!isRec() || !playing || audio.dataset.kind !== 'rec') { jumpToSeg(si + d); return; }
    const t = recWanted != null ? recWanted : audio.currentTime, b = recBlockAt(t);
    const nb = Math.max(0, Math.min(blocks.length - 1, d < 0 && t - rec.start[b] > 2.5 ? b : b + d));
    const i = segs.findIndex(s => s.b >= nb); if (i >= 0) jumpToSeg(i);
  }
  const posState = () => { if (!isRec() || !('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
    try { navigator.mediaSession.setPositionState({duration: rec.dur, playbackRate: audio.playbackRate || 1, position: Math.min(rec.dur, recWanted != null ? recWanted : audio.currentTime || 0)}); } catch (e) {} };
  const mark = (scroll = true) => {
    text.querySelectorAll('.reading').forEach(x => x.classList.remove('reading'));
    const el = segs[si] && blocks[segs[si].b];
    if (el) { el.classList.add('reading');
      if (scroll && !document.hidden) { if (follow) { autoScrolling = Date.now(); el.scrollIntoView({block: 'center', behavior: 'smooth'}); } else showBack(true); } }
  };
  // follow along: stop following when the reader scrolls away, offer a way back (like Readwise / NaturalReader)
  let follow = true, autoScrolling = 0;
  const backBtn = $('backto');
  const showBack = on => { if (backBtn) backBtn.hidden = !on; };
  const userScroll = () => { if (playing && Date.now() - autoScrolling > 900) { follow = false; showBack(true); } };
  window.addEventListener('wheel', userScroll, {passive: true}); window.addEventListener('touchmove', userScroll, {passive: true});
  if (backBtn) backBtn.onclick = () => { follow = true; showBack(false); mark(); };
  const setStatus = t => { status.textContent = t; const ms = $('mini-status'); if (ms) ms.textContent = t; };

  function updateMedia() {
    try { progress(); } catch (e) {}
    const el = segs[si] && blocks[segs[si].b];
    const title = sectionTitle(el), mt = $('mini-title');
    if (mt) mt.textContent = title ? `${title} · ${book.title}` : book.title;
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: title || book.title, artist: `${book.title} · ${chunk.label}`, album: 'Vipassana Retreat UK · Dhamma library',
        artwork: [{src: 'assets/cover-library.jpg', sizes: '512x512', type: 'image/jpeg'}] });
      navigator.mediaSession.playbackState = playing && !paused ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('seekto', isRec() ? d => { recSeek(d.seekTime); if (paused) resume(); } : null);
    } catch (e) {}
    posState();
  }

  let switching = 0, underruns = 0, startSi = 0, lastProg = 0;
  const sleepVol = () => { const l = sleepLeft(); return l < 10 ? Math.max(0.05, l / 10) : 1; };
  // George is too slow on this phone: Alan (lighter, still natural) reads instead, and the phone remembers
  function slowVoice() {
    store.set('rv-kok-slow', '1'); voiceSel.value = 'n:en_GB-alan-medium'; store.set('rv-voice3', voiceSel.value); showNote(); underruns = 0;
    restartHere(); chapterToast('George is too slow on this phone to read without stopping, so Alan is reading instead. You can switch back under Voice.');
  }
  async function playNatural(myToken) {
    if (!playing || myToken !== token) return;
    if (si >= segs.length) { await nextChapter(); return; }
    mark(); savePos(); updateMedia();
    const p = synth(si);
    const quick = await Promise.race([p.then(() => 1, () => 1), new Promise(r => setTimeout(() => r(0), 60))]);
    let first;
    if (!quick) {
      holdSession();
      // ran dry in the middle of reading: this voice is slower than reading speed here
      if (si > startSi) {
        underruns++;
        if (isKok() && speed.n >= 2 && (speed.v > 1.05 || (underruns >= 2 && speed.v > 0.9))) { slowVoice(); return; }
        setStatus(`Preparing the next part… (${voiceName()} is working ahead)`);
      } else setStatus(`Preparing ${voiceName()}…`);
      prefetch();
      try { first = await p; } catch (e) { if (myToken !== token || /cancelled/.test(e.message)) return; fallbackToDevice(e); return; }
      // build a small cushion before carrying on, so it reads in long stretches instead of stopping and starting
      if (si > startSi) { const want = Math.min(segs.length - si - 1, speed.v > 0.6 ? 6 : 3), t = Date.now();
        while (readyAhead() < want && Date.now() - t < 30000 && playing && !paused && myToken === token) {
          if (isKok() && speed.n >= 2 && speed.v > 1.05) { slowVoice(); return; }
          await new Promise(r => setTimeout(r, 250)); } }
    }
    try { first = await p; } catch (e) { if (myToken !== token || /cancelled/.test(e.message)) return; fallbackToDevice(e); return; }
    if (!playing || paused || myToken !== token) return;
    preparing = false;
    // take this paragraph plus every following one that is already prepared (up to ~40)
    const bufs = [first];
    let dur = (first.byteLength - 44) / (new DataView(first).getUint32(24, true) * 2);
    for (let k = si + 1; k < segs.length && bufs.length < 400 && ready.has(ckey(k)) && dur < sleepLeft(); k++) { const b = await synth(k); dur += (b.byteLength - 44) / (new DataView(b).getUint32(24, true) * 2); bufs.push(b); }
    const j = bufs.length > 1 ? joinWav(bufs) : {buf: first, ends: [(first.byteLength - 44) / (new DataView(first).getUint32(24, true) * 2)]};
    batch = {start: si, ends: j.ends};
    if (!playing || paused || myToken !== token) return;
    if (curUrl) URL.revokeObjectURL(curUrl); curUrl = wavUrl(j.buf);
    switching = Date.now(); audio.loop = false; audio.volume = sleepVol(); audio.dataset.kind = 'speech'; audio.src = curUrl; audio.playbackRate = 1;
    try { await audio.play(); } catch (e) { if (myToken !== token) return; paused = true; setUI(); setStatus('Tap ▶ to carry on listening'); return; }
    setStatus('Reading aloud · tap any sentence to jump there');
    prefetch(); dropOld();
  }
  if (audio) {
    audio.addEventListener('ended', () => { if (audio.dataset.kind !== 'speech' || !playing || paused || !isNat()) return; si = batch ? batch.start + batch.ends.length : si + 1; batch = null; playNatural(token); });
    audio.addEventListener('timeupdate', () => {
      if (audio.dataset.kind !== 'speech' || !batch || !playing) return;
      let k = batch.ends.findIndex(e => audio.currentTime < e); if (k < 0) k = batch.ends.length - 1;
      if (document.hidden && audio.duration - audio.currentTime < 20 && !rebatching) { rebatching = true; rebatch().finally(() => setTimeout(() => { rebatching = false; }, 5000)); }
      const n = batch.start + k; if (n !== si) { si = n; if (!document.hidden) mark(); savePos(); updateMedia(); prefetch(); }
      if (Date.now() - lastProg > 3000) { lastProg = Date.now(); try { progress(); } catch (e) {} }
    });
    // a pause we did not ask for (phone call, headphones out, another app): remember the place
    audio.addEventListener('pause', () => { if (Date.now() - switching < 800) return;
      if (playing && isNat() && audio.dataset.kind === 'speech' && !audio.ended && !paused) { paused = true; token++; savePos(); wake(false); setUI(); } });
    audio.addEventListener('play', () => { if (playing && isNat() && paused) { paused = false; setUI(); } });
  }

  if (audio) {
    audio.addEventListener('loadedmetadata', () => { if (audio.dataset.kind !== 'rec') return; audio.playbackRate = rate();
      if (recWanted != null) { try { audio.currentTime = recWanted; } catch (e) {} recWanted = null; } });
    audio.addEventListener('timeupdate', () => {
      if (audio.dataset.kind !== 'rec' || !isRec() || !playing || recWanted != null || audio.seeking) return;
      if (recTarget != null && Math.abs(audio.currentTime - recTarget) > 8) return;
      const b = recBlockAt(audio.currentTime);
      if (!segs[si] || b !== segs[si].b) { const i = segs.findIndex(s => s.b === b); if (i >= 0) { si = i; if (!document.hidden) mark(); savePos(); updateMedia(); } }
      if (Date.now() - lastProg > 1000) { lastProg = Date.now(); try { progress(); posState(); } catch (e) {} }
    });
    audio.addEventListener('ended', () => { if (audio.dataset.kind !== 'rec' || !playing || paused || !isRec()) return; si = segs.length; nextChapter(); });
    audio.addEventListener('pause', () => { if (Date.now() - switching < 800 || audio.dataset.kind !== 'rec' || !isRec()) return;
      if (playing && !audio.ended && !paused) { paused = true; token++; savePos(); wake(false); setUI();
        if (sleep && sleep.at && sleepLeft() <= 5) { audio.volume = 1; setSleep(null); setStatus('Sleep timer: paused. Your place is saved.'); } } });
    audio.addEventListener('error', () => { if (audio.dataset.kind !== 'rec' || !rec) return;
      console.warn('recording could not load'); const was = playing && !paused; rec = null; fillVoices(); showNote();
      setStatus('The recording could not load, so this phone is reading instead.'); if (was) restartHere(); });
  }

  function fallbackToDevice(err) {
    console.warn('natural voice failed', err);
    if (isKok()) { stop(true); voiceSel.value = 'n:en_GB-alan-medium'; showNote(); setStatus('George could not load on this device, so Alan is reading instead.'); start(); return; }
    const dv = devVoices();
    stop(true);
    if (dv.length) { voiceSel.value = 'd:' + dv[0].name; showNote(); setStatus('The natural voice could not load here, so this device’s voice is reading.'); start(); }
    else setStatus('Sorry, listening is not available in this browser.');
  }

  // device voices (Web Speech)
  function speakDevice(myToken) {
    if (!playing || myToken !== token) return;
    if (si >= segs.length) { nextChapter(); return; }
    mark(); savePos(); updateMedia();
    const u = new SpeechSynthesisUtterance(sayable(segs[si].text));
    const v = devVoices().find(x => 'd:' + x.name === voiceSel.value) || (interim ? (devVoices().find(x => /en.GB/i.test(x.lang)) || devVoices().find(x => /^en/i.test(x.lang))) : null);
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
    u.rate = rate();
    u.onend = () => { if (myToken !== token || !playing) return; si++; speakDevice(myToken); };
    u.onerror = e => { if (myToken !== token) return; if (e.error !== 'interrupted' && e.error !== 'canceled') { si++; speakDevice(myToken); } };
    tts.speak(u);
    setStatus('Reading aloud · tap any sentence to jump there');
  }

  async function nextChapter() {
    if (sleep && sleep.chapter) { setSleep(null); stop(); setStatus('Sleep timer: stopped at the end of the chapter. Sweet dreams.'); return; }
    const n = toc.findIndex(c => c.id === chunk.id) + 1;
    if (isNat()) holdSession();
    if (n >= toc.length) {                      // carry on into the next book of the library
      const k = CAT.findIndex(x => x.slug === book.slug) + 1;
      if (k <= 0 || k >= CAT.length) { stop(); setStatus('You have reached the end of the library. Sādhu!'); return; }
      await openBook(CAT[k], null); chapterToast(`Now reading ${CAT[k].title}: ${chunk.label}`);
    } else { await openChunk(toc[n].id, 0); chapterToast(`Next chapter: ${chunk.label}`); }
    si = 0; startSi = 0; token++; run();
  }
  const chapterToast = t => { setStatus(t); const el = $('toast'); if (!el) return; el.textContent = t; el.hidden = false; clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, 5000); };

  function run() { if (isRec()) recPlay(true); else if (isNat()) playNatural(token); else speakDevice(token); setUI(); }

  function start() {
    if (!segs.length) return;
    hideChip();
    if (sleep && sleep.at && sleepLeft() <= 0) setSleep(null);
    if (isRec()) { playing = true; paused = false; startSi = si; wake(true); recPlay(true); showMini(true); setUI(); return; }
    if (voiceSel.value.startsWith('n:kokoro-') && kokHave === false && !interim) {
      startGeorgeDownload();
      if (devVoices().length) interim = true;        // read now with this phone's voice; George takes over when ready
    }
    playing = true; paused = false; token++; underruns = 0; startSi = si; wake(true);
    if (isNat()) { audio.volume = 1; holdSession(); }   // first play() inside the tap unlocks audio on iPhone
    else if (tts) { tts.cancel(); keepAliveForDevice(); }
    run(); showMini(true);
  }
  function pause() {
    if (!playing || paused) return; paused = true; token++;   // anything still being prepared must not start playing by itself later
    if (isNat()) audio.pause(); else if (tts) tts.pause();
    savePos(); wake(false); setUI(); setStatus('Paused · your place is saved');
  }
  function resume() {
    if (!playing) { start(); return; } if (!paused) return; paused = false; token++; underruns = 0; startSi = si; wake(true);
    if (sleep && sleep.at && sleepLeft() <= 0) setSleep(null);
    if (isRec()) recPlay(false);
    else if (isNat()) { if (audio.dataset.kind === 'speech' && audio.src && !audio.ended && batch) audio.play().catch(() => {}); else { holdSession(); playNatural(token); } }
    else if (tts) { if (tts.paused) tts.resume(); else { tts.cancel(); token++; speakDevice(token); } }
    setUI(); setStatus('Reading aloud · tap any sentence to jump there');
  }
  function stop(silent) {
    if (playing) savePos();
    playing = false; paused = false; token++; wake(false);
    if (audio) { audio.pause(); audio.loop = false; audio.dataset.kind = ''; }
    if (tts) tts.cancel();
    text.querySelectorAll('.reading').forEach(x => x.classList.remove('reading'));
    setUI(); if (!silent) { showMini(false); setStatus('Stopped · your place is saved'); }
    try { navigator.mediaSession.playbackState = 'none'; } catch (e) {}
  }
  function restartHere() { if (isRec()) { paused = false; if (playing) recPlay(true); return; } newEpoch(); token++; startSi = si; if (tts) tts.cancel(); if (audio) { switching = Date.now(); audio.pause(); } paused = false; if (isNat() && playing) holdSession(); run(); }
  function jumpToSeg(i) { si = Math.max(0, Math.min(segs.length - 1, i)); if (playing) restartHere(); else { mark(); savePos(); } }
  function jumpToBlock(b) { const i = segs.findIndex(s => s.b >= b); if (i >= 0) jumpToSeg(i); }

  // next / previous text (sutta); falls back to paragraphs where a chapter has no sections
  function nextText() {
    const cur = sectionOf(blocks[segs[si]?.b]);
    const i = segs.findIndex((s, k) => k > si && sectionOf(blocks[s.b]) !== cur);
    if (cur && i >= 0) jumpToSeg(i);
    else if (!cur && si + 1 < segs.length) jumpToSeg(si + 1);
    else { if (playing) { token++; switching = Date.now(); if (audio) audio.pause(); if (tts) tts.cancel(); nextChapter(); } }
  }
  function prevText() {
    const cur = sectionOf(blocks[segs[si]?.b]);
    if (!cur) { jumpToSeg(si - 1); return; }
    const firstOfCur = segs.findIndex(s => sectionOf(blocks[s.b]) === cur);
    const target = si - firstOfCur > 1 ? firstOfCur : (() => { const prev = sectionOf(blocks[segs[Math.max(0, firstOfCur - 1)].b]); return segs.findIndex(s => sectionOf(blocks[s.b]) === prev); })();
    jumpToSeg(Math.max(0, target));
  }

  // lock-screen and headphone controls
  if ('mediaSession' in navigator) {
    const ms = navigator.mediaSession, set = (a, f) => { try { ms.setActionHandler(a, f); } catch (e) {} };
    set('play', () => resume()); set('pause', () => pause()); set('stop', () => stop());
    set('nexttrack', () => nextText()); set('previoustrack', () => prevText());
  }

  // Device voices have no audio element of their own; a silent loop lets the system show media controls
  function keepAliveForDevice() { if (audio) { audio.dataset.kind = 'hold'; audio.loop = true; audio.src = silentUrl; audio.volume = 0.01; audio.play().catch(() => {}); } }

  // keep the screen awake while reading, so the voice can prepare the whole chapter; locking the phone yourself still keeps it reading
  let lock = null;
  async function wake(on) {
    try {
      if (on && !lock && 'wakeLock' in navigator && !document.hidden) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
      else if (!on && lock) { const l = lock; lock = null; await l.release(); }
    } catch (e) { lock = null; }
  }

  // ---------- controls ----------
  const setUI = () => {
    const lbl = playing && !paused ? '❚❚ Pause' : '▶ Listen';
    playBtn.textContent = lbl; const mp = $('mini-play'); if (mp) { mp.textContent = playing && !paused ? '❚❚' : '▶'; mp.setAttribute('aria-label', playing && !paused ? 'Pause' : 'Play'); }
    document.body.classList.toggle('listening', playing);
    if (!playing) closeSet();
    if (book && chunk) updateMedia();
  };
  playBtn.onclick = () => { hideResume(); if (playing && !paused) pause(); else if (playing) resume(); else start(); };
  stopBtn.onclick = () => stop();
  rateSel.onchange = () => { store.set('rv-rate', rateSel.value);
    if (isRec()) { audio.defaultPlaybackRate = rate(); audio.playbackRate = rate(); progress(); if (sleep && sleep.at && playing && !paused) recPlay(false, true); return; }
    if (playing) restartHere(); };
  if (store.get('rv-rate')) rateSel.value = store.get('rv-rate');
  // tap a paragraph: while listening it jumps there; otherwise a "Read from here" button appears. Double-tap starts straight away.
  const chip = $('fromhere'); let chipFor = -1;
  const hideChip = () => { if (chip) chip.hidden = true; chipFor = -1; };
  text.addEventListener('click', e => {
    if (e.target.closest('a') || String(getSelection()).trim()) return;
    const el = e.target.closest('[data-i]'); if (!el) return;
    const i = segAt(e, el); if (i < 0) return;
    if (playing && !paused) { follow = true; showBack(false); jumpToSeg(i); return; }
    si = i; mark(false); savePos();
    if (playing && paused) { hideChip(); restartHere(); return; }
    if (chip) { chipFor = i; chip.hidden = false; const r = el.getBoundingClientRect(), host = text.getBoundingClientRect();
      chip.style.top = (el.offsetTop + Math.min(r.height, 40) - 6) + 'px'; chip.style.left = Math.max(0, Math.min(host.width - 170, e.clientX - host.left - 70)) + 'px'; }
  });
  text.addEventListener('dblclick', e => { const el = e.target.closest('[data-i]'); if (!el || e.target.closest('a')) return;
    getSelection()?.removeAllRanges?.(); const i = segAt(e, el); if (i < 0) return;
    hideChip(); si = i; follow = true; showBack(false); if (playing) restartHere(); else { hideResume(); start(); } });
  if (chip) chip.onclick = () => { if (chipFor >= 0) si = chipFor; hideChip(); follow = true; hideResume(); start(); };

  const sample = $('sample');
  if (sample) sample.onclick = async () => {
    const line = 'Just as the ocean has one taste, the taste of salt, so this teaching has one taste, the taste of freedom.';
    if (playing) stop(true);
    if (isRec()) {   // a few seconds of the recording, from this paragraph
      const t = rec.start[(segs[si] || {b: 0}).b] || 0; audio.loop = false; audio.dataset.kind = 'sample'; audio.src = rec.url;
      audio.addEventListener('loadedmetadata', () => { try { audio.currentTime = t; } catch (e) {} }, {once: true});
      audio.playbackRate = rate(); audio.play().catch(() => {}); clearTimeout(sample._t);
      sample._t = setTimeout(() => { if (audio.dataset.kind === 'sample') audio.pause(); }, 9000);
    } else if (isNat()) {
      sample.disabled = true; const old = status.textContent;
      try { audio.loop = false; audio.dataset.kind = 'sample'; audio.src = silentUrl; audio.play().catch(() => {});
        const url = wavUrl(await ask({type: 'speak', ...vmsg(), text: line, rate: rate()}));
        audio.src = url; await audio.play(); setStatus(old); }
      catch (e) { setStatus('That voice could not load. Please try another.'); }
      sample.disabled = false;
    } else if (tts) { tts.cancel(); const u = new SpeechSynthesisUtterance(sayable(line)); const v = devVoices().find(x => 'd:' + x.name === voiceSel.value); if (v) { u.voice = v; u.lang = v.lang; } u.rate = rate(); tts.speak(u); }
  };

  // floating mini player
  const mini = $('mini');
  // while listening the toolbar folds away; ⚙ on the mini player opens it as a small sheet just above it
  const toolsEl = document.querySelector('.tools'), setBtn = $('mini-set');
  function closeSet() { const t = document.querySelector('.tools'), b = document.getElementById('mini-set'); if (t) t.classList.remove('open'); if (b) { b.classList.remove('on'); b.setAttribute('aria-expanded', 'false'); } }
  if (toolsEl && setBtn) {
    setBtn.onclick = e => { e.stopPropagation(); const on = !toolsEl.classList.contains('open'); if (!on) return closeSet();
      toolsEl.style.setProperty('--mh', (mini ? mini.offsetHeight : 150) + 'px'); toolsEl.classList.add('open'); setBtn.classList.add('on'); setBtn.setAttribute('aria-expanded', 'true'); };
    document.addEventListener('click', e => { if (toolsEl.classList.contains('open') && !toolsEl.contains(e.target) && !setBtn.contains(e.target)) closeSet(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSet(); });
  }
  const showMini = on => { if (mini) { mini.hidden = !on; document.body.classList.toggle('has-mini', on); } };
  if (mini) {
    $('mini-play').onclick = () => { hideResume(); if (playing && !paused) pause(); else if (playing) resume(); else start(); };
    $('mini-prev').onclick = () => prevText();
    $('mini-next').onclick = () => nextText();
    $('mini-stop').onclick = () => stop();
    const back = $('mini-back'), fwd = $('mini-fwd');
    if (back) back.onclick = () => stepPara(-1);
    if (fwd) fwd.onclick = () => stepPara(1);
    const sp = $('mini-speed'), SPEEDS = ['.75', '.9', '1', '1.15', '1.3', '1.5'];
    const showSpeed = () => { if (sp) sp.textContent = (+rateSel.value).toString().replace(/^0/, '') + '×'; };
    if (sp) sp.onclick = () => { const k = (SPEEDS.indexOf(rateSel.value) + 1) % SPEEDS.length; rateSel.value = SPEEDS[k]; rateSel.onchange(); showSpeed(); };
    rateSel.addEventListener('change', showSpeed); showSpeed();
    const sl = $('mini-sleep'), SLEEPS = [null, 15, 30, 45, 60, 'chapter'];
    if (sl) sl.onclick = () => { const cur = sleep ? (sleep.chapter ? 'chapter' : sleep.min) : null; setSleep(SLEEPS[(SLEEPS.indexOf(cur) + 1) % SLEEPS.length]); };
    const bar = $('mini-bar');
    if (bar) bar.onclick = e => { const r = bar.getBoundingClientRect();
      if (isRec() && playing && audio.dataset.kind === 'rec') { recSeek((e.clientX - r.left) / r.width * rec.dur); if (paused) resume(); return; }
      jumpToSeg(Math.round((e.clientX - r.left) / r.width * (segs.length - 1))); };
  }
  // sleep timer: fades out gently, and caps the prepared recording so it also works with the screen off
  let sleep = null;
  function setSleep(v) {
    sleep = v == null ? null : v === 'chapter' ? {chapter: true} : {min: v, at: Date.now() + v * 60000};
    const sl = $('mini-sleep'); if (sl) { sl.textContent = !sleep ? '☾' : sleep.chapter ? '☾ ch' : `☾ ${v}`; sl.classList.toggle('on', !!sleep); }
    if (isRec() && playing && !paused && audio.dataset.kind === 'rec') recPlay(false, true);
    setStatus(!sleep ? 'Sleep timer off' : sleep.chapter ? 'Sleep timer: stops at the end of this chapter' : `Sleep timer: stops in ${v} minutes`);
  }
  const sleepLeft = () => sleep && sleep.at ? (sleep.at - Date.now()) / 1000 : Infinity;
  setInterval(() => {
    if (!sleep || !sleep.at || !playing || paused) return;
    const left = sleepLeft();
    if (left <= 0) { pause(); audio.volume = 1; setSleep(null); setStatus('Sleep timer: paused. Your place is saved.'); }
    else if (left < 10 && isNat()) audio.volume = Math.max(0.05, left / 10);
  }, 1000);
  // keyboard: space play/pause, ←/→ paragraph, shift+←/→ text
  document.addEventListener('keydown', e => {
    if (e.target.closest('input, select, textarea, button') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === ' ' || e.key === 'k') { e.preventDefault(); if (playing && !paused) pause(); else if (playing) resume(); else { hideResume(); start(); } }
    else if (e.key === 'ArrowRight') { e.preventDefault(); e.shiftKey ? nextText() : stepPara(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); e.shiftKey ? prevText() : stepPara(-1); }
  });
  // progress through the chapter and time left
  const WPM = 150;
  function progress() {
    const bar = $('mini-bar'); if (!segs.length) return;
    if (isRec()) { const t = recWanted != null ? recWanted : audio.dataset.kind === 'rec' ? audio.currentTime : (rec.start[(segs[si] || {b: 0}).b] || 0);
      if (bar) bar.firstChild.style.width = Math.min(100, t / rec.dur * 100).toFixed(1) + '%';
      const pt = $('mini-prog'); if (pt) pt.textContent = `${si + 1} of ${segs.length} · ${fmtDur((rec.dur - t) / rate())} left · recorded`; return; }
    const f = segs.length > 1 ? si / (segs.length - 1) : 0; if (bar) bar.firstChild.style.width = (f * 100).toFixed(1) + '%';
    let words = 0; for (let k = si; k < segs.length; k++) words += segs[k].text.split(/\s+/).length;
    const min = Math.max(1, Math.round(words / (WPM * rate())));
    let prep = '';
    if (playing && isNat()) { const left = segs.length - si - 1, r = readyAhead();
      prep = left <= 0 ? '' : r >= left ? ' · whole chapter ready: fine to lock your phone' : ` · ${r} of ${left} ready`; }
    const pt = $('mini-prog'); if (pt) pt.textContent = `${si + 1} of ${segs.length} · ${min < 60 ? min + ' min' : Math.floor(min / 60) + ' h ' + (min % 60) + ' min'} left${prep}`;
  }

  // ---------- my notes ----------
  // where a selected passage comes from: book, text (sutta) and a link straight back to it
  window.__noteCtx = node => {
    if (!book || !chunk || !node || !text.contains(node)) return null;
    const el = node.nodeType === 1 ? node : node.parentElement, sec = sectionOf(el), blk = el.closest('[data-i]');
    const t = sectionTitle(el);
    return {source: t && t !== chunk.label ? `${t} · ${book.title}` : `${book.title} · ${chunk.label}`, book: book.title,
      link: `/read.html#${book.slug}-${chunk.id}${sec ? '~' + sec.id : ''}`, key: `${book.slug}/${chunk.id}`, b: blk ? +blk.dataset.i : null};
  };
  const markNoted = () => { if (!window.SadNotes || !book || !chunk) return; const k = `${book.slug}/${chunk.id}`;
    window.SadNotes.all().forEach(n => { if (n.key === k && n.b != null && blocks[n.b]) blocks[n.b].classList.add('noted'); }); };
  window.addEventListener('sad-note-saved', e => { const n = e.detail; if (book && chunk && n.key === `${book.slug}/${chunk.id}` && blocks[n.b]) blocks[n.b].classList.add('noted'); });
  // while listening (in the car, on a walk): one tap keeps the paragraph being read, then say a title
  // "Aa Meaning" or "Save to my notes" on a selection: pause while the sheet is open,
  // then carry on from the sentence holding the selected words once it is closed
  let held = null;
  window.addEventListener('sad-hold', e => {
    held = null; if (!playing || paused) return;
    const d = e.detail || {}, n = d.node, nel = n && (n.nodeType === 1 ? n : n.parentElement), el = nel && nel.closest && nel.closest('[data-i]');
    let i = si; if (el && text.contains(el)) { const k = segAtNode(el, n, d.off || 0); if (k >= 0) i = k; }
    pause(); held = {i};
  });
  window.addEventListener('sad-release', () => {
    if (!held) return; const i = held.i; held = null; if (!playing || !paused) return;
    si = Math.max(0, Math.min(segs.length - 1, i)); follow = true; showBack(false); wake(true); restartHere(); setUI();
    setStatus('Reading aloud · tap any sentence to jump there');
  });
  const noteBtn = $('mini-note');
  if (noteBtn) noteBtn.onclick = () => {
    if (!window.SadNotes || !segs.length) return;
    const b = segs[si] ? segs[si].b : 0, el = blocks[b]; if (!el) return;
    const wasPlaying = playing && !paused; if (wasPlaying) pause();
    const c = window.__noteCtx(el);
    window.SadNotes.open({text: spoken(el), ...c, speak: true, after: () => { if (wasPlaying) resume(); }});
  };

  // ---------- welcome back ----------
  const resumeBox = $('resume');
  const hideResume = () => { if (resumeBox) resumeBox.hidden = true; };
  function offerResume(last) {
    if (!resumeBox || !last) return;
    resumeBox.querySelector('[data-where]').textContent = `${last.title ? '“' + last.title + '”, ' : ''}${last.book}, ${last.label}`;
    resumeBox.hidden = false;
    resumeBox.querySelector('button').onclick = () => { hideResume(); start(); };
    // the floating player is always in view: offer to carry on from there too
    updateMedia(); showMini(true); setUI(); setStatus('Tap ▶ to carry on where you left off');
  }

  // When the screen goes off the phone may freeze the page, so hand the audio player everything prepared so far as one recording
  async function rebatch() {
    if (!playing || paused || !isNat() || !batch || audio.dataset.kind !== 'speech' || audio.ended) return;
    let k = batch.ends.findIndex(e => audio.currentTime < e); if (k < 0) return;
    const my0 = token, from = batch.start + k, off = audio.currentTime - (k ? batch.ends[k - 1] : 0);
    let n = from; while (n + 1 < segs.length && ready.has(ckey(n + 1))) n++;
    if (n <= batch.start + batch.ends.length - 1) return;          // nothing new to add
    const bufs = []; let dur = 0;
    for (let i = from; i <= n && dur < sleepLeft() + 30; i++) { if (!ready.has(ckey(i))) break; const b = await synth(i); dur += (b.byteLength - 44) / (new DataView(b).getUint32(24, true) * 2); bufs.push(b); }
    if (!bufs.length || !playing || paused || my0 !== token) return;
    const j = joinWav(bufs), url = wavUrl(j.buf), my = token;
    batch = {start: from, ends: j.ends}; si = from;
    const old = curUrl; curUrl = url; switching = Date.now(); audio.src = url;
    audio.addEventListener('loadedmetadata', () => { if (audio.src !== url) return; try { audio.currentTime = off; } catch (e) {} }, {once: true});
    audio.play().catch(() => {}); if (old) setTimeout(() => URL.revokeObjectURL(old), 2000);
    if (my !== token) return;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { savePos(); if (playing && isNat() && !isRec()) { rebatch(); prefetch(); } } else if (playing) { mark(); if (!paused) wake(true); } });
  window.addEventListener('pagehide', () => { if (playing && isNat()) rebatch(); });
  window.addEventListener('pagehide', savePos);

  const recList = fetch('assets/library-audio.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : {}).catch(() => ({}));
  fetch('library/catalog.json?v=' + LIBV).then(r => r.json()).then(async c => {
    CAT = c; REC = await recList;
    let [b, rest, sid] = parseHash();
    const last = jget('rv-last');
    if (!b && last) { b = CAT.find(x => x.slug === last.slug); rest = last.chunk; }
    if (!b) b = CAT.find(x => x.slug === 'dhammapada');
    await openBook(b, rest);
    setTimeout(checkGeorge, 300);
    const goSid = id => { const el = id && document.getElementById(id); if (el) setTimeout(() => el.scrollIntoView({block: 'start'}), 60); return !!el; };
    if (goSid(sid)) { /* deep link to one sutta */ } else
    if (last && last.slug === book.slug && last.chunk === chunk.id && last.b > 0) offerResume(last);
    window.addEventListener('hashchange', () => { const [b2, r2] = parseHash(); if (b2 && (!book || b2.slug !== book.slug || (r2 && r2 !== chunk?.id))) { stop(true); openBook(b2, r2); } });
    if (/[?&]listen=1/.test(location.search)) setStatus('Tap ▶ Listen to begin');
  }).catch(() => { text.innerHTML = '<p>Sorry, the library could not load. Please refresh.</p>'; });
}
