/* Sadhama app shell: Today, Meditate, Courses, Library, Ask. The website pages run inside, kept alive, so audio keeps playing while you move around. */
(() => {
  const $ = id => document.getElementById(id);
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const jget = (k, d) => { try { return JSON.parse(store.get(k)) ?? d; } catch (e) { return d; } };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const FRAMES = { meditate: '../timer.html', library: '../library.html', ask: '../ask-ananda.html' };
  const views = ['today', 'meditate', 'courses', 'library', 'ask', 'me', 'bell', 'notes'];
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
    views.forEach(v => { $(`v-${v}`).hidden = v !== name; const t = document.querySelector(`[data-tab="${v}"]`); if (t) t.setAttribute('aria-current', v === name ? 'page' : 'false'); });
    if (FRAMES[name]) frame(name, src);
    if (name === 'today') renderToday();
    if (name === 'me') renderMe();
    if (name === 'notes') renderNotes();
    if (name === 'bell') ringBell(true);
    if (name === 'courses' && !src) renderCourses();
    setTimeout(() => window.SadTip && SadTip.scan(), 30);
    if (!['me', 'bell', 'notes'].includes(name)) { store.set('app-tab', name); store.set('app-prev-tab', name); }
    if (location.hash.slice(1).split('/')[0] !== name) history.replaceState(null, '', '#' + name);
  }
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => show(b.dataset.tab));
  document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (!a) return; e.preventDefault(); show(a.dataset.go, a.dataset.src); });

  // ---------- Today ----------
  let VERSES = null, todayVerse = null;
  // A thought for today, chosen to fit this person's day. Everything it looks at stays on this phone:
  // the time of day, the course they are on, the book they are reading, their notes, how they have been sitting,
  // and, only if they chose to tell us, their age, their gender and what they would like support with.
  const WORDS = { kind: /lov|kind|metta|mettā|friend|compassion|heart/, give: /giv|generos|dāna|dana/, mind: /mind|thought|citta/, eq: /equanim|upekkh|balance/,
    now: /present|moment|breath|now|mindful|sati|noting/, pain: /pain|suffer|dukkha|ill|sick|hurt/, anger: /anger|angry|hatred|ill will/, joy: /happ|joy|bliss/,
    self: /self|anatt|not-self/, practice: /practi|diligen|effort|retreat|lesson|stage|insight|vipassan/, letgo: /let go|craving|desire|attach|renunc/,
    calm: /calm|peace|tranquil|stress|sleep|rest/, wisdom: /wisdom|understand|see|insight/, change: /imperman|change|death|old|grief|loss|anicca/, friends: /friend|teacher|sangha|family/ };
  const tagsIn = t => Object.keys(WORDS).filter(k => WORDS[k].test((t || '').toLowerCase()));
  const SUPPORT = { calm: ['Calm and stress', ['calm', 'now']], kind: ['Kindness and relationships', ['kind', 'friends']], pain: ['Pain and health', ['pain', 'eq']],
    change: ['Grief and change', ['change', 'letgo']], sleep: ['Sleep and rest', ['calm']], anger: ['Anger', ['anger', 'kind']], practice: ['Focus and practice', ['practice', 'mind']],
    give: ['Generosity', ['give']], joy: ['Joy and gratitude', ['joy', 'give']] };
  const about = () => jget('app-about', {});
  const dayPart = () => { const h = new Date().getHours(); return h < 5 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'day' : h < 22 ? 'evening' : 'night'; };
  const hash = (a, b) => { let x = (a * 2654435761 ^ b * 40503) >>> 0; x ^= x >>> 13; x = Math.imul(x, 0x5bd1e995) >>> 0; return (x % 1000) / 1000; };
  async function verse() {
    if (!VERSES) VERSES = await (await fetch('quotes.json')).json();
    const day = Math.floor((Date.now() - new Date(2026, 0, 1)) / 864e5), part = dayPart(), slot = `${day}-${part}`;
    const picked = jget('app-qpick', {});
    if (picked.slot === slot) { const q = VERSES.find(x => x.t === picked.t); if (q) return { ...q, why: picked.why }; }
    const who = day % 3 === 2 ? 'The Buddha' : 'Dmitry';
    // what this person's life looks like today
    const ab = about(), want = {}, add = (tags, w, why) => tags.forEach(t => { if (!want[t] || want[t].w < w) want[t] = { w, why }; });
    const cl = jget('app-lastlesson', null);
    if (cl) add(cl.course === 'loving-kindness' ? ['kind', 'joy'] : ['practice', 'now', 'mind', ...tagsIn(cl.title)], 3, cl.course === 'loving-kindness' ? 'For your loving-kindness practice' : 'For your Vipassana course');
    const rd = jget('rv-last', null);
    if (rd) add(tagsIn(`${rd.title} ${rd.label}`), 2, `Chosen to go with your reading in the ${rd.book}`);
    (jget('sad-notes', []).filter(n => !n.del).slice(0, 5)).forEach(n => add(tagsIn(`${n.title} ${n.why} ${n.text}`), 1.5, 'Chosen with your notes in mind'));
    (ab.support || []).forEach(k => SUPPORT[k] && add(SUPPORT[k][1], 2.5, `For ${SUPPORT[k][0].toLowerCase()}`));
    const wk = weekMinutes(); if (!wk.days) add(['practice'], 1, 'A gentle nudge back to the cushion'); else if (wk.days >= 5) add(['eq', 'joy'], 1, 'For a week of steady practice');
    const seen = jget('app-qseen', {}), window = who === 'Dmitry' ? 60 : 90;
    let best = null;
    VERSES.forEach((q, i) => {
      if (q.by !== who) return;
      if (seen[q.t] != null && day - seen[q.t] < window && day - seen[q.t] >= 0 && seen[q.t] !== day) return;
      let sc = hash(day, i) * 1.5, why = null, top = 0;
      (q.tags || []).forEach(t => { if (want[t]) { sc += want[t].w; if (want[t].w > top) { top = want[t].w; why = want[t].why; } } });
      if ((q.day || []).includes(part)) { sc += 1.2; if (top < 1.2) why = { morning: 'For your morning', evening: 'For your evening', night: 'For a quiet night', day: null }[part]; }
      if (q.book && rd && q.book === rd.slug) { sc += 2; why = `From the ${rd.book}, which you are reading`; }
      if (q.voice && ab.gender && q.voice === ab.gender) sc += 1.5;
      if (q.age && ab.age) { if (q.age === 'older' && /50|70/.test(ab.age)) sc += 1.5; if (q.age === 'younger' && /under30/.test(ab.age)) sc += 1.5; }
      if (!best || sc > best.sc) best = { q, sc, why };
    });
    if (!best) best = { q: VERSES.find(x => x.by === who) || VERSES[0], why: null };
    seen[best.q.t] = day; store.set('app-qseen', JSON.stringify(seen));
    store.set('app-qpick', JSON.stringify({ slot, t: best.q.t, why: best.why }));
    return { ...best.q, why: best.why, id: 'q' + day };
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
    if (v) { todayVerse = v; $('verse-fav').setAttribute('aria-pressed', String(isFav('verse:' + v.t.slice(0, 40)))); $('verse').textContent = v.t;
      $('verse-src').firstChild.textContent = v.by === 'Dmitry' ? 'Dmitry · from his retreat talks' : `The Buddha · ${v.src}`;
      const rd = $('verse-read'); rd.hidden = !v.link; if (v.link) rd.dataset.src = '..' + v.link;
      const vw = $('verse-why'); vw.textContent = v.why || ''; vw.hidden = !v.why; }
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
  // built-in courses (courses.json) plus the ones imported from Gurucan (/api/catalog, kept for offline use); drafts only with ?drafts
  const drafts = /[?&]drafts\b/.test(location.search) || store.get('app-drafts') === '1';
  if (/[?&]drafts\b/.test(location.search)) store.set('app-drafts', '1');
  async function courses() {
    if (COURSES) return COURSES;
    const base = await (await fetch('courses.json')).json();
    let more = jget('app-catalog', []);
    try { const r = await fetch('/api/catalog'); if (r.ok) { more = await r.json(); store.set('app-catalog', JSON.stringify(more)); } } catch (e) {}
    COURSES = base.concat(more.filter(c => !base.some(b => b.id === c.id) && (!c.draft || drafts))
      .map(c => Object.assign({}, c, { stages: c.stages.map(s => Object.assign({}, s, { lessons: s.lessons.filter(l => !l.hidden) })).filter(s => s.lessons.length) })));
    return COURSES;
  }
  const allLessons = c => c.stages.flatMap(s => s.lessons);
  const pct = c => { const p = prog()[c.id] || {}, L = allLessons(c); return L.length ? Math.round(L.filter(l => p[l.id]).length * 100 / L.length) : 0; };
  const OTHER = [
    { t: 'What is your dosha?', s: 'A two-minute quiz to find your Ayurvedic nature', u: 'https://sadhama.com/online-programmes-2/' },
    { t: 'Breath of Your Nature', s: 'Breathing practice for your constitution', u: 'https://sadhama.com/online-programmes-2/' },
    { t: 'Vata, Pitta, Kapha', s: 'Wellness courses for each dosha', u: 'https://sadhama.com/online-programmes-2/' },
    { t: 'Ayurveda for Yoga Teachers', s: 'Bring Ayurveda into your classes', u: 'https://sadhama.com/online-programmes-2/' },
    { t: 'Whole Self', s: 'The complete bundle', u: 'https://sadhama.com/online-programmes-2/' },
    { t: 'Retreats at Hardwick', s: 'Vipassana, yoga and Ayurveda by the Thames', u: '../retreats.html' }];
  async function renderCourses() {
    const cs = await courses(), el = $('v-courses');
    el.innerHTML = `<div class="pad"><h1 class="sec-t">Courses</h1><p class="sec-p">Learn step by step, at your own pace. Your progress stays on this device.</p>
      ${cs.map(c => `<button class="course" data-c="${c.id}"><div class="cover" style="${c.coverFile ? `background:#6b1f24 url('/api/media?course=${c.id}&file=${c.coverFile}') center/cover` : c.cover ? `background:${c.cover};color:${c.ink || '#6b1f24'}` : ''}">${c.coverFile ? '' : ICON[c.icon] || ICON.lotus}<span class="tag">${c.draft ? 'Draft' : c.price ? (access()[c.id] ? 'Yours' : c.price) : 'Free'}</span></div>
        <div class="meta"><b>${esc(c.title)}</b><span>${esc(c.sub)}</span>${pct(c) ? `<div class="bar"><i style="width:${pct(c)}%"></i></div>` : ''}</div></button>`).join('')}
      <h2 class="sec-t" style="font-size:22px;margin-top:21px">Read and reflect</h2><p class="sec-p">Short articles from Dmitry's teaching.</p>
      <div class="card" id="arts"></div>
      <h2 class="sec-t" style="font-size:22px;margin-top:21px">More from Sadhama</h2><p class="sec-p">Yoga and Ayurveda courses by Sadhama, on our course site for now.</p>
      <div class="other">${OTHER.map(o => `<a href="${o.u}" target="_blank" rel="noopener"><b>${o.t}</b><span>${o.s}</span></a>`).join('')}</div></div>`;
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
      ${c.coverFile ? `<img class="chero" src="/api/media?course=${c.id}&file=${c.coverFile}" alt="">` : ''}<h1 class="sec-t">${esc(c.title)}</h1>${c.descHtml ? `<div class="sec-p ltext">${c.descHtml}</div>` : `<p class="sec-p">${esc(c.desc)}</p>`}
      ${c.price && !own && !c.draft ? `<div class="card unlock"><h2>Unlock the full course</h2><p style="margin:0 0 13px">${esc(c.pitch)}</p>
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
    if (c.price || !(l.text || l.audio || l.video)) {   // paid and imported courses' lessons come from the server (paid ones only with a valid unlock key)
      try { const r = await fetch(`/api/lesson?course=${cid}&lesson=${lid}`, { headers: access()[cid] ? { Authorization: 'Bearer ' + access()[cid] } : {} }); if (!r.ok) throw 0; body = Object.assign({}, l, await r.json()); }
      catch (e) { body = Object.assign({}, l, { text: 'This lesson could not load just now. Please check your connection and try again.' }); }
    }
    store.set('app-lastlesson', JSON.stringify({ course: cid, lesson: lid, title: l.title, courseTitle: c.title }));
    const el = $('v-courses'), done = (prog()[cid] || {})[lid];
    const aud = a => `${a.label ? `<p class="small" style="margin:13px 0 0"><b>${esc(a.label)}</b>${a.dur ? ' · ' + a.dur : ''}</p>` : ''}<audio controls preload="none" src="${esc(a.src)}" data-title="${esc(l.title)}"></audio>`;
    const vid = b => `<iframe class="vid" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.yt)}?rel=0&modestbranding=1" title="${esc(l.title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    const head = b => (b.title ? `<h3 class="bt">${esc(b.title)}</h3>` : '') + (b.desc ? `<p class="small">${esc(b.desc)}</p>` : '');
    const quiz = (b, n) => `<div class="quiz card" data-quiz="${n}"><p><b>${esc(b.q)}</b></p>${b.imgSrc ? `<img src="${esc(b.imgSrc)}" alt="">` : ''}${b.answers.map((a, i) => `<button class="qa" data-ok="${a.ok ? 1 : 0}">${esc(a.v)}</button>`).join('')}<p class="small qr" hidden></p></div>`;
    const BLOCK = { video: vid, audio: aud, html: b => `<div class="ltext">${b.html || ''}</div>`,
      mp4: b => head(b) + `<video class="vid" controls preload="metadata" playsinline src="${esc(b.src)}"></video>`,
      hls: b => head(b) + `<video class="vid" controls preload="none" playsinline data-hls="${esc(b.src)}"></video>`,
      img: b => `<img class="limg" src="${esc(b.src)}" alt="${esc(b.alt || '')}">`,
      file: b => `<p><a class="chip" style="display:inline-block;padding:10px 18px" href="${esc(b.src)}" target="_blank" rel="noopener">Download ${esc(b.label || 'file')}</a></p>`,
      link: b => `<p><a class="chip" style="display:inline-block;padding:10px 18px" href="${esc(b.href)}" target="_blank" rel="noopener">${esc(b.text || 'Open')}</a></p>`, quiz };
    if (body.blocks) body = Object.assign({}, body, { video: '', audio: [], text: '', html: body.blocks.map((b, n) => (BLOCK[b.t] || (() => ''))(b, n)).join('') });
    const media = (body.video ? `<iframe class="vid" src="${esc(body.video)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>` : '')
      + (body.audio || []).map(aud).join('') + (body.html || '');
    const akey = access()[cid] ? '&amp;key=' + encodeURIComponent(access()[cid]) : '';
    el.innerHTML = (`<div class="pad lv"><button class="back" id="back">← ${esc(c.title)}</button>
      <p class="kind">${esc(l.kind || '')}${l.from ? ' · from ' + esc(l.from) : ''}</p><h1>${esc(l.title)}</h1>${media}
      <div style="font-size:18px">${(body.text || '').split(/\n\n+/).map(p => `<p>${p}</p>`).join('')}</div>
      ${l.timer ? `<p><a class="chip" style="display:inline-block;padding:10px 18px" data-go="meditate" data-src="../timer.html?guided=${l.timer}&intro=0">Sit with this meditation in the timer</a></p>` : ''}
      <p style="display:flex;gap:13px;flex-wrap:wrap;margin-top:21px"><button class="btn ${done ? 'ghost' : ''}" id="done">${done ? '✓ Completed' : 'Mark as complete'}</button>
      ${L[i + 1] ? `<button class="btn ghost" id="next">Next: ${esc(L[i + 1].title)}</button>` : ''}</p></div>`).replace(/(\/api\/media\?[^"']*?)(?=["'])/g, m => m + (akey && !/key=/.test(m) ? akey : ''));
    el.querySelectorAll('video[data-hls]').forEach(v => playHls(v));
    el.querySelectorAll('[data-quiz] .qa').forEach(q => q.onclick = () => { const box = q.closest('[data-quiz]'), ok = q.dataset.ok === '1';
      q.classList.add(ok ? 'right' : 'wrong'); const r = box.querySelector('.qr'); r.hidden = false; r.textContent = ok ? 'Yes, that is right.' : 'Not quite. Have another look.'; });
    $('back').onclick = () => openCourse(cid);
    $('done').onclick = () => { const p = prog(); p[cid] = p[cid] || {}; p[cid][lid] = !p[cid][lid]; store.set('app-progress', JSON.stringify(p)); if (p[cid][lid]) toast('Sādhu! Lesson complete.'); openLesson(cid, lid); };
    if ($('next')) $('next').onclick = () => openLesson(cid, L[i + 1].id);
    el.querySelectorAll('audio').forEach(a => {   // remember where you stopped; mark complete when it ends
      const k = `app-pos-${cid}-${lid}-${a.src.split('/').pop().split('&key=')[0]}`;   // without the unlock key
      a.addEventListener('play', () => { const t = +store.get(k); if (t > 5 && a.currentTime < 1) try { a.currentTime = t; } catch (e) {}
        if ('mediaSession' in navigator) try { navigator.mediaSession.metadata = new MediaMetadata({ title: l.title, artist: 'Dmitry Glazkov · Sadhama', album: c.title, artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] }); } catch (e) {} });
      let t0 = 0; a.addEventListener('timeupdate', () => { if (Date.now() - t0 > 4000) { t0 = Date.now(); store.set(k, a.currentTime); } });
      a.addEventListener('ended', () => { store.set(k, 0); const p = prog(); p[cid] = p[cid] || {}; p[cid][lid] = true; store.set('app-progress', JSON.stringify(p)); toast('Sādhu! Lesson complete.'); });
    });
    el.scrollTop = 0;
  }
  // videos moved from Gurucan as HLS streams: Safari plays them natively, other browsers through hls.js (loaded only when needed)
  let hlsLib = null;
  function playHls(v) {
    const src = v.dataset.hls;
    if (v.canPlayType('application/vnd.apple.mpegurl')) { v.src = src; return; }
    hlsLib = hlsLib || new Promise((ok, no) => { const s = document.createElement('script'); s.src = '../assets/hls.light.min.js'; s.onload = () => ok(window.Hls); s.onerror = no; document.head.appendChild(s); });
    hlsLib.then(Hls => { if (Hls && Hls.isSupported()) { const h = new Hls(); h.loadSource(src); h.attachMedia(v); } }).catch(() => {});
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


  // ---------- favourites (shared with the library and Ask Ananda pages) ----------
  const favs = () => jget('sad-favs', []);
  const isFav = id => favs().some(f => f.id === id);
  function toggleFav(item) { let f = favs(); const had = f.some(x => x.id === item.id); f = had ? f.filter(x => x.id !== item.id) : [Object.assign({ t: Date.now() }, item), ...f]; store.set('sad-favs', JSON.stringify(f.slice(0, 300))); toast(had ? 'Removed from favourites' : 'Saved to favourites'); return !had; }
  $('verse-fav').onclick = () => { if (!todayVerse) return; const on = toggleFav({ id: 'verse:' + todayVerse.t.slice(0, 40), type: todayVerse.by === 'Dmitry' ? 'Thought' : 'Verse', title: todayVerse.t.split('\n')[0].slice(0, 90), text: todayVerse.t, sub: todayVerse.by === 'Dmitry' ? 'Dmitry' : todayVerse.src, src: todayVerse.link ? '..' + todayVerse.link : '', go: todayVerse.link ? 'library' : 'today' }); $('verse-fav').setAttribute('aria-pressed', String(on)); };

  // ---------- your practice: favourites, reminders and bells, downloads ----------
  const VAPID = 'BOQGb2AtYWBk5Ey-AA7Zf5CgFSFnOTVxSXMiKj3FWTcLfczCWhaW1sjUFqupJ5CfPedYXAee-_SfQnWxxL_BWeU';
  const prefs = () => Object.assign({ reminder: { on: false, time: '07:00' }, bell: { on: false, from: '09:00', to: '18:00', every: 60 } }, jget('app-prefs', {}));
  const savePrefs = p => store.set('app-prefs', JSON.stringify(p));
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), standalone2 = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  async function syncPush(p) {   // ask the server to send notifications at the chosen times; only after the person switched something on
    const any = p.reminder.on || p.bell.on;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return 'local';
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!any) { if (sub) { await fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sub, reminder: { on: false }, bell: { on: false } }) }).catch(() => {}); await sub.unsubscribe().catch(() => {}); } return 'off'; }
    if (Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') return 'denied';
    if (!sub) { const k = Uint8Array.from(atob(VAPID.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }); }
    const r = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sub, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, reminder: p.reminder, bell: p.bell }) }).catch(() => null);
    if (!r || !r.ok) return 'local';
    const { id } = await r.json(); await (await caches.open('sadhama-prefs')).put('/push-id', new Response('', { headers: { 'x-id': id } }));
    return 'push';
  }
  const fmtT = t => { const [h, m] = t.split(':').map(Number); return `${(h % 12) || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`; };
  async function renderMe() {
    const p = prefs(), F = favs(), el = $('v-me'), ab = about();
    el.innerHTML = `<div class="pad guarded"><span class="guard" title="Thunder wheel: protection, set at the top of the house">${ICON.b_thunder || ''}</span><button class="back" id="me-back">← Back</button><h1 class="sec-t">Your practice</h1><p class="sec-p">Everything here stays on this phone. Nothing is switched on unless you choose it.</p><div data-tip="practice"></div>
    <section class="card"><h2>Favourites</h2>${F.length ? F.map((f, i) => `<button class="lesson" data-fav="${i}"><span class="n">${ICON.lotus}</span><span><b>${esc(f.title)}</b><span>${esc(f.type)}${f.sub ? ' · ' + esc(f.sub) : ''}</span></span></button>`).join('') : '<p class="small">Tap ♡ on the verse of the day, on an answer from Ananda, or in the library, and it will be kept here.</p>'}</section>
    <section class="card"><h2>About you · optional</h2><p>Only if you'd like: it helps the thought for today speak to your life. It stays on this phone, and you can change or clear it any time.</p>
      <div class="abt"><label>Age<select id="ab-age"><option value="">Prefer not to say</option>${[['under30', 'Under 30'], ['30to50', '30 to 50'], ['50to70', '50 to 70'], ['70plus', '70 or over']].map(([v, l]) => `<option value="${v}" ${ab.age === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>I am<select id="ab-gender"><option value="">Prefer not to say</option><option value="woman" ${ab.gender === 'woman' ? 'selected' : ''}>A woman</option><option value="man" ${ab.gender === 'man' ? 'selected' : ''}>A man</option></select></label></div>
      <p class="small" style="margin:13px 0 8px">I'd welcome support with:</p><div class="chips2">${Object.entries(SUPPORT).map(([k, [l]]) => `<button class="chip ${(ab.support || []).includes(k) ? 'main' : ''}" data-sup="${k}" aria-pressed="${(ab.support || []).includes(k)}">${l}</button>`).join('')}</div></section>
    <section class="card"><h2>Daily reminder</h2><p>A gentle note each day: "Time to sit". Off unless you switch it on.</p>
      <label class="sw"><input type="checkbox" id="rem-on" ${p.reminder.on ? 'checked' : ''}><span>Remind me every day at</span><input type="time" id="rem-t" value="${p.reminder.time}"></label></section>
    <section class="card"><h2>Bell of mindfulness · optional</h2><p>In monasteries a bell rings through the day; everyone pauses and takes three mindful breaths. If you would like this too, switch it on and choose when. It stays silent unless you do.</p>
      <label class="sw"><input type="checkbox" id="bell-on" ${p.bell.on ? 'checked' : ''}><span>Ring a soft bell</span>
      <select id="bell-every">${[30, 60, 90, 120, 180].map(m => `<option value="${m}" ${p.bell.every === m ? 'selected' : ''}>${m < 60 ? 'every 30 min' : m === 60 ? 'every hour' : m === 90 ? 'every 1½ hours' : `every ${m / 60} hours`}</option>`).join('')}</select></label>
      <label class="sw" style="margin-top:8px"><span>between</span><input type="time" id="bell-from" value="${p.bell.from}"><span>and</span><input type="time" id="bell-to" value="${p.bell.to}"></label>
      <p style="margin-top:13px"><button class="chip" id="bell-try" style="padding:8px 16px">Hear the bell</button></p>
      <p class="small" id="push-note" style="margin-top:13px">${ios && !standalone2 ? 'On iPhone, notifications work once Sadhama is on your home screen (Share → Add to Home Screen).' : 'With the app open, you hear the gong. When it is closed, the bell arrives as a quiet notification.'}</p></section>
    <section class="card"><h2>Downloads for offline</h2><p class="small" style="margin-bottom:8px">Keep talks and texts on this phone for retreats, travel or no signal.</p><div id="dls">…</div></section>
    <section class="card" id="app-fb"><h2>Help shape the app</h2><p class="small">What do you love, what is missing, any ideas or mistakes? Dmitry reads every message.</p>
      <div class="fb-stars" role="radiogroup" aria-label="Your rating">${[1,2,3,4,5].map(n => `<button type="button" data-v="${n}" aria-label="${n} out of 5">★</button>`).join('')}</div>
      <label class="fb-q"><span>Your feedback or idea</span><textarea rows="3" id="afb-t"></textarea></label>
      <label class="fb-q"><span>Your name or email (optional, if you would like a reply)</span><input type="text" id="afb-w" autocomplete="email"></label>
      <button class="btn" id="afb-go">Send feedback</button><p class="small fb-msg" id="afb-m" role="status"></p></section>
    <p class="small" style="text-align:center;margin-top:21px"><button class="linkbtn" id="tips-again">Show the "How it works" guides again</button></p></div>`;
    $('me-back').onclick = () => show(store.get('app-prev-tab') || 'today');
    const saveAbout = () => { const a = about(); a.age = $('ab-age').value; a.gender = $('ab-gender').value; a.support = [...el.querySelectorAll('[data-sup][aria-pressed="true"]')].map(b => b.dataset.sup);
      store.set('app-about', JSON.stringify(a)); store.set('app-qpick', '{}'); };
    $('ab-age').onchange = saveAbout; $('ab-gender').onchange = saveAbout;
    el.querySelectorAll('[data-sup]').forEach(b => b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.classList.toggle('main', on); saveAbout(); });
    el.querySelectorAll('[data-fav]').forEach(b => b.onclick = () => { const f = F[+b.dataset.fav]; show(f.go || 'library', f.src); });
    const save = async () => {
      const q = prefs(); q.reminder = { on: $('rem-on').checked, time: $('rem-t').value || '07:00' };
      q.bell = { on: $('bell-on').checked, from: $('bell-from').value || '09:00', to: $('bell-to').value || '18:00', every: +$('bell-every').value };
      savePrefs(q);
      const st = await syncPush(q).catch(() => 'local');
      const words = [q.reminder.on ? `a reminder at ${fmtT(q.reminder.time)}` : '', q.bell.on ? `a bell ${$('bell-every').selectedOptions[0].text} from ${fmtT(q.bell.from)} to ${fmtT(q.bell.to)}` : ''].filter(Boolean).join(' and ');
      $('push-note').textContent = !words ? 'All quiet: no reminders or bells.' : st === 'denied' ? `Saved: ${words}. Notifications are blocked for this app, so you will hear it only while the app is open. You can allow them in your phone settings.`
        : st === 'push' ? `Saved: ${words}. It will come even when the app is closed.` : `Saved: ${words}. You will hear it while the app is open; notifications when it is closed will follow soon.`;
    };
    ['rem-on', 'rem-t', 'bell-on', 'bell-every', 'bell-from', 'bell-to'].forEach(id => $(id).addEventListener('change', save));
    $('bell-try').onclick = () => ringBell(false);
    $('tips-again').onclick = () => { window.SadTip && SadTip.reset(); toast('The guides will show again'); };
    { // app feedback: same private Google Form as the website's feedback forms
      let stars = 0; const sb = [...document.querySelectorAll('#app-fb .fb-stars button')];
      sb.forEach(x => x.onclick = () => { stars = +x.dataset.v; sb.forEach(y => y.classList.toggle('on', +y.dataset.v <= stars)); });
      $('afb-go').onclick = async () => {
        const t = $('afb-t').value.trim(), m = $('afb-m');
        if (!stars && !t) { m.textContent = 'Add a rating or a few words first.'; return; }
        const d = new FormData();
        d.append('entry.360835631', 'Sadhama app'); d.append('entry.322985553', stars ? String(stars) : '');
        d.append('entry.713991253', t); d.append('entry.1050298097', $('afb-w').value.trim()); d.append('entry.1593519344', '/app/' + (location.hash || ''));
        $('afb-go').disabled = true; m.textContent = 'Sending…';
        try { await fetch('https://docs.google.com/forms/d/e/1FAIpQLSecX8TV3kWxwfo-U9TARwpDssPWiIiWkHCDZJjEJnc8PGhybQ/formResponse', {method: 'POST', mode: 'no-cors', body: d});
          $('app-fb').innerHTML = '<h2>Thank you</h2><p>Your feedback has reached us. We read every word.</p>';
        } catch (e) { $('afb-go').disabled = false; m.textContent = 'That did not send. Please try again, or email info@sadhama.com.'; }
      };
    }
    renderDownloads();
    el.scrollTop = 0;
  }
  // the bell: the soft gong, and three breaths on screen
  const gong = new Audio('../assets/gong/gong-soft.mp3'); gong.preload = 'none';
  function ringBell(screen) {
    gong.currentTime = 0; gong.play().catch(() => {});
    if (!screen) return;
    const el = $('v-bell');
    el.innerHTML = `<div class="bellv"><img class="flame" src="flame-meditator.svg" alt="" title="The flame meditator from the Sadhama sauna: the inner fire of practice">${document.querySelector(".kb") ? document.querySelector(".kb").outerHTML : ""}<h1>Breathe in, breathe out</h1><p id="breaths">Three mindful breaths.</p><button class="btn ghost" id="bell-done">Return</button></div>`;
    let n = 0; const words = ['Breathing in, I know I am breathing in.', 'Breathing out, I know I am breathing out.', 'In, out. Calm, ease.'];
    const step = () => { if ($('breaths')) $('breaths').textContent = words[n++ % 3]; }; step(); const iv = setInterval(step, 6000);
    $('bell-done').onclick = () => { clearInterval(iv); show(store.get('app-prev-tab') || 'today'); };
  }
  // while the app is open, ring at the chosen times (the notification covers the rest)
  let lastRing = store.get('app-last-ring') || '';
  setInterval(() => {
    const p = prefs(); if (document.hidden || (!p.bell.on && !p.reminder.on)) return;
    const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), day = d.toISOString().slice(0, 10), mm = t => { const [h, x] = t.split(':').map(Number); return h * 60 + x; };
    if (p.reminder.on && m === mm(p.reminder.time) && lastRing !== `${day}r${m}`) { lastRing = `${day}r${m}`; store.set('app-last-ring', lastRing); toast('Time to sit. Even ten minutes is good.'); }
    if (p.bell.on) for (let s = mm(p.bell.from); s <= mm(p.bell.to); s += p.bell.every) if (m === s && lastRing !== `${day}b${s}`) { lastRing = `${day}b${s}`; store.set('app-last-ring', lastRing); show('bell'); }
  }, 20000);

  // downloads: course audio and library books, kept in their own cache
  async function renderDownloads() {
    const el = $('dls'); if (!el) return;
    const cache = await caches.open('sadhama-offline'), keys = new Set((await cache.keys()).map(r => new URL(r.url).pathname));
    const cs = await courses(), cat = await (await fetch('../library/catalog.json')).json();
    const items = [];
    for (const c of cs) { const files = allLessons(c).flatMap(l => (l.audio || []).map(a => new URL(a.src, location.href).pathname)); if (files.length) items.push({ id: 'c:' + c.id, title: c.title, sub: `${files.length} recordings`, files }); }
    for (const b of cat) items.push({ id: 'b:' + b.slug, title: b.title, sub: b.en, book: b.slug });
    const have = it => it.files ? it.files.every(f => keys.has(f)) : keys.has(`/library/${it.book}/index.json`) && (jget('app-books', []).includes(it.book));
    el.innerHTML = items.map((it, i) => `<div class="dl"><span><b>${esc(it.title)}</b><span>${esc(it.sub)}</span></span><button class="chip ${have(it) ? '' : 'main'}" data-dl="${i}">${have(it) ? 'Saved ✓' : 'Save'}</button></div>`).join('');
    el.querySelectorAll('[data-dl]').forEach(b => b.onclick = async () => {
      const it = items[+b.dataset.dl];
      if (have(it)) { const fs = it.files || await bookFiles(it.book); await Promise.all(fs.map(f => cache.delete(f))); if (it.book) store.set('app-books', JSON.stringify(jget('app-books', []).filter(x => x !== it.book))); toast('Removed from this phone'); return renderDownloads(); }
      b.disabled = true; const fs = it.files || await bookFiles(it.book); let n = 0;
      for (const f of fs) { try { const r = await fetch(f); if (r.ok) await cache.put(f, r); } catch (e) {} b.textContent = `${Math.round(++n * 100 / fs.length)}%`; }
      if (it.book) store.set('app-books', JSON.stringify([...new Set([...jget('app-books', []), it.book])]));
      toast('Saved on this phone'); renderDownloads();
    });
  }
  async function bookFiles(slug) { const toc = (await (await fetch(`../library/${slug}/index.json`)).json()).toc; return [`/library/${slug}/index.json`, ...toc.map(c => `/library/${slug}/${c.id}.json`)]; }
  $('me-btn').onclick = () => show('me');

  // ---------- my notes: passages saved from books, articles and Ananda, plus your own notes ----------
  const N = () => (window.SadNotes ? window.SadNotes.all() : jget('sad-notes', []));
  const ago = t => { const d = new Date(t), n = d.getDate(), o = n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th';
    return `${d.toLocaleDateString('en-GB', { weekday: 'long' })} ${n}${o} ${d.toLocaleDateString('en-GB', { month: 'long' })}${d.getFullYear() === new Date().getFullYear() ? '' : ' ' + d.getFullYear()}`; };
  const noteTab = l => /read\.html|library/.test(l) ? 'library' : /ask-ananda/.test(l) ? 'ask' : /timer/.test(l) ? 'meditate' : null;
  const noteText = n => `${n.title ? n.title + '\n' : ''}${n.text ? '“' + n.text + '”\n' : ''}${n.source ? '— ' + n.source + '\n' : ''}${n.why ? n.why + '\n' : ''}`;
  let noteQ = '';
  function renderNotes() {
    const all = N(), q = noteQ.toLowerCase(), list = q ? all.filter(n => noteText(n).toLowerCase().includes(q)) : all, el = $('v-notes');
    el.innerHTML = `<div class="pad"><button class="back" id="notes-back">← Back</button><h1 class="sec-t">My notes</h1>
      <p class="sec-p">While reading or listening, select any words and tap <b>Save to my notes</b>, or tap <b>✎ Save</b> on the player to keep what is being read and say why. Notes stay on this phone, or on all your devices once you sign in.</p>
      <div data-tip="notes"></div><div id="acct"></div>
      <div class="nbar"><input type="search" id="note-q" placeholder="Search your notes" value="${esc(noteQ)}"><button class="chip main" id="note-new">+ New note</button></div>
      ${list.length ? list.map(n => `<article class="note card" data-id="${esc(n.id)}">${n.title ? `<h2 class="nt-t">${esc(n.title)}</h2>` : ''}${n.text ? `<blockquote>${esc(n.text)}</blockquote>` : ''}
        ${n.why ? `<p class="why">${esc(n.why)}</p>` : ''}<p class="meta">${n.source ? esc(n.source) + ' · ' : ''}${ago(n.t)}</p>
        <div class="acts">${n.link ? `<button class="chip" data-act="go">Open</button>` : ''}<button class="chip" data-act="edit">Edit</button><button class="chip" data-act="share">Share</button><button class="chip" data-act="del">Delete</button></div></article>`).join('')
        : `<section class="card"><p>${q ? 'No notes match your search.' : 'No notes yet. Open the Library, select a passage that speaks to you, and tap <b>Save to my notes</b>.'}</p></section>`}
      ${all.length ? `<p class="small" style="margin-top:21px"><button class="chip" id="note-export">Download all notes</button></p>` : ''}</div>`;
    $('notes-back').onclick = () => show(store.get('app-prev-tab') || 'today');
    renderAccount();
    const qi = $('note-q'); qi.oninput = () => { noteQ = qi.value; const pos = qi.selectionStart; renderNotes(); const n2 = $('note-q'); n2.focus(); n2.setSelectionRange(pos, pos); };
    $('note-new').onclick = () => window.SadNotes && window.SadNotes.open({ text: '', source: '', after: s2 => s2 && renderNotes() });
    if ($('note-export')) $('note-export').onclick = () => { const blob = new Blob([N().map(noteText).join('\n— — —\n\n')], { type: 'text/plain' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'my-sadhama-notes.txt'; a.click(); };
    el.querySelectorAll('.note').forEach(card => card.addEventListener('click', async e => {
      const b = e.target.closest('[data-act]'); if (!b) return; const n = N().find(x => x.id === card.dataset.id); if (!n) return;
      if (b.dataset.act === 'go') { const tab = noteTab(n.link); if (tab) show(tab, '..' + n.link); else window.open(n.link, '_blank'); }
      if (b.dataset.act === 'edit') window.SadNotes.open({ ...n, after: () => renderNotes() });
      if (b.dataset.act === 'del') { if (card.dataset.sure) { window.SadNotes.set(N().filter(x => x.id !== n.id)); toast('Note deleted'); renderNotes(); } else { card.dataset.sure = 1; b.textContent = 'Tap again to delete'; } }
      if (b.dataset.act === 'share') { const t = noteText(n) + (n.link ? '\n' + location.origin + n.link : ''); try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); toast('Copied'); } } catch (er) {} }
    }));
  }
  function notesCard() { const all = N(), c = $('notes-card'), bd = $('notes-count'); if (bd) { bd.textContent = all.length > 99 ? '99+' : all.length; bd.hidden = !all.length; }
    const nt = document.querySelector('[data-tab="notes"]'); if (nt) nt.setAttribute('aria-label', all.length ? `Notes, ${all.length} saved` : 'Notes');
    if (!c) return; c.hidden = false;
    if (!all.length) { $('notes-last').textContent = 'While reading or listening, select any words and tap Save to my notes. They gather here.'; return; }
    const n = all[0]; $('notes-last').textContent = `${all.length} saved · latest: ${n.title || (n.text || n.why || '').slice(0, 70)}${n.source ? ' (' + n.source + ')' : ''}`; }
  $('notes-open').onclick = () => show('notes');
  addEventListener('storage', e => { if (e.key === 'sad-notes') { notesCard(); if (!$('v-notes').hidden) renderNotes(); } });
  addEventListener('message', e => { if (e.origin === location.origin && e.data && e.data.sadhama === 'notes') show('notes'); });
  addEventListener('sad-note-saved', () => { notesCard(); if (!$('v-notes').hidden) renderNotes(); });
  addEventListener('sad-notes-synced', () => { notesCard(); if (!$('v-notes').hidden) renderNotes(); });

  // account: sign in with your email (a code, no password) and your notes follow you to every device
  const A = () => window.SadNotes && window.SadNotes.account;
  let acctStep = null, acctEmail = '';
  function renderAccount() {
    const el = $('acct'); if (!el || !A()) return; const me = A().email();
    if (me) {
      const t = A().synced();
      el.innerHTML = `<div class="acct on"><span class="dot" aria-hidden="true"></span><span><b>Synced with ${esc(me)}</b><span>${t ? 'Last synced ' + new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : 'Syncing…'} · your notes are on every device you sign in on</span></span><button class="chip" id="acct-out">Sign out</button></div>`;
      $('acct-out').onclick = () => { if (!confirmOut) { confirmOut = true; $('acct-out').textContent = 'Tap again to sign out'; return; } confirmOut = false; A().signOut(); toast('Signed out. Your notes stay on this phone.'); renderAccount(); };
      return;
    }
    if (acctStep === 'code') {
      el.innerHTML = `<div class="acct"><p><b>Check your email.</b> We sent a 6-digit code to ${esc(acctEmail)}. Type it here, or tap the link in the email.</p>
        <form class="arow" id="acct-f"><input id="acct-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6-digit code" aria-label="Code from the email"><button class="chip main" type="submit">Sign in</button></form>
        <p class="small" id="acct-msg"><button type="button" class="link" id="acct-back">Use another email</button></p></div>`;
      $('acct-back').onclick = () => { acctStep = null; renderAccount(); };
      $('acct-f').onsubmit = async e => { e.preventDefault(); const m = $('acct-msg'); m.textContent = 'Signing in…';
        const r = await A().finish({ email: acctEmail, code: $('acct-code').value });
        if (r.ok) { acctStep = null; toast('Signed in. Your notes are now synced.'); renderNotes(); } else m.textContent = r.error || 'Sorry, that did not work.'; };
      setTimeout(() => $('acct-code') && $('acct-code').focus(), 50); return;
    }
    el.innerHTML = `<details class="acct"><summary><b>Keep your notes on all your devices</b><span>Sign in with your email: no password, just a code.</span></summary>
      <form class="arow" id="acct-f"><input id="acct-email" type="email" autocomplete="email" placeholder="Your email" aria-label="Your email" required><button class="chip main" type="submit">Send code</button></form><p class="small" id="acct-msg">We only use your email to sign you in.</p></details>`;
    $('acct-f').onsubmit = async e => { e.preventDefault(); const m = $('acct-msg'); acctEmail = $('acct-email').value.trim(); m.textContent = 'Sending…';
      const r = await A().start(acctEmail);
      if (r.ok) { acctStep = 'code'; renderAccount(); } else m.textContent = r.error === 'not configured' ? 'Sign-in is being set up and will be ready very soon.' : (r.error || 'Sorry, that did not work.'); };
  }
  let confirmOut = false;
  // arriving from the link in the email
  const loginTok = new URLSearchParams(location.search).get('login');
  if (loginTok) { history.replaceState(null, '', location.pathname + location.hash);
    setTimeout(async () => { const r = A() ? await A().finish({ link: loginTok }) : { ok: false }; toast(r.ok ? 'Signed in. Your notes are now synced.' : (r.error || 'That link did not work.')); show('notes'); }, 300); }
  notesCard();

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
  if (location.hash === '#bell') setTimeout(() => ringBell(false), 400);
  show(start === 'courses' ? 'courses' : start);
  addEventListener('hashchange', () => { const h = location.hash.slice(1).split('/')[0]; if (['bell', 'meditate', 'me', 'notes'].includes(h)) show(h); });
  finishUnlock();
})();
