/* Sadhama app shell: Today, Meditate, Courses, Library, Ask. The website pages run inside, kept alive, so audio keeps playing while you move around. */
(() => {
  const $ = id => document.getElementById(id);
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const jget = (k, d) => { try { return JSON.parse(store.get(k)) ?? d; } catch (e) { return d; } };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const FRAMES = { meditate: '../timer.html', library: '../library.html', ask: '../ask-ananda.html' };
  const views = ['today', 'meditate', 'courses', 'library', 'ask'];
  const toast = t => { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(el._t); el._t = setTimeout(() => el.hidden = true, 3200); };

  // ---------- navigation ----------
  function frame(name, src) {
    let f = document.querySelector(`#v-${name} iframe`);
    if (!f) { f = document.createElement('iframe'); f.title = name; f.allow = 'autoplay; fullscreen'; $(`v-${name}`).appendChild(f); f.src = src || FRAMES[name]; }
    else if (src && !f.src.endsWith(src.replace('../', ''))) f.src = src;
    return f;
  }
  function show(name, src) {
    if (!views.includes(name)) name = 'today';
    views.forEach(v => { $(`v-${v}`).hidden = v !== name; document.querySelector(`[data-tab="${v}"]`).setAttribute('aria-current', v === name ? 'page' : 'false'); });
    if (FRAMES[name]) frame(name, src);
    if (name === 'today') renderToday();
    if (name === 'courses' && !src) renderCourses();
    store.set('app-tab', name);
    if (location.hash.slice(1).split('/')[0] !== name) history.replaceState(null, '', '#' + name);
  }
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => show(b.dataset.tab));
  document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (!a) return; e.preventDefault(); show(a.dataset.go, a.dataset.src); });

  // ---------- Today ----------
  let VERSES = null;
  async function verse() {
    if (!VERSES) VERSES = await (await fetch('verses.json')).json();
    const day = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
    return VERSES[(day * 37) % VERSES.length];
  }
  function weekMinutes() {
    const log = jget('mt-log', []), since = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
    const w = log.filter(x => x.d >= since); return { min: Math.round(w.reduce((a, x) => a + (+x.m || 0), 0)), days: new Set(w.map(x => x.d)).size };
  }
  async function renderToday() {
    const h = new Date().getHours(), hi = h < 5 ? 'Peaceful night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    $('hello-t').textContent = hi;
    const d = new Date(), n = d.getDate(), ord = n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th';
    $('hello-d').textContent = `${d.toLocaleDateString('en-GB', { weekday: 'long' })} ${n}${ord} ${d.toLocaleDateString('en-GB', { month: 'long' })}`;
    const v = await verse().catch(() => null);
    if (v) { $('verse').textContent = v.t; $('verse-src').firstChild.textContent = `Dhammapada · ${v.ch}`; $('verse-read').dataset.src = `../read.html#dhammapada-all~${v.id}`; }
    // continue where you left off
    const items = [];
    const last = jget('rv-last', null);
    if (last) items.push({ go: 'library', src: `../read.html#${last.slug}-${last.chunk}`, icon: ICON.stupa, t: last.title || last.book, s: `${last.book} · ${last.label} · carry on reading` });
    const cl = jget('app-lastlesson', null);
    if (cl) items.push({ course: cl.course, lesson: cl.lesson, icon: ICON.lotus, t: cl.title, s: `${cl.courseTitle} · carry on` });
    $('continue').innerHTML = items.length ? items.map((x, i) => `<button class="cont" data-ci="${i}"><span class="ic">${x.icon}</span><span><b>${esc(x.t)}</b><span>${esc(x.s)}</span></span></button>`).join('<hr style="border:0;border-top:1px solid var(--line);margin:13px 0">')
      : `<p class="small" style="margin:0">Your place in the library and in courses will appear here.</p>`;
    $('continue').querySelectorAll('[data-ci]').forEach(b => b.onclick = () => { const x = items[+b.dataset.ci]; if (x.course) openLesson(x.course, x.lesson); else show(x.go, x.src); });
    const w = weekMinutes();
    $('week').innerHTML = w.min ? `<b>${w.min} min</b>sat on ${w.days} day${w.days === 1 ? '' : 's'} this week. Lovely.` : '<b>A quiet start</b>Your sits with the timer will gather here, gently, on this device only.';
  }
  document.querySelectorAll('[data-sit]').forEach(b => b.onclick = () => show('meditate', `../timer.html?min=${b.dataset.sit}`));
  $('askform').onsubmit = e => { e.preventDefault(); const q = $('askq').value.trim(); if (!q) return; show('ask', `../ask-ananda.html?q=${encodeURIComponent(q)}`); $('askq').value = ''; };

  // ---------- Courses ----------
  let COURSES = null;
  const prog = () => jget('app-progress', {});
  const access = () => jget('app-access', {});
  async function courses() { if (!COURSES) COURSES = await (await fetch('courses.json')).json(); return COURSES; }
  const allLessons = c => c.stages.flatMap(s => s.lessons);
  const pct = c => { const p = prog()[c.id] || {}, L = allLessons(c); return L.length ? Math.round(L.filter(l => p[l.id]).length * 100 / L.length) : 0; };
  async function renderCourses() {
    const cs = await courses(), el = $('v-courses');
    el.innerHTML = `<div class="pad"><h1 class="sec-t">Courses</h1><p class="sec-p">Learn step by step, at your own pace. Your progress stays on this device.</p>
      ${cs.map(c => `<button class="course" data-c="${c.id}"><div class="cover" style="${c.cover ? `background:${c.cover};color:${c.ink || '#6b1f24'}` : ''}">${ICON[c.icon] || ICON.lotus}<span class="tag">${c.price ? (access()[c.id] ? 'Yours' : c.price) : 'Free'}</span></div>
        <div class="meta"><b>${esc(c.title)}</b><span>${esc(c.sub)}</span>${pct(c) ? `<div class="bar"><i style="width:${pct(c)}%"></i></div>` : ''}</div></button>`).join('')}
      <h2 class="sec-t" style="font-size:22px;margin-top:21px">Read and reflect</h2><p class="sec-p">Short articles from Dmitry's teaching.</p>
      <div class="card" id="arts"></div></div>`;
    el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => openCourse(b.dataset.c));
    const arts = cs.articles || (await (await fetch('articles.json')).json());
    $('arts').innerHTML = arts.map(a => `<button class="lesson" data-art="${a.slug}"><span class="n">${ICON.leaf}</span><span><b>${esc(a.title)}</b><span>${esc(a.desc)}</span></span></button>`).join('');
    $('arts').querySelectorAll('[data-art]').forEach(b => b.onclick = () => openArticle(b.dataset.art, b.querySelector('b').textContent));
    el.scrollTop = 0;
  }
  function openArticle(slug, title) {
    const el = $('v-courses');
    el.innerHTML = `<div class="pad" style="padding-bottom:0"><button class="back" id="back">← Courses</button></div><iframe src="../articles/${slug}.html" title="${esc(title)}" style="width:100%;height:calc(100% - 50px);border:0"></iframe>`;
    $('back').onclick = renderCourses;
  }
  async function openCourse(id) {
    const c = (await courses()).find(x => x.id === id), p = prog()[id] || {}, own = !c.price || access()[id];
    const el = $('v-courses');
    el.innerHTML = `<div class="pad"><button class="back" id="back">← All courses</button>
      <h1 class="sec-t">${esc(c.title)}</h1><p class="sec-p">${esc(c.desc)}</p>
      ${c.price && !own ? `<div class="card unlock"><h2>Unlock the full course</h2><p style="margin:0 0 13px">${esc(c.pitch)}</p>
        <button class="btn" id="buy">Unlock for ${c.price}</button> <button class="back" id="restore" style="margin-left:8px">Already bought it?</button>
        <p class="small" style="margin:13px 0 0">${esc(c.guarantee || '')}</p></div>` : ''}
      ${c.stages.map(s => `<p class="stage">${esc(s.title)}</p>${s.lessons.map((l, i) => {
        const locked = !own && !l.free; return `<button class="lesson ${p[l.id] ? 'done' : ''} ${locked ? 'locked' : ''}" data-l="${l.id}"><span class="n">${p[l.id] ? '✓' : locked ? '🔒' : (l.n || i + 1)}</span><span><b>${esc(l.title)}</b><span>${esc(l.kind || '')}${l.dur ? ' · ' + l.dur : ''}</span></span></button>`; }).join('')}`).join('')}
      </div>`;
    $('back').onclick = renderCourses;
    el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => openLesson(id, b.dataset.l));
    if ($('buy')) $('buy').onclick = () => buy(c);
    if ($('restore')) $('restore').onclick = () => restore(c);
    el.scrollTop = 0;
  }
  async function openLesson(cid, lid) {
    show('courses', 'lesson');
    const c = (await courses()).find(x => x.id === cid); if (!c) return;
    const L = allLessons(c), i = L.findIndex(l => l.id === lid), l = L[i]; if (!l) return openCourse(cid);
    const own = !c.price || access()[cid];
    if (!own && !l.free) { toast('This lesson opens when you unlock the course.'); return openCourse(cid); }
    let body = l;
    if (c.price && !l.free) {        // paid lessons come from the server, only with a valid unlock key
      try { const r = await fetch(`/api/lesson?course=${cid}&lesson=${lid}`, { headers: { Authorization: 'Bearer ' + access()[cid] } }); if (!r.ok) throw 0; body = Object.assign({}, l, await r.json()); }
      catch (e) { body = Object.assign({}, l, { text: 'This lesson could not load just now. Please check your connection and try again.' }); }
    }
    store.set('app-lastlesson', JSON.stringify({ course: cid, lesson: lid, title: l.title, courseTitle: c.title }));
    const el = $('v-courses'), done = (prog()[cid] || {})[lid];
    const media = (body.video ? `<iframe class="vid" src="${esc(body.video)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>` : '')
      + (body.audio || []).map(a => `<p class="small" style="margin:13px 0 0"><b>${esc(a.label)}</b>${a.dur ? ' · ' + a.dur : ''}</p><audio controls preload="none" src="${esc(a.src)}" data-title="${esc(l.title)}"></audio>`).join('');
    el.innerHTML = `<div class="pad lv"><button class="back" id="back">← ${esc(c.title)}</button>
      <p class="kind">${esc(l.kind || '')}${l.from ? ' · from ' + esc(l.from) : ''}</p><h1>${esc(l.title)}</h1>${media}
      <div style="font-size:18px">${(body.text || '').split(/\n\n+/).map(p => `<p>${p}</p>`).join('')}</div>
      ${l.timer ? `<p><a class="chip" style="display:inline-block;padding:10px 18px" data-go="meditate" data-src="../timer.html?guided=${l.timer}&intro=0">Sit with this meditation in the timer</a></p>` : ''}
      <p style="display:flex;gap:13px;flex-wrap:wrap;margin-top:21px"><button class="btn ${done ? 'ghost' : ''}" id="done">${done ? '✓ Completed' : 'Mark as complete'}</button>
      ${L[i + 1] ? `<button class="btn ghost" id="next">Next: ${esc(L[i + 1].title)}</button>` : ''}</p></div>`;
    $('back').onclick = () => openCourse(cid);
    $('done').onclick = () => { const p = prog(); p[cid] = p[cid] || {}; p[cid][lid] = !p[cid][lid]; store.set('app-progress', JSON.stringify(p)); if (p[cid][lid]) toast('Sādhu! Lesson complete.'); openLesson(cid, lid); };
    if ($('next')) $('next').onclick = () => openLesson(cid, L[i + 1].id);
    el.querySelectorAll('audio').forEach(a => {   // remember where you stopped; mark complete when it ends
      const k = `app-pos-${cid}-${lid}-${a.src.split('/').pop()}`;
      a.addEventListener('play', () => { const t = +store.get(k); if (t > 5 && a.currentTime < 1) try { a.currentTime = t; } catch (e) {}
        if ('mediaSession' in navigator) try { navigator.mediaSession.metadata = new MediaMetadata({ title: l.title, artist: 'Dmitry Glazkov · Sadhama', album: c.title, artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] }); } catch (e) {} });
      let t0 = 0; a.addEventListener('timeupdate', () => { if (Date.now() - t0 > 4000) { t0 = Date.now(); store.set(k, a.currentTime); } });
      a.addEventListener('ended', () => { store.set(k, 0); const p = prog(); p[cid] = p[cid] || {}; p[cid][lid] = true; store.set('app-progress', JSON.stringify(p)); toast('Sādhu! Lesson complete.'); });
    });
    el.scrollTop = 0;
  }
  // ---------- buying a course (Stripe Checkout via our own small server functions) ----------
  async function buy(c) {
    try {
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ course: c.id }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.url) { location.href = j.url; return; }
      throw new Error(j.error || 'not ready');
    } catch (e) {
      if (c.fallback) { toast('Opening the course page…'); window.open(c.fallback, '_blank', 'noopener'); }
      else toast('Payments are not switched on yet.');
    }
  }
  async function restore(c) {
    const email = prompt('Enter the email you used to buy the course. We will email you a link to unlock it on this device.');
    if (!email) return;
    const r = await fetch('/api/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ course: c.id, email }) }).catch(() => null);
    toast(r && r.ok ? 'If we find your purchase, the link is on its way. Please check your email.' : 'That did not work just now. Please try again later.');
  }
  async function finishUnlock() {   // back from Stripe or from the email link
    const q = new URLSearchParams(location.search), sid = q.get('session_id'), key = q.get('key'), cid = q.get('course');
    if (!sid && !key) return;
    try {
      const r = await fetch(sid ? `/api/unlock?session_id=${encodeURIComponent(sid)}` : `/api/unlock?key=${encodeURIComponent(key)}`);
      const j = await r.json(); if (!r.ok || !j.token) throw 0;
      const a = access(); a[j.course] = j.token; store.set('app-access', JSON.stringify(a));
      history.replaceState(null, '', location.pathname + '#courses'); toast('Thank you! The course is yours.'); openCourse(j.course);
    } catch (e) { toast('We could not confirm the purchase yet. Please try "Already bought it?"'); }
  }

  // ---------- install ----------
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('install').hidden = false; });
  $('install-btn').onclick = async () => {
    if (deferred) { deferred.prompt(); deferred = null; $('install').hidden = true; return; }
    toast(/iPhone|iPad/.test(navigator.userAgent) ? 'Tap the Share button, then "Add to Home Screen".' : 'Use your browser menu: "Install app" or "Add to Home screen".');
  };
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (!standalone && !store.get('app-install-dismissed')) $('install').hidden = false;
  $('install-x').onclick = () => { $('install').hidden = true; store.set('app-install-dismissed', '1'); };

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

  // ---------- start ----------
  const ICON = window.APP_ICONS || {};
  const start = location.hash.slice(1).split('/')[0] || store.get('app-tab') || 'today';
  show(start === 'courses' ? 'courses' : start);
  finishUnlock();
})();
