/* Sadhama shop: the app's courses and single yoga classes, for any web page (vipassanaretreat.com/courses and sadhama.com).
   Put <div data-sadhama-shop></div> on a page and load this script. It reads the same catalogue the app does
   (/api/catalog, /app/courses.json, /api/classes), takes payment with the same Stripe checkout (/api/checkout), and after
   payment the buyer lands in the Sadhama app with the course unlocked. Its server is the site the script came from,
   or data-api="https://\u2026" on the div; data-only="classes" shows just the single yoga classes. Courses come first, the single yoga classes follow on the same page; the buttons at the top jump to each. */
(function () {
  const me = document.currentScript, ROOTS = document.querySelectorAll('[data-sadhama-shop]');
  if (!ROOTS.length) return;
  const API = (ROOTS[0].dataset.api || (me && me.src ? new URL(me.src).origin : location.origin)).replace(/\/$/, '');
  if (!document.querySelector('link[data-sx-css]')) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.sxCss = '1';
    l.href = (me && me.src ? me.src.replace(/shop\.js(\?.*)?$/, 'shop.css') : API + '/assets/shop.css') + '?v=4'; document.head.appendChild(l);
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const abs = u => !u ? '' : /^https?:/.test(u) ? u : API + '/' + u.replace(/^(\.\.\/)+/, '').replace(/^\//, '');
  const money = p => '\u00a3' + (p % 100 ? (p / 100).toFixed(2) : p / 100);
  const pence = c => c.amount || (c.price ? Math.round(parseFloat(String(c.price).replace(/[^\d.]/g, '')) * 100) : 0);
  const appLink = id => `${API}/app/?c=${encodeURIComponent(id)}#courses`;
  // the same retreat photographs the app uses when a course has no cover of its own
  const PHOTOS = { meditation: ['fb-dawn-sit', 'fb-meditator-red', 'fb-sitting-marquee', 'fb-wrapped-sit', 'fb-shawl-meditator', 'forest-meditator', 'fb-dhamma-talk'],
    yoga: ['fb-yoga-misty', 'fb-yoga-marquee', 'fb-yoga-stretch', 'morning-stretch', 'therapy-shoulders'], ayurveda: ['fb-meal-together', 'karen-chef', 'fb-meal-laughter', 'lily-pond-mist'] };
  const COVER = { 'complete-guide': 'dmitry-in-tree' };
  const TOPIC = c => /ayurved|dosha|vata|pitta|kapha|whole self|guna|serenity|radiance|vitality|endurance/i.test(c.title) ? 'ayurveda'
    : /vipassana|meditat|mett|loving|insight|dhamma|retreat which/i.test(c.title) ? 'meditation'
    : /yoga|asana|salute|kundalini|pranayama|breath|spine|core/i.test(c.title + ' ' + (c.sub || '')) ? 'yoga' : 'meditation';
  const TOPICS = { meditation: 'Meditation', yoga: 'Yoga & breath', ayurveda: 'Ayurveda' };
  const cover = c => {
    if (c.coverFile) return `${API}/api/media?course=${encodeURIComponent(c.id)}&file=${encodeURIComponent(c.coverFile)}`;
    if (COVER[c.id]) return `${API}/img/${COVER[c.id]}.jpg`;
    const a = PHOTOS[TOPIC(c)]; let h = 0; for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return `${API}/img/${a[h % a.length]}.jpg`;
  };
  // course covers and class frames often carry their own title text: show each picture whole, in its own shape (no crop, no side bands)
  const pic = (u, cls, inner) => `<div class="${cls} sx-pic"><img src="${esc(u)}" alt="" loading="lazy" decoding="async">${inner || ''}</div>`;
  const lessons = c => (c.stages || []).flatMap(s => s.lessons || []).filter(l => !l.hidden);
  const minsOf = d => { d = String(d || ''); const h = d.match(/(\d+)\s*h/), m = d.match(/(\d+)\s*min/); return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0); };
  const hours = m => m >= 90 ? `${Math.round(m / 6) / 10} hours` : m ? `${m} min` : '';
  const plain = h => { const d = document.createElement('div'); d.innerHTML = String(h || '').replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi, ''); return d.textContent.trim(); };
  const OK = { P: 'p', BR: 'br', STRONG: 'strong', B: 'strong', EM: 'em', I: 'em', UL: 'ul', OL: 'ol', LI: 'li', H1: 'h4', H2: 'h4', H3: 'h4', H4: 'h4', H5: 'h4' };
  const clean = n => [...n.childNodes].map(x => {
    if (x.nodeType === 3) return esc(x.textContent);
    if (x.nodeType !== 1) return '';
    const t = OK[x.tagName], inner = clean(x);
    return !t ? inner : t === 'br' ? '<br>' : `<${t}>${inner}</${t}>`;
  }).join('');
  const descHtml = c => {
    if (!c.descHtml) return (c.desc ? `<p>${esc(c.desc)}</p>` : '');
    let h = clean(new DOMParser().parseFromString(c.descHtml, 'text/html').body);
    // "Module One: Ayurveda - Yoga for Your Nature<br>Discover how\u2026": the short line before the break is a heading
    h = h.replace(/(<p>)([^<]{3,90}?[^.!?<])(<br>)/g, (m, p, t, br) => `${p}<strong class="sx-lead">${t}</strong>${br}`);
    return h.replace(/<p>\s*(<br>\s*)*<\/p>/g, '').replace(/(<br>\s*){2,}/g, '<br>');
  };
  const LEN = [['', 'Any length'], ['s', 'Under 25 min'], ['m', '25 to 44 min'], ['l', '45 min or more']];
  const lenOk = (k, v) => !v || (v === 's' ? k.mins < 25 : v === 'm' ? k.mins >= 25 && k.mins < 45 : k.mins >= 45);

  async function load() {
    const get = u => fetch(API + u).then(r => r.ok ? r.json() : null).catch(() => null);
    const [base, more, cls] = await Promise.all([get('/app/courses.json'), get('/api/catalog'), get('/api/classes')]);
    const list = (base || []).concat((more || []).filter(c => !(base || []).some(b => b.id === c.id)))
      .filter(c => !c.draft && lessons(c).length)
      .map(c => { const L = lessons(c), amt = pence(c); return Object.assign({}, c, { amt, n: L.length, mins: L.reduce((t, l) => t + minsOf(l.dur), 0), nfree: amt ? L.filter(l => l.free).length : L.length, topic: TOPIC(c) }); })
      .sort((a, b) => (b.id === 'complete-guide') - (a.id === 'complete-guide') || (!!b.amt - !!a.amt) || (a.order || 99) - (b.order || 99));
    const classes = ((cls && cls.classes) || []).filter(k => !k.draft).map(k => Object.assign({}, k, { amt: pence(k), photo: abs(k.photo) }));
    return { courses: list, classes, pass: cls && cls.pass ? Object.assign({}, cls.pass, { amt: pence(cls.pass) }) : null };
  }

  async function buy(id, btn) {
    const was = btn.innerHTML; btn.disabled = true; btn.innerHTML = 'Opening secure checkout\u2026';
    try {
      const r = await fetch(API + '/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ course: id, back: location.href }) });
      const j = await r.json().catch(() => ({}));
      if (j.url) { location.href = j.url; return; }
      throw new Error(r.status === 503 ? 'Payments are being set up. Please try again soon, or write to info@sadhama.com.' : 'Checkout could not open. Please try again.');
    } catch (e) { btn.disabled = false; btn.innerHTML = was; alertIn(btn, e.message || 'Checkout could not open. Please check your connection.'); }
  }
  function alertIn(btn, msg) { let p = btn.parentNode.querySelector('.sx-err'); if (!p) { p = document.createElement('p'); p.className = 'sx-err'; p.setAttribute('role', 'alert'); btn.parentNode.appendChild(p); } p.textContent = msg; }

  function mount(root, data) {
    const st = { topic: '', style: '', len: '', q: '', more: false }, SHOW = 9;
    const styles = [...new Set(data.classes.map(k => k.style).filter(Boolean))].sort();
    const worth = data.classes.reduce((t, k) => t + k.amt, 0), cheapest = Math.min(...data.classes.map(k => k.amt).filter(Boolean));
    const nPaid = data.classes.filter(k => k.amt).length;
    root.classList.add('sx');
    if (root.dataset.only === 'classes') root.classList.add('sx-only-classes');
    root.innerHTML = `
      <nav class="sx-tabs" aria-label="Jump to">
        <button data-go="courses" aria-current="true">Courses <span>${data.courses.length}</span></button>
        <button data-go="classes">Yoga classes <span>${data.classes.length}</span></button>
      </nav>
      <ul class="sx-trust"><li><b>Lifetime access</b>, one payment</li><li>Phone, tablet and computer</li><li><b>Works offline</b></li><li><b>14-day refund</b> if under \u00bc watched</li><li>Secure payment by Stripe</li></ul>
      <section class="sx-sec" data-sec="courses">
        <div class="sx-head"><h2>Online courses</h2><p>Full journeys with Dmitry and Karen. <b>Most courses open with free lessons</b>, so you can start today and decide later.</p></div>
        <div class="sx-chips" role="group" aria-label="Topic"><button data-topic="" aria-pressed="true">All</button>${Object.entries(TOPICS).filter(([k]) => data.courses.some(c => c.topic === k)).map(([k, v]) => `<button data-topic="${k}" aria-pressed="false">${v}</button>`).join('')}</div>
        <div class="sx-grid sx-courses"></div>
      </section>
      <section class="sx-sec" data-sec="classes">
        <div class="sx-head"><h2>Single yoga classes</h2><p>Just the practice you need, ${nPaid < data.classes.length ? `<b>${data.classes.length - nPaid} of them free</b>, the others ` : ''}<b>from ${money(cheapest || 1000)} a class</b>, yours for life. Recorded with Dmitry on retreat and in the courses.</p></div>
        ${data.pass ? `<div class="sx-pass"><div><p class="sx-k">Best value</p><h3>${esc(data.pass.title)}, yours for life</h3>
          <p>${esc(data.pass.note || 'Every class, including each new one as it arrives.')} <b>${nPaid} paid classes${worth > data.pass.amt ? `, worth ${money(worth)} one by one` : ''}.</b></p></div>
          <div class="sx-pass-buy"><b>${money(data.pass.amt)}</b><button class="sx-btn" data-buy="${esc(data.pass.id)}">Get every class</button></div></div>` : ''}
        <div class="sx-filters">
          <label class="sx-search"><span class="sx-sr">Search classes</span><input type="search" placeholder="Search: hips, morning, breath\u2026" data-q></label>
          <select data-style aria-label="Style"><option value="">Every style</option>${styles.map(s => `<option>${esc(s)}</option>`).join('')}</select>
          <select data-len aria-label="Length">${LEN.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
        </div>
        <p class="sx-count" aria-live="polite"></p>
        <div class="sx-grid sx-classes"></div>
        <p class="sx-more-wrap"><button class="sx-btn sx-ghost sx-more" hidden></button></p>
      </section>
      <ol class="sx-how"><li><b>Choose</b> a course or a class. Many courses start with free lessons.</li><li><b>Pay once</b>, securely by card, Apple Pay or Google Pay.</li><li><b>Practise</b> in the Sadhama app straight away, on any device, for life.</li></ol>
      <dialog class="sx-dlg" aria-label="Details"></dialog>`;
    const $ = s => root.querySelector(s), $$ = s => root.querySelectorAll(s), dlg = $('.sx-dlg');

    const courseCard = c => `<article class="sx-card">
      <button class="sx-open" data-c="${esc(c.id)}" aria-label="${esc(c.title)}: details">${pic(cover(c), 'sx-img')}</button>
      <div class="sx-body"><p class="sx-badges"><span class="sx-tag">${c.amt ? money(c.amt) : 'Free'}</span>${c.amt && c.nfree ? `<span class="sx-free">${c.nfree} free lesson${c.nfree > 1 ? 's' : ''}</span>` : ''}</p><p class="sx-k">${TOPICS[c.topic]}</p>
        <h3><button class="sx-link" data-c="${esc(c.id)}">${esc(c.title)}</button></h3>
        <p class="sx-sub">${esc(plain(c.sub || c.desc).slice(0, 140))}</p>
        <p class="sx-meta"><b>${c.n} lessons</b>${c.mins ? ' \u00b7 ' + hours(c.mins) : ''}<button class="sx-more-link" data-c="${esc(c.id)}">See inside \u2192</button></p></div></article>`;
    const classCard = k => `<article class="sx-card sx-kc">
      <button class="sx-open" data-k="${esc(k.id)}" aria-label="${esc(k.title)}: details">${pic(k.photo, 'sx-img')}</button>
      <div class="sx-body"><p class="sx-badges"><span class="sx-tag">${k.amt ? money(k.amt) : 'Free'}</span>${k.mins ? `<span class="sx-dur">${k.mins} min</span>` : ''}${k.level ? `<span class="sx-dur">${esc(k.level)}</span>` : ''}</p>
        <p class="sx-k">${esc(k.style || 'Yoga')}</p><h3><button class="sx-link" data-k="${esc(k.id)}">${esc(k.title)}</button></h3>
        ${k.focus ? `<p class="sx-sub"><b>Focus:</b> ${esc(k.focus)}</p>` : ''}${k.props ? `<p class="sx-meta">You need: ${esc(k.props)}</p>` : ''}</div></article>`;

    function draw() {
      $$('[data-topic]').forEach(b => b.setAttribute('aria-pressed', b.dataset.topic === st.topic));
      $('.sx-courses').innerHTML = data.courses.filter(c => !st.topic || c.topic === st.topic).map(courseCard).join('') || '<p>No courses here yet.</p>';
      const q = st.q.toLowerCase(), all = data.classes.filter(k => (!st.style || k.style === st.style) && lenOk(k, st.len) && (!q || [k.title, k.desc, k.focus, k.style, k.level].join(' ').toLowerCase().includes(q)));
      const filtered = st.q || st.style || st.len, ks = st.more || filtered ? all : all.slice(0, SHOW);
      $('.sx-classes').innerHTML = ks.map(classCard).join('') || '<p>No class matches. Try another length or style.</p>';
      $('.sx-count').textContent = all.length === data.classes.length ? `${all.length} classes` : `${all.length} of ${data.classes.length} classes`;
      const mb = $('.sx-more'); mb.hidden = ks.length >= all.length; mb.textContent = `Show all ${all.length} classes`;
    }

    const value = c => `<ul class="sx-value">${[
      c.amt && c.nfree ? `<b>${c.nfree} lesson${c.nfree > 1 ? 's' : ''} free</b> to try before you buy` : !c.amt ? '<b>Free</b>, offered on d\u0101na' : '',
      `<b>${c.n} lessons</b>${c.mins ? `, about ${hours(c.mins)} of practice and teaching` : ''}`,
      '<b>Yours for life</b>: one payment, no subscription', 'On your phone, tablet and computer, in the Sadhama app', '<b>Works offline</b>: download the talks and readings for retreats, flights and places with no signal',
      c.amt ? `<b>14-day refund</b> if it isn't right for you, as long as you've watched no more than a quarter` : ''].filter(Boolean).map(t => `<li>${t}</li>`).join('')}</ul>`;
    const buyRow = c => `${c.amt ? `<b>${money(c.amt)}</b><button class="sx-btn" data-buy="${esc(c.id)}">Buy the course</button>` : `<b>Free</b>`}
          <a class="sx-btn ${c.amt ? 'sx-ghost' : ''}" href="${appLink(c.id)}" target="_blank" rel="noopener">${c.amt ? (c.nfree ? `Try ${c.nfree} free lesson${c.nfree > 1 ? 's' : ''}` : 'See it in the app') : 'Start in the app'}</a>`;
    function openCourse(c) {
      const byStage = (c.stages || []).map(s => ({ t: s.title, ls: (s.lessons || []).filter(l => !l.hidden) })).filter(s => s.ls.length);
      dlg.innerHTML = `<div class="sx-dtop"><button class="sx-x" aria-label="Close">\u00d7</button></div>${pic(cover(c), 'sx-hero')}
        <div class="sx-d"><p class="sx-k">${TOPICS[c.topic]} \u00b7 ${c.n} lessons${c.mins ? ' \u00b7 ' + hours(c.mins) : ''}</p><h2>${esc(c.title)}</h2>
        ${c.sub && c.sub !== c.desc ? `<p class="sx-lede">${esc(plain(c.sub))}</p>` : ''}
        <div class="sx-buybar">${buyRow(c)}</div>
        ${value(c)}
        <h3>About the course</h3><div class="sx-desc">${descHtml(c)}</div>
        <h3>What's inside</h3>${byStage.map((s, i) => `<details class="sx-stage"${i === 0 ? ' open' : ''}><summary>${esc(s.t)} <span>${s.ls.length} lesson${s.ls.length > 1 ? 's' : ''}</span></summary><ol>${s.ls.map(l => `<li><span>${esc(l.title)}</span><small>${esc([l.kind, l.dur].filter(Boolean).join(' \u00b7 '))}${l.free && c.amt ? ' <em>Free</em>' : ''}</small></li>`).join('')}</ol></details>`).join('')}
        ${c.amt ? `<p class="sx-guar"><b>Our promise.</b> ${esc((c.n - c.nfree) <= 1 ? "If it isn't right for you, write to us within 14 days of buying for a full refund, as long as you haven't started it yet." : `If it isn't right for you, write to us within 14 days of buying for a full refund, as long as you've opened no more than a quarter of the paid lessons (${Math.floor((c.n - c.nfree) / 4)} of ${c.n - c.nfree} here).`)}</p>` : '<p class="sx-guar"><b>Free, offered on d\u0101na.</b> If it helps you, you can give a little back in the app.</p>'}
        <div class="sx-endbuy">${buyRow(c)}</div></div>`;
      show('course=' + c.id);
    }
    function openClass(k) {
      dlg.innerHTML = `<div class="sx-dtop"><button class="sx-x" aria-label="Close">\u00d7</button></div>${pic(k.photo, 'sx-hero')}
        <div class="sx-d"><p class="sx-k">${esc(['Yoga class with Dmitry', k.mins && k.mins + ' min', k.level].filter(Boolean).join(' \u00b7 '))}</p><h2>${esc(k.title)}</h2>
        <div class="sx-buybar">${k.amt ? `<b>${money(k.amt)}</b><button class="sx-btn" data-buy="${esc(k.id)}">Buy this class</button>` : `<b>Free</b><a class="sx-btn" href="${appLink(k.id)}" target="_blank" rel="noopener">Start in the app</a>`}
          ${data.pass && k.amt ? `<button class="sx-btn sx-ghost" data-buy="${esc(data.pass.id)}">All ${nPaid} paid classes \u00b7 ${money(data.pass.amt)}</button>` : ''}</div>
        ${k.desc ? `<p>${esc(plain(k.desc))}</p>` : ''}
        <dl class="sx-facts">${[['Style', k.style], ['Level', k.level], ['Length', k.mins && k.mins + ' minutes'], ['Focus', k.focus], ['You need', k.props]].filter(x => x[1]).map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
        ${!k.amt ? '<p class="sx-guar"><b>Free, offered on d\u0101na.</b> Practise it as often as you like in the Sadhama app.</p>' : `<p class="sx-guar"><b>Yours for life</b>, to practise as often as you like in the Sadhama app. If it isn't right for you, write to us within 14 days of buying for a full refund, as long as you haven't started the class yet (with the pass: no more than a quarter of the classes).</p>`}
        ${data.pass && k.amt ? `<p class="sx-upsell">Love practising with Dmitry? <b>The all-classes pass gives you all ${nPaid} paid classes for ${money(data.pass.amt)}</b>, and every new one as it arrives.</p>` : ''}</div>`;
      show('class=' + k.id);
    }
    function show(h) {
      if (location.hash.slice(1) !== h) history.replaceState(null, '', '#' + h);
      if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
    }
    dlg.addEventListener('close', () => { if (/^#(course|class)=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); });
    dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('.sx-x')) dlg.close(); });
    const go = w => { const t = $(`[data-sec=${w}]`); window.scrollTo({ top: t.getBoundingClientRect().top + scrollY - 96, behavior: 'smooth' }); };

    root.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.go) go(t.dataset.go);
      else if ('topic' in t.dataset) { st.topic = t.dataset.topic; draw(); }
      else if (t.dataset.c) openCourse(data.courses.find(c => c.id === t.dataset.c));
      else if (t.dataset.k) openClass(data.classes.find(k => k.id === t.dataset.k));
      else if (t.dataset.buy) buy(t.dataset.buy, t);
      else if (t.classList.contains('sx-more')) { st.more = true; draw(); }
    });
    $('[data-q]').addEventListener('input', e => { st.q = e.target.value.trim(); draw(); });
    $('[data-style]').addEventListener('change', e => { st.style = e.target.value; draw(); });
    $('[data-len]').addEventListener('change', e => { st.len = e.target.value; draw(); });
    // the jump buttons show which part of the page you are in
    if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) $$('[data-go]').forEach(b => b.setAttribute('aria-current', b.dataset.go === x.target.dataset.sec)); }), { rootMargin: '-40% 0px -55% 0px' }); $$('[data-sec]').forEach(x => io.observe(x)); }
    draw();
    // deep links: #course=<id>, #class=<id>, #classes
    const m = location.hash.match(/^#(course|class)=([\w-]+)/);
    if (location.hash === '#classes') setTimeout(() => go('classes'), 50);
    if (m) { const c = m[1] === 'course' && data.courses.find(x => x.id === m[2]), k = m[1] === 'class' && data.classes.find(x => x.id === m[2]);
      if (k) openClass(k); else if (c) openCourse(c); }
  }

  ROOTS.forEach(r => { r.classList.add('sx'); r.innerHTML = '<div class="sx-grid sx-loading">' + '<div class="sx-card"><div class="sx-img sx-skel"></div><div class="sx-body"><p>&nbsp;</p><p>&nbsp;</p></div></div>'.repeat(3) + '</div>'; });
  load().then(d => {
    if (!d.courses.length && !d.classes.length) throw new Error('empty');
    ROOTS.forEach(r => mount(r, d));
  }).catch(() => ROOTS.forEach(r => { r.innerHTML = `<p class="sx-err">The courses could not load just now. Open them in <a href="${API}/app/#courses">the Sadhama app</a>, or refresh this page.</p>`; }));
})();
