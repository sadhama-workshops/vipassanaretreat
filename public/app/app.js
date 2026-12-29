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
    if (!f) { f = document.createElement('iframe'); f.title = name; f.allow = 'autoplay; fullscreen'; $(`v-${name}`).appendChild(f); f.src = src || FRAMES[name];
      f.addEventListener('load', () => wayBack(name));
      f.addEventListener('load', () => { try { f.contentDocument.addEventListener('play', () => READ.yield(), true); } catch (e) {} }); }   // one voice at a time
    else if (src && (strayed(name) || !f.src.endsWith(src.replace('../', '')))) f.src = src;
    return f;
  }
  // A link inside a tab (an article from Ananda, a book in the library) opens in that same tab, and an installed app has no browser
  // back button: so whenever a tab has moved away from its own first page, a bar above it leads back.
  const HOME_NAME = { meditate: 'the timer', library: 'the Library', ask: 'Ask Ananda' };
  const clean = p => p.replace(/\.html$/, '');
  function strayed(name) {
    const f = document.querySelector(`#v-${name} iframe`); if (!f) return false;
    try { const l = f.contentWindow.location; return l.protocol !== 'about:' && clean(l.pathname) !== clean(new URL(FRAMES[name], location.href).pathname); }
    catch (e) { return true; }   // a page from another website
  }
  function goHome(name) { const f = document.querySelector(`#v-${name} iframe`); if (!f) return; f.src = FRAMES[name]; const b = document.querySelector(`#v-${name} .wayback`); if (b) b.hidden = true; }
  // pages say when they have opened (site.js), so the bar does not wait for slow pictures; the load event covers all other pages
  addEventListener('message', e => { if (e.origin !== location.origin || !e.data || e.data.sadhama !== 'page') return;
    Object.keys(FRAMES).forEach(n => { const f = document.querySelector(`#v-${n} iframe`); if (f && f.contentWindow === e.source) wayBack(n); }); });
  function wayBack(name) {
    const v = $(`v-${name}`); let b = v.querySelector('.wayback');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'wayback'; b.textContent = `← Back to ${HOME_NAME[name]}`; b.onclick = () => goHome(name); v.prepend(b); }
    b.hidden = !strayed(name);
  }
  function show(name, src) {
    if (!views.includes(name)) name = 'today';
    views.forEach(v => { $(`v-${v}`).hidden = v !== name; const t = document.querySelector(`[data-tab="${v}"]`); if (t) t.setAttribute('aria-current', v === name ? 'page' : 'false'); });
    READ.leave(); if (FRAMES[name]) frame(name, src);
    if (name === 'today') renderToday();
    if (name === 'me') renderMe();
    if (name === 'notes') renderNotes();
    if (name === 'bell') ringBell(true);
    if (name === 'courses' && !src) renderCourses();
    setTimeout(() => window.SadTip && SadTip.scan(), 30);
    if (!['me', 'bell', 'notes'].includes(name)) { store.set('app-tab', name); store.set('app-prev-tab', name); }
    if (location.hash.slice(1).split('/')[0] !== name) history.replaceState(null, '', '#' + name);
  }
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
    const n = b.dataset.tab;
    if (FRAMES[n] && !$(`v-${n}`).hidden && strayed(n)) goHome(n);   // tapping the tab you are on also leads back to its first page
    show(n); });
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
    // until something is saved for offline, a gentle pointer to Downloads (once dismissed, it stays away)
    const oh = $('offhint'); if (oh) oh.hidden = store.get('app-offhint') === 'x' || Object.keys(jget('app-offline', {})).length > 0 || jget('app-books', []).length > 0;
    const w = weekMinutes();
    $('week').innerHTML = w.min ? `<b>${w.min} min</b>sat on ${w.days} day${w.days === 1 ? '' : 's'} this week. Lovely.` : '<b>A quiet start</b>Your sits with the timer will gather here, gently, on this device only.';
  }
  const toDownloads = () => { show('me'); setTimeout(() => { const d = $('dls'); if (d) d.closest('.card').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 250); };
  if ($('offhint')) { $('offhint-go').onclick = toDownloads; $('offhint-x').onclick = () => { store.set('app-offhint', 'x'); $('offhint').hidden = true; }; }
  // with no connection, say so, and what still works
  const netBar = () => { let b = $('net-bar'); if (navigator.onLine) { if (b) b.remove(); return; } if (b) return;
    b = document.createElement('div'); b.id = 'net-bar'; b.className = 'netbar'; b.setAttribute('role', 'status');
    b.innerHTML = '<span>You are offline. The timer, your notes and everything you have saved still work.</span><button class="linkbtn" id="net-what">What is saved?</button><button class="linkbtn" id="net-x" aria-label="Hide">×</button>';
    document.body.appendChild(b); $('net-what').onclick = toDownloads; $('net-x').onclick = () => b.remove(); };
  addEventListener('online', netBar); addEventListener('offline', netBar); netBar();
  document.querySelectorAll('[data-sit]').forEach(b => b.onclick = () => show('meditate', `../timer.html?min=${b.dataset.sit}`));
  $('askform').onsubmit = e => { e.preventDefault(); const q = $('askq').value.trim(); if (!q) return; show('ask', `../ask-ananda.html?q=${encodeURIComponent(q)}`); $('askq').value = ''; };

  // ---------- Courses ----------
  // What people love most in Insight Timer, Mindvalley, MasterClass, Alo Moves, Glo and Udemy, in Sadhama's gentle way:
  // a clear "up next", progress you can see (a mala of beads), a weekly rhythm without streak guilt, practice reminders in your own calendar,
  // speed and sleep timer for talks, auto-play of the next lesson, a reflection after each lesson, favourite lessons, a certificate,
  // search and filters, and single yoga classes to buy one by one (or all of them with a pass).
  let COURSES = null, CLASSES = null;
  const prog = () => jget('app-progress', {});
  const access = () => jget('app-access', {});
  const PASS = 'class-pass';
  const keyFor = c => c && (access()[c.id] || (c.kind === 'class' ? access()[PASS] : null));
  const owns = c => !c.price || !!keyFor(c);
  // built-in courses (courses.json) plus the ones imported from Gurucan (/api/catalog, kept for offline use); drafts only with ?drafts
  // ?drafts shows the courses that are still being finished (and keeps showing them on this device); ?drafts=0 hides them again
  if (/[?&]drafts=0\b/.test(location.search)) store.set('app-drafts', '0'); else if (/[?&]drafts\b/.test(location.search)) store.set('app-drafts', '1');
  const drafts = store.get('app-drafts') === '1';
  // the dashboard follows each student's journey: an anonymous id for this device, and the signed-in account when there is one
  const devId = () => { let d = store.get('app-dev'); if (!d) { d = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); store.set('app-dev', d); } return d; };
  const whoHeaders = c => { const h = { 'Content-Type': 'application/json', 'X-Device': devId() }, key = c && keyFor(c);
    try { const s = JSON.parse(store.get('sad-session') || 'null'); if (s && s.s) h['X-Session'] = s.s; } catch (e) {}
    if (key) h.Authorization = 'Bearer ' + key; return h; };
  const track = (ev, data, c) => { try { fetch('/api/track', { method: 'POST', keepalive: true, headers: whoHeaders(c), body: JSON.stringify(Object.assign({ ev }, data)) }).catch(() => {}); } catch (e) {} };
  // the path from the first look to buying, counted once per device for each course: open, start, practice, end, invite, pay (the dashboard adds up the totals)
  const step = (c, s) => { if (!c || !c.price || c.kind === 'class' || c.draft || (keyFor(c) && s !== 'pay')) return; const S = jget('app-steps', {}), k = `${c.id}/${s}`; if (S[k]) return; S[k] = 1; store.set('app-steps', JSON.stringify(S)); track('step', { course: c.id, step: s }, c); };
  async function courses() {
    if (COURSES) return COURSES;
    const base = await (await fetch('courses.json')).json();
    let more = jget('app-catalog', []);
    try { const r = await fetch('/api/catalog'); if (r.ok) { more = await r.json(); store.set('app-catalog', JSON.stringify(more)); } } catch (e) {}
    COURSES = base.concat(more.filter(c => !base.some(b => b.id === c.id) && (!c.draft || drafts))
      .map(c => Object.assign({}, c, { stages: c.stages.map(s => Object.assign({}, s, { lessons: s.lessons.filter(l => !l.hidden) })).filter(s => s.lessons.length) })));
    return COURSES;
  }
  // single yoga classes: each is a one-lesson "course" (lesson c1) so buying, unlocking and playing work exactly like a course
  const DEMO = [
    { id: 'demo-morning', title: 'Morning flow by the Thames', mins: 20, level: 'All levels', style: 'Hatha flow', focus: 'Wake up, spine, breath', props: 'Mat', photo: '../img/fb-yoga-misty-sm.jpg', price: '£10' },
    { id: 'demo-hips', title: 'Yoga for sitting: hips and lower back', mins: 35, level: 'Beginners', style: 'Yoga for meditation', focus: 'Hips, lower back, knees', props: 'Mat, blanket, cushion', photo: '../img/fb-yoga-stretch-sm.jpg', price: '£10' },
    { id: 'demo-evening', title: 'Evening wind-down and yoga nidra', mins: 45, level: 'All levels', style: 'Restorative', focus: 'Sleep, calm, nervous system', props: 'Mat, blanket, bolster', photo: '../img/fb-yoga-marquee-sm.jpg', price: '£10' },
    { id: 'demo-strong', title: 'Strong standing sequence', mins: 60, level: 'Intermediate', style: 'Vinyasa', focus: 'Legs, core, balance', props: 'Mat, two blocks', photo: '../img/morning-stretch-sm.jpg', price: '£10' }]
    .map(c => Object.assign(c, { demo: true, desc: 'An example class, to show how single classes will look. Add your own on the classes page.' }));
  async function classes() {
    if (CLASSES) return CLASSES;
    let v = jget('app-classes', { pass: null, classes: [] });
    try { const r = await fetch('/api/classes'); if (r.ok) { v = await r.json(); store.set('app-classes', JSON.stringify(v)); } } catch (e) {}
    const list = (v.classes || []).filter(c => !c.draft || drafts);
    CLASSES = { pass: v.pass, bonus: v.bonus || null, classes: list.length || !drafts ? list : DEMO };
    return CLASSES;
  }
  const asCourse = k => ({ id: k.id, kind: 'class', demo: k.demo, title: k.title, sub: `${k.mins ? k.mins + ' min · ' : ''}${k.level || ''}`, desc: k.desc || '', price: k.price || '', photo: k.photo,
    stages: [{ title: 'Class', lessons: [{ id: 'c1', title: k.title, kind: `${k.style || 'Yoga'} class`, dur: k.mins ? k.mins + ' min' : '', free: !k.price }] }] });
  const findCourse = async id => (await courses()).find(x => x.id === id) || ((await classes()).classes.filter(k => k.id === id).map(asCourse)[0]);
  const allLessons = c => c.stages.flatMap(s => s.lessons);
  // Refund rule, the same everywhere: within 14 days of buying, and no more than a quarter of the paid lessons opened (a single class: not yet started)
  const refundText = c => { const paid = allLessons(c).filter(l => !l.free).length, q = Math.floor(paid / 4);
    return paid <= 1 ? 'If it isn\'t right for you, write to us within 14 days of buying for a full refund, as long as you haven\'t started it yet.'
      : `If it isn\'t right for you, write to us within 14 days of buying for a full refund, as long as you\'ve opened no more than a quarter of the paid lessons (${q} of ${paid} here).`; };
  const pct = c => { const p = prog()[c.id] || {}, L = allLessons(c); return L.length ? Math.round(L.filter(l => p[l.id]).length * 100 / L.length) : 0; };
  const nDone = c => { const p = prog()[c.id] || {}; return allLessons(c).filter(l => p[l.id]).length; };
  const nextUp = c => { const p = prog()[c.id] || {}, L = allLessons(c); return L.find(l => !p[l.id] && (owns(c) || l.free)) || null; };
  const minsOf = l => { const d = String(l.dur || ''); const h = d.match(/(\d+)\s*h/), m = d.match(/(\d+)\s*min/), s = d.match(/(\d+)\s*sec/); return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0) + (s ? +s[1] / 60 : 0); };
  const fmtMins = m => m >= 60 ? `${Math.floor(m / 60)} h${Math.round(m % 60) ? ' ' + Math.round(m % 60) + ' min' : ''}` : `${Math.round(m)} min`;
  const TOPIC = c => /ayurved|dosha|vata|pitta|kapha|whole self|guna|serenity|radiance|vitality|endurance/i.test(c.title) ? 'ayurveda'
    : /vipassana|meditat|mett|loving|insight|dhamma|retreat which/i.test(c.title) ? 'meditation'
    : /yoga|asana|salute|kundalini|pranayama|breath/i.test(c.title + ' ' + (c.sub || '')) ? 'yoga'
    : /ayurved|dosha|food/i.test(c.sub || '') ? 'ayurveda' : 'meditation';
  // pictures from the retreats at Hardwick (the Facebook albums, already on the site) and the sadhama.com gallery
  const PHOTOS = { meditation: ['fb-dawn-sit', 'fb-meditator-red', 'fb-sitting-marquee', 'fb-wrapped-sit', 'fb-shawl-meditator', 'dmitry-in-tree', 'forest-meditator', 'fb-dhamma-talk'],
    yoga: ['fb-yoga-misty', 'fb-yoga-marquee', 'fb-yoga-stretch', 'morning-stretch', 'therapy-shoulders'], ayurveda: ['fb-meal-together', 'karen-chef', 'fb-meal-laughter', 'lily-pond-mist'] };
  const COVER = { 'complete-guide': 'dmitry-in-tree' };   // Dima's choice (14th December 2026): his own photo on the Vipassana course
  const photoOf = c => { if (c.photo) return c.photo; if (COVER[c.id]) return `../img/${COVER[c.id]}-sm.jpg`; const a = PHOTOS[TOPIC(c)]; let h = 0; for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return `../img/${a[h % a.length]}-sm.jpg`; };
  const coverCss = c => c.coverFile ? `background:#6b1f24 url('/api/media?course=${c.id}&file=${c.coverFile}') center/cover` : `background:#6b1f24 url('${photoOf(c)}') center/cover`;
  const ring = (p, size = 44) => { const r = 18, L = 2 * Math.PI * r; return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="${r}" fill="none" stroke="var(--line)" stroke-width="4"/><circle cx="22" cy="22" r="${r}" fill="none" stroke="var(--sun)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${L * p / 100} ${L}" transform="rotate(-90 22 22)"/><text x="22" y="26" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor">${p}%</text></svg>`; };
  // a mala: one bead for each lesson, lit when it is done; the larger guru bead closes the circle when the course is complete
  const mala = c => { const p = prog()[c.id] || {}, L = allLessons(c); return `<div class="mala" role="img" aria-label="${L.filter(l => p[l.id]).length} of ${L.length} lessons complete">${L.map(l => `<i class="${p[l.id] ? 'on' : ''}"></i>`).join('')}<b class="${pct(c) === 100 ? 'on' : ''}"></b></div>`; };
  const dayKey = d => d.toISOString().slice(0, 10);
  function logLesson(cid, lid) { const g = jget('app-lesslog', []); g.unshift({ d: dayKey(new Date()), c: cid, l: lid }); store.set('app-lesslog', JSON.stringify(g.slice(0, 400))); }
  // this week, Monday to Sunday: a day glows if you sat with the timer or took a lesson. Nothing resets, nothing is lost.
  function rhythm() {
    const now = new Date(), mon = new Date(now); mon.setHours(12, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    const sat = new Set(jget('mt-log', []).map(x => x.d)), les = new Set(jget('app-lesslog', []).map(x => x.d));
    const days = [...Array(7)].map((_, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); const k = dayKey(d); return { k, n: 'MTWTFSS'[i], on: sat.has(k) || les.has(k), today: k === dayKey(now) }; });
    const n = days.filter(d => d.on).length;
    return `<div class="rhythm">${days.map(d => `<span class="${d.on ? 'on' : ''} ${d.today ? 'today' : ''}"><i></i>${d.n}</span>`).join('')}</div>
      <p class="small" style="margin:8px 0 0">${n ? `${n} day${n === 1 ? '' : 's'} of practice this week.` : 'Your week of practice will light up here.'} A rhythm, not a streak: a missed day never takes anything away.</p>`;
  }
  const OTHER = [
    { t: 'What is your dosha?', s: 'A free check-in: 15 questions, about 3 minutes', u: '../dosha.html' },
    { t: 'Retreats at Hardwick', s: 'Vipassana, yoga and Ayurveda by the Thames', u: '../retreats.html' }];
  const MERCH = [['merch-tiger-tee', 'Shoulder Tiger tee'], ['merch-guardians-hoodie', 'Sauna Guardians hoodie'], ['merch-twin-longsleeve', 'Twin Guardians long sleeve'], ['merch-wheel-hoodie', 'Unity Wheel hoodie']];
  let cq = '', cf = 'all', kf = { dur: 'any', level: 'any' };
  const FILTERS = [['all', 'All'], ['meditation', 'Meditation'], ['yoga', 'Yoga'], ['ayurveda', 'Ayurveda'], ['free', 'Free'], ['mine', 'Yours']];
  const courseCard = c => { const p = pct(c); return `<button class="course" data-c="${c.id}"><div class="cover" style="${coverCss(c)}">${p ? `<span class="pring">${ring(p, 40)}</span>` : ''}</div>
    <div class="meta"><em class="ptag">${c.draft ? 'Draft' : c.price ? (keyFor(c) ? 'Yours' : c.price) : 'Free'}</em><b>${esc(c.title)}</b><span>${esc(c.sub || '')}</span><span class="facts">${allLessons(c).length} lessons${(() => { const m = allLessons(c).reduce((a, l) => a + minsOf(l), 0); return m ? ' · ' + fmtMins(m) : ''; })()}${p ? ` · ${p}% done` : ''}</span>${p ? `<div class="bar"><i style="width:${p}%"></i></div>` : ''}</div></button>`; };
  function courseList(cs) {
    const q = cq.toLowerCase(), list = cs.filter(c => (cf === 'all' || (cf === 'free' ? !c.price : cf === 'mine' ? (c.price ? !!keyFor(c) : pct(c) > 0) : TOPIC(c) === cf))
      && (!q || `${c.title} ${c.sub || ''} ${c.desc || ''} ${allLessons(c).map(l => l.title).join(' ')}`.toLowerCase().includes(q)));
    return list.length ? `<div class="cgrid">${list.map(courseCard).join('')}</div>` : `<p class="small" style="margin:13px 0 21px">Nothing matches yet. Try another word or filter.</p>`;
  }
  const classCard = k => `<button class="kcard" data-k="${k.id}"><div class="kimg" style="background-image:url('${esc(k.photo)}')">${k.mins ? `<span class="kdur">${k.mins} min</span>` : ''}</div>
    <em class="ptag">${k.demo ? 'Example' : !k.price ? 'Free' : keyFor(asCourse(k)) ? 'Yours' : esc(k.price)}</em><b>${esc(k.title)}</b><span>${esc([k.level, k.style].filter(Boolean).join(' · '))}</span></button>`;
  const durOk = k => kf.dur === 'any' || (kf.dur === 's' ? k.mins <= 20 : kf.dur === 'm' ? k.mins > 20 && k.mins <= 45 : k.mins > 45);
  function classList(K) {
    const list = K.classes.filter(k => durOk(k) && (kf.level === 'any' || k.level === kf.level));
    return list.length ? `<div class="kgrid">${list.map(classCard).join('')}</div>` : '<p class="small">No class fits those filters yet.</p>';
  }
  // only the newest screen may draw: a slow list must never cover a course opened after it (e.g. after a purchase)
  let VSEQ = 0;
  // Course descriptions from Gurucan: tidy them for reading and selling. Headline lines become bold lead-ins, short lines become
  // sub-headings, bullet lines become lists, notes get their own box, and the phrases that sell (lifetime access, free lessons,
  // numbers of lessons…) are bolded.
  const SELL = /(lifetime access|at your own pace|step[- ]by[- ]step|free lessons?|certificate|daily practice|guided meditations?|\b\d+\s+(?:lessons|videos|modules|practices|weeks|days|minutes)\b)/gi;
  function richDesc(html) {
    const box = document.createElement('div'); box.innerHTML = html;
    const out = [];
    box.querySelectorAll('p').forEach((p, i) => {
      const parts = p.innerHTML.split(/<br\s*\/?>/i).map(x => x.replace(/<(?!\/?(strong|b|em|i)\b)[^>]+>/gi, '').replace(/&nbsp;/g, ' ').trim()).filter(Boolean);
      if (!parts.length) return;
      const txt = x => x.replace(/<[^>]+>/g, '');
      const sell = x => x.replace(/(^|>)([^<]+)/g, (m, a, t) => a + t.replace(SELL, '<strong>$1</strong>'));
      const short = x => txt(x).length <= 90 && !/[.!?…:]$/.test(txt(x));
      if (/^(n\.?\s?b\.?|please note|note:)/i.test(txt(parts[0]))) { out.push(`<p class="dnote">${parts.join('<br>')}</p>`); return; }
      if (parts.length >= 3 && parts.every(x => /^[-•✓✔*–]\s*/.test(txt(x)))) { out.push(`<ul>${parts.map(x => `<li>${sell(x.replace(/^[-•✓✔*–]\s*/, ''))}</li>`).join('')}</ul>`); return; }
      if (parts.length === 1 && short(parts[0]) && txt(parts[0]).length <= 70) { out.push(`<h3>${parts[0]}</h3>`); return; }
      if (parts.length > 1 && short(parts[0])) { out.push(`<p class="dmod"><strong class="dlead">${parts[0]}</strong>${sell(parts.slice(1).join('<br>'))}</p>`); return; }
      out.push(`<p${i === 0 ? ' class="lede"' : ''}>${sell(parts.join('<br>'))}</p>`);
    });
    return out.join('') || html;
  }
  async function renderCourses() {
    const my = ++VSEQ;
    const [cs, K] = await Promise.all([courses(), classes()]), el = $('v-courses'); if (my !== VSEQ) return;
    const cl = jget('app-lastlesson', null), cc = cl && cs.find(c => c.id === cl.course), nx = cc && nextUp(cc);
    const levels = [...new Set(K.classes.map(k => k.level).filter(Boolean))];
    el.innerHTML = `<div class="chero2" style="background-image:linear-gradient(180deg,rgba(29,20,15,.35),rgba(29,20,15,.78)),url('../img/fb-marquee-sunset-sm.jpg')"><div class="pad" style="padding-bottom:21px">
        ${drafts ? '<p class="small" style="margin:0 0 8px"><span class="tag" style="position:static;display:inline-block">Preview</span> Drafts are showing on this device. <a href="?drafts=0#courses" style="color:var(--gold)">Hide drafts</a></p>' : ''}<p class="eyebrow">Sadhama online</p><h1>Courses and classes</h1><p>Learn at your own pace, with the teachings, recordings and practices from our retreats at Hardwick.</p>${K.classes.length ? `<div class="cjump"><button class="chip main" data-jump="ccourses">Courses <em>${cs.length}</em></button><button class="chip" data-jump="classes">Yoga classes <em>${K.classes.length}</em></button></div>` : ''}</div></div>
      <div class="pad">
      ${cc ? `<section class="card cnext"><h2>Up next</h2><div class="unx">${ring(pct(cc))}<span><b>${esc(nx ? nx.title : 'Course complete')}</b><span>${esc(cc.title)} · ${nDone(cc)} of ${allLessons(cc).length} lessons</span></span></div>
        <button class="btn" id="cnext-go" style="margin-top:13px">${nx ? (nDone(cc) ? 'Continue' : 'Start') : 'See your certificate'}</button></section>` : ''}
      <section class="card"><h2>Your week</h2>${rhythm()}</section>
      <h2 class="sec-t" style="font-size:26px;margin-top:21px" id="ccourses">Courses</h2>
      <div class="csearch"><input id="cq" type="search" placeholder="Search courses and lessons" aria-label="Search courses and lessons" value="${esc(cq)}"></div>
      <div class="chips2 cfil" role="tablist">${FILTERS.map(([k, l]) => `<button class="chip ${cf === k ? 'main' : ''}" data-cf="${k}" aria-pressed="${cf === k}">${l}</button>`).join('')}</div>
      <div id="clist">${courseList(cs)}</div>
      ${K.classes.length || K.pass ? `<h2 class="sec-t" style="font-size:26px;margin-top:34px" id="classes">Yoga classes</h2><p class="sec-p">Single classes with Dmitry. ${K.classes.some(k => !k.price) ? 'Some are free. ' : ''}Buy one at a time and keep it${K.pass ? `, or take every class with the <a href="#" id="pass-link">all-classes pass, ${esc(K.pass.price)}</a>` : ''}.</p>
        <div class="chips2 cfil">${[['any', 'Any length'], ['s', 'Up to 20 min'], ['m', '20 to 45 min'], ['l', 'Over 45 min']].map(([k, l]) => `<button class="chip ${kf.dur === k ? 'main' : ''}" data-kd="${k}">${l}</button>`).join('')}</div>
        ${levels.length > 1 ? `<div class="chips2 cfil"><button class="chip ${kf.level === 'any' ? 'main' : ''}" data-kl="any">Every level</button>${levels.map(l => `<button class="chip ${kf.level === l ? 'main' : ''}" data-kl="${esc(l)}">${esc(l)}</button>`).join('')}</div>` : ''}
        <div id="klist">${classList(K)}</div>` : ''}
      <h2 class="sec-t" style="font-size:22px;margin-top:34px">Read and reflect</h2><p class="sec-p">Short articles from Dmitry's teaching.</p>
      <div class="card" id="arts"></div>
      <section class="card merch"><h2>Wear the practice</h2><p class="small" style="margin:0 0 13px">Sadhama clothing, drawn from the paintings in our sauna: the guardian tigers, the flame meditator and the Unity Wheel. Reserve yours now and pay nothing today: we order from our makers once we see what you'd love.</p>
        <div class="mrow">${MERCH.map(([f, t]) => `<figure data-m="${f}"><img src="${f}.webp" alt="${t}" loading="lazy"><figcaption>${t}</figcaption></figure>`).join('')}</div><button class="btn" id="preorder" style="margin-top:13px">Preorder</button></section>
      <section class="card"><h2>Help</h2><p class="small" style="margin:0 0 13px">Something not working? The help assistant finds the fix, or sends your message to us.</p><button class="chip" id="help-home">Get help</button></section>
      <h2 class="sec-t" style="font-size:22px;margin-top:21px">More from Sadhama</h2>
      <div class="other">${OTHER.map(o => `<a href="${o.u}" target="_blank" rel="noopener"><b>${o.t}</b><span>${o.s}</span></a>`).join('')}</div></div>`;
    const bind = () => { el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => openCourse(b.dataset.c)); el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => openClass(b.dataset.k)); };
    bind();
    if ($('cnext-go')) $('cnext-go').onclick = () => nx ? openLesson(cc.id, nx.id) : certificate(cc);
    el.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => { const t = $(b.dataset.jump); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    $('cq').oninput = e => { cq = e.target.value; $('clist').innerHTML = courseList(cs); bind(); };
    el.querySelectorAll('[data-cf]').forEach(b => b.onclick = () => { cf = b.dataset.cf; el.querySelectorAll('[data-cf]').forEach(x => { x.classList.toggle('main', x === b); x.setAttribute('aria-pressed', x === b); }); $('clist').innerHTML = courseList(cs); bind(); });
    el.querySelectorAll('[data-kd]').forEach(b => b.onclick = () => { kf.dur = b.dataset.kd; el.querySelectorAll('[data-kd]').forEach(x => x.classList.toggle('main', x === b)); $('klist').innerHTML = classList(K); bind(); });
    el.querySelectorAll('[data-kl]').forEach(b => b.onclick = () => { kf.level = b.dataset.kl; el.querySelectorAll('[data-kl]').forEach(x => x.classList.toggle('main', x === b)); $('klist').innerHTML = classList(K); bind(); });
    $('preorder').onclick = () => preorderSheet(); el.querySelectorAll('[data-m]').forEach(f => f.onclick = () => preorderSheet(f.dataset.m)); $('help-home').onclick = () => helpSheet();
    if ($('pass-link')) $('pass-link').onclick = e => { e.preventDefault(); buy({ id: PASS }); };
    const arts = cs.articles || (await (await fetch('articles.json')).json());
    if (!$('arts')) return;   // the person already moved on to a course
    $('arts').innerHTML = arts.map(a => `<button class="lesson" data-art="${a.slug}"><span class="n">${ICON.leaf}</span><span><b>${esc(a.title)}</b><span>${esc(a.desc)}</span></span></button>`).join('');
    $('arts').querySelectorAll('[data-art]').forEach(b => b.onclick = () => openArticle(b.dataset.art, b.querySelector('b').textContent));
    el.scrollTop = 0;
  }
  function openArticle(slug, title) {
    const el = $('v-courses');
    el.innerHTML = `<div class="pad" style="padding-bottom:0"><button class="back" id="back">← Courses</button></div><iframe src="../articles/${slug}.html" title="${esc(title)}" style="width:100%;height:calc(100% - 50px);border:0"></iframe>`;
    $('back').onclick = renderCourses;
  }
  const kindCount = c => { const L = allLessons(c), n = re => L.filter(l => re.test(l.kind || '')).length, out = [];
    const v = n(/video/i), a = n(/audio/i), r = n(/read/i), y = L.filter(l => /yoga/i.test(l.title)).length;
    if (v) out.push(`${v} video${v === 1 ? '' : 's'}`); if (a) out.push(`${a} recording${a === 1 ? '' : 's'}`); if (r) out.push(`${r} reading${r === 1 ? '' : 's'}`); if (y) out.push(`${y} yoga practice${y === 1 ? '' : 's'}`);
    return out; };
  const TEACHER = `<section class="card teacher"><img src="../img/dmitry-portrait-sm.jpg" alt="Dmitry" loading="lazy"><div><h2>Your teacher</h2><p style="margin:0"><b>Dmitry Glazkov</b> leads the Insight Vipassana and yoga retreats at Hardwick, by the Thames, with Karen.</p>
    <a class="small" href="../retreats.html" target="_blank" rel="noopener">Sit with us on retreat →</a></div></section>`;
  async function openCourse(id) {
    const my = ++VSEQ;
    const c = await findCourse(id); if (my !== VSEQ) return; if (!c) return renderCourses();
    if (c.kind === 'class') return openClass(id);
    const p = prog()[id] || {}, own = owns(c), nx = nextUp(c), done = pct(c) === 100, L = allLessons(c);
    const dstory = !c.price && done ? await danaStories() : null; if (my !== VSEQ) return;
    { const T = jget('app-tracked', {}), day = new Date().toISOString().slice(0, 10); if (T[id] !== day) { T[id] = day; store.set('app-tracked', JSON.stringify(T)); track('open', { course: id, total: L.length }, c); } step(c, 'open'); }
    const total = L.reduce((a, l) => a + minsOf(l), 0), cur = nx ? c.stages.findIndex(s => s.lessons.includes(nx)) : -1;
    const el = $('v-courses');
    el.innerHTML = `<div class="chero3" style="${coverCss(c).replace('-sm.jpg', '.jpg')}"><button class="back onimg" id="back">← All courses</button></div><div class="pad" style="padding-top:13px">
      <p class="eyebrow">${{ meditation: 'Meditation', yoga: 'Yoga', ayurveda: 'Ayurveda' }[TOPIC(c)]} course${c.draft ? ' · draft' : ''}</p><h1 class="sec-t">${esc(c.title)}</h1>
      <p class="facts">${L.length} lessons${total ? ' · ' + fmtMins(total) : ''} · ${c.stages.length} part${c.stages.length === 1 ? '' : 's'}${c.price ? (own ? ' · yours for life' : ' · ' + esc(c.price)) : ' · free'}</p>
      ${c.price && !own && !c.draft ? `<section class="card pitch"><p style="margin:0 0 13px;font:500 21px/1.4 var(--serif)">${esc(c.pitch || c.sub || '')}</p>${kindCount(c).length ? `<p class="small" style="margin:0 0 13px">Inside: ${kindCount(c).join(' · ')}.</p>` : ''}
        <p style="display:flex;gap:8px;flex-wrap:wrap;margin:0">${L.some(l => l.free) ? `<button class="btn" id="try">Try ${L.filter(l => l.free).length} lessons free</button>` : ''}<button class="btn ${L.some(l => l.free) ? 'ghost' : ''}" id="buy2">Unlock for ${esc(c.price)}</button></p>${giftLine(c)}<p class="pline" style="margin:13px 0 0">${PROOF.line}</p></section>` : ''}
      <section class="card cprog">${mala(c)}<p class="small" style="margin:8px 0 13px">${nDone(c)} of ${L.length} lessons complete${done ? '. Sādhu!' : ''}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${nx ? `<button class="btn" id="go-next">${nDone(c) ? 'Continue: ' : 'Start: '}${esc(nx.title.length > 34 ? nx.title.slice(0, 33) + '…' : nx.title)}</button>` : done ? '<button class="btn" id="cert">Your certificate</button>' : ''}
        <button class="chip" id="plan">Plan my practice</button><button class="chip" id="invite">Practise with a friend</button>${c.price ? '<button class="chip" id="gift">Give as a gift</button>' : ''}<button class="chip" id="share">Share</button><button class="chip" id="help">Help</button></div></section>
      ${own && giftWaiting(id) ? '<section class="card gwait"><h2>Your gift is waiting</h2><p>One yoga class of your choice, from us, with this course.</p><button class="btn" id="gpick">Choose my class</button></section>' : ''}
      ${freeDone(c) ? inviteCard(c) + lettersCard(c) : ''}
      ${own || c.draft ? offCard(c) : ''}
      ${done && !jget('app-asked', {})['end:' + id] ? `<section class="card"><h2>How was it?</h2><p class="small" style="margin:0 0 13px">Tell us whether the course gave you what you hoped for, and what we could do better.</p><button class="btn" id="endq">Two-minute feedback</button></section>` : ''}
      ${nDone(c) >= Math.min(3, L.length) && !jget('app-asked', {})['review:' + id] ? `<section class="card"><h2>Share your experience</h2><p class="small" style="margin:0 0 13px">A few words, or a short video, help others find the practice.<span id="bonusline"></span></p><button class="chip main" id="rev" style="padding:8px 16px">Write a review</button></section>` : ''}
      ${c.price && !own && !c.draft ? `<p class="small" style="margin:-5px 0 21px">${esc(refundText(c))} <button class="back" id="restore" style="display:inline;margin:0 0 0 5px">Already bought it?</button></p>` : ''}
      ${c.descHtml ? `<div class="sec-p ltext cdesc">${richDesc(c.descHtml)}</div>` : `<p class="sec-p">${esc(c.desc || '')}</p>`}
      ${c.stages.map((s, si) => { const dn = s.lessons.filter(l => p[l.id]).length; return `<details class="stg" ${si === cur || (cur < 0 && si === 0) || c.stages.length < 3 ? 'open' : ''}><summary><span class="stage">${esc(s.title)}</span><span class="small">${dn}/${s.lessons.length}</span></summary>${s.lessons.map((l, i) => {
        const locked = !own && !l.free, fav = isFav(`lesson:${id}/${l.id}`); return `<button class="lesson ${p[l.id] ? 'done' : ''} ${locked ? 'locked' : ''} ${nx === l ? 'nextl' : ''}" data-l="${l.id}"><span class="n">${p[l.id] ? '✓' : locked ? '🔒' : (l.n || i + 1)}</span><span><b>${esc(l.title)}${fav ? ' <em class="hf">♥</em>' : ''}</b><span>${nx === l ? 'Up next · ' : ''}${esc(l.kind || '')}${l.dur ? ' · ' + l.dur : ''}${l.free && !own ? ' · free preview' : ''}${offHas(id, l.id) ? ' · <em class="offm">saved</em>' : ''}</span></span></button>`; }).join('')}</details>`; }).join('')}
      ${!own && !c.draft ? offCard(c) : ''}
      ${TOPIC(c) === 'ayurveda' ? menusCard(c) : ''}
      ${!c.price ? (done ? danaEnd(c, dstory) + nextStep(c) : danaCard()) : ''}
      ${TEACHER}${TOPIC(c) === 'ayurveda' ? KAREN : ''}
      ${c.price && !own && !c.draft ? `${proofCard()}<section class="card faq"><h2>Questions</h2>${FAQ(c).map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
        <div class="buybar"><span><b>${esc(c.price)}</b><span>Lifetime access · works offline · 14-day refund if under ¼ watched</span></span><button class="btn" id="buy3">Unlock</button></div>` : ''}</div>`;
    $('back').onclick = renderCourses; bindNext(c); bindInvite(c); if ($('gpick')) $('gpick').onclick = () => giftClassSheet(id);
    el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => openLesson(id, b.dataset.l));
    bindMenus(); if (TOPIC(c) === 'ayurveda') loadMenus(c); bindOff(c);
    ['buy2', 'buy3'].forEach(k => { if ($(k)) $(k).onclick = () => buy(c); });
    if ($('try')) $('try').onclick = () => openLesson(id, (L.find(l => l.free && !p[l.id]) || L.find(l => l.free)).id);
    $('invite').onclick = () => inviteSheet(c); if ($('gift')) $('gift').onclick = () => giftSheet(c); $('help').onclick = () => helpSheet(c);
    if ($('endq')) $('endq').onclick = () => endSheet(c);
    if ($('rev')) { $('rev').onclick = () => reviewSheet(c); classes().then(K => { const b = $('bonusline'); if (b && K.bonus) b.textContent = ` As a thank-you, you'll receive ${K.bonus.title}.`; }); }
    if ($('go-next')) $('go-next').onclick = () => openLesson(id, nx.id);
    if ($('cert')) $('cert').onclick = () => certificate(c);
    $('plan').onclick = () => planPractice(c);
    $('share').onclick = () => shareLink(c.title, `${location.origin}/app/?c=${id}#courses`, c.sub || '');
    if ($('buy')) $('buy').onclick = () => buy(c);
    if ($('restore')) $('restore').onclick = () => restore(c);
    el.scrollTop = 0;
  }
  async function openClass(id) {
    const my = ++VSEQ;
    const K = await classes(), k = K.classes.find(x => x.id === id); if (my !== VSEQ) return; if (!k) return renderCourses();
    const c = asCourse(k), own = owns(c), el = $('v-courses');
    el.innerHTML = `<div class="chero3" style="background:#6b1f24 url('${esc(k.photo)}') center/cover"><button class="back onimg" id="back">← Courses</button></div><div class="pad" style="padding-top:13px">
      <p class="eyebrow">${esc(k.style || 'Yoga')} class${k.demo ? ' · example' : ''}</p><h1 class="sec-t">${esc(k.title)}</h1>
      <p class="facts">${[k.mins ? k.mins + ' min' : '', k.level, k.price ? (own ? 'yours to keep' : k.price) : 'free'].filter(Boolean).map(esc).join(' · ')}</p>
      ${k.focus ? `<div class="chips2" style="margin:8px 0 13px">${k.focus.split(/,\s*/).map(f => `<span class="chip">${esc(f)}</span>`).join('')}</div>` : ''}
      ${k.props ? `<p class="small" style="margin:0 0 13px"><b>You'll need:</b> ${esc(k.props)}</p>` : ''}
      ${own && !k.demo ? `<p><button class="btn" id="play">▶ Start the class</button> <button class="chip" id="plan">Add to my calendar</button></p>`
        : `<div class="card unlock"><h2>${k.demo ? 'How buying a class will look' : 'Keep this class'}</h2><p style="margin:0 0 13px">One payment, yours for life, on every device. Practise it as often as you like.</p>
        <button class="btn" id="buy" ${k.demo ? 'disabled' : ''}>Buy this class for ${esc(k.price)}</button> ${K.pass ? `<button class="btn ghost" id="buypass" ${k.demo ? 'disabled' : ''}>Every class: ${esc(K.pass.price)}</button>` : ''}
        ${K.pass ? `<p class="small" style="margin:13px 0 0">The pass opens all ${K.classes.filter(x => !x.demo && x.price).length || 'the'} paid classes now and every new one as it arrives.</p>` : ''}
        <p style="margin:8px 0 0"><button class="back" id="kgift" ${k.demo ? 'disabled' : ''}>Give this class as a gift</button></p>
        ${K.pass && K.pass.note ? `<p class="small" style="margin:13px 0 0">${esc(K.pass.note)}</p>` : ''}<p style="margin:13px 0 0"><button class="back" id="restore">Already bought it?</button></p></div>`}
      ${own && !k.demo ? offCard(c) : ''}<div class="sec-p">${(k.desc || '').split(/\n\n+/).map(t => `<p>${esc(t)}</p>`).join('')}</div>${!k.price ? danaCard() : ''}${TEACHER}${k.price && !own ? proofCard() : ''}</div>`;
    if ($('kgift')) $('kgift').onclick = () => giftSheet(c);
    $('back').onclick = renderCourses; bindOff(c);
    if ($('play')) $('play').onclick = () => openLesson(id, 'c1');
    if ($('plan')) $('plan').onclick = () => planPractice(c);
    if ($('buy')) $('buy').onclick = () => buy(c);
    if ($('buypass')) $('buypass').onclick = () => buy({ id: PASS });
    if ($('restore')) $('restore').onclick = () => restore(c);
    el.scrollTop = 0;
  }
  // ---------- small sheets: practice plan (.ics for any calendar), share, certificate ----------
  function sheet(html) {
    const s = document.createElement('div'); s.className = 'sheet'; s.innerHTML = `<div class="sbox" role="dialog" aria-modal="true"><button class="sx" aria-label="Close">×</button>${html}</div>`;
    document.body.append(s); const close = () => s.remove(); s.querySelector('.sx').onclick = close; s.onclick = e => { if (e.target === s) close(); }; s.close = close; return s;
  }
  async function shareLink(title, url, text) {
    if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch (e) { prompt('Copy this link', url); }
  }
  function planPractice(c) {
    const saved = jget('app-plan', { days: ['MO', 'WE', 'FR'], time: '07:30', mins: 30 });
    const D = [['MO', 'Mon'], ['TU', 'Tue'], ['WE', 'Wed'], ['TH', 'Thu'], ['FR', 'Fri'], ['SA', 'Sat'], ['SU', 'Sun']];
    const s = sheet(`<h2>Plan my practice</h2><p class="small">Choose your days and a time. It goes into your own calendar (Apple, Google or Outlook) with a gentle reminder ten minutes before.</p>
      <div class="chips2" id="pd">${D.map(([k, l]) => `<button class="chip ${saved.days.includes(k) ? 'main' : ''}" data-d="${k}" aria-pressed="${saved.days.includes(k)}">${l}</button>`).join('')}</div>
      <p style="display:flex;gap:13px;align-items:center;flex-wrap:wrap;margin:13px 0"><label>At <input type="time" id="pt" value="${saved.time}"></label><label>for <select id="pm">${[15, 20, 30, 45, 60].map(m => `<option ${m === saved.mins ? 'selected' : ''}>${m}</option>`).join('')}</select> min</label></p>
      <button class="btn" id="pgo">Add to my calendar</button>`);
    s.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { b.classList.toggle('main'); b.setAttribute('aria-pressed', b.classList.contains('main')); });
    s.querySelector('#pgo').onclick = async () => {
      const days = [...s.querySelectorAll('[data-d].main')].map(b => b.dataset.d), time = s.querySelector('#pt').value || '07:30', mins = +s.querySelector('#pm').value;
      if (!days.length) return toast('Choose at least one day');
      store.set('app-plan', JSON.stringify({ days, time, mins }));
      const [h, m] = time.split(':').map(Number), idx = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], st = new Date(); st.setHours(h, m, 0, 0);
      while (!days.includes(idx[st.getDay()]) || st < new Date()) st.setDate(st.getDate() + 1);
      const p2 = n => String(n).padStart(2, '0'), loc = d => `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}T${p2(d.getHours())}${p2(d.getMinutes())}00`;
      const url = `${location.origin}/app/?c=${c.id}#courses`;
      const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sadhama//Sadhama app//EN', 'BEGIN:VEVENT', `UID:${c.id}-${Date.now()}@vipassanaretreat.com`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
        `DTSTART:${loc(st)}`, `DURATION:PT${mins}M`, `RRULE:FREQ=WEEKLY;BYDAY=${days.join(',')}`, `SUMMARY:Sadhama · ${c.title.replace(/[,;]/g, ' ')}`,
        `DESCRIPTION:Time for your practice. Your next lesson is waiting in the Sadhama app: ${url}`, `URL:${url}`,
        'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', 'DESCRIPTION:Time to practise', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      const file = new File([ics], 'sadhama-practice.ics', { type: 'text/calendar' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|Android/.test(navigator.userAgent)) { try { await navigator.share({ files: [file], title: 'My practice plan' }); s.close(); return; } catch (e) {} }
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove();
      toast('Open the file to add it to your calendar'); s.close();
    };
  }
  function certificate(c) {
    const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'), d = new Date();
    const when = `${ord(d.getDate())} ${d.toLocaleDateString('en-GB', { month: 'long' })} ${d.getFullYear()}`;
    const logo = (document.querySelector('.top .badge') || {}).innerHTML || '', band = (document.querySelector('.kb') || {}).outerHTML || '';
    const s = sheet(`<div class="cert" id="certbox"><div class="clogo">${logo}</div><p class="eyebrow">Sadhama · certificate of completion</p>
      <p class="small" style="margin:0">This is to celebrate that</p><input id="cname" class="cname" placeholder="Your name" value="${esc(store.get('app-name') || '')}" aria-label="Your name">
      <p class="small" style="margin:0">has completed, with patience and effort,</p><h2 class="ctitle">${esc(c.title)}</h2>${band}
      <p class="small" style="margin:0">${allLessons(c).length} lessons · ${when}</p><p class="csign">Dmitry Glazkov<span>Teacher, Sadhama · Hardwick</span></p></div>
      <p style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:13px"><button class="btn" id="cprint">Save or print</button><button class="chip" id="cshare">Share the joy</button><button class="chip" id="crev">Share your experience</button></p>${c.price ? '' : '<p class="cdana"><span>One last thing before you go: a short story about giving.</span><button class="btn ghost" id="cdana">Read the story</button></p>'}`);
    if (s.querySelector('#cdana')) s.querySelector('#cdana').onclick = () => { s.close(); danaSheet(c); };
    s.querySelector('#crev').onclick = () => { s.close(); jget('app-asked', {})['end:' + c.id] ? reviewSheet(c) : endSheet(c); };
    s.classList.add('certsheet');
    s.querySelector('#cname').oninput = e => store.set('app-name', e.target.value);
    s.querySelector('#cprint').onclick = () => { document.body.classList.add('printing-cert'); window.print(); setTimeout(() => document.body.classList.remove('printing-cert'), 500); };
    s.querySelector('#cshare').onclick = () => shareLink('Sādhu!', `${location.origin}/app/?c=${c.id}#courses`, `I have just completed "${c.title}" with Sadhama.`);
  }
  // ---------- growing together: gifts, invitations, reviews, feedback, dāna, help, merch preorders ----------
  const DANA_URL = 'https://www.paypal.com/ncp/payment/8DJ7EV2FSQ4JC';
  const PROOF = { line: '★ 4.9 from over 250 guest reviews of our retreats', src: 'Google, BookRetreats and WeTravel',
    quotes: [['The authenticity is obvious.', 'John M.'], ['This is the real deal.', 'Bob S.'], ['It\'s rare to find down-to-earth teachers in the spiritual world, but Sadhama are both down to earth and authentic.', 'Anna L.'], ['Karen and Dmitry have crafted a magical experience at Hardwick Estate.', 'Lucy P.']] };
  const proofCard = () => `<section class="card proof"><p class="pline">${PROOF.line}</p><p class="small" style="margin:0 0 13px">on ${PROOF.src}</p>${PROOF.quotes.slice(0, 3).map(([t, n]) => `<blockquote>“${esc(t)}”<span>${esc(n)}</span></blockquote>`).join('')}</section>`;
  const myRef = () => { let r = store.get('app-ref'); if (!r) { r = Math.random().toString(36).slice(2, 10); store.set('app-ref', r); } return r; };
  { const rf = new URLSearchParams(location.search).get('ref'); if (rf && /^[a-z0-9]{4,16}$/.test(rf) && rf !== store.get('app-ref')) store.set('app-ref-from', rf); }
  // everything students send goes to our own storage, and a copy to the private feedback sheet Karen and Dmitry already read
  async function send(kind, data, c) {
    const r = await fetch('/api/feedback', { method: 'POST', headers: whoHeaders(c), body: JSON.stringify(Object.assign({ kind }, data)) }).catch(() => null);
    try { const d = new FormData(); d.append('entry.360835631', `Sadhama app · ${kind}${data.course ? ' · ' + data.course : ''}`); d.append('entry.322985553', data.stars ? String(data.stars) : '');
      d.append('entry.713991253', [data.reasons && data.reasons.join(', '), data.met, data.text, data.design && `${data.design} ${data.size} ×${data.qty}`, data.topic].filter(Boolean).join(' · '));
      d.append('entry.1050298097', [data.better, data.name, data.email, data.video, data.note].filter(Boolean).join(' · ')); d.append('entry.1593519344', '/app/#courses');
      fetch('https://docs.google.com/forms/d/e/1FAIpQLSecX8TV3kWxwfo-U9TARwpDssPWiIiWkHCDZJjEJnc8PGhybQ/formResponse', { method: 'POST', mode: 'no-cors', body: d }).catch(() => {}); } catch (e) {}
    return r && r.ok ? r.json().catch(() => ({ ok: true })) : null;
  }
  function giftSheet(c) {
    const s = sheet(`<h2>Give as a gift</h2><p class="small">You pay now; your friend receives a personal link that opens ${esc(c.title)} in the Sadhama app, theirs for life.</p>
      <label class="fl">Your friend's first name<input id="g-name" autocomplete="off"></label><label class="fl">Their email (we'll send the gift for you; leave empty to send the link yourself)<input id="g-to" type="email" autocomplete="off"></label>
      <label class="fl">From<input id="g-from" value="${esc(store.get('app-name') || '')}"></label><label class="fl">A few words for them (optional)<textarea id="g-msg" rows="3" maxlength="480"></textarea></label>
      <button class="btn" id="g-go">Continue to payment · ${esc(c.price)}</button>`);
    s.querySelector('#g-go').onclick = () => { const v = id => s.querySelector(id).value.trim(); if (v('#g-from')) store.set('app-name', v('#g-from'));
      buy(c, { name: v('#g-name'), to: v('#g-to'), from: v('#g-from'), msg: v('#g-msg') }); };
  }
  function inviteSheet(c) {
    const url = `${location.origin}/app/?c=${c.id}&ref=${myRef()}#courses`;
    const s = sheet(`<h2>Practise together</h2><p>A friend on the same path makes it so much easier to keep going. Invite someone to take “${esc(c.title)}” alongside you: you can share what you notice after each lesson and keep each other on the cushion.</p>
      <p class="small">${!c.price ? 'It is free for them too.' : allLessons(c).some(l => l.free) ? 'The first lessons are free for them to try.' : 'They can read everything about the course before they decide.'}</p>
      <p style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="i-share">Send an invitation</button>${c.price ? '<button class="chip" id="i-gift">Or give it as a gift</button>' : ''}</p>`);
    s.querySelector('#i-share').onclick = () => shareLink(c.title, url, `I'm taking "${c.title}" with Sadhama. Would you like to practise it with me?`);
    if (s.querySelector('#i-gift')) s.querySelector('#i-gift').onclick = () => { s.close(); giftSheet(c); };
  }
  const REASONS = ['Calm and less stress', 'Deepen my meditation', 'Body, pain or health', 'Preparing for a retreat', 'After a retreat with you', 'Teaching others', 'Curiosity'];
  const joinCard = c => `<section class="card join" id="join"><button class="sx" id="join-x" aria-label="Not now">×</button><h2>What brings you here?</h2><p class="small" style="margin:0 0 8px">Optional, and only for Karen and Dmitry: it helps us shape the course around you.</p>
    <div class="chips2">${REASONS.map(r => `<button class="chip" data-r="${esc(r)}">${esc(r)}</button>`).join('')}</div><textarea id="join-t" rows="2" placeholder="Anything you'd like us to know" style="margin-top:8px"></textarea>
    <p style="margin:8px 0 0"><button class="chip main" id="join-go" style="padding:8px 16px">Send</button></p></section>`;
  function bindJoin(c) {
    const j = $('join'); if (!j) return; const done = () => { const a = jget('app-asked', {}); a['join:' + c.id] = 1; store.set('app-asked', JSON.stringify(a)); j.remove(); };
    j.querySelectorAll('[data-r]').forEach(b => b.onclick = () => b.classList.toggle('main'));
    $('join-x').onclick = done;
    $('join-go').onclick = () => { send('join', { course: c.id, reasons: [...j.querySelectorAll('[data-r].main')].map(b => b.dataset.r), text: $('join-t').value.trim() }); toast('Thank you. We read every word.'); done(); };
  }
  function endSheet(c) {
    const s = sheet(`<h2>How was ${esc(c.title)}?</h2><p class="small">Two minutes, and it shapes the next students' course.</p>
      <p style="margin:13px 0 5px"><b>Did it give you what you hoped for?</b></p><div class="chips2" id="e-met">${['Yes, and more', 'Yes', 'Partly', 'Not really'].map(m => `<button class="chip" data-m="${m}">${m}</button>`).join('')}</div>
      <label class="fl">What helped you most?<textarea id="e-t" rows="2"></textarea></label><label class="fl">What could we do better?<textarea id="e-b" rows="2"></textarea></label>
      <button class="btn" id="e-go">Send</button>`);
    let met = ''; s.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { met = b.dataset.m; s.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('main', x === b)); });
    s.querySelector('#e-go').onclick = () => { send('end', { course: c.id, met, text: s.querySelector('#e-t').value.trim(), better: s.querySelector('#e-b').value.trim() });
      const a = jget('app-asked', {}); a['end:' + c.id] = 1; store.set('app-asked', JSON.stringify(a)); s.close(); toast('Thank you. Sādhu!'); setTimeout(() => reviewSheet(c), 500); };
  }
  async function reviewSheet(c) {
    const K = await classes(), bonus = K.bonus;
    const s = sheet(`<h2>Share your experience</h2><p class="small">Your words help others find the practice.${bonus ? ` As a thank-you, we'll give you <b>${esc(bonus.title)}</b>.` : ''}</p>
      <div class="stars" id="r-s">${[1, 2, 3, 4, 5].map(n => `<button data-v="${n}" aria-label="${n} stars">★</button>`).join('')}</div>
      <label class="fl">Your experience<textarea id="r-t" rows="4" placeholder="What changed for you?"></textarea></label>
      <label class="fl">Your name, as we may show it (first name and initial)<input id="r-n" placeholder="e.g. Anna L."></label>
      <label class="fl">A short video, if you'd like (a YouTube, Google Drive, Instagram or Dropbox link)<input id="r-v" type="url" placeholder="https://"></label>
      <label class="sw" style="margin:8px 0 13px"><input type="checkbox" id="r-q" checked><span>You may quote me on the Sadhama website and app</span></label>
      <button class="btn" id="r-go">Send my review</button><p class="small" id="r-m"></p>`);
    let st = 5; const paint = () => s.querySelectorAll('#r-s button').forEach(b => b.classList.toggle('on', +b.dataset.v <= st)); paint();
    s.querySelectorAll('#r-s button').forEach(b => b.onclick = () => { st = +b.dataset.v; paint(); });
    s.querySelector('#r-go').onclick = async () => {
      const t = s.querySelector('#r-t').value.trim(), m = s.querySelector('#r-m'); if (t.length < 40) { m.textContent = 'A few more words, please (at least a sentence or two).'; return; }
      s.querySelector('#r-go').disabled = true; m.textContent = 'Sending…';
      const j = await send('review', { course: c.id, stars: st, text: t, name: s.querySelector('#r-n').value.trim(), video: s.querySelector('#r-v').value.trim(), quote: s.querySelector('#r-q').checked }, c);
      const a = jget('app-asked', {}); a['review:' + c.id] = 1; store.set('app-asked', JSON.stringify(a));
      if (j && j.token) { const ac = access(); ac[j.bonus] = j.token; store.set('app-access', JSON.stringify(ac)); CLASSES = null; s.close(); toast(`Thank you! ${bonus ? bonus.title : 'Your bonus'} is yours.`); return openCourse(j.bonus); }
      s.close(); toast(j ? 'Thank you! Your words mean a great deal to us.' : 'That did not send. Please try again.'); if (j && c.kind !== 'class' && $('rev')) $('rev').closest('.card').remove();
    };
  }
  // dāna for the free courses, in Dmitry's own words (from his talks, as Ask Ananda answers them)
  const danaCard = () => `<section class="card dana"><h2>Offered freely, as dāna</h2>
    <p class="dq">“Generosity is giving away a chunk of selfishness. ‘It's mine.’ And then a piece of it, given to the whole. A beautiful state of mind. Dāna is the gateway to prosperity. The universe doesn't know the ratio. You give with a full heart, something meaningful for you, and it can come back a hundred times.”</p>
    <p class="small" style="margin:0 0 13px">Dmitry, from his retreat talks. This course is free so that no one is turned away. If it has helped you, a gift of any size keeps the teaching free for the next person, and is itself a practice.</p>
    <p style="display:flex;gap:8px;flex-wrap:wrap;margin:0"><a class="btn" href="${DANA_URL}" target="_blank" rel="noopener">Give dāna</a><a class="chip" href="#" data-go="library" data-src="../read.html#anguttara-nikaya-an5">The Buddha on the benefits of giving</a></p></section>`;
  // the closing page of every free course: a story from Dmitry's talks, a few words from the suttas, then the invitation (content/dana_stories.json)
  let DANA = null;
  const danaStories = async () => DANA || (DANA = await fetch('dana.json').then(r => r.ok ? r.json() : null).catch(() => null));
  const danaEnd = (c, D) => { const d = D && (D[c.id] || D[D.default]); if (!d) return danaCard();
    return `<section class="card dana dend"><h2>Before you go, a story</h2><h3>${esc(d.title)}</h3><div class="dq">${d.story.map(p => `<p>${esc(p)}</p>`).join('')}</div><p class="small dsrc">${esc(d.from)}</p>
      <p class="dask">${esc(d.ask)}</p><p>${esc(d.bridge)}</p>
      <blockquote>${esc(d.sutta)}<cite>${esc(d.ref)}. <a href="#" data-go="library" data-src="../${esc(d.link)}">Read it in the library</a></cite></blockquote>
      <p>${esc(D.invite)}</p><p class="dgive"><a class="btn" href="${DANA_URL}" target="_blank" rel="noopener">Give dāna</a><span class="small">Any amount, securely through PayPal</span></p><p class="small">${esc(D.either)}</p></section>`; };
  // the one next step after Salute the Day: the free check-in, then a week of practice by email (kept apart from the dāna story above it)
  const DOSHAS = [['primal-vitality-vata', 'Vata'], ['vital-radiance-pitta', 'Pitta'], ['vital-endurance-kapha', 'Kapha']];
  const nextStep = c => ['loving-kindness', 'retreat-which-brings-relief'].includes(c.id) ? `<section class="card nsit"><h2>When you would like to sit again</h2>
      <p>The Complete Guide to Vipassana is our retreat teaching, step by step, at home. Its first lessons are free: how the practice works, then a guided sit with Dmitry.</p>
      <p style="margin:0"><button class="chip main" id="ns-guide" style="padding:8px 16px">Open the free lessons</button></p></section>` : c.id !== 'salute-the-day' ? '' : `<section class="card robe nstep"><img class="tiger" src="tiger.webp" alt="" aria-hidden="true"><h2>What does your body need now?</h2>
      <p>One morning the mind is racing. Another, you wake up hot and impatient. Another, you can hardly leave the bed. Would you give all three the same practice?</p>
      <p><a class="btn" href="../dosha.html?from=salute" id="ns-go">Take the free check-in</a></p><p class="small">15 questions, about 3 minutes. Your result comes straight away, with five things to do this week and the course that fits.</p></section>
    <section class="card ntaste" id="ntaste" hidden></section>
    <section class="card nplan"><h2>Seven mornings, by email</h2><p>Shall we send you a short plan to make this a habit? One small step each morning, for a week.</p>
      <form id="ns-f" novalidate><label class="sr" for="ns-e">Your email</label><input id="ns-e" type="email" autocomplete="email" placeholder="Your email" required><button class="btn">Send me the plan</button></form>
      <p class="small" id="ns-m" role="status">Five letters over nine days: the plan, a tip, a story, students' words, and the last one about our courses. Stop them with one tap.</p></section>`;
  async function bindNext(c) {
    if ($('ns-guide')) $('ns-guide').onclick = () => { track('next', { course: c.id, step: 'guide' }); openCourse('complete-guide'); };
    if (c.id !== 'salute-the-day' || !$('ns-f')) return;
    $('ns-go').addEventListener('click', () => track('next', { course: c.id, step: 'check-in' }));
    bindLetters($('ns-f'), $('ns-m'), { source: 'salute' });
    const T = (await Promise.all(DOSHAS.map(async ([id, n]) => { const k = await findCourse(id), f = k && !k.draft && k.price ? allLessons(k).filter(l => l.free) : []; return f.length ? { k, n, f } : null; }))).filter(Boolean), box = $('ntaste');
    if (!box || !T.length) return;
    box.innerHTML = `<h2>Know your dosha already?</h2><p class="small">Begin with the free lessons of its course.</p><p class="ntr">${T.map((t, i) => `<button class="chip" data-nt="${i}"><b>${t.n}:</b> ${t.f.length} free lessons</button>`).join('')}</p>`; box.hidden = false;
    box.querySelectorAll('[data-nt]').forEach(b => b.onclick = () => { const t = T[+b.dataset.nt]; track('next', { course: t.k.id, step: 'taste' }); openCourse(t.k.id); });
  }
  // our gift with a course: one of the £10 yoga classes, chosen once (functions/api/gift-class.js)
  const GIFT_AMOUNT = 1000, hasGift = c => !!c.price && c.kind !== 'class' && c.id !== PASS && !c.draft;
  const giftLine = c => hasGift(c) ? `<p class="gline"><b>Our gift with it:</b> one £${GIFT_AMOUNT / 100} yoga class of your choice.</p>` : '';
  const giftWaiting = id => (jget('app-gift-pick', {})[id] || '');
  async function giftClassSheet(cid) {
    const pick = giftWaiting(cid); if (!pick) return;
    const K = await classes(), course = await findCourse(cid), d = (/vata|pitta|kapha/i.exec(course ? course.title : '') || [''])[0].toLowerCase(), fit = k => d && new RegExp(d, 'i').test((k.focus || '') + ' ' + k.title) ? 0 : 1;
    const list = K.classes.filter(k => k.amount === GIFT_AMOUNT && !k.draft && !owns(k)).sort((a, b) => fit(a) - fit(b)); if (!list.length) return toast('The classes could not load just now.');
    const s = sheet(`<h2>Choose your yoga class</h2><p>A gift from us with ${esc(course ? course.title : 'your course')}. Choose one; it is yours for life.</p><div class="gpick">${list.map((k, i) => `<button class="lesson" data-g="${i}"><span class="n">${fit(k) ? '🧡' : '★'}</span><span><b>${esc(k.title)}</b><span>${k.mins ? k.mins + ' min · ' : ''}${esc(k.focus || '')}${fit(k) ? '' : ' · fits your course'}</span></span></button>`).join('')}</div><p class="small">Not sure yet? Close this and choose later from your course page.</p>`);
    s.querySelectorAll('[data-g]').forEach(b => b.onclick = async () => { const k = list[+b.dataset.g]; s.querySelectorAll('[data-g]').forEach(x => x.disabled = true);
      const r = await fetch('/api/gift-class', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pick, class: k.id }) }).catch(() => null), j = r && r.ok ? await r.json().catch(() => null) : null;
      if (!j || !j.token) { s.querySelectorAll('[data-g]').forEach(x => x.disabled = false); return toast('That did not go through. Please try again.'); }
      const a = access(); a[j.course] = j.token; store.set('app-access', JSON.stringify(a)); const g = jget('app-gift-pick', {}); delete g[cid]; store.set('app-gift-pick', JSON.stringify(g)); CLASSES = null; s.close();
      toast(j.already ? `Your gift was already chosen: ${j.title}.` : `${j.title} is yours.`); openCourse(j.course); });
  }
  async function danaSheet(c) { const s = sheet(danaEnd(c, await danaStories())); s.addEventListener('click', e => { if (e.target.closest('[data-go]')) setTimeout(s.close); }); }
  // the help assistant: matches the question to known fixes, checks this device, and sends the details to us if it is still stuck
  const HELP = [
    { k: 'audio sound play talk recording silent hear volume', t: 'A talk or recording won\'t play', a: 'Check the phone is not on silent (the side switch on iPhone) and the volume is up. Tap play once and wait a few seconds on a slow connection. If it still won\'t play, tap "Refresh the app" below.' },
    { k: 'video youtube black loading play', t: 'A video won\'t play', a: 'Videos stream from YouTube or our own server, so they need a connection. Try Wi-Fi, then tap "Refresh the app". On some work networks YouTube is blocked.' },
    { k: 'bought paid purchase locked unlock lost new phone device restore access', t: 'I bought it, but it is locked', a: 'Purchases are kept on the device you bought on. On a new phone or browser, open the course and tap "Already bought it?", or use "Restore a purchase" below: we email you a link that unlocks it here.' },
    { k: 'gift friend link received', t: 'I was given a gift', a: 'Open the link from the gift email on the phone or computer where you\'d like to practise. It unlocks the course there. The link works for a year.' },
    { k: 'offline download plane retreat signal save', t: 'Using it offline', a: 'Open a course and tap "Download for offline", or open Your practice (the wheel at the top), then Downloads for offline. Talks, readings, pictures and books then work with no signal; videos on YouTube still need a connection.' },
    { k: 'progress lost reset complete marked', t: 'My progress disappeared', a: 'Progress is kept on this device and in this browser. Private browsing, clearing website data or another browser start afresh. Your purchases can be restored by email.' },
    { k: 'install home screen app store icon', t: 'Putting the app on my home screen', a: 'On iPhone: tap Share, then "Add to Home Screen". On Android: the browser menu, then "Install app". It then opens like an app and works offline.' },
    { k: 'refund money back guarantee cancel', t: 'Refunds', a: 'If a course isn\'t right for you, write to us within 14 days of buying for a full refund, as long as you\'ve opened no more than a quarter of its paid lessons (a single class: before you start it). Send a message below.' },
    { k: 'notification reminder bell daily', t: 'Reminders and the bell', a: 'Switch them on in Your practice. On iPhone, notifications need the app added to your home screen first.' },
    { k: 'payment card stripe declined checkout', t: 'Payment did not go through', a: 'Payments are handled by Stripe. Try another card or Apple Pay or Google Pay. If you were charged but the course is locked, use "Restore a purchase" below.' },
  ];
  function helpSheet(c) {
    const words = q => q.toLowerCase().split(/\W+/).filter(w => w.length > 2);
    const s = sheet(`<h2>Help</h2><p class="small">Tell us what is happening, and the help assistant will find the fix. Teaching questions go to Ask Ananda.</p>
      <input id="h-q" class="hq" placeholder="e.g. the talk won't play" aria-label="What is happening?"><div id="h-a"></div>
      <details class="hd"><summary>Check this device</summary><div id="h-diag" class="small"></div></details>
      <p style="display:flex;gap:8px;flex-wrap:wrap;margin:13px 0 0"><button class="chip" id="h-restore">Restore a purchase</button><button class="chip" id="h-refresh">Refresh the app</button><button class="chip" id="h-ask">Ask Ananda a teaching question</button></p>
      <details class="hd"><summary>Still stuck? Send us a message</summary><label class="fl">Your email, so we can reply<input id="h-e" type="email"></label><label class="fl">What happened?<textarea id="h-t" rows="3"></textarea></label><button class="btn" id="h-go">Send to Karen and Dmitry</button></details>`);
    const list = q => { const w = words(q); return (w.length ? HELP.map(h => ({ h, n: w.filter(x => h.k.includes(x) || h.t.toLowerCase().includes(x)).length })).filter(x => x.n).sort((a, b) => b.n - a.n).map(x => x.h) : HELP).slice(0, w.length ? 3 : 10); };
    const draw = () => { const L = list(s.querySelector('#h-q').value); s.querySelector('#h-a').innerHTML = L.length ? L.map(h => `<details class="ha" ${L.length < 3 ? 'open' : ''}><summary>${esc(h.t)}</summary><p>${esc(h.a)}</p></details>`).join('') : '<p class="small">No ready answer for that yet. Send us a message below and we will help.</p>'; };
    s.querySelector('#h-q').oninput = draw; draw();
    const diag = [`Online: ${navigator.onLine ? 'yes' : 'no'}`, `Installed as an app: ${matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'yes' : 'no'}`,
      `Unlocked here: ${Object.keys(access()).join(', ') || 'nothing yet'}`, `Browser: ${navigator.userAgent.slice(0, 140)}`, `Course: ${c ? c.id : '-'}`];
    s.querySelector('#h-diag').innerHTML = diag.map(esc).join('<br>');
    s.querySelector('#h-restore').onclick = () => { s.close(); restore(c || { id: '', title: 'your course' }); };
    s.querySelector('#h-refresh').onclick = async () => { try { for (const k of await caches.keys()) if (!/offline|prefs/.test(k)) await caches.delete(k); const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); } catch (e) {} location.reload(); };
    s.querySelector('#h-ask').onclick = () => { s.close(); show('ask', `../ask-ananda.html${s.querySelector('#h-q').value ? '?q=' + encodeURIComponent(s.querySelector('#h-q').value) : ''}`); };
    s.querySelector('#h-go').onclick = async () => { const t = s.querySelector('#h-t').value.trim(); if (!t) return toast('Tell us what happened first');
      const j = await send('support', { course: c ? c.id : '', email: s.querySelector('#h-e').value.trim(), text: t, topic: s.querySelector('#h-q').value.trim(), diag: diag.join(' | ') });
      s.close(); toast(j ? 'Sent. We will reply as soon as we can.' : 'That did not send. Please email info@sadhama.com.'); };
  }
  const MERCH_INFO = { 'merch-tiger-tee': 'Natural hemp tee', 'merch-guardians-hoodie': 'Charcoal hoodie', 'merch-twin-longsleeve': 'Natural hemp long sleeve', 'merch-wheel-hoodie': 'Indigo hoodie' };
  function preorderSheet(pick) {
    const s = sheet(`<h2>Preorder Sadhama clothing</h2><p class="small">Reserve yours now and pay nothing today. We'll order from our makers once we see how many people would like each design, then email you the price and delivery date to confirm.</p>
      <div class="mpick">${MERCH.map(([f, t]) => `<button class="mp ${f === pick ? 'on' : ''}" data-f="${f}"><img src="${f}.webp" alt=""><b>${t}</b><span>${MERCH_INFO[f]}</span></button>`).join('')}</div>
      <div class="chips2" id="m-size" style="margin:13px 0">${['XS', 'S', 'M', 'L', 'XL', 'XXL'].map(z => `<button class="chip ${z === 'M' ? 'main' : ''}" data-z="${z}">${z}</button>`).join('')}</div>
      <label class="fl">How many<select id="m-q">${[1, 2, 3, 4, 5].map(n => `<option>${n}</option>`).join('')}</select></label>
      <label class="fl">Your name<input id="m-n" value="${esc(store.get('app-name') || '')}"></label><label class="fl">Your email<input id="m-e" type="email" autocomplete="email"></label>
      <label class="fl">Anything else (another size, colour or design you'd love)<input id="m-note"></label><button class="btn" id="m-go">Reserve mine</button><p class="small" id="m-m"></p>`);
    let f = pick || MERCH[0][0], z = 'M';
    s.querySelectorAll('.mp').forEach(b => b.onclick = () => { f = b.dataset.f; s.querySelectorAll('.mp').forEach(x => x.classList.toggle('on', x === b)); });
    s.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { z = b.dataset.z; s.querySelectorAll('[data-z]').forEach(x => x.classList.toggle('main', x === b)); });
    s.querySelector('#m-go').onclick = async () => { const e = s.querySelector('#m-e').value.trim(), m = s.querySelector('#m-m'); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { m.textContent = 'Please add your email, so we can confirm with you.'; return; }
      const name = s.querySelector('#m-n').value.trim(); if (name) store.set('app-name', name);
      const d = { design: MERCH.find(x => x[0] === f)[1], size: z, qty: +s.querySelector('#m-q').value, name, email: e, note: s.querySelector('#m-note').value.trim() };
      const j = await send('preorder', d); if (!j) { m.textContent = 'That did not send. Please try again.'; return; }
      store.set('app-preorders', JSON.stringify([...jget('app-preorders', []), Object.assign({ at: Date.now() }, d)])); s.close(); toast('Reserved. Thank you! We will email you before anything is charged.'); };
  }
  // Karen, and the Ayurveda kitchen: every diet, eating and menu lesson of an Ayurveda course in one place, by dosha
  const KAREN = `<section class="card teacher"><img src="../img/karen-chef-sm.jpg" alt="Karen" loading="lazy"><div><h2>Karen Buckland</h2><p style="margin:0">Karen runs Sadhama with Dmitry and cooks the plant-based Ayurvedic food on every retreat. Guests call her kitchen the heart of the place.</p></div></section>`;
  const DIET = /eating|diet|meal|menu|recipe|food|water as medicine|drinking|herbs/i;
  function menusCard(c) {
    const L = allLessons(c).filter(l => DIET.test(l.title));
    const d = store.get('app-dosha') || 'all', dosh = t => /vata/i.test(t) ? 'vata' : /pitta/i.test(t) ? 'pitta' : /kapha/i.test(t) ? 'kapha' : 'all';
    const has = new Set(L.map(l => dosh(l.title)));
    return `<section class="card menus" id="menus"><h2>Diet and menus for your dosha</h2><p class="small" style="margin:0 0 13px">Karen's kitchen: what to eat and drink for your nature, gathered from this course. Not sure of your dosha? <a href="https://sadhama.com/online-programmes-2/" target="_blank" rel="noopener">Take the two-minute quiz</a>.</p>
      ${has.size > 1 ? `<div class="chips2" style="margin-bottom:8px">${[['all', 'All'], ['vata', 'Vata · air'], ['pitta', 'Pitta · fire'], ['kapha', 'Kapha · earth and water']].filter(([k]) => k === 'all' || has.has(k)).map(([k, l]) => `<button class="chip ${d === k ? 'main' : ''}" data-dosha="${k}">${l}</button>`).join('')}</div>` : ''}
      ${L.map(l => `<button class="lesson" data-l="${l.id}" data-d="${dosh(l.title)}" ${d !== 'all' && dosh(l.title) !== 'all' && dosh(l.title) !== d ? 'hidden' : ''}><span class="n">${ICON.leaf || '•'}</span><span><b>${esc(l.title)}</b><span>${esc(l.kind || 'Lesson')}${l.free ? ' · free' : ''}</span></span></button>`).join('')}<div id="menus-k"></div></section>`;
  }
  // Karen's menus and recipes (from Gurucan's Meal plans), matched to the course's dosha; the recipes open for students of the course
  async function loadMenus(c) {
    const box = $('menus-k'); if (!box) return;
    let r; try { r = await (await fetch(`/api/menus?course=${encodeURIComponent(c.id)}`)).json(); } catch (e) { return; }
    if (!$('menus-k') || !(r.menus || []).length) { if (!allLessons(c).some(l => DIET.test(l.title)) && $('menus')) $('menus').remove(); return; }
    const own = owns(c);
    box.innerHTML = r.menus.map(m => `<div class="mmenu"><div class="mhead">${m.img ? `<img src="${esc(m.img)}" alt="" loading="lazy">` : ''}<div><b>${esc(m.title)}</b>${m.desc ? `<span>${esc(m.desc)}</span>` : ''}</div></div>
      <div class="mrec">${m.recipes.map(x => `<button class="rcp" data-r="${esc(x.id)}">${x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy">` : '<i></i>'}<span>${esc(x.title)}</span>${own ? '' : '<em>🔒</em>'}</button>`).join('')}</div></div>`).join('');
    box.querySelectorAll('[data-r]').forEach(b => b.onclick = async () => {
      if (!owns(c)) return unlockSheet(c, "Karen's recipes come with the full course");
      const key = keyFor(c); let x;
      try { const q = await fetch(`/api/menus?course=${encodeURIComponent(c.id)}&recipe=${encodeURIComponent(b.dataset.r)}`, { headers: key ? { Authorization: 'Bearer ' + key } : {} }); if (!q.ok) throw 0; x = await q.json(); } catch (e) { return toast('The recipe could not load just now.'); }
      sheet(`${x.img ? `<img class="rimg" src="${esc(x.img)}" alt="">` : ''}<h2>${esc(x.title)}</h2>${x.desc ? `<p class="small">${esc(x.desc)}</p>` : ''}<div class="rhtml">${x.html || ''}</div>`);
    });
  }
  function bindMenus() {
    document.querySelectorAll('#menus [data-dosha]').forEach(b => b.onclick = () => { const d = b.dataset.dosha; store.set('app-dosha', d);
      document.querySelectorAll('#menus [data-dosha]').forEach(x => x.classList.toggle('main', x === b));
      document.querySelectorAll('#menus [data-d]').forEach(x => x.hidden = d !== 'all' && x.dataset.d !== 'all' && x.dataset.d !== d); });
  }
  const FAQ = c => [['How long do I have access?', 'For life, on every device. Your progress is kept on each device.'], ['Can I try it first?', allLessons(c).some(l => l.free) ? `Yes: ${allLessons(c).filter(l => l.free).length} lessons are free. Start them now, no sign-up.` : 'This course has no free lessons, but you can read everything inside on this page before you decide.'],
    ['Can I use it offline?', 'Yes. Tap "Download for offline" on the course page and the talks, readings and pictures stay on your phone, for retreats, flights and places with no signal.'],
    ['What if it isn\'t right for me?', refundText(c)], ['Can I give it to someone?', 'Yes: tap "Give as a gift". Your friend receives their own link.'],
    ['I bought it on our old course site.', 'Use "Help" and send us a message with the email you used: we will unlock it here for you.']];
  // a locked lesson or the end of the free preview: a gentle, clear way to continue, not a dead end
  function unlockSheet(c, note) {
    // the full landing, right where people decide: the photos, everything inside, the teacher, what guests say, then one clear button
    const L = allLessons(c), p = prog()[c.id] || {}, total = L.reduce((a, l) => a + minsOf(l), 0), nFree = L.filter(l => l.free).length;
    step(c, 'invite');
    const pics = PHOTOS[TOPIC(c)].filter(x => !photoOf(c).includes(x)).slice(0, 3);
    const stage = st => { const ls = st.lessons, shown = ls.slice(0, 8);
      return `<details class="ist" ${st === c.stages[0] || c.stages.length < 3 ? 'open' : ''}><summary><b>${esc(st.title || 'Lessons')}</b><span>${ls.length} lesson${ls.length === 1 ? '' : 's'}</span></summary><ol>${shown.map(l => `<li class="${p[l.id] ? 'done' : l.free ? 'free' : 'lock'}"><span>${p[l.id] ? '✓' : l.free ? '' : '🔒'}</span>${esc(l.title)}${l.dur ? ` <em>${esc(l.dur)}</em>` : ''}</li>`).join('')}${ls.length > shown.length ? `<li class="more">and ${ls.length - shown.length} more</li>` : ''}</ol></details>`; };
    const s = sheet(`<div class="ihero" style="${coverCss(c).replace('-sm.jpg', '.jpg')}"><span>${esc(c.title)}</span></div>
      <h2>${esc(note || 'Continue the course')}</h2><p>${esc((freeDone(c) && c.invite && c.invite.p) || c.pitch || c.sub || 'One payment, lifetime access, on every device.')}</p>
      <div class="istats"><span><b>${L.length}</b> lessons</span>${total ? `<span><b>${fmtMins(total)}</b> of teaching</span>` : ''}${nFree ? `<span><b>${nFree}</b> free to try</span>` : ''}<span><b>for life</b> on every device</span><span><b>offline</b> talks and readings</span></div>
      ${kindCount(c).length ? `<p class="small" style="margin:0 0 13px">Inside: ${kindCount(c).join(' · ')}.</p>` : ''}
      <p style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="u-buy">Unlock the whole course · ${esc(c.price)}</button><button class="chip" id="u-gift">Give as a gift</button></p>${giftLine(c)}
      <div class="ipics">${pics.map(x => `<img src="../img/${x}-sm.jpg" alt="" loading="lazy">`).join('')}</div><p class="small" style="margin:5px 0 21px">Recorded with our retreat guests at Hardwick.</p>
      <h3 class="ih">What's inside</h3>${c.stages.map(stage).join('')}
      <div class="iteach"><img src="../img/${TOPIC(c) === 'ayurveda' ? 'karen-chef' : 'dmitry-portrait'}-sm.jpg" alt="" loading="lazy"><p><b>${TOPIC(c) === 'ayurveda' ? 'Karen and Dmitry' : 'Dmitry Glazkov'}</b>${TOPIC(c) === 'ayurveda' ? 'Karen cooks the plant-based Ayurvedic food at our retreats; Dmitry teaches yoga, Ayurveda and Insight Vipassana.' : 'teaches Insight Vipassana in the tradition of the monasteries of Burma and Thailand, with Karen, at Hardwick and abroad.'}</p></div>
      <p class="pline" style="margin:21px 0 5px">${PROOF.line}</p>${PROOF.quotes.slice(0, 2).map(([t, n]) => `<blockquote class="iq">“${esc(t)}” <span>${esc(n)}</span></blockquote>`).join('')}
      <div class="ibuy"><button class="btn" id="u-buy2">Unlock for ${esc(c.price)}</button><span class="small">${esc(refundText(c))}</span></div>`);
    s.querySelector('#u-buy').onclick = s.querySelector('#u-buy2').onclick = () => buy(c); s.querySelector('#u-gift').onclick = () => { s.close(); giftSheet(c); };
  }
  // the end of the free lessons: the course's own invitation (functions/_lib/free_plan.json), then, for those who would like it, a week of practice by email
  const freeDone = c => { const f = c.price && !owns(c) && !c.draft ? allLessons(c).filter(l => l.free) : [], p = prog()[c.id] || {}; return f.length > 0 && f.every(l => p[l.id]); };
  const inviteCard = c => { const v = c.invite || { h: "You've reached the end of the free lessons", p: c.pitch || 'One payment, lifetime access, on every device.' };
    return `<section class="card unlock"><h2>${esc(v.h)}</h2><p style="margin:0 0 13px">${esc(v.p)}</p><p style="display:flex;gap:8px;flex-wrap:wrap;margin:0"><button class="btn" id="l-buy">Continue the course · ${esc(c.price)}</button><button class="chip" id="l-in">See everything inside</button><button class="chip" id="l-gift">Give as a gift</button></p>${giftLine(c)}<p class="small" style="margin:13px 0 0">One payment, yours for life. ${esc(refundText(c))}</p></section>`; };
  const lettersCard = c => !c.letters || jget('app-letters', {})[c.id] ? '' : `<section class="card nplan"><h2>A week of practice, by email</h2><p>Not ready to decide? Practise first. We can send you a simple plan for seven days, using the lessons you already have.</p>
      <form id="fl-f" novalidate><label class="sr" for="fl-e">Your email</label><input id="fl-e" type="email" autocomplete="email" placeholder="Your email" required><button class="btn">Send me the plan</button></form>
      <p class="small" id="fl-m" role="status">Three letters over seven days: the plan, a story, and what students say, with a word about the course. Stop them with one tap.</p></section>`;
  function bindInvite(c) {
    if ($('l-buy')) $('l-buy').onclick = () => buy(c); if ($('l-gift')) $('l-gift').onclick = () => giftSheet(c); if ($('l-in')) { step(c, 'invite'); $('l-in').onclick = () => unlockSheet(c, 'The whole course'); }
    if ($('fl-f')) bindLetters($('fl-f'), $('fl-m'), { source: 'free', course: c.id }, () => { const a = jget('app-letters', {}); a[c.id] = 1; store.set('app-letters', JSON.stringify(a)); });
  }
  function bindLetters(f, m, data, then) {
    f.onsubmit = async e => { e.preventDefault(); const em = f.querySelector('input').value.trim(), b = f.querySelector('button');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { m.textContent = 'Please check the email address.'; return; }
      b.disabled = true; m.textContent = 'Sending…';
      const r = await fetch('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ email: em }, data)) }).catch(() => null), j = r && r.ok ? await r.json().catch(() => null) : null;
      if (!j) { b.disabled = false; m.textContent = 'Sorry, that did not go through. Please try again in a little while.'; return; }
      f.hidden = true; if (then) then(); m.textContent = j.already ? 'Your letters are already on their way.' : j.sent ? 'Thank you. The plan is on its way to your inbox.' : 'Thank you. The plan will reach you by email soon.'; };
  }
  // after the first full practice, once per course: a light invitation at the top of the next lesson (never before they have practised)
  const midNudge = (c, L) => { const fr = L.filter(l => l.free), p = prog()[c.id] || {}, done = fr.filter(l => p[l.id]).length;
    if (owns(c) || fr.length < 2 || (c.practice ? !p[c.practice] : done < Math.ceil(fr.length / 2)) || done >= fr.length || store.get('app-mid-' + c.id)) return '';
    store.set('app-mid-' + c.id, '1');
    return `<section class="card midsell"><p class="small" style="margin:0 0 5px">${done} of ${fr.length} free lessons done</p><h2>Enjoying it? The whole course is waiting</h2><p style="margin:0 0 13px">${L.length - fr.length} more lessons are waiting${kindCount(c).length ? ' (in the whole course: ' + kindCount(c).join(' · ') + ')' : ''}. One payment, yours for life.</p><p style="display:flex;gap:8px;flex-wrap:wrap;margin:0"><button class="btn" id="mid-in">See everything inside</button><button class="chip" id="mid-x">Later</button></p></section>`; };
  // ---------- offline: keep a course's talks, readings and pictures (and, if chosen, its videos) on this device ----------
  // lessons are kept as JSON under /offline/lesson?…; media under its /api/media address without the unlock key, where the service worker finds it
  const OFFC = 'sadhama-offline', OFFJOBS = {};
  const offUrl = u => { const x = new URL(u, location.origin); x.searchParams.delete('key'); return x.pathname + x.search; };
  const offKey = (cid, lid) => `/offline/lesson?course=${encodeURIComponent(cid)}&lesson=${encodeURIComponent(lid)}`;
  const offAll = () => jget('app-offline', {}), offGet = cid => offAll()[cid];
  const offSet = (cid, v) => { const a = offAll(); if (v) a[cid] = v; else delete a[cid]; store.set('app-offline', JSON.stringify(a)); };
  const offHas = (cid, lid) => { const o = offGet(cid); return !!(o && (o.lessons || []).includes(lid)); };
  const fmtMB = b => b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB';
  const fromServer = (c, l) => !!(c.price || c.kind === 'class' || !(l.text || l.audio || l.video || l.blocks));
  const STREAMED = ['video', 'hls', 'embed'];      // YouTube, streamed and embedded videos always need a connection
  async function offLesson(cid, lid) { try { const r = await (await caches.open(OFFC)).match(offKey(cid, lid)); return r ? await r.json() : null; } catch (e) { return null; } }
  function lessonFiles(l, body, video) {
    const out = new Set(); let streamed = 0;
    (l.audio || []).forEach(a => a.src && out.add(new URL(a.src, location.href).pathname));
    for (const b of (body && body.blocks) || []) {
      if (STREAMED.includes(b.t) || (b.t === 'mp4' && !video)) { streamed++; continue; }
      if (b.t === 'link') continue;
      [b.src, b.imgSrc].forEach(s => s && /^\/api\/media\?/.test(s) && out.add(s));
      (b.html || '').replace(/\/api\/media\?[^"'\s<>)]+/g, m => out.add(m.replace(/&amp;/g, '&')));
    }
    if (body && body.read && body.read.src) out.add(/^\/api\/media\?/.test(body.read.src) ? body.read.src : new URL(body.read.src, location.href).pathname);   // the text read aloud
    if (body && body.video && !body.blocks) streamed++;
    return { files: [...out], streamed };
  }
  async function saveOffline(c, video) {
    if (OFFJOBS[c.id] || c.demo) return;
    const own = owns(c), key = keyFor(c), L = allLessons(c).filter(l => own || l.free), job = OFFJOBS[c.id] = { done: 0, total: L.length, bytes: 0, stop: false };
    const prev = offGet(c.id) || { lessons: [], files: [], bytes: 0 }, rec = { title: c.title, t: Date.now(), video: !!video, lessons: [], files: [], bytes: 0, streamed: 0 };
    const akey = key ? '&key=' + encodeURIComponent(key) : '', cache = await caches.open(OFFC);
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}   // ask the phone not to clear it when space is short
    offProgress(c); let why = '';
    const grab = async f => { const k = offUrl(f); if (rec.files.includes(k)) return; rec.files.push(k);
      const hit = await cache.match(k); if (hit) { rec.bytes += +hit.headers.get('content-length') || (await hit.blob()).size; return; }
      const r = await fetch(/^\/api\/media\?/.test(f) ? f + akey : f); if (!r.ok) return;   // a missing file is skipped, not fatal
      let n = +r.headers.get('content-length') || 0; await cache.put(k, r);
      if (!n) try { n = (await (await cache.match(k)).blob()).size; } catch (e) {}
      rec.bytes += n; job.bytes += n; };
    try {
      if (c.coverFile) await grab(`/api/media?course=${c.id}&file=${c.coverFile}`);
      for (const l of L) {
        if (job.stop) { why = 'stopped'; break; }
        let body = l;
        if (fromServer(c, l)) { const r = await fetch(`/api/lesson?course=${c.id}&lesson=${l.id}`, { headers: key ? { Authorization: 'Bearer ' + key } : {} });
          if (!r.ok) { job.done++; continue; } body = await r.json();
          await cache.put(offKey(c.id, l.id), new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })); }
        const need = lessonFiles(l, body, rec.video); rec.streamed += need.streamed;
        for (const f of need.files) { if (job.stop) break; await grab(f); }
        if (job.stop) { why = 'stopped'; break; }
        rec.lessons.push(l.id); job.done++; offSet(c.id, Object.assign({}, prev, { lessons: [...new Set([...prev.lessons, ...rec.lessons])] })); offProgress(c);
      }
    } catch (e) { why = e && e.name === 'QuotaExceededError' ? 'full' : 'net'; }
    if (why) {   // keep what was saved so far; the next tap carries on from there
      offSet(c.id, Object.assign({}, rec, { lessons: [...new Set([...prev.lessons, ...rec.lessons])], files: [...new Set([...prev.files, ...rec.files])], bytes: Math.max(prev.bytes || 0, rec.bytes), video: prev.video || rec.video }));
      toast(why === 'full' ? 'This phone is out of space. Free some room, or save without videos.' : why === 'net' ? 'The download paused: no connection. Tap "Save the rest" to carry on.' : 'Download stopped. What was saved stays on this phone.');
    } else {
      const keep = new Set(Object.entries(offAll()).filter(([k]) => k !== c.id).flatMap(([, v]) => v.files || []).concat(rec.files));
      await Promise.all((prev.files || []).filter(f => !keep.has(f)).map(f => cache.delete(f)));   // e.g. videos, when saved again without them
      offSet(c.id, rec);
      toast(`Saved on this phone: ${c.title}${rec.bytes ? ' (' + fmtMB(rec.bytes) + ')' : ''}`);
    }
    delete OFFJOBS[c.id]; offProgress(c);
  }
  async function removeOffline(cid) {
    const o = offGet(cid); if (!o) return; const cache = await caches.open(OFFC);
    const keep = new Set(Object.entries(offAll()).filter(([k]) => k !== cid).flatMap(([, v]) => v.files || []));
    await Promise.all([...(o.files || []).filter(f => !keep.has(f)).map(f => cache.delete(f)), ...(o.lessons || []).map(l => cache.delete(offKey(cid, l)))]);
    offSet(cid, null); toast('Removed from this phone');
  }
  // the card on a course (or class) page
  function offCard(c) {
    if (c.demo || c.draft && !drafts) return '';
    const own = owns(c), L = allLessons(c), can = L.filter(l => own || l.free); if (!can.length) return '';
    const o = offGet(c.id), job = OFFJOBS[c.id], n = o ? can.filter(l => o.lessons.includes(l.id)).length : 0, all = n >= can.length, cls = c.kind === 'class';
    const vids = cls || /video/i.test(L.map(l => l.kind || '').join(' ')), what = cls ? 'this class' : own ? 'the whole course' : `the ${can.length} free lesson${can.length === 1 ? '' : 's'}`;
    let body;
    if (job) body = `<p class="small" style="margin:0 0 8px">Saving ${cls ? 'the class' : `lesson ${Math.min(job.done + 1, job.total)} of ${job.total}`}${job.bytes ? ' · ' + fmtMB(job.bytes) : ''}…</p><div class="bar"><i style="width:${Math.round(job.done * 100 / job.total)}%"></i></div><p style="margin:13px 0 0"><button class="chip" data-off="stop">Stop</button></p>`;
    else if (o && n) body = `<p style="margin:0 0 5px"><b>✓ ${all ? (cls ? 'Saved on this phone' : `${n} lesson${n === 1 ? '' : 's'} saved on this phone`) : `${n} of ${can.length} lessons saved`}</b>${o.bytes ? ' · ' + fmtMB(o.bytes) : ''}${o.video ? ' · with videos' : ''}</p>
      ${o.streamed ? `<p class="small" style="margin:0 0 8px">${cls ? 'This class streams from the web, so it still needs a connection.' : `${o.streamed} video${o.streamed === 1 ? '' : 's'} ${o.video ? (o.streamed === 1 ? 'streams from the web and needs' : 'stream from the web and need') : (o.streamed === 1 ? 'is not saved and needs' : 'are not saved and need')} a connection.`}</p>` : ''}
      <p style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 0">${all ? `<button class="chip" data-off="save">Check for updates</button>` : `<button class="chip main" data-off="save">Save the rest</button>`}${vids && !o.video && !cls ? '<button class="chip" data-off="vid">Add the videos too</button>' : ''}<button class="chip" data-off="del">Remove</button></p>
      ${!own ? `<p class="small" style="margin:13px 0 0">Once the course is yours, all ${L.length} lessons can come with you.</p>` : ''}`;
    else body = `<p class="small" style="margin:0 0 13px">Save ${what} on this phone, to listen and read on retreat, on a plane, or anywhere without signal.${vids && !cls ? ' Videos on YouTube still need a connection.' : ''}</p>
      ${vids && !cls ? '<label class="sw" style="margin:0 0 13px"><input type="checkbox" id="off-vid"><span>Include the videos too (large files, best on Wi‑Fi)</span></label>' : ''}
      <button class="btn" data-off="save">⤓ Download for offline</button>${!own ? `<p class="small" style="margin:13px 0 0">Once the course is yours, all ${L.length} lessons can come with you.</p>` : ''}`;
    return `<section class="card offc" id="offc" data-c="${esc(c.id)}"><h2>Use it offline</h2>${body}</section>`;
  }
  function bindOff(c) {
    const box = $('offc'); if (!box) return;
    box.querySelectorAll('[data-off]').forEach(b => b.onclick = async () => { const a = b.dataset.off, o = offGet(c.id);
      if (a === 'stop') { if (OFFJOBS[c.id]) OFFJOBS[c.id].stop = true; b.disabled = true; return; }
      if (a === 'del') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to remove'; return; } await removeOffline(c.id); return offProgress(c); }
      saveOffline(c, a === 'vid' || c.kind === 'class' || (o ? o.video : !!($('off-vid') || {}).checked)); });
  }
  function offProgress(c) {
    const box = $('offc'); if (box && box.dataset.c === c.id) { box.outerHTML = offCard(c) || ''; bindOff(c); }
    if ($('dls') && !offProgress.t) offProgress.t = setTimeout(() => { offProgress.t = 0; renderDownloads(); }, 400);
  }
  // ---------- listening to a lesson's text (the same idea as the article and library players) ----------
  // Each text has one recording in George's voice with the start of every paragraph (tools/build_course_audio.py), sent with the lesson as `read`.
  // One <audio> for all of them, outside the page, so it keeps playing while you move around the app or put the phone away.
  // After the text it goes on to the lesson's own talk or meditation, on the same <audio> (a locked phone would not let a second one start), then to the next lesson.
  const LEAF = 'p,h1,h2,h3,h4,h5,h6,li';
  const readBlocks = root => [...root.querySelectorAll('.ltext, [data-read]')].flatMap(function pick(el) {   // the same choice as blocks_of() in tools/build_course_audio.py
    return el.matches(LEAF) || !el.querySelector(LEAF) ? (el.textContent.trim() ? [el] : []) : [...el.children].flatMap(pick); });
  const VIDEO = ['video', 'mp4', 'hls', 'embed'];
  const lessonTrack = (c, l, b) => { const bl = b.blocks || [], talks = (b.blocks ? bl.filter(x => x.t === 'audio') : b.audio || []).filter(x => x.src);
    return { c, l, k: 0, parts: [Object.assign({ pos: `app-pos-${c.id}-${l.id}-read` }, b.read), ...talks.map(x => ({ src: x.src, dur: 0, start: [], name: x.label && x.label !== 'Listen' ? x.label : 'the talk', pos: `app-pos-${c.id}-${l.id}-${new URL(x.src, location.href).href.split('/').pop()}` }))],   // the same place as the player on the page
      video: !!b.video || bl.some(x => VIDEO.includes(x.t)), quiz: bl.some(x => x.t === 'quiz') }; };
  const READ = (() => {
    const a = new Audio(); a.preload = 'none'; try { a.preservesPitch = true; } catch (e) {}
    let T = null, els = [], page = null, cur = -1, follow = true, autoAt = 0, wanted = null, checkId = 0, savedAt = 0, ahead = null, sleepT = null, sleepI = 0, others = [];
    const box = document.createElement('section'); box.className = 'rdm'; box.hidden = true; box.setAttribute('aria-label', 'Now listening');
    box.innerHTML = `<div class="rdm-bar" role="slider" tabindex="0" aria-label="Position in the text" aria-valuemin="0" aria-valuemax="100"><i></i></div>
      <div class="rdm-row"><button class="rdm-t" data-a="open" aria-label="Go to this lesson"><b></b><span></span></button><button class="rdm-c" data-a="next" aria-label="Carry on with the next lesson by itself">Autoplay</button><button class="rdm-c" data-a="speed" aria-label="Reading speed"></button><button class="rdm-c" data-a="sleep" aria-label="Sleep timer">☾</button></div>
      <div class="rdm-btns"><button data-a="prev" aria-label="Back one paragraph">↺</button><button data-a="back" aria-label="Back 15 seconds">−15</button><button class="main" data-a="play" aria-label="Play">▶</button><button data-a="fwd" aria-label="Forward 15 seconds">+15</button><button data-a="para" aria-label="Forward one paragraph">↻</button><button data-a="stop" aria-label="Close the player">✕</button></div>`;
    const backTo = document.createElement('button'); backTo.className = 'rdm-back'; backTo.hidden = true; backTo.textContent = "↓ Back to where I'm listening";
    document.body.append(box, backTo);
    const q = s => box.querySelector(s), fmt = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    const P = () => T.parts[T.k], len = () => P().dur || a.duration || 0, rate = () => +store.get('app-speed') || 1, auto = () => store.get('app-read-next') !== '0';
    const same = (t, cid, lid) => !!t && t.c.id === cid && t.l.id === lid, here = () => !!page && document.body.contains(page.btn) && same(T, page.c.id, page.l.id);
    const now = () => wanted != null ? wanted : a.currentTime;
    const at = t => { let k = -1; P().start.forEach((s, i) => { if (s <= t + 0.05) k = i; }); return k; };
    const say = s => { q('.rdm-t span').textContent = s || `${fmt(now())} / ${fmt(len())} · ${P().name || 'read by George'}`; };
    const label = () => { if (!page || !document.body.contains(page.btn)) return; const on = here() && !box.hidden && !a.paused, p = +store.get(page.parts[0].pos) || 0;
      page.btn.textContent = on ? '❚❚ Pause' : (here() && !box.hidden) || p > 5 ? '▶ Carry on listening' : `▶ Listen to the text · ${Math.max(1, Math.round(page.parts[0].dur / 60))} min`; };
    function ui() {
      const on = !a.paused; q('[data-a=play]').textContent = on ? '❚❚' : '▶'; q('[data-a=play]').setAttribute('aria-label', on ? 'Pause' : 'Play');
      q('[data-a=speed]').textContent = rate() + '×'; q('[data-a=next]').setAttribute('aria-pressed', String(auto()));
      document.body.classList.toggle('has-read', !box.hidden); label();
      try { navigator.mediaSession.playbackState = box.hidden ? 'none' : on ? 'playing' : 'paused'; } catch (e) {}
    }
    function mark(i, move) {
      if (i === cur) return; cur = i; document.querySelectorAll('.lv .reading').forEach(x => x.classList.remove('reading'));
      const el = here() && els[i]; if (!el) return; el.classList.add('reading');
      if (move && !document.hidden) { if (follow) { autoAt = Date.now(); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } else backTo.hidden = false; }
    }
    const tick = () => { const p = Math.min(100, now() / (len() || 1) * 100); q('.rdm-bar i').style.width = p + '%'; q('.rdm-bar').setAttribute('aria-valuenow', Math.round(p)); q('.rdm-bar').setAttribute('aria-valuetext', `${fmt(now())} of ${fmt(len())}`); say(); };
    const HANDLERS = { play: () => play(), pause: () => a.pause(), stop: () => stop(), seekbackward: () => seek(now() - 15), seekforward: () => seek(now() + 15), previoustrack: () => para(-1), nexttrack: () => para(1), seekto: d => seek(d.seekTime) };
    const lock = on => { if ('mediaSession' in navigator) for (const [k, f] of Object.entries(HANDLERS)) try { navigator.mediaSession.setActionHandler(k, on ? f : null); } catch (e) {} };   // lock screen and headphones
    function seek(t) {
      t = Math.max(0, Math.min(t, (len() || 1e9) - 0.2)); if (a.readyState >= 1) { try { a.currentTime = t; } catch (e) { wanted = t; } } else wanted = t;
      mark(at(t), true); tick(); landed(t, 0);
    }
    function landed(t, n) { const my = ++checkId; setTimeout(() => {      // some phones quietly ignore a jump and start from 0:00: load again, starting there
      if (my !== checkId || a.paused || a.readyState < 1) return; const c = a.currentTime; if (c >= t - 1 && c <= t + 9) return;
      if (n < 2) { wanted = t; a.src = a.src.split('#')[0] + '#t=' + t.toFixed(2); a.play().catch(() => {}); landed(t, n + 1); } }, 1500); }
    function load(t, k) {      // t = lessonTrack(), k = which part: 0 the text, then the lesson's own audio
      keep(); T = t; t.k = k || 0; mark(-1); cur = -1; wanted = null; checkId++; ahead = null; follow = true; backTo.hidden = true;
      const key = keyFor(t.c), p = P(); a.src = p.src + (key && /^\/api\/media\?/.test(p.src) ? '&key=' + encodeURIComponent(key) : ''); a.playbackRate = a.defaultPlaybackRate = rate();
      const s = +store.get(p.pos) || 0; if (s > 5 && (!p.dur || s < p.dur - 5)) wanted = s - 2;
      q('.rdm-t b').textContent = t.l.title; box.hidden = false; box.classList.toggle('talk', !p.start.length);
    }
    function play() {
      if (!T) return; others.forEach(o => o.pause());
      document.querySelectorAll('iframe').forEach(f => { try { f.contentDocument.querySelectorAll('audio, video').forEach(m => m.pause()); } catch (e) {} });
      lock(true); try { navigator.mediaSession.metadata = new MediaMetadata({ title: T.l.title, artist: P().name ? 'Dmitry Glazkov · Sadhama' : 'Sadhama · read by George', album: T.c.title, artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] }); } catch (e) {}
      a.play().catch(e => { if (e && e.name === 'NotAllowedError') say('Tap ▶ to listen'); }); ui();
    }
    const keep = () => { if (T && !a.ended && now() > 0) store.set(P().pos, String(now())); };
    function stop() { keep(); a.pause(); box.hidden = true; backTo.hidden = true; mark(-1); lock(false); sleep(0); ui(); }
    function para(d) { const i = at(now()), s = P().start; if (!s.length) return seek(now() + d * 60); const back = d < 0 && i >= 0 && now() - s[i] > 2.5; seek(s[Math.max(0, Math.min(s.length - 1, back ? i : i + d))]); if (a.paused) play(); }
    const SLEEP = [0, 10, 20, 30, -1];      // minutes; -1 = the end of this lesson
    function sleep(i) { sleepI = i; clearTimeout(sleepT); a.volume = 1; const m = SLEEP[i], b = q('[data-a=sleep]'); b.textContent = !m ? '☾' : m < 0 ? '☾ end' : `☾ ${m}`; b.setAttribute('aria-pressed', String(!!m));
      if (m > 0) sleepT = setTimeout(() => { let n = 0; const f = setInterval(() => { a.volume = Math.max(0, 1 - ++n / 20); if (n >= 20) { clearInterval(f); a.pause(); sleep(0); } }, 300); }, m * 60000); }
    // the next lesson's text is fetched just before this one ends, so the voice carries on even when the phone is locked
    function getNext() {
      if (ahead) return ahead.p; const L = allLessons(T.c), n = L[L.findIndex(x => x.id === T.l.id) + 1], c = T.c, h = { t: null };
      ahead = h; h.p = !n || !(owns(c) || n.free) ? Promise.resolve(null) : lessonBody(c, n).then(b => h.t = b.read ? lessonTrack(c, n, b) : null, () => null); return h.p;
    }
    async function ended() {
      const t = T, was = here(), end = SLEEP[sleepI] === -1; store.set(P().pos, '0');
      if (t.k < t.parts.length - 1) { load(t, t.k + 1); play(); return; }      // from the text straight into this lesson's own talk or meditation
      const only = !t.video && !t.quiz, watch = t.video && was && !document.hidden; if (only) setDone(t.c, t.l.id, true);
      if (end) sleep(0);
      if (watch) { ui(); say('Now the video of this lesson'); const v = document.querySelector('.lv .vid'); if (v) v.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }      // someone is looking: the video comes next, not the next lesson
      if (auto() && !end) { const n = (ahead && ahead.t) || await getNext(); if (T !== t || !a.ended) return;
        if (n) { load(n); wanted = null; play(); if (was) openLesson(n.c.id, n.l.id); return; } }
      ui(); say('The end. Sādhu!'); if (was && only) { const d = $('done'); if (d) { d.textContent = '✓ Completed'; d.classList.add('ghost'); } if (auto() && !end && page.upNext) page.upNext(); }
    }
    a.addEventListener('loadedmetadata', () => { a.playbackRate = rate(); if (wanted != null) { const w = wanted; try { a.currentTime = w; } catch (e) {} wanted = null; landed(w, 0); } });
    a.addEventListener('timeupdate', () => { if (!T || box.hidden) return; mark(at(now()), true); tick(); if (Date.now() - savedAt > 3000) { savedAt = Date.now(); keep(); } if (auto() && SLEEP[sleepI] !== -1 && T.k === T.parts.length - 1 && len() && len() - now() < 20) getNext(); });
    a.addEventListener('play', ui); a.addEventListener('pause', () => { keep(); ui(); }); a.addEventListener('waiting', () => say('Loading…')); a.addEventListener('ended', ended);
    a.addEventListener('error', () => { if (T && !box.hidden) { say(navigator.onLine === false ? 'You are offline, and this one is not saved' : 'The recording could not load. Please try again.'); ui(); } });
    addEventListener('pagehide', keep);
    box.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || !T) return; const x = b.dataset.a;
      if (x === 'play') a.paused ? play() : a.pause(); if (x === 'stop') stop(); if (x === 'back') seek(now() - 15); if (x === 'fwd') seek(now() + 15); if (x === 'prev') para(-1); if (x === 'para') para(1);
      if (x === 'open') { follow = true; backTo.hidden = true; if (here() && !$('v-courses').hidden) { const i = cur; cur = -2; mark(i, true); } else openLesson(T.c.id, T.l.id); }
      if (x === 'speed') { const S = [1, 1.25, 1.5, 0.75], s = S[(S.indexOf(rate()) + 1) % S.length]; store.set('app-speed', s); a.playbackRate = a.defaultPlaybackRate = s; ui(); }
      if (x === 'next') { store.set('app-read-next', auto() ? '0' : '1'); ui(); toast(auto() ? 'The next lesson will follow by itself' : 'Will stop at the end of each lesson'); }
      if (x === 'sleep') { sleep((sleepI + 1) % SLEEP.length); const m = SLEEP[sleepI]; toast(!m ? 'Sleep timer off' : m < 0 ? 'Will stop at the end of this lesson' : `Will fade out in ${m} minutes`); } });
    const bar = q('.rdm-bar'); bar.addEventListener('click', e => { const r = bar.getBoundingClientRect(); seek((e.clientX - r.left) / r.width * len()); });
    bar.addEventListener('keydown', e => { const d = { ArrowLeft: -15, ArrowRight: 15 }[e.key]; if (d) { e.preventDefault(); seek(now() + d); } });
    backTo.onclick = () => { follow = true; backTo.hidden = true; const i = cur; cur = -2; mark(i, true); };
    const moved = () => { if (here() && !a.paused && Date.now() - autoAt > 900) follow = false; };
    $('v-courses').addEventListener('wheel', moved, { passive: true }); $('v-courses').addEventListener('touchmove', moved, { passive: true });
    return {
      yield() { if (T && !box.hidden) { a.pause(); lock(false); } },      // another player has started: step back, and give it the lock screen
      leave() { backTo.hidden = true; },
      // called each time a lesson is drawn
      attach(root, p, players) {
        others = players; page = p.btn && p.parts[0].src ? p : null; els = []; cur = -1; if (!page) return;
        const b = readBlocks(root); els = b.length === p.parts[0].start.length ? b : []; root.classList.toggle('canread', !!els.length);
        p.btn.onclick = () => { if (here() && !box.hidden) a.paused ? play() : a.pause(); else { load(p); play(); } };
        els.forEach((x, i) => x.addEventListener('click', e => { if (!here() || box.hidden || e.target.closest('a, button') || String(getSelection()).trim()) return; if (T.k) load(T); follow = true; backTo.hidden = true; cur = -1; seek(p.parts[0].start[i]); if (a.paused) play(); }));
        if (here() && !box.hidden) mark(at(now()), true); label();
      } };
  })();
  // ---------- a lesson ----------
  const REFLECT = l => /yoga|asana|class/i.test(`${l.title} ${l.kind}`) ? 'How does your body feel now? Where is there more ease?'
    : /mett|loving|kind/i.test(l.title) ? 'Who came to mind? What did kindness feel like today?'
    : /meditat|guided|sit/i.test(l.title) ? 'What did you notice in this sit? The breath, the body, the mind?'
    : /talk|q&a|dhamma/i.test(l.title) ? 'What one sentence from this talk will you take into your day?' : 'What will you take with you from this lesson?';
  // paid lessons, classes and imported courses come from the server (the paid ones only with a valid unlock key), or from this phone when saved for offline
  async function lessonBody(c, l) {
    if (!fromServer(c, l)) return l;
    const cid = c.id, lid = l.id, key = keyFor(c), saved = navigator.onLine === false && offHas(cid, lid) ? await offLesson(cid, lid) : null;
    if (saved) return Object.assign({}, l, saved);
    try { const r = await fetch(`/api/lesson?course=${cid}&lesson=${lid}`, { headers: key ? { Authorization: 'Bearer ' + key } : {} }); if (!r.ok) throw 0; const j = await r.json();
      if (offHas(cid, lid)) caches.open(OFFC).then(ca => ca.put(offKey(cid, lid), new Response(JSON.stringify(j), { headers: { 'Content-Type': 'application/json' } }))).catch(() => {});
      return Object.assign({}, l, j); }
    catch (e) { const s2 = await offLesson(cid, lid); return Object.assign({}, l, s2 || { text: navigator.onLine === false
      ? 'You are offline, and this lesson is not saved on this phone yet. When you are back online, open the course and tap "Download for offline" to keep it with you.'
      : 'This lesson could not load just now. Please check your connection and try again.' }); }
  }
  function setDone(c, lid, on) {
    const p = prog(), L = allLessons(c); p[c.id] = p[c.id] || {}; const was = p[c.id][lid]; p[c.id][lid] = on; store.set('app-progress', JSON.stringify(p));
    if (on && !was) { if (lid === c.practice) step(c, 'practice'); if (freeDone(c)) step(c, 'end'); logLesson(c.id, lid); track('progress', { course: c.id, lesson: lid, done: L.filter(x => (prog()[c.id] || {})[x.id]).length, total: L.length }, c); if (pct(c) === 100 && L.length > 1) { toast('Sādhu! You have completed the whole course.'); setTimeout(() => certificate(c), 600); } else toast('Sādhu! Lesson complete.'); }
  }
  async function openLesson(cid, lid) {
    show('courses', 'lesson'); const my = ++VSEQ;
    const c = await findCourse(cid); if (my !== VSEQ || !c) return;
    const L = allLessons(c), i = L.findIndex(l => l.id === lid), l = L[i]; if (!l) return openCourse(cid);
    const own = owns(c), key = keyFor(c);
    if (!own && !l.free) { if (c.kind === 'class') { toast('This class opens once it is yours.'); return openCourse(cid); } await openCourse(cid); return unlockSheet(c, 'This lesson is part of the full course'); }
    let body = await lessonBody(c, l); const dstory = !c.price && i === L.length - 1 ? await danaStories() : null; if (my !== VSEQ) return;
    const offline = navigator.onLine === false, needNet = `<p class="small card" style="text-align:center">This video needs an internet connection. The talks and readings saved on this phone play offline.</p>`;
    store.set('app-lastlesson', JSON.stringify({ course: cid, lesson: lid, title: l.title, courseTitle: c.title }));
    const el = $('v-courses'), done = (prog()[cid] || {})[lid];
    const aud = a => `${a.label ? `<p class="small" style="margin:13px 0 0"><b>${esc(a.label)}</b>${a.dur ? ' · ' + a.dur : ''}</p>` : ''}<audio controls preload="none" src="${esc(a.src)}" data-title="${esc(l.title)}"></audio>`;
    const vid = b => `<iframe class="vid" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.yt)}?rel=0&modestbranding=1&playsinline=1" title="${esc(l.title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    const head = b => (b.title ? `<h3 class="bt">${esc(b.title)}</h3>` : '') + (b.desc ? `<p class="small">${esc(b.desc)}</p>` : '');
    const quiz = (b, n) => `<div class="quiz card" data-quiz="${n}"><p><b>${esc(b.q)}</b></p>${b.imgSrc ? `<img src="${esc(b.imgSrc)}" alt="">` : ''}${b.answers.map((a, i) => `<button class="qa" data-ok="${a.ok ? 1 : 0}">${esc(a.v)}</button>`).join('')}<p class="small qr" hidden></p></div>`;
    const BLOCK = { video: b => offline ? needNet : vid(b), audio: aud, html: b => `<div class="ltext">${b.html || ''}</div>`,
      mp4: b => head(b) + `<video class="vid" controls preload="metadata" playsinline src="${esc(b.src)}"></video>`,
      hls: b => head(b) + (offline ? needNet : `<video class="vid" controls preload="none" playsinline data-hls="${esc(b.src)}"></video>`),
      embed: b => offline ? needNet : /^https:\/\//.test(b.url || '') ? `<iframe class="vid" src="${esc(b.url)}" title="${esc(l.title)}" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe>` : '',
      img: b => `<img class="limg" src="${esc(b.src)}" alt="${esc(b.alt || '')}">`,
      file: b => `<p><a class="chip" style="display:inline-block;padding:10px 18px" href="${esc(b.src)}" target="_blank" rel="noopener">Download ${esc(b.label || 'file')}</a></p>`,
      link: b => `<p><a class="chip" style="display:inline-block;padding:10px 18px" href="${esc(b.href)}" target="_blank" rel="noopener">${esc(b.text || 'Open')}</a></p>`, quiz };
    const read = body.read && body.read.src ? body.read : null;
    const trackOf = read && lessonTrack(c, l, body);
    if (body.blocks) body = Object.assign({}, body, { video: '', audio: [], text: '', html: body.blocks.map((b, n) => (BLOCK[b.t] || (() => ''))(b, n)).join('') });
    const media = (body.video ? `<iframe class="vid" src="${esc(body.video)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>` : '')
      + (body.audio || []).map(aud).join('') + (body.html || '');
    const akey = key ? '&amp;key=' + encodeURIComponent(key) : '';
    const nxt = L[i + 1], nxtOpen = nxt && (own || nxt.free), favId = `lesson:${cid}/${lid}`, refl = jget('app-refl', {})[`${cid}/${lid}`];
    el.innerHTML = (`<div class="pad lv"><button class="back" id="back">← ${esc(c.title)}</button>
      <div class="lpos">${L.length > 1 ? `<span>Lesson ${i + 1} of ${L.length}</span><div class="bar"><i style="width:${Math.round((i + 1) * 100 / L.length)}%"></i></div>` : '<span style="flex:1"></span>'}<button class="fav lfav" id="lfav" aria-pressed="${isFav(favId)}" aria-label="Keep this lesson in favourites">♡</button></div>
      ${!own && l.free ? midNudge(c, L) : ''}<p class="kind">${esc(l.kind || '')}${l.from ? ' · from ' + esc(l.from) : ''}${l.dur ? ' · ' + esc(l.dur) : ''}</p><h1>${esc(l.title)}</h1>${read ? '<div class="lread"><button class="btn" id="lread">▶ Listen</button><span class="small">While you listen, tap any paragraph to jump there.</span></div>' : ''}${media}
      <div style="font-size:18px" data-read>${(body.text || '').split(/\n\n+/).map(p => `<p>${p}</p>`).join('')}</div>
      ${l.timer ? `<p><a class="chip" style="display:inline-block;padding:10px 18px" data-go="meditate" data-src="../timer.html?guided=${l.timer}&intro=0">Sit with this meditation in the timer</a></p>` : ''}
      ${body.after ? `<div class="ltext">${body.after}</div>` : ''}
      <p style="display:flex;gap:13px;flex-wrap:wrap;margin-top:21px"><button class="btn ${done ? 'ghost' : ''}" id="done">${done ? '✓ Completed' : 'Mark as complete'}</button>
      ${nxt ? `<button class="btn ghost" id="next">${nxtOpen ? 'Next' : '🔒 Next'}: ${esc(nxt.title)}</button>` : ''}</p>
      <div class="card upnext" id="upnext" hidden></div>
      ${!own && l.free && !L.slice(i + 1).some(x => x.free) ? inviteCard(c) + lettersCard(c) : ''}
      ${!c.price && !nxt ? danaEnd(c, dstory) + nextStep(c) : !c.price && done && i % 3 === 2 ? danaCard() : ''}
      ${nDone(c) >= 4 && L.length > 5 && !jget('app-asked', {})['invite:' + cid] ? `<section class="card"><button class="sx" id="inv-x" aria-label="Not now">×</button><h2>Practise together</h2><p class="small" style="margin:0 0 13px">You're ${nDone(c)} lessons in. A friend on the same path makes it easier to keep going: invite someone to take the course alongside you.</p><button class="chip main" id="inv" style="padding:8px 16px">Invite a friend</button></section>` : ''}
      <section class="card refl"><h2>Your reflection</h2><p class="small" style="margin:0 0 8px">${esc(REFLECT(l))}</p>
        <textarea id="refl" rows="3" placeholder="A few words, just for you">${esc(refl ? refl.text : '')}</textarea>
        <p style="margin:8px 0 0;display:flex;gap:8px;align-items:center"><button class="chip main" id="refl-save" style="padding:8px 16px">Keep in my notes</button><span class="small" id="refl-msg">${refl ? 'Kept in your notes.' : ''}</span></p></section>
      <form class="askl" id="askl"><input id="askl-q" placeholder="A question about this lesson? Ask Ananda" aria-label="Ask Ananda a question about this lesson"><button class="chip main">Ask</button></form>
      <p class="small" style="text-align:center;margin:21px 0 0">Trouble playing? <a href="#" id="l-help">Get help</a></p></div>`).replace(/(\/api\/media\?[^"']*?)(?=["'])/g, m => m + (akey && !/key=/.test(m) ? akey : ''));
    el.querySelectorAll('video[data-hls]').forEach(v => playHls(v));
    if (i === 0 || !jget('app-asked', {})['join:' + cid]) { if (!jget('app-asked', {})['join:' + cid] && L.length > 1) { el.querySelector('.lpos').insertAdjacentHTML('afterend', joinCard(c)); bindJoin(c); } }
    bindInvite(c); if (!own && l.free) step(c, 'start');
    if ($('inv')) { $('inv').onclick = () => inviteSheet(c); $('inv-x').onclick = () => { const a = jget('app-asked', {}); a['invite:' + cid] = 1; store.set('app-asked', JSON.stringify(a)); $('inv').closest('.card').remove(); }; }
    bindNext(c);
    $('askl').onsubmit = e => { e.preventDefault(); const q = $('askl-q').value.trim(); if (q) show('ask', `../ask-ananda.html?q=${encodeURIComponent(q)}`); };
    $('l-help').onclick = e => { e.preventDefault(); helpSheet(c); };
    el.querySelectorAll('[data-quiz] .qa').forEach(q => q.onclick = () => { const box = q.closest('[data-quiz]'), ok = q.dataset.ok === '1';
      q.classList.add(ok ? 'right' : 'wrong'); const r = box.querySelector('.qr'); r.hidden = false; r.textContent = ok ? 'Yes, that is right.' : 'Not quite. Have another look.'; });
    $('back').onclick = () => openCourse(cid);
    const complete = on => setDone(c, lid, on);
    $('done').onclick = async () => { const was = !!(prog()[cid] || {})[lid]; complete(!was);
      if (was || !nxt || pct(c) === 100) return openLesson(cid, lid);             // unmarked, or the course is finished: stay
      if (nxtOpen) return openLesson(cid, nxt.id);                                 // straight on to the next lesson
      await openCourse(cid); unlockSheet(c, (c.invite || {}).h || "You've finished the free lessons"); }; // the end of the free part: show the whole course
    if ($('mid-in')) $('mid-in').onclick = () => unlockSheet(c, 'The whole course');
    if ($('mid-x')) $('mid-x').onclick = () => $('mid-x').closest('.midsell').remove();
    if ($('next')) $('next').onclick = () => openLesson(cid, nxt.id);
    $('lfav').onclick = () => { const on = toggleFav({ id: favId, type: c.kind === 'class' ? 'Class' : 'Lesson', title: l.title, sub: c.title, lesson: [cid, lid] }); $('lfav').setAttribute('aria-pressed', String(on)); };
    $('refl-save').onclick = () => {
      const t = $('refl').value.trim(); if (!t) return toast('Write a few words first');
      const all = window.SadNotes ? window.SadNotes.all() : jget('sad-notes', []), R = jget('app-refl', {}), old = R[`${cid}/${lid}`];
      const note = { id: old ? old.id : `refl-${Date.now().toString(36)}`, t: old ? old.t : Date.now(), u: Date.now(), title: `Reflection · ${l.title}`, why: t, source: c.title, link: '' };
      const list = [note, ...all.filter(n => n.id !== note.id)];
      if (window.SadNotes) window.SadNotes.set(list); else store.set('sad-notes', JSON.stringify(list));
      R[`${cid}/${lid}`] = { id: note.id, t: note.t, text: t }; store.set('app-refl', JSON.stringify(R)); $('refl-msg').textContent = 'Kept in your notes.'; notesCard();
    };
    // gentle auto-play of the next lesson, as in Insight Timer and MasterClass: a short countdown you can cancel
    const upNext = () => { if (!nxt || !nxtOpen) return; const u = $('upnext'); if (!u) return; let n = 8;
      u.hidden = false; u.innerHTML = `<p class="small" style="margin:0">Up next in <b id="un-n">${n}</b> seconds</p><p style="margin:5px 0 13px;font:600 18px var(--serif)">${esc(nxt.title)}</p><button class="btn" id="un-go">Play now</button> <button class="chip" id="un-x">Stay here</button>`;
      u.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const t = setInterval(() => { if (!document.body.contains(u)) return clearInterval(t); n--; const x = $('un-n'); if (x) x.textContent = n; if (n <= 0) { clearInterval(t); openLesson(cid, nxt.id); } }, 1000);
      $('un-go').onclick = () => { clearInterval(t); openLesson(cid, nxt.id); }; $('un-x').onclick = () => { clearInterval(t); u.hidden = true; }; };
    const players = [...el.querySelectorAll('audio, video')]; let stopEnd = false;
    players.forEach((a, n) => {   // remember where you stopped; speed, skip and a sleep timer for talks; mark complete when the last one ends
      const k = `app-pos-${cid}-${lid}-${a.src.split('/').pop().split('&key=')[0]}`;   // without the unlock key
      a.playbackRate = +store.get('app-speed') || 1;
      a.addEventListener('play', () => { READ.yield(); a.playbackRate = +store.get('app-speed') || 1; players.forEach(o => o !== a && o.pause()); const t = +store.get(k); if (t > 5 && a.currentTime < 1) try { a.currentTime = t; } catch (e) {}
        if ('mediaSession' in navigator) try { navigator.mediaSession.metadata = new MediaMetadata({ title: l.title, artist: 'Dmitry Glazkov · Sadhama', album: c.title, artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] });
          navigator.mediaSession.setActionHandler('seekbackward', () => { a.currentTime = Math.max(0, a.currentTime - 15); }); navigator.mediaSession.setActionHandler('seekforward', () => { a.currentTime += 15; }); } catch (e) {} });
      let t0 = 0; a.addEventListener('timeupdate', () => { if (Date.now() - t0 > 4000) { t0 = Date.now(); store.set(k, a.currentTime); } });
      a.addEventListener('ended', () => { store.set(k, 0); if (n === players.length - 1) { complete(true); const d = $('done'); if (d) { d.textContent = '✓ Completed'; d.classList.add('ghost'); } if (!stopEnd) upNext(); } });
      if (a.tagName !== 'AUDIO') return;
      const bar = document.createElement('div'); bar.className = 'atools';
      bar.innerHTML = `<button class="chip" data-a="back" aria-label="Back 15 seconds">↺ 15</button><button class="chip" data-a="speed" aria-label="Playback speed">${(+store.get('app-speed') || 1)}×</button><button class="chip" data-a="fwd" aria-label="Forward 15 seconds">15 ↻</button><button class="chip" data-a="sleep" aria-label="Sleep timer">☾ Sleep</button>`;
      a.after(bar); let sleepT = null, sleepI = 0;
      bar.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const act = b.dataset.a;
        if (act === 'back') a.currentTime = Math.max(0, a.currentTime - 15);
        if (act === 'fwd') a.currentTime = Math.min(a.duration || 1e9, a.currentTime + 15);
        if (act === 'speed') { const S = [1, 1.25, 1.5, 0.75], s = S[(S.indexOf(a.playbackRate) + 1) % S.length]; a.playbackRate = s; store.set('app-speed', s); players.forEach(o => o.playbackRate = s); bar.parentNode.querySelectorAll('[data-a="speed"]').forEach(x => x.textContent = s + '×'); }
        if (act === 'sleep') { const O = [0, 10, 20, 30, -1]; sleepI = (sleepI + 1) % O.length; clearTimeout(sleepT); a.loop = false; const m = O[sleepI]; stopEnd = m < 0;
          b.textContent = m === 0 ? '☾ Sleep' : m < 0 ? '☾ End of talk' : `☾ ${m} min`; b.classList.toggle('main', m !== 0);
          if (m > 0) sleepT = setTimeout(() => { const v0 = a.volume; let s = 0; const f = setInterval(() => { a.volume = Math.max(0, v0 * (1 - ++s / 20)); if (s >= 20) { clearInterval(f); a.pause(); a.volume = v0; b.textContent = '☾ Sleep'; b.classList.remove('main'); sleepI = 0; } }, 300); }, m * 60000);
          if (m) toast(m < 0 ? 'Will stop at the end of this talk' : `Will fade out in ${m} minutes`); } };
    });
    el.scrollTop = 0;
    READ.attach(el, Object.assign({ parts: [{}] }, trackOf, { c, l, btn: $('lread'), upNext }), players);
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
  async function buy(c, gift) {
    if (c.demo) return toast('This is an example class.');
    step(c, 'pay');
    try {
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ course: c.id, gift: gift || undefined, ref: store.get('app-ref-from') || undefined }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.url) { location.href = j.url; return; }
      throw new Error(r.status === 503 ? 'setup' : j.error || 'not ready');
    } catch (e) {
      // never jump away silently: say what happened, and offer the old Gurucan page only as a choice
      const s = sheet(`<h2>We couldn't open the payment page</h2><p>${e.message === 'setup' ? 'Payments are still being switched on here. Please try again a little later.' : 'Please check your connection and try again.'}</p>
        <p style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="b-again">Try again</button>${c.fallback ? '<button class="chip" id="b-fb">Buy on our old course site</button>' : ''}<button class="chip" id="b-help">Help</button></p>`);
      s.querySelector('#b-again').onclick = () => { s.close(); buy(c, gift); };
      if (c.fallback) s.querySelector('#b-fb').onclick = () => window.open(c.fallback, '_blank', 'noopener');
      s.querySelector('#b-help').onclick = () => { s.close(); helpSheet(c); };
    }
  }
  async function restore(c) {
    const email = prompt('Enter the email you used to buy the course. We will email you a link to unlock it on this device.');
    if (!email) return;
    const r = await fetch('/api/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ course: c.id, email }) }).catch(() => null);
    toast(r && r.ok ? 'If we find your purchase, the link is on its way. Please check your email.' : 'That did not work just now. Please try again later.');
  }
  async function finishUnlock() {   // back from Stripe or from the email link
    const q = new URLSearchParams(location.search), key = q.get('key'), cid = q.get('course');
    // a payment is remembered until its key is safely on this device, so a dropped connection or a closed tab is retried next time
    const pend = jget('app-pending-pay', []), sid = q.get('session_id') || (key ? null : pend[0]);
    if (q.get('session_id') && !pend.includes(sid)) store.set('app-pending-pay', JSON.stringify([sid, ...pend].slice(0, 5)));
    if (!sid && !key) return;
    let why = '';
    try {
      let r, j = {};
      for (let i = 0; i < 3; i++) {   // Stripe can take a moment to mark a payment as paid
        r = await fetch(sid ? `/api/unlock?session_id=${encodeURIComponent(sid)}` : `/api/unlock?key=${encodeURIComponent(key)}`).catch(() => null);
        j = r ? await r.json().catch(() => ({})) : {}; if (r && r.ok) break; why = j.error || (r ? 'HTTP ' + r.status : 'no connection');
        if (r && (r.status === 403 || r.status === 404)) { if (sid) store.set('app-pending-pay', JSON.stringify(jget('app-pending-pay', []).filter(x => x !== sid))); break; } await new Promise(z => setTimeout(z, 1500 * (i + 1)));
      }
      if (!r || !r.ok || !(j.token || j.gift)) throw 0;
      if (sid) store.set('app-pending-pay', JSON.stringify(jget('app-pending-pay', []).filter(x => x !== sid)));
      if (j.gift) { history.replaceState(null, '', location.pathname + '#courses'); show('courses'); const c = await findCourse(j.course), t = c ? c.title : 'the course';
        const s = sheet(`<h2>Your gift is ready</h2><p>Thank you! ${j.sent ? `We've emailed ${esc(j.name || j.to)} a link to open ${esc(t)}.` : `Send this link to ${esc(j.name || 'your friend')}: it opens ${esc(t)} for them, theirs for life.`}</p>
          <p class="small" style="word-break:break-all;background:var(--bg);padding:8px 13px;border-radius:8px">${esc(j.link)}</p><button class="btn" id="gs">${j.sent ? 'Share the link too' : 'Send the link'}</button>`);
        s.querySelector('#gs').onclick = () => shareLink(`A gift for you: ${t}`, j.link, `I've given you "${t}" in the Sadhama app.`); return; }
      const a = access(); a[j.course] = j.token; store.set('app-access', JSON.stringify(a));
      if (j.pick) { const g = jget('app-gift-pick', {}); g[j.course] = j.pick; store.set('app-gift-pick', JSON.stringify(g)); }
      history.replaceState(null, '', location.pathname + '#courses'); CLASSES = null;
      if (j.course === PASS) { toast('Thank you! Every yoga class is yours.'); show('courses'); setTimeout(() => { const k = $('classes'); if (k) k.scrollIntoView(); }, 600); }
      else { const c = await findCourse(j.course); toast(c && c.kind === 'class' ? 'Thank you! The class is yours.' : 'Thank you! The course is yours.'); await openCourse(j.course);
        if (c && c.kind !== 'class') { const n = nextUp(c); const s = sheet(`<h2>Welcome to ${esc(c.title)}</h2><p>It's yours for life, on every device. A few minutes a day carries you further than a long session once a week.</p>${j.pick ? '<div class="gwait"><p><b>Our gift to you:</b> one yoga class of your choice.</p><button class="chip main" id="w-gift" style="padding:8px 16px">Choose my class</button></div>' : ''}
          <p style="display:flex;gap:8px;flex-wrap:wrap">${n ? '<button class="btn" id="w-go">Begin</button>' : ''}<button class="chip" id="w-plan">Plan my practice</button></p><p class="small">Purchases are kept on this device. On another phone, tap "Already bought it?" and we'll email you a link.</p>`);
          if (j.pick) s.querySelector('#w-gift').onclick = () => { s.close(); giftClassSheet(c.id); };
          if (n) s.querySelector('#w-go').onclick = () => { s.close(); openLesson(c.id, n.id); }; s.querySelector('#w-plan').onclick = () => { s.close(); planPractice(c); }; } }
    } catch (e) {
      if (!q.get('session_id') && !key) return;   // a quiet retry of an earlier payment: try again next time
      history.replaceState(null, '', location.pathname + '#courses');
      const s = sheet(`<h2>Your payment is safe</h2><p>We couldn't unlock the course on this device just yet${why ? ` (${esc(why)})` : ''}. Please try again in a moment; if it still won't open, tell us and we'll unlock it for you by hand.</p>
        <p style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="u-again">Try again</button><button class="chip" id="u-help">Tell us</button></p>`);
      s.querySelector('#u-again').onclick = () => { s.close(); if (sid && !q.get('session_id')) finishUnlock(); else location.reload(); };
      s.querySelector('#u-help').onclick = async () => { s.close(); helpSheet(cid ? await findCourse(cid) : null); };
    }
  }


  // ---------- favourites (shared with the library and Ask Ananda pages) ----------
  const favs = () => jget('sad-favs', []);
  const isFav = id => favs().some(f => f.id === id);
  function toggleFav(item) { let f = favs(); const had = f.some(x => x.id === item.id); f = had ? f.filter(x => x.id !== item.id) : [Object.assign({ t: Date.now() }, item), ...f]; store.set('sad-favs', JSON.stringify(f.slice(0, 300))); toast(had ? 'Removed from favourites' : 'Saved to favourites'); return !had; }
  $('verse-fav').onclick = () => { if (!todayVerse) return; const on = toggleFav({ id: 'verse:' + todayVerse.t.slice(0, 40), type: todayVerse.by === 'Dmitry' ? 'Thought' : 'Verse', title: todayVerse.t.split('\n')[0].slice(0, 90), text: todayVerse.t, sub: todayVerse.by === 'Dmitry' ? 'Dmitry' : todayVerse.src, src: todayVerse.link ? '..' + todayVerse.link : '', go: todayVerse.link ? 'library' : 'today' }); $('verse-fav').setAttribute('aria-pressed', String(on)); };

  // ---------- your practice: favourites, reminders and bells, downloads ----------
  const pushKey = async () => { const r = await fetch('/api/push/key').catch(() => null); return r && r.ok ? (await r.json()).key : null; };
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
    const key = await pushKey(); if (!key) return 'local';
    if (sub && store.get('app-push-key') !== key) { await sub.unsubscribe().catch(() => {}); sub = null; }   // made with an older key: it would never ring
    if (!sub) { const k = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }); store.set('app-push-key', key); }
    const r = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sub, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, reminder: p.reminder, bell: p.bell }) }).catch(() => null);
    if (!r || !r.ok) return 'local';
    const { id } = await r.json(); await (await caches.open('sadhama-prefs')).put('/push-id', new Response('', { headers: { 'x-id': id } }));
    store.set('app-push-at', String(Date.now())); return 'push';
  }
  // someone switched these on earlier and allowed notifications: quietly make sure the server knows, once a day, never asking again
  setTimeout(() => { const p = prefs(); if ((p.reminder.on || p.bell.on) && 'Notification' in window && Notification.permission === 'granted' && Date.now() - (+store.get('app-push-at') || 0) > 864e5) syncPush(p).catch(() => {}); }, 4000);
  const fmtT = t => { const [h, m] = t.split(':').map(Number); return `${(h % 12) || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`; };
  async function renderMe() {
    const p = prefs(), F = favs(), el = $('v-me'), ab = about();
    el.innerHTML = `<div class="pad guarded"><span class="guard" title="Thunder wheel: protection, set at the top of the house">${ICON.b_thunder || ''}</span><button class="back" id="me-back">← Back</button><h1 class="sec-t">Your practice</h1><p class="sec-p">Everything here stays on this phone. Nothing is switched on unless you choose it.</p><div data-tip="practice"></div>
    <section class="card"><h2>Favourites</h2>${F.length ? F.map((f, i) => `<button class="lesson" data-fav="${i}"><span class="n">${ICON.lotus}</span><span><b>${esc(f.title)}</b><span>${esc(f.type)}${f.sub ? ' · ' + esc(f.sub) : ''}</span></span></button>`).join('') : '<p class="small">Tap ♡ on the verse of the day, on an answer from Ananda, or in the library, and it will be kept here.</p>'}</section>
    <section class="card"><h2>About you · optional</h2><p>Only if you'd like: it helps the thought for today speak to your life. It stays on this phone, and you can change or clear it any time.</p>
      <div class="abt"><label>Age<select id="ab-age"><option value="">Prefer not to say</option>${[['under30', 'Under 30'], ['30to50', '30 to 50'], ['50to70', '50 to 70'], ['70plus', '70 or over']].map(([v, l]) => `<option value="${v}" ${ab.age === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>I am<select id="ab-gender"><option value="">Prefer not to say</option><option value="woman" ${ab.gender === 'woman' ? 'selected' : ''}>A woman</option><option value="man" ${ab.gender === 'man' ? 'selected' : ''}>A man</option></select></label></div>
      <p class="small" style="margin:13px 0 8px">I'd welcome support with:</p><div class="chips2">${Object.entries(SUPPORT).map(([k, [l]]) => `<button class="chip ${(ab.support || []).includes(k) ? 'main' : ''}" data-sup="${k}" aria-pressed="${(ab.support || []).includes(k)}">${l}</button>`).join('')}</div></section>
    <section class="card"><h2>Appearance</h2><p>Sadhama is light, in the colours of linen and monks' robes. You can choose a dark screen for evening practice.</p>
      <div class="chips2" id="theme">${[['light', 'Light'], ['auto', 'Match my device'], ['dark', 'Dark']].map(([v, l]) => `<button class="chip ${(store.get('app-theme') || 'light') === v ? 'main' : ''}" data-th="${v}">${l}</button>`).join('')}</div></section>
    <section class="card"><h2>Daily reminder</h2><p>A gentle note each day: "Time to sit". Off unless you switch it on.</p>
      <label class="sw"><input type="checkbox" id="rem-on" ${p.reminder.on ? 'checked' : ''}><span>Remind me every day at</span><input type="time" id="rem-t" value="${p.reminder.time}"></label></section>
    <section class="card"><h2>Bell of mindfulness · optional</h2><p>In monasteries a bell rings through the day; everyone pauses and takes three mindful breaths. If you would like this too, switch it on and choose when. It stays silent unless you do.</p>
      <label class="sw"><input type="checkbox" id="bell-on" ${p.bell.on ? 'checked' : ''}><span>Ring a soft bell</span>
      <select id="bell-every">${[30, 60, 90, 120, 180].map(m => `<option value="${m}" ${p.bell.every === m ? 'selected' : ''}>${m < 60 ? 'every 30 min' : m === 60 ? 'every hour' : m === 90 ? 'every 1½ hours' : `every ${m / 60} hours`}</option>`).join('')}</select></label>
      <label class="sw" style="margin-top:8px"><span>between</span><input type="time" id="bell-from" value="${p.bell.from}"><span>and</span><input type="time" id="bell-to" value="${p.bell.to}"></label>
      <p style="margin-top:13px"><button class="chip" id="bell-try" style="padding:8px 16px">Hear the bell</button></p>
      <p class="small" id="push-note" style="margin-top:13px">${ios && !standalone2 ? 'On iPhone, notifications work once Sadhama is on your home screen (Share → Add to Home Screen).' : 'With the app open, you hear the gong. When it is closed, the bell arrives as a quiet notification.'}</p></section>
    <section class="card"><h2>Downloads for offline</h2><p class="small" style="margin-bottom:8px">Keep your courses' talks, readings and pictures, and books from the library, on this phone for retreats, travel or no signal. The meditation timer with its gongs, Ask Ananda and your notes always work offline. The guided meditations come with the loving-kindness course, or save them in Meditate. To keep a book's recordings too, tap ⤓ Save offline on the book in the Library.</p><div id="dls">…</div></section>
    <section class="card" id="app-fb"><h2>Help shape the app</h2><p class="small">What do you love, what is missing, any ideas or mistakes? Dmitry reads every message.</p>
      <div class="fb-stars" role="radiogroup" aria-label="Your rating">${[1,2,3,4,5].map(n => `<button type="button" data-v="${n}" aria-label="${n} out of 5">★</button>`).join('')}</div>
      <label class="fb-q"><span>Your feedback or idea</span><textarea rows="3" id="afb-t"></textarea></label>
      <label class="fb-q"><span>Your name or email (optional, if you would like a reply)</span><input type="text" id="afb-w" autocomplete="email"></label>
      <button class="btn" id="afb-go">Send feedback</button><p class="small fb-msg" id="afb-m" role="status"></p></section>
    <p class="small" style="text-align:center;margin-top:21px"><button class="linkbtn" id="tips-again">Show the "How it works" guides again</button></p></div>`;
    $('me-back').onclick = () => show(store.get('app-prev-tab') || 'today');
    $('theme').querySelectorAll('[data-th]').forEach(b => b.onclick = () => { const v = b.dataset.th; store.set('app-theme', v);
      document.documentElement.classList.remove('th-auto', 'th-dark'); if (v !== 'light') document.documentElement.classList.add('th-' + v);
      $('theme').querySelectorAll('[data-th]').forEach(x => x.classList.toggle('main', x === b)); });
    const saveAbout = () => { const a = about(); a.age = $('ab-age').value; a.gender = $('ab-gender').value; a.support = [...el.querySelectorAll('[data-sup][aria-pressed="true"]')].map(b => b.dataset.sup);
      store.set('app-about', JSON.stringify(a)); store.set('app-qpick', '{}'); };
    $('ab-age').onchange = saveAbout; $('ab-gender').onchange = saveAbout;
    el.querySelectorAll('[data-sup]').forEach(b => b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.classList.toggle('main', on); saveAbout(); });
    el.querySelectorAll('[data-fav]').forEach(b => b.onclick = () => { const f = F[+b.dataset.fav]; if (f.lesson) openLesson(...f.lesson); else show(f.go || 'library', f.src); });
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

  // downloads: whole courses and classes (see saveOffline) and library books, kept in their own cache
  async function renderDownloads() {
    const el = $('dls'); if (!el) return;
    const cache = await caches.open(OFFC), keys = new Set((await cache.keys()).map(r => new URL(r.url).pathname));
    const cs = (await courses()).filter(c => !c.draft && owns(c) && allLessons(c).length), K = await classes();
    const mine = cs.concat(K.classes.filter(k => !k.demo && k.price && owns(asCourse(k))).map(asCourse));
    let cat = []; try { cat = await (await fetch('../library/catalog.json')).json(); } catch (e) {}
    const off = offAll(), items = [];
    for (const c of mine) { const o = off[c.id], job = OFFJOBS[c.id], n = allLessons(c).length;
      items.push({ c, have: !!(o && o.lessons.length), sub: job ? `Saving… ${job.done} of ${job.total}${job.bytes ? ' · ' + fmtMB(job.bytes) : ''}` : o && o.lessons.length ? `${o.lessons.length < n ? o.lessons.length + ' of ' : ''}${n} lesson${n === 1 ? '' : 's'} saved${o.bytes ? ' · ' + fmtMB(o.bytes) : ''}` : `${n} lesson${n === 1 ? '' : 's'}`, busy: !!job }); }
    for (const [cid, o] of Object.entries(off)) if (!mine.some(c => c.id === cid)) items.push({ gone: cid, title: o.title || cid, have: true, sub: `${o.lessons.length} free lessons saved${o.bytes ? ' · ' + fmtMB(o.bytes) : ''}` });
    const withRec = jget('app-books-audio', []);
    for (const b of cat) items.push({ book: b.slug, title: b.title, sub: b.en + (withRec.includes(b.slug) ? ' · with recordings' : ''), have: keys.has(`/library/${b.slug}/index.json`) && jget('app-books', []).includes(b.slug) });
    let used = ''; try { const e = navigator.storage && await navigator.storage.estimate(); if (e && e.usage > 2e6) used = `Sadhama uses ${fmtMB(e.usage)} on this phone.`; } catch (e) {}
    el.innerHTML = (items.some(it => it.c || it.gone) ? '<p class="small" style="margin:0 0 5px"><b>Your courses and classes</b></p>' : '')
      + items.map((it, i) => `${it.book && (i === 0 || !items[i - 1].book) ? '<p class="small" style="margin:13px 0 5px"><b>Books from the library</b></p>' : ''}<div class="dl"><span><b>${esc(it.c ? it.c.title : it.title)}</b><span>${esc(it.sub || '')}</span></span><button class="chip ${it.have || it.busy ? '' : 'main'}" data-dl="${i}" ${it.busy ? 'disabled' : ''}>${it.busy ? '…' : it.have ? 'Remove' : 'Save'}</button></div>`).join('')
      + (used ? `<p class="small" style="margin:13px 0 0">${used}</p>` : '');
    el.querySelectorAll('[data-dl]').forEach(b => b.onclick = async () => {
      const it = items[+b.dataset.dl];
      if (it.c || it.gone) { const cid = it.c ? it.c.id : it.gone;
        if (it.have) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again'; return; } await removeOffline(cid); return renderDownloads(); }
        return saveOffline(it.c, it.c.kind === 'class'); }
      if (it.have) { const fs = window.SadOffline ? await SadOffline.bookFiles(it.book, true) : await bookFiles(it.book); store.set('app-books-audio', JSON.stringify(withRec.filter(x => x !== it.book))); await Promise.all(fs.map(f => cache.delete(f))); store.set('app-books', JSON.stringify(jget('app-books', []).filter(x => x !== it.book))); toast('Removed from this phone'); return renderDownloads(); }
      b.disabled = true; const fs = await bookFiles(it.book); let n = 0;
      for (const f of fs) { try { const r = await fetch(f); if (r.ok) await cache.put(f, r); } catch (e) {} b.textContent = `${Math.round(++n * 100 / fs.length)}%`; }
      store.set('app-books', JSON.stringify([...new Set([...jget('app-books', []), it.book])]));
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
  const cancelled = new URLSearchParams(location.search).get('cancelled');
  if (cancelled && /^[\w-]{2,60}$/.test(cancelled)) { history.replaceState(null, '', location.pathname + '#courses'); show('courses');
    setTimeout(async () => { const c = await findCourse(cancelled); if (!c) return; await openCourse(c.id); const L = allLessons(c);
      const s = sheet(`<h2>Still deciding?</h2><p>That's alright. Take your time with it.</p><ul class="small"><li>${L.some(l => l.free) ? `The first ${L.filter(l => l.free).length} lessons are free to try, no sign-up.` : 'You can read everything inside on this page.'}</li><li>It's yours for life, on every device.</li><li>${esc(refundText(c))}</li></ul>
        <p style="display:flex;gap:8px;flex-wrap:wrap">${L.some(l => l.free) ? '<button class="btn" id="sd-try">Try a free lesson</button>' : ''}<button class="chip" id="sd-buy">Unlock now</button><button class="chip" id="sd-help">I had a problem paying</button></p>`);
      if (s.querySelector('#sd-try')) s.querySelector('#sd-try').onclick = () => { s.close(); openLesson(c.id, L.find(l => l.free).id); };
      s.querySelector('#sd-buy').onclick = () => buy(c); s.querySelector('#sd-help').onclick = () => { s.close(); helpSheet(c); }; }, 80); }
  const deep = new URLSearchParams(location.search).get('c');   // a shared course or class link
  if (deep && /^[\w-]{2,60}$/.test(deep)) { history.replaceState(null, '', location.pathname + '#courses'); show('courses'); setTimeout(() => openCourse(deep), 50); }
})();

// Brush stroke under a title: 0.618 of the widest rendered line of that title (golden ratio).
// CSS reads --tw; without it the stroke falls back to 144 px x 0.618 = 89 px.
function brushFit(sel){
  const run=()=>document.querySelectorAll(sel).forEach(h=>{
    if(!h.offsetParent) return;
    const r=document.createRange(); r.selectNodeContents(h); let w=0;
    for(const b of r.getClientRects()) w=Math.max(w,b.width);
    if(w){ const v=Math.round(w)+'px'; if(h.style.getPropertyValue('--tw')!==v) h.style.setProperty('--tw',v); }
  });
  let q=0; const later=()=>{ if(!q) q=requestAnimationFrame(()=>{q=0;run();}); };
  // Covers are shown whole: when a picture's shape differs from its frame (often a cover with words on it), the frame takes
  // the picture's own shape, so nothing is cropped and nothing is stretched or padded. The big course header keeps a height
  // limit on wide screens; there the picture sits centred on the plain page colour.
  const FIT = {};
  const fitOne = el => {
    if (el.dataset.fit) return; const m = /url\(["']?([^"')]+)["']?\)/.exec(el.style.backgroundImage || el.style.background || ''); if (!m) return;
    const url = m[1]; if (!el.classList.contains('kimg') && !/\/api\/media/.test(url)) return;   // our own retreat photos have no words on them: they may fill the frame
    el.dataset.fit = '1';
    const go = r => { const b = el.getBoundingClientRect(); if (!r || !b.width || !b.height) { delete el.dataset.fit; return; } if (Math.abs(Math.log(r / (b.width / b.height))) < 0.03) return;
      el.style.aspectRatio = String(r); el.style.height = 'auto'; el.classList.add('fit'); };
    if (FIT[url]) return go(FIT[url]);
    const im = new Image(); im.onload = () => { FIT[url] = im.naturalWidth / im.naturalHeight; go(FIT[url]); }; im.src = url;
  };
  const fitAll = () => document.querySelectorAll('.course .cover,.kcard .kimg,.chero3,.ihero').forEach(fitOne);
  new MutationObserver(() => requestAnimationFrame(fitAll)).observe(document.body, { childList: true, subtree: true }); fitAll();
  new MutationObserver(later).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','class']});
  addEventListener('resize',later); if(document.fonts) document.fonts.ready.then(later); later();
}
brushFit('.sec-t, .lv h1, .pad > h1');
