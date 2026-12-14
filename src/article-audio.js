/* Read-aloud player for articles. Each article has one recording in George's voice, made when the site is built
   (tools/build_audio.py), plus the start time of every paragraph. Nothing is generated on the phone, so it starts
   at once, sounds the same on every device, jumps to any paragraph instantly, and keeps playing with the screen off. */
(() => {
  const box = document.getElementById('art-listen'); if (!box) return;
  const $ = id => document.getElementById(id);
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const slug = location.pathname.split('/').pop().replace(/\.html$/, '') || 'article';
  const title = (document.querySelector('.article h1') || {}).textContent || document.title;
  const blocks = [...document.querySelectorAll('.article [data-ai]')].sort((a, b) => a.dataset.ai - b.dataset.ai);
  const SPEEDS = ['0.8', '0.9', '1', '1.1', '1.25', '1.5'];
  let times = null, cur = -1, follow = true, autoScroll = 0, wanted = null;

  const audio = new Audio(); audio.preload = 'none'; audio.src = box.dataset.audio;
  try { audio.preservesPitch = true; } catch (e) {}
  const playBtn = $('art-play');

  // floating player, the same as in the Dhamma library
  const mini = document.createElement('div');
  mini.className = 'mini mini2'; mini.hidden = true; mini.setAttribute('role', 'region'); mini.setAttribute('aria-label', 'Now playing');
  mini.innerHTML = `<div class="mini-bar" role="slider" aria-label="Position in article" title="Tap to jump"><i></i></div>
<div class="mini-row"><div class="mini-info"><strong></strong><span class="mini-st">Read by George</span><span class="mini-prog"></span></div>
<div class="mini-chips"><button class="chipbtn" type="button" data-a="speed" aria-label="Reading speed">1×</button></div></div>
<div class="mini-btns"><button type="button" data-a="prev" aria-label="Back one paragraph">↺</button><button type="button" data-a="back" aria-label="Back 15 seconds">−15</button>
<button class="mini-main" type="button" data-a="play" aria-label="Play">▶</button><button type="button" data-a="fwd" aria-label="Forward 15 seconds">+15</button>
<button type="button" data-a="next" aria-label="Forward one paragraph">↻</button><button type="button" data-a="stop" aria-label="Stop">■</button></div>`;
  document.body.appendChild(mini);
  const q = s => mini.querySelector(s);
  q('strong').textContent = title;
  const backTo = document.createElement('button'); backTo.className = 'backto'; backTo.type = 'button'; backTo.hidden = true; backTo.textContent = "↓ Back to where I'm listening";
  document.body.appendChild(backTo);

  const fmt = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const rate = () => parseFloat(store.get('art-rate') || '1') || 1;
  const showRate = () => { q('[data-a=speed]').textContent = String(rate()).replace(/^0/, '') + '×'; audio.playbackRate = rate(); };
  const loadTimes = () => times ? Promise.resolve(times) : fetch(box.dataset.times).then(r => r.json()).then(t => (times = t));
  const blockAt = t => { if (!times) return -1; let k = 0; for (let i = 0; i < times.start.length; i++) { if (times.start[i] <= t + 0.05) k = i; else break; } return k; };
  const elFor = i => blocks.find(b => +b.dataset.ai === i);

  function mark(i, scroll) {
    if (i === cur) return; cur = i;
    document.querySelectorAll('.article .reading').forEach(x => x.classList.remove('reading'));
    const el = elFor(i); if (!el) return; el.classList.add('reading');
    if (scroll && !document.hidden) { if (follow) { autoScroll = Date.now(); el.scrollIntoView({block: 'center', behavior: 'smooth'}); } else backTo.hidden = false; }
  }
  const save = () => store.set('art-pos-' + slug, String(audio.currentTime || 0));
  function setUI() {
    const on = !audio.paused;
    q('[data-a=play]').textContent = on ? '❚❚' : '▶'; q('[data-a=play]').setAttribute('aria-label', on ? 'Pause' : 'Play');
    playBtn.textContent = on ? '❚❚ Pause' : (audio.currentTime > 1 ? '▶ Carry on listening' : `▶ Listen · ${Math.max(1, Math.round(+box.dataset.dur / 60))} min`);
    document.body.classList.toggle('listening', !mini.hidden);
    try { navigator.mediaSession.playbackState = on ? 'playing' : 'paused'; } catch (e) {}
  }
  function media() {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title, artist: 'Dmitry Glazkov · read by George', album: 'Vipassana Retreat UK · Articles',
        artwork: [{src: '/assets/cover-library.jpg', sizes: '512x512', type: 'image/jpeg'}] });
      const ms = navigator.mediaSession, set = (a, f) => { try { ms.setActionHandler(a, f); } catch (e) {} };
      set('play', () => play()); set('pause', () => audio.pause()); set('stop', () => stop());
      set('seekbackward', () => seek(audio.currentTime - 15)); set('seekforward', () => seek(audio.currentTime + 15));
      set('previoustrack', () => para(-1)); set('nexttrack', () => para(1));
      set('seekto', d => seek(d.seekTime));
    } catch (e) {}
  }
  // seeking: set the time straight away; if the audio hasn't loaded yet, do it as soon as it can
  function seek(t) {
    t = Math.max(0, Math.min(t, (times && times.dur) || +box.dataset.dur || t));
    if (audio.readyState >= 1) { try { audio.currentTime = t; } catch (e) { wanted = t; } } else wanted = t;
    mark(blockAt(t), true); progress(); check(t, 0);
  }
  // some phones quietly ignore a jump and start from 0:00: check it landed, and if not, load again starting there
  let checkId = 0;
  function check(t, n) { const my = ++checkId; setTimeout(() => {
    if (my !== checkId || audio.paused) return; const c = audio.currentTime;
    if (c >= t - 1 && c <= t + 8) return;
    if (n < 2) { const base = audio.src.split('#')[0]; wanted = t; audio.src = base + '#t=' + t.toFixed(2); audio.play().catch(() => {}); check(t, n + 1); }
  }, 1500); }
  audio.addEventListener('loadedmetadata', () => { if (wanted != null) { try { audio.currentTime = wanted; } catch (e) {} wanted = null; } showRate(); });
  async function play(from) {
    mini.hidden = false; document.body.classList.add('has-mini'); showRate(); media();
    const p = audio.play();      // inside the tap, so phones allow it
    await loadTimes().catch(() => {});
    if (from != null) seek(from);
    else if (audio.currentTime < 1) { const s = +store.get('art-pos-' + slug) || 0; if (s > 5 && times && s < times.dur - 5) seek(s - 2); }
    try { await p; } catch (e) { q('.mini-st').textContent = 'Tap ▶ to listen'; }
    setUI();
  }
  function stop() { audio.pause(); save(); mini.hidden = true; backTo.hidden = true; document.body.classList.remove('has-mini');
    document.querySelectorAll('.article .reading').forEach(x => x.classList.remove('reading')); cur = -1; setUI(); try { navigator.mediaSession.playbackState = 'none'; } catch (e) {} }
  const para = d => { if (!times) return; const i = Math.max(0, Math.min(times.start.length - 1, blockAt(audio.currentTime) + d));
    // back: if we're well into this paragraph, go to its start first
    const t = d < 0 && audio.currentTime - times.start[blockAt(audio.currentTime)] > 2.5 ? times.start[blockAt(audio.currentTime)] : times.start[i];
    seek(t); if (audio.paused) play(); };
  function progress() {
    const d = (times && times.dur) || audio.duration || +box.dataset.dur || 1, t = wanted != null ? wanted : audio.currentTime;
    q('.mini-bar i').style.width = Math.min(100, t / d * 100) + '%';
    q('.mini-prog').textContent = `${fmt(t)} / ${fmt(d)}`;
  }

  playBtn.onclick = () => { if (!audio.paused) audio.pause(); else play(); };
  mini.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'play') { if (audio.paused) play(); else audio.pause(); }
    else if (a === 'stop') stop();
    else if (a === 'back') seek(audio.currentTime - 15);
    else if (a === 'fwd') seek(audio.currentTime + 15);
    else if (a === 'prev') para(-1);
    else if (a === 'next') para(1);
    else if (a === 'speed') { const k = (SPEEDS.indexOf(String(rate())) + 1) % SPEEDS.length; store.set('art-rate', SPEEDS[k]); showRate(); }
  });
  q('.mini-bar').addEventListener('click', e => { const r = e.currentTarget.getBoundingClientRect(); const d = (times && times.dur) || audio.duration || +box.dataset.dur;
    seek((e.clientX - r.left) / r.width * d); if (audio.paused) play(); });
  // tap a paragraph while listening: hear it from its start, straight away
  document.querySelector('.article').addEventListener('click', e => {
    if (mini.hidden || e.target.closest('a, button') || String(getSelection()).trim()) return;
    const el = e.target.closest('[data-ai]'); if (!el || !times) return;
    follow = true; backTo.hidden = true; const i = +el.dataset.ai; cur = -1; seek(times.start[i]); if (audio.paused) play();
  });
  // pause while the meaning or notes sheet is open; carry on from that paragraph when it closes
  let held = null;
  window.addEventListener('sad-hold', e => {
    held = null; if (audio.paused || !times) return;
    const n = e.detail && e.detail.node, el = n && (n.nodeType === 1 ? n : n.parentElement), p = el && el.closest && el.closest('[data-ai]');
    held = p ? +p.dataset.ai : Math.max(0, blockAt(audio.currentTime)); audio.pause();
  });
  window.addEventListener('sad-release', () => { if (held == null) return; const i = held; held = null; follow = true; backTo.hidden = true; cur = -1; seek(times.start[i]); play(); });
  backTo.onclick = () => { follow = true; backTo.hidden = true; const i = cur; cur = -1; mark(i, true); };
  const userScroll = () => { if (!audio.paused && Date.now() - autoScroll > 900) { follow = false; if (cur >= 0) backTo.hidden = false; } };
  addEventListener('wheel', userScroll, {passive: true}); addEventListener('touchmove', userScroll, {passive: true});

  let lastSave = 0;
  audio.addEventListener('timeupdate', () => { mark(blockAt(audio.currentTime), true); progress(); if (Date.now() - lastSave > 3000) { lastSave = Date.now(); save(); } });
  audio.addEventListener('play', setUI); audio.addEventListener('pause', () => { save(); setUI(); });
  audio.addEventListener('waiting', () => { q('.mini-st').textContent = 'Loading…'; });
  audio.addEventListener('playing', () => { q('.mini-st').textContent = 'Read by George · tap any paragraph'; });
  audio.addEventListener('ended', () => { store.set('art-pos-' + slug, '0'); q('.mini-st').textContent = 'The end. Sādhu!'; setUI(); });
  audio.addEventListener('error', () => { q('.mini-st').textContent = 'Sorry, the recording could not load. Please try again.'; });
  addEventListener('pagehide', save);
  document.addEventListener('keydown', e => { if (mini.hidden || /input|textarea|select/i.test(e.target.tagName)) return;
    if (e.key === ' ') { e.preventDefault(); if (audio.paused) play(); else audio.pause(); } else if (e.key === 'ArrowLeft') para(-1); else if (e.key === 'ArrowRight') para(1); });

  // the app opens articles inside a frame: say what is playing there too
  if (+store.get('art-pos-' + slug) > 5) playBtn.textContent = '▶ Carry on listening';
})();
