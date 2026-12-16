// The Vikruti check-in at /dosha: what is out of balance right now (Vata, Pitta or Kapha raised), the result, and the course.
// Everything runs in the page: the answers stay on this device, and the result lives in the address (#r=…) so it can be reloaded or shared.
(() => {
  const $ = (s, el = document) => el.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const D = ['v', 'p', 'k'], NAME = { v: 'Vata', p: 'Pitta', k: 'Kapha' }, ELEM = { v: 'air and space', p: 'fire and water', k: 'earth and water' };

  // Each answer: [what they tap, how we say it back to them]. Order: Vata, Pitta, Kapha; the fourth answer is always "fine".
  const { Q, FINE, NATURE, COURSE, R } = window.DOSHA;   // the questions and result pages: functions/_lib/dosha.json (the plan email uses the same text)
  // Vata is written in full; Pitta, Kapha and "mostly in balance" follow after Dmitry's notes.
  const SOON = { p: 'Pitta', k: 'Kapha', b: 'balanced' };

  const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const track = (ev, extra) => { try { navigator.sendBeacon && navigator.sendBeacon('/api/lead', JSON.stringify(Object.assign({ ev }, extra || {}))); } catch (e) { } };
  const root = $('#dq'); if (!root) return;
  let ans = [], step = 0;

  const show = id => { root.querySelectorAll('[data-view]').forEach(v => v.hidden = v.dataset.view !== id); document.body.classList.toggle('dq-in', id !== 'start'); if (id !== 'start') window.scrollTo(0, 0); };
  const total = Q.length + NATURE.length;

  function question() {
    const nat = step >= Q.length, q = nat ? NATURE[step - Q.length] : Q[step];
    const opts = nat ? q[1].map((t, i) => [t, i]) : q[1].map((a, i) => [a[0], i]).concat([[FINE, 3]]);
    const pct = Math.round(step / total * 100);
    $('[data-view=quiz]', root).innerHTML = `
      <div class="dq-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${step}"><span style="width:${pct}%"></span></div>
      <p class="dq-step">${nat ? `Your nature · optional · ${step - Q.length + 1} of ${NATURE.length}` : `${step + 1} of ${Q.length}`}${step === 7 ? ' · <b>Halfway. Your picture is taking shape.</b>' : ''}</p>
      ${nat && step === Q.length ? '<p class="dq-note">That was the last question about now. Three quick ones about the nature you were born with let us tell your state apart from your constitution.</p>' : ''}
      <h2 class="dq-q">${nat ? '' : '<span class="dq-pre">In the last few weeks…</span>'}${esc(q[0])}</h2>
      <div class="dq-opts">${opts.map(([t, i]) => `<button type="button" class="dq-opt${ans[step] === i ? ' on' : ''}${i === 3 ? ' fine' : ''}" data-i="${i}">${esc(t)}</button>`).join('')}</div>
      <div class="dq-nav">${step ? '<button type="button" class="dq-back">← Back</button>' : '<span></span>'}${nat ? '<button type="button" class="dq-skip">Skip to my result →</button>' : ''}</div>`;
    root.querySelectorAll('.dq-opt').forEach(b => b.onclick = () => { ans[step] = +b.dataset.i; next(); });
    const bk = $('.dq-back', root); if (bk) bk.onclick = () => { step--; question(); };
    const sk = $('.dq-skip', root); if (sk) sk.onclick = finish;
    $('.dq-q', root).focus({ preventScroll: true });
  }
  function next() { step++; if (step === 1) track('start'); if (step >= total) return finish(); question(); window.scrollTo(0, 0); }

  function finish() {
    const s = { v: 0, p: 0, k: 0 }, n = { v: 0, p: 0, k: 0 }, ticked = [];
    Q.forEach((_, i) => { const a = ans[i]; if (a != null && a < 3) { s[D[a]]++; ticked.push(i + ':' + a); } });
    NATURE.forEach((_, i) => { const a = ans[Q.length + i]; if (a != null) n[D[a]]++; });
    const nat = Object.values(n).some(x => x) ? D.slice().sort((a, b) => n[b] - n[a])[0] : '';
    const h = `#r=v${s.v}p${s.p}k${s.k}${nat ? 'n' + nat : ''}&t=${ticked.join(',')}`;
    track('finish', { scores: s, nature: nat });
    history.replaceState(null, '', h); result(h);
  }

  function parse(h) {
    const m = /r=v(\d+)p(\d+)k(\d+)(?:n([vpk]))?/.exec(h); if (!m) return null;
    const t = (/[&#]t=([\d:,]*)/.exec(h) || [])[1] || '';
    return { s: { v: +m[1], p: +m[2], k: +m[3] }, nat: m[4] || '', t: t.split(',').filter(Boolean).map(x => x.split(':').map(Number)).filter(([q, a]) => Q[q] && a < 3) };
  }

  function result(h) {
    const r = parse(h); if (!r) return start();
    const { s, nat } = r, order = D.slice().sort((a, b) => s[b] - s[a]), top = s[order[0]] > 3 ? order[0] : 'b', sec = order[1];
    const dual = top !== 'b' && s[sec] >= 4 && s[top] - s[sec] <= 1;
    const level = top === 'b' ? 'mild' : s[top] >= 8 ? 'strong' : 'clear';
    const said = r.t.filter(([, a]) => top === 'b' || D[a] === top).map(([q, a]) => Q[q][1][a][1]);
    const C = R[top], cid = COURSE[top];
    const bars = D.map(d => `<div class="dq-bar${d === top ? ' top' : ''}"><span class="dq-bl">${NAME[d]}</span><span class="dq-bt"><i style="width:${Math.round(s[d] / Q.length * 100)}%"></i></span><b>${s[d]}</b></div>`).join('');
    const listSaid = said.length ? said.slice(0, 6) : [];
    const sentence = listSaid.length > 1 ? listSaid.slice(0, -1).join(', ') + ' and ' + listSaid.at(-1) : listSaid[0] || '';
    const natBox = nat && top !== 'b' ? (nat === top
      ? `<p>By nature you lean ${NAME[nat]} too. That is common: the dosha we are born with is the one that most easily runs too high. The practice is the same, and it will serve you for life.</p>`
      : `<p>By nature you lean <b>${NAME[nat]}</b>. The check-in says the trouble now is <b>${NAME[top]}</b>. That is good news: a state can change in days, and this course works on the state, not on who you are.</p>`)
      : '<p>Ayurveda looks at two things. <b>Prakruti</b> is the nature you were born with, and it does not change. <b>Vikruti</b> is how your doshas sit today, shaped by season, food, sleep and stress. This check-in reads your vikruti, because that is what you can change, and what makes you feel well or unwell now.</p>';
    const view = $('[data-view=result]', root);
    if (!C) {   // preview: only the Vata page is written so far
      view.innerHTML = `<div class="dq-res-top"><p class="dq-k">Your Ayurveda check-in</p><h2>${top === 'b' ? 'You are mostly in balance' : `Right now, your ${NAME[top]} is running high`}</h2><div class="dq-bars">${bars}</div>
        <p class="dq-note">Preview: the full ${SOON[top]} page is written after Dmitry's notes on the Vata page. <a href="#r=v9p4k2np&t=0:0,1:0,4:0,7:0,9:0,10:0,13:0,14:0,11:0" data-demo>See the Vata page →</a></p>
        <p><a class="btn ghost" href="/app/?c=${cid}#courses">See the course in the app</a> <button type="button" class="btn ghost dq-again">Take it again</button></p></div>`;
    } else {
      view.innerHTML = `
      <div class="dq-res-top"><p class="dq-k">Your Ayurveda check-in · ${level} imbalance</p>
        <h2>${C.head}</h2><p class="lede">${C.line}</p><div class="dq-bars">${bars}</div>
        ${dual ? `<p class="dq-note">${NAME[sec]} is raised almost as much. The Vata practice comes first, because when Vata settles the other doshas follow; the course shows how to keep ${NAME[sec]} cool along the way.</p>` : ''}
        <p class="small muted">This is a self check-in, not a diagnosis. For pain or symptoms that last, please see your doctor.</p></div>
      ${sentence ? `<section class="dq-sec"><h3>What you told us</h3><p class="dq-said">You said ${esc(sentence)}. Each of these is a classic sign of ${NAME[top]} out of balance.</p></section>` : ''}
      <section class="dq-sec">${C.what}<div class="dq-box"><h3>Your nature and your state</h3>${natBox}</div></section>
      <section class="dq-sec"><h3>Why it happens</h3><div class="dq-why">${C.why.map(([t, d]) => `<div><b>${t}</b><p>${d}</p></div>`).join('')}</div><p class="muted">None of this is a failing. It is what modern life does to ${NAME[top]}.</p></section>
      <section class="dq-sec dq-tips"><p class="dq-k">Your gift</p><h3>Five things to do this week</h3><ol>${C.tips.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('')}</ol>
        <form class="dq-mail" novalidate><label for="dq-e">Send these five tips, and your result, to your inbox</label><div><input id="dq-e" type="email" placeholder="Your email" autocomplete="email" required><button class="btn ghost" type="submit">Send me my plan</button></div><p class="small muted dq-mmsg" role="status"></p></form></section>
      <section class="dq-sec dq-bridge"><h3>Why tips are not enough</h3>${C.bridge}</section>
      <section class="dq-sec dq-course"><div class="dq-cover" style="background-image:url('/api/media?course=${cid}&file=cover.jpg')"></div><div>
        <p class="dq-k">The 7-day course</p><h3>Primal Vitality: settle Vata in seven days</h3>
        <p>A short daily practice with Dmitry and Karen in the Sadhama app: yoga and breath for your state, food and herbs, and a simple routine that holds it all together. About 30 to 45 minutes a day.</p>
        <ol class="dq-days">${C.days.map(([t, d], i) => `<li><span>Day ${i + 1}</span><b>${t}</b><em>${d}</em></li>`).join('')}</ol>
        <div class="dq-buy"><a class="btn book" href="/app/?c=${cid}#courses" data-go>Start free in the app</a><span><b>£88</b> for the full course · the first five lessons are free · lifetime access</span></div></div></section>
      <section class="dq-sec dq-who"><h3>Your teachers</h3><div class="dq-people">
        <div><img src="/img/dmitry-portrait-sm.jpg" alt="Dmitry Glazkov smiling" loading="lazy"><b>Dmitry Glazkov</b><p>Yoga and meditation teacher, trained in Hatha and Original Kundalini yoga and in Ayurveda, and a student of Insight Vipassana for many years. He leads Sadhama's retreats by the Thames.</p></div>
        <div><img src="/img/karen-chef-sm.jpg" alt="Karen Buckland, chef" loading="lazy" style="object-position:62% 20%"><b>Karen Buckland</b><p>Once head chef of one of London's oldest vegetarian restaurants, now cooking Ayurvedically. She writes the food, recipes and menus for every Sadhama course.</p></div></div></section>
      <section class="dq-sec"><h3>What students say</h3>${C.quotes.map(([q, w]) => `<blockquote class="dq-q2"><p>“${q}”</p><cite>${w}</cite></blockquote>`).join('')}</section>
      <section class="dq-sec"><h3>Questions</h3>
        <details><summary>How long does it take each day?</summary><p>About 30 to 45 minutes: a yoga or breath practice and a short lesson. Days can be repeated or spread out; the course is yours for life.</p></details>
        <details><summary>Do I need yoga experience?</summary><p>No. Every practice is shown step by step, and it starts gently. If you have practised for years, you will learn to fit your practice to your state.</p></details>
        <details><summary>What if two doshas are raised?</summary><p>Start with the one that scored highest. Day one shows how to keep the second in check, and most people find it settles too.</p></details>
        <details><summary>What if my result changes?</summary><p>It should: that is the point. Take the check-in again on day seven. If a different dosha rises later in the year, the course for it is there too.</p></details>
        <details><summary>And if it is not for me?</summary><p>Write to us within seven days and we will refund you in full.</p></details></section>
      <section class="dq-sec dq-end"><h3>Give the wind somewhere to settle</h3><p>Seven days, a few minutes each morning and evening, and a rhythm your body will remember.</p><p><a class="btn book" href="/app/?c=${cid}#courses" data-go>Start free in the app</a></p><p class="small"><button type="button" class="dq-again linkish">Take the check-in again</button></p></section>`;
      const f = $('.dq-mail', view); f.onsubmit = async e => {
        e.preventDefault(); const em = $('#dq-e', f).value.trim(), msg = $('.dq-mmsg', f);
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { msg.textContent = 'Please check the email address.'; return; }
        msg.textContent = 'Sending…';
        try { const x = await fetch('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: em, source: 'dosha', vikruti: top, level, scores: s, nature: nat }) });
          const j = x.ok ? await x.json().catch(() => ({})) : null;
          msg.textContent = !x.ok ? 'Sorry, that did not go through. Please try again later.' : j.sent ? 'Thank you. Your plan is on its way to your inbox.' : 'Thank you, we have your details.'; }
        catch (err) { msg.textContent = 'Sorry, that did not go through. Please try again later.'; }
      };
      view.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', () => track('course', { vikruti: top })));
    }
    view.querySelectorAll('.dq-again').forEach(b => b.onclick = () => { history.replaceState(null, '', location.pathname); ans = []; step = 0; show('quiz'); question(); });
    const demo = $('[data-demo]', view); if (demo) demo.onclick = e => { e.preventDefault(); history.replaceState(null, '', demo.getAttribute('href')); result(demo.getAttribute('href')); };
    show('result'); store.set('dq-last', h);
  }

  function start() { show('start'); $('.dq-go', root).onclick = () => { ans = []; step = 0; show('quiz'); question(); window.scrollTo(0, 0); };
    const last = store.get('dq-last'), l = $('.dq-last', root); if (last && l) { l.hidden = false; l.onclick = () => { history.replaceState(null, '', last); result(last); }; } }

  if (/r=v\d/.test(location.hash)) result(location.hash); else start();
})();
