/* Sadhama shop: the app's courses and single yoga classes, for any web page (vipassanaretreat.com/courses and sadhama.com).
   Put <div data-sadhama-shop></div> on a page and load this script. It reads the same catalogue the app does
   (/api/catalog, /app/courses.json, /api/classes), takes payment with the same Stripe checkout (/api/checkout), and after
   payment the buyer lands in the Sadhama app with the course unlocked. Its server is the site the script came from,
   or data-api="https://\u2026" on the div. Optional: data-tab="classes" opens on the yoga classes. */
(function () {
  const me = document.currentScript, ROOTS = document.querySelectorAll('[data-sadhama-shop]');
  if (!ROOTS.length) return;
  const API = (ROOTS[0].dataset.api || (me && me.src ? new URL(me.src).origin : location.origin)).replace(/\/$/, '');
  if (!document.querySelector('link[data-sx-css]')) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.sxCss = '1';
    l.href = (me && me.src ? me.src.replace(/shop\.js(\?.*)?$/, 'shop.css') : API + '/assets/shop.css') + '?v=1'; document.head.appendChild(l);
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
  // course covers and class frames often carry their own title text: always show them whole (contain), over a soft blur of the same picture
  const pic = (u, cls, inner) => `<div class="${cls} sx-fit" style="--bg:url('${esc(u)}')"><img src="${esc(u)}" alt="" loading="lazy" decoding="async">${inner || ''}</div>`;
  const lessons = c => (c.stages || []).flatMap(s => s.lessons || []).filter(l => !l.hidden);
  const minsOf = d => { d = String(d || ''); const h = d.match(/(\d+)\s*h/), m = d.match(/(\d+)\s*min/); return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0); };
  const hours = m => m >= 90 ? `${Math.round(m / 6) / 10} hours` : m ? `${m} min` : '';
  const plain = h => { const d = document.createElement('div'); d.innerHTML = String(h || '').replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi, ''); return d.textContent.trim(); };
  const paras = (c) => { const t = c.descHtml ? Array.from(new DOMParser().parseFromString(c.descHtml, 'text/html').body.querySelectorAll('p,li,h3,h4')).map(n => n.textContent.trim()).filter(Boolean) : [];
    return (t.length ? t : [c.desc || c.sub || '']).slice(0, 12); };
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
    const st = { tab: root.dataset.tab === 'classes' ? 'classes' : 'courses', topic: '', style: '', len: '', q: '' };
    const styles = [...new Set(data.classes.map(k => k.style).filter(Boolean))].sort();
    const worth = data.classes.reduce((t, k) => t + k.amt, 0);
    root.classList.add('sx');
    root.innerHTML = `
      <div class="sx-tabs" role="tablist" aria-label="What to browse">
        <button role="tab" data-tab="courses">Courses <span>${data.courses.length}</span></button>
        <button role="tab" data-tab="classes">Yoga classes <span>${data.classes.length}</span></button>
      </div>
      <ul class="sx-trust"><li>Lifetime access</li><li>Phone, tablet and computer</li><li>7-day full refund</li><li>Secure payment by Stripe</li></ul>
      <div class="sx-panel" data-p="courses">
        <div class="sx-chips" role="group" aria-label="Topic"><button data-topic="" aria-pressed="true">All</button>${Object.entries(TOPICS).filter(([k]) => data.courses.some(c => c.topic === k)).map(([k, v]) => `<button data-topic="${k}" aria-pressed="false">${v}</button>`).join('')}</div>
        <div class="sx-grid sx-courses"></div>
      </div>
      <div class="sx-panel" data-p="classes" hidden>
        ${data.pass ? `<section class="sx-pass"><div><p class="sx-k">The all-classes pass</p><h3>${esc(data.pass.title)}, yours for life</h3>
          <p>${esc(data.pass.note || 'Every class, including each new one as it arrives.')} ${data.classes.length} classes${worth > data.pass.amt ? `, worth ${money(worth)} one by one` : ''}.</p></div>
          <div class="sx-pass-buy"><b>${money(data.pass.amt)}</b><button class="sx-btn" data-buy="${esc(data.pass.id)}">Get every class</button></div></section>` : ''}
        <div class="sx-filters">
          <label class="sx-search"><span class="sx-sr">Search classes</span><input type="search" placeholder="Search: hips, morning, breath\u2026" data-q></label>
          <select data-style aria-label="Style"><option value="">Every style</option>${styles.map(s => `<option>${esc(s)}</option>`).join('')}</select>
          <select data-len aria-label="Length">${LEN.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
        </div>
        <p class="sx-count" aria-live="polite"></p>
        <div class="sx-grid sx-classes"></div>
      </div>
      <ol class="sx-how"><li><b>Choose</b> a course or a class. Many courses start with free lessons.</li><li><b>Pay once</b>, securely by card, Apple Pay or Google Pay.</li><li><b>Practise</b> in the Sadhama app straight away, on any device, for life.</li></ol>
      <dialog class="sx-dlg" aria-label="Details"></dialog>`;
    const $ = s => root.querySelector(s), $$ = s => root.querySelectorAll(s), dlg = $('.sx-dlg');

    const courseCard = c => `<article class="sx-card">
      <button class="sx-open" data-c="${esc(c.id)}" aria-label="${esc(c.title)}: details">${pic(cover(c), 'sx-img')}</button>
      <div class="sx-body"><p class="sx-badges"><span class="sx-tag">${c.amt ? money(c.amt) : 'Free'}</span>${c.amt && c.nfree ? `<span class="sx-free">${c.nfree} free lesson${c.nfree > 1 ? 's' : ''}</span>` : ''}</p><p class="sx-k">${TOPICS[c.topic]}</p><h3><button class="sx-link" data-c="${esc(c.id)}">${esc(c.title)}</button></h3>
        <p class="sx-sub">${esc(plain(c.sub || c.desc).slice(0, 140))}</p>
        <p class="sx-meta">${c.n} lessons${c.mins ? ' \u00b7 ' + hours(c.mins) : ''}</p></div></article>`;
    const classCard = k => `<article class="sx-card sx-kc">
      <button class="sx-open" data-k="${esc(k.id)}" aria-label="${esc(k.title)}: details">${pic(k.photo, 'sx-img sx-wide')}</button>
      <div class="sx-body"><p class="sx-badges"><span class="sx-tag">${k.amt ? money(k.amt) : 'Free'}</span>${k.mins ? `<span class="sx-dur">${k.mins} min</span>` : ''}</p><p class="sx-k">${esc([k.style, k.level].filter(Boolean).join(' \u00b7 '))}</p><h3><button class="sx-link" data-k="${esc(k.id)}">${esc(k.title)}</button></h3>
        ${k.focus ? `<p class="sx-sub">Focus: ${esc(k.focus)}</p>` : ''}${k.props ? `<p class="sx-meta">You need: ${esc(k.props)}</p>` : ''}</div></article>`;

    function draw() {
      $$('[role=tab]').forEach(b => { const on = b.dataset.tab === st.tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
      $$('.sx-panel').forEach(p => { p.hidden = p.dataset.p !== st.tab; });
      $$('[data-topic]').forEach(b => b.setAttribute('aria-pressed', b.dataset.topic === st.topic));
      $('.sx-courses').innerHTML = data.courses.filter(c => !st.topic || c.topic === st.topic).map(courseCard).join('') || '<p>No courses here yet.</p>';
      const q = st.q.toLowerCase(), ks = data.classes.filter(k => (!st.style || k.style === st.style) && lenOk(k, st.len) && (!q || [k.title, k.desc, k.focus, k.style, k.level].join(' ').toLowerCase().includes(q)));
      $('.sx-classes').innerHTML = ks.map(classCard).join('') || '<p>No class matches. Try another length or style.</p>';
      $('.sx-count').textContent = ks.length === data.classes.length ? `${ks.length} classes` : `${ks.length} of ${data.classes.length} classes`;
    }

    function openCourse(c) {
      const L = lessons(c), byStage = (c.stages || []).map(s => ({ t: s.title, ls: (s.lessons || []).filter(l => !l.hidden) })).filter(s => s.ls.length);
      dlg.innerHTML = `${pic(cover(c), 'sx-hero', '<button class="sx-x" aria-label="Close">\u00d7</button>')}
        <div class="sx-d"><p class="sx-k">${TOPICS[c.topic]} \u00b7 ${c.n} lessons${c.mins ? ' \u00b7 ' + hours(c.mins) : ''}</p><h2>${esc(c.title)}</h2>
        ${c.sub && c.sub !== c.desc ? `<p class="sx-lede">${esc(plain(c.sub))}</p>` : ''}
        <div class="sx-buybar">${c.amt ? `<b>${money(c.amt)}</b><button class="sx-btn" data-buy="${esc(c.id)}">Buy the course</button>` : `<b>Free</b>`}
          <a class="sx-btn ${c.amt ? 'sx-ghost' : ''}" href="${appLink(c.id)}" target="_blank" rel="noopener">${c.amt ? (c.nfree ? `Try ${c.nfree} free lesson${c.nfree > 1 ? 's' : ''}` : 'See it in the app') : 'Start in the app'}</a></div>
        ${paras(c).map(t => `<p>${esc(t)}</p>`).join('')}
        <h3>What's inside</h3>${byStage.map((s, i) => `<details class="sx-stage"${i === 0 ? ' open' : ''}><summary>${esc(s.t)} <span>${s.ls.length} lesson${s.ls.length > 1 ? 's' : ''}</span></summary><ol>${s.ls.map(l => `<li><span>${esc(l.title)}</span><small>${esc([l.kind, l.dur].filter(Boolean).join(' \u00b7 '))}${l.free && c.amt ? ' <em>Free</em>' : ''}</small></li>`).join('')}</ol></details>`).join('')}
        ${c.amt ? `<p class="sx-guar">${esc(c.guarantee || "Try it for a week. If it isn't right for you, write within 7 days and we will refund you in full.")}</p>` : '<p class="sx-guar">Free, offered on d\u0101na. If it helps you, you can give a little back in the app.</p>'}
        </div>`;
      show('course=' + c.id);
    }
    function openClass(k) {
      dlg.innerHTML = `${pic(k.photo, 'sx-hero', '<button class="sx-x" aria-label="Close">\u00d7</button>')}
        <div class="sx-d"><p class="sx-k">${esc(['Yoga class with Dmitry', k.mins && k.mins + ' min', k.level].filter(Boolean).join(' \u00b7 '))}</p><h2>${esc(k.title)}</h2>
        <div class="sx-buybar">${k.amt ? `<b>${money(k.amt)}</b><button class="sx-btn" data-buy="${esc(k.id)}">Buy this class</button>` : '<b>Free</b>'}
          ${data.pass ? `<button class="sx-btn sx-ghost" data-buy="${esc(data.pass.id)}">All classes \u00b7 ${money(data.pass.amt)}</button>` : ''}</div>
        ${k.desc ? `<p>${esc(plain(k.desc))}</p>` : ''}
        <dl class="sx-facts">${[['Style', k.style], ['Level', k.level], ['Length', k.mins && k.mins + ' minutes'], ['Focus', k.focus], ['You need', k.props]].filter(x => x[1]).map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
        <p class="sx-guar">Yours for life, to practise as often as you like in the Sadhama app. If it isn't right for you, write within 7 days for a full refund.</p></div>`;
      show('class=' + k.id);
    }
    function show(h) {
      if (location.hash.slice(1) !== h) history.replaceState(null, '', '#' + h);
      if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
    }
    dlg.addEventListener('close', () => { if (/^#(course|class)=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); });
    dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('.sx-x')) dlg.close(); });

    root.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.tab) { st.tab = t.dataset.tab; draw(); }
      else if ('topic' in t.dataset) { st.topic = t.dataset.topic; draw(); }
      else if (t.dataset.c) openCourse(data.courses.find(c => c.id === t.dataset.c));
      else if (t.dataset.k) openClass(data.classes.find(k => k.id === t.dataset.k));
      else if (t.dataset.buy) buy(t.dataset.buy, t);
    });
    root.querySelector('[role=tablist]').addEventListener('keydown', e => {
      if (!/Arrow(Left|Right)/.test(e.key)) return; st.tab = st.tab === 'courses' ? 'classes' : 'courses'; draw(); root.querySelector(`[data-tab=${st.tab}]`).focus();
    });
    $('[data-q]').addEventListener('input', e => { st.q = e.target.value.trim(); draw(); });
    $('[data-style]').addEventListener('change', e => { st.style = e.target.value; draw(); });
    $('[data-len]').addEventListener('change', e => { st.len = e.target.value; draw(); });
    draw();
    // deep links: #course=<id>, #class=<id>, #classes
    const m = location.hash.match(/^#(course|class)=([\w-]+)/);
    if (location.hash === '#classes') { st.tab = 'classes'; draw(); }
    if (m) { const c = m[1] === 'course' && data.courses.find(x => x.id === m[2]), k = m[1] === 'class' && data.classes.find(x => x.id === m[2]);
      if (k) { st.tab = 'classes'; draw(); openClass(k); } else if (c) openCourse(c); }
  }

  ROOTS.forEach(r => { r.classList.add('sx'); r.innerHTML = '<div class="sx-grid sx-loading">' + '<div class="sx-card"><div class="sx-img sx-skel"></div><div class="sx-body"><p>&nbsp;</p><p>&nbsp;</p></div></div>'.repeat(3) + '</div>'; });
  load().then(d => {
    if (!d.courses.length && !d.classes.length) throw new Error('empty');
    ROOTS.forEach(r => mount(r, d));
  }).catch(() => ROOTS.forEach(r => { r.innerHTML = `<p class="sx-err">The courses could not load just now. Open them in <a href="${API}/app/#courses">the Sadhama app</a>, or refresh this page.</p>`; }));
})();
