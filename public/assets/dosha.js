// The Sadhama Ayurveda check-in: what is out of balance right now (vikruti: Vata, Pitta or Kapha raised), the result, and the course.
// Works on any page, like the shop: put <div data-sadhama-dosha></div> on the page and load this script (sadhama.com/dosha does).
// Its server is the site the script came from, or data-api="https://…" on the div. The questions and result pages are in
// functions/_lib/dosha.json, served as assets/dosha-data.js (the plan email in functions/api/lead.js uses the same text).
// The answers stay on the device; the result lives in the address (#r=v9p4k2np&t=q:a,…) so it can be reloaded or shared.
(() => {
  const me = document.currentScript, root = document.querySelector('[data-sadhama-dosha]'); if (!root) return;
  const API = (root.dataset.api || (me && me.src ? new URL(me.src).origin : location.origin)).replace(/\/$/, '');
  const V = (me && me.src && /[?&]v=([\w.]+)/.exec(me.src) || [])[1] || '1';
  if (!document.querySelector('link[data-dq-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.dqCss = '1'; l.href = `${API}/assets/dosha.css?v=${V}`; document.head.appendChild(l); }
  const go = () => window.DOSHA ? init(window.DOSHA) : setTimeout(go, 40);
  if (!window.DOSHA) { const s = document.createElement('script'); s.src = `${API}/assets/dosha-data.js?v=${V}`; document.head.appendChild(s); }
  go();

  function init({ Q, FINE, NATURE, COURSE, DAYPICS, R }) {
    const $ = (s, el = root) => el.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const D = ['v', 'p', 'k'], NAME = { v: 'Vata', p: 'Pitta', k: 'Kapha' };
    const img = n => `${API}/img/${n}-sm.jpg`, pic = n => /^pv-/.test(n) ? `${API}/assets/sadhama-com/${n}.jpg` : img(n);
    const app = id => `${API}/app/?c=${id}#courses`;
    const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
    const track = (ev, extra) => { try { navigator.sendBeacon && navigator.sendBeacon(`${API}/api/lead`, JSON.stringify(Object.assign({ ev }, extra || {}))); } catch (e) { } };
    // a small drawing for each dosha: wind for Vata, flame for Pitta, a drop above the hills for Kapha
    const EMB = {
      v: '<path d="M8 22c10 0 16-4 22-4s7 6 2 7-6-4 0-6" /><path d="M6 32c14 0 22-3 30-3s9 7 3 8-7-5 0-7"/><path d="M12 42c9 0 14-2 19-2s6 5 2 6-5-3 0-5"/>',
      p: '<path d="M28 8c3 9 13 13 13 25a13 13 0 0 1-26 0c0-7 5-10 6-16 3 4 3 8 2 11 4-4 6-11 5-20z"/><path d="M28 30c2 3 5 5 5 9a5 5 0 0 1-10 0c0-3 3-5 5-9z"/>',
      k: '<path d="M28 6c4 7 10 12 10 19a10 10 0 0 1-20 0c0-7 6-12 10-19z"/><path d="M4 50l13-14 9 9 8-7 18 12"/>'
    };
    const emblem = d => `<svg class="dq-emb" viewBox="0 0 56 56" aria-hidden="true"><defs><linearGradient id="dqg${d}" x1="0" x2="1"><stop offset="0" stop-color="#f79610"/><stop offset="1" stop-color="#f7310f"/></linearGradient></defs><g fill="none" stroke="url(#dqg${d})" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${EMB[d]}</g></svg>`;
    // the Ayurvedic clock: Kapha 6 to 10, Pitta 10 to 2, Vata 2 to 6, twice a day
    const clock = d => {
      const seg = [['k', 6], ['p', 10], ['v', 14], ['k', 18], ['p', 22], ['v', 2]], cx = 90, cy = 90, r = 62;
      const pt = (h, rr) => { const a = (h / 24) * 2 * Math.PI - Math.PI / 2; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; };
      const arc = h => { const [x1, y1] = pt(h, r), [x2, y2] = pt(h + 4, r); return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
      const lab = h => { const [x, y] = pt(h, r + 18); return `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}">${h % 12 || 12}${h < 12 ? 'am' : 'pm'}</text>`; };
      return `<svg class="dq-clock" viewBox="0 0 180 180" role="img" aria-label="Ayurvedic clock with the ${NAME[d]} hours highlighted"><defs><linearGradient id="dqc" x1="0" x2="1"><stop offset="0" stop-color="#f79610"/><stop offset="1" stop-color="#f7310f"/></linearGradient></defs>
        ${seg.map(([x, h]) => `<path d="${arc(h)}" fill="none" stroke="${x === d ? 'url(#dqc)' : 'var(--dq-line)'}" stroke-width="${x === d ? 16 : 9}"/>`).join('')}
        ${[2, 6, 10, 14, 18, 22].map(lab).join('')}<text class="dq-cl-c" x="90" y="88">${NAME[d]}</text><text class="dq-cl-s" x="90" y="105">hours</text></svg>`;
    };

    let ans = [], step = 0;
    const total = Q.length + NATURE.length;
    root.classList.add('dq');
    root.innerHTML = `<div data-view="start"></div><div data-view="quiz" hidden aria-live="polite"></div><div data-view="result" hidden></div>`;
    const show = id => { root.querySelectorAll('[data-view]').forEach(v => v.hidden = v.dataset.view !== id); if (id !== 'start') root.scrollIntoView({ block: 'start' }); };

    function start() {
      $('[data-view=start]').innerHTML = `
        <div class="dq-hero"><img src="${API}/img/meadow-salute.jpg" alt="Smiling yogis raising their arms to the sky in the summer meadow at Hardwick" fetchpriority="high"><div class="dq-hero-t"><p class="dq-k">Sadhama Ayurveda check-in</p><h1>What's out of balance in you right now?</h1><p>Fifteen questions about the last few weeks. In three minutes you will know which dosha is raised, why, and what to do about it this week.</p></div></div>
        <div class="dq-col dq-start"><h2>Your state, not just your type</h2>
        <p>Most dosha quizzes ask how you were born: your build, your bones, your nose. Ayurveda calls that <i>prakruti</i>, and it never changes. This check-in asks how you are <b>now</b>: sleep, digestion, skin, mood and energy. That is your <i>vikruti</i>, the imbalance you can feel, and the one you can change.</p>
        <div class="dq-three">${D.map(d => `<div>${emblem(d)}<b>${NAME[d]}</b><span>${R[d].el}</span></div>`).join('')}</div>
        <ul class="dq-points"><li>15 quick questions, about 3 minutes</li><li>Your result straight away, no email needed</li><li>Five practical things to do this week, from Dmitry and Karen</li></ul>
        <p><button type="button" class="dq-btn dq-go">Start the check-in</button> <button type="button" class="dq-link dq-last" hidden>See my last result</button></p>
        <p class="dq-small">A self check-in, not a diagnosis. Your answers stay on this device.</p></div>`;
      $('.dq-go').onclick = () => { ans = []; step = 0; show('quiz'); question(); };
      const last = store.get('dq-last'), l = $('.dq-last'); if (last && /r=v\d/.test(last)) { l.hidden = false; l.onclick = () => { history.replaceState(null, '', last); result(last); }; }
      show('start');
    }

    function question() {
      const nat = step >= Q.length, q = nat ? NATURE[step - Q.length] : Q[step];
      const opts = nat ? q[1].map((t, i) => [t, i]) : q[1].map((a, i) => [a[0], i]).concat([[FINE, 3]]);
      $('[data-view=quiz]').innerHTML = `<div class="dq-col">
        <div class="dq-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${step}"><span style="width:${Math.round(step / total * 100)}%"></span></div>
        <p class="dq-step">${nat ? `Your nature · optional · ${step - Q.length + 1} of ${NATURE.length}` : `${step + 1} of ${Q.length}`}${step === 7 ? ' · <b>Halfway. Your picture is taking shape.</b>' : ''}</p>
        ${nat && step === Q.length ? '<p class="dq-note">That was the last question about now. Three quick ones about the nature you were born with let us tell your state apart from your constitution.</p>' : ''}
        <h2 class="dq-q" tabindex="-1">${nat ? '' : '<span class="dq-pre">In the last few weeks…</span>'}${esc(q[0])}</h2>
        <div class="dq-opts">${opts.map(([t, i]) => `<button type="button" class="dq-opt${ans[step] === i ? ' on' : ''}${i === 3 && !nat ? ' fine' : ''}" data-i="${i}">${esc(t)}</button>`).join('')}</div>
        <div class="dq-nav">${step ? '<button type="button" class="dq-back">← Back</button>' : '<span></span>'}${nat ? '<button type="button" class="dq-skip">Skip to my result →</button>' : ''}</div></div>`;
      root.querySelectorAll('.dq-opt').forEach(b => b.onclick = () => { ans[step] = +b.dataset.i; step++; if (step === 1) track('start'); if (step >= total) return finish(); question(); root.scrollIntoView({ block: 'start' }); });
      const bk = $('.dq-back'); if (bk) bk.onclick = () => { step--; question(); };
      const sk = $('.dq-skip'); if (sk) sk.onclick = finish;
      $('.dq-q').focus({ preventScroll: true });
    }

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
      const C = R[top], cid = COURSE[top], N = top === 'b' ? '' : NAME[top];
      const said = r.t.filter(([, a]) => top !== 'b' && D[a] === top).map(([q, a]) => Q[q][1][a][1]).slice(0, 6);
      const sentence = said.length > 1 ? said.slice(0, -1).join(', ') + ' and ' + said.at(-1) : said[0] || '';
      const bars = D.map(d => `<div class="dq-bar${d === top ? ' top' : ''}"><span>${NAME[d]}</span><span class="dq-bt"><i style="width:${Math.max(2, Math.round(s[d] / Q.length * 100))}%"></i></span><b>${s[d]}</b></div>`).join('');
      const natBox = nat && top !== 'b' ? (nat === top
        ? `<p>By nature you lean ${NAME[nat]} too. That is common: the dosha we are born with is the one that most easily runs too high. The practice that settles it now will serve you for life.</p>`
        : `<p>By nature you lean <b>${NAME[nat]}</b>. The check-in says the trouble now is <b>${N}</b>. That is good news: a state can change within days, and this course works on the state, not on who you are.</p>`)
        : '<p>Ayurveda looks at two things. <b>Prakruti</b> is the nature you were born with, and it does not change. <b>Vikruti</b> is how your doshas sit today, shaped by season, food, sleep and stress. This check-in reads your vikruti, because that is what you can change, and what makes you feel well or unwell now.</p>';
      const dualNote = !dual ? '' : top === 'v' ? `<p class="dq-note">${NAME[sec]} is raised almost as much. Start with Vata: in Ayurveda Vata leads the other two, and when it settles they usually follow. The course shows how to keep ${NAME[sec]} in check along the way.</p>`
        : `<p class="dq-note">${NAME[sec]} is raised almost as much. Start with ${N}, the stronger of the two. The course shows how to keep ${NAME[sec]} in check along the way, and you can retake the check-in after seven days.</p>`;
      const free = top === 'b' ? 'six' : 'five';
      const view = $('[data-view=result]');
      const offer = top === 'b' ? '' : `<form class="dq-offer" novalidate><div class="dq-offer-pic"><img src="${API}/api/menus?img=${C.recipeImg}" alt="${esc(C.recipes[0])}" loading="lazy"></div><div>
          <p class="dq-k">Free from Karen and Dmitry</p><h3>Your 7-day ${N} reset, and a taste of Karen's kitchen</h3>
          <ul><li><b>Karen's ${esc(C.recipes[0].toLowerCase())}</b>: one full recipe from the course, to start your mornings well. The rest of her ${N} menus wait for you inside.</li><li><b>A day-by-day plan</b> that brings in the five habits one at a time, so they stick.</li><li>Your result and scores, to compare when you check in again.</li></ul>
          <label class="dq-sr" for="dq-e">Your email</label><div class="dq-row"><input id="dq-e" type="email" placeholder="Your email" autocomplete="email" required><button class="dq-btn" type="submit">Send me the reset and recipe</button></div>
          <p class="dq-small dq-mmsg" role="status">We'll also send a few short letters about balancing ${N}. Unsubscribe any time.</p></div></form>`;
      view.innerHTML = `
      <div class="dq-col">
        <div class="dq-res-top">${top !== 'b' ? emblem(top) : ''}<div><p class="dq-k">Your Ayurveda check-in · ${top === 'b' ? 'in balance' : level + ' imbalance'}</p><h2>${C.head}</h2></div></div>
        <p class="dq-lede">${C.line}</p><div class="dq-bars">${bars}</div>${dualNote}
        <p class="dq-small">This is a self check-in, not a diagnosis. For pain or symptoms that last, please see your doctor.</p>
        ${sentence ? `<section class="dq-sec"><h3>What you told us</h3><p class="dq-said">You said ${esc(sentence)}. Each of these is a classic sign of ${N} out of balance.</p></section>` : ''}
        <section class="dq-sec dq-analogy"><h3>${C.analogy[0]}</h3><p>${C.analogy[1]}</p></section>
        ${top !== 'b' ? `<section class="dq-sec"><div class="dq-box"><h3>Your nature and your state</h3>${natBox}</div></section>
        <section class="dq-sec"><h3>When your ${N} is in balance</h3><p>Every dosha carries gifts. These are yours, and they come back as the imbalance settles.</p><div class="dq-gifts">${C.gifts.map(([t, x]) => `<div><b>${t}</b><p>${x}</p></div>`).join('')}</div></section>
        <section class="dq-sec"><h3>When it runs too high</h3><div class="dq-signs">${Object.entries(C.signs).map(([k, l]) => `<div><h4>${k}</h4><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('')}</div><p class="dq-muted">${C.later}</p></section>
        <section class="dq-sec"><h3>Why it happens</h3><div class="dq-why">${C.why.map(([t, x]) => `<div><b>${t}</b><p>${x}</p></div>`).join('')}</div><p class="dq-muted">None of this is a failing. It is what modern life does to ${N}.</p></section>
        <section class="dq-sec dq-clockrow">${clock(top)}<div><h3>Your ${N} hours: ${C.clock[0]}</h3><p>${C.clock[1]}</p></div></section>` : ''}
        <section class="dq-sec dq-tips"><p class="dq-k">Start today</p><h3>Five things to do this week</h3><ol>${C.tips.map(([t, x, n]) => `<li><b>${t}</b><span>${x}</span>${n ? `<a class="dq-incourse" href="${app(cid)}" data-go>▶ ${n}</a>` : ''}</li>`).join('')}</ol><p class="dq-tipsnote">Most people never start a practice, because they are not sure how to do it. Learning from an authentic source makes the difference. In the full course, every practice comes with a video and a step-by-step guide, so you learn it the way it has been taught for generations, not by guesswork.</p></section>
        ${offer}
        ${top !== 'b' ? `<section class="dq-sec dq-story"><img src="${img(C.story[1])}" alt="${C.story[0] === 'Karen' ? 'Karen Buckland, chef' : 'Dmitry Glazkov smiling'}" loading="lazy"${C.story[0] === 'Karen' ? ' style="object-position:62% 20%"' : ''}><div><p class="dq-k">${C.story[0] === 'Karen' ? 'Karen Buckland' : 'Dmitry Glazkov'}</p><h3>${C.story[2]}</h3>${C.story[3].map(p => `<p>${p}</p>`).join('')}${C.story[4] ? `<a class="dq-incourse" href="${app(cid)}" data-go>▶ ${C.story[4]}</a>` : ''}</div></section>
        <section class="dq-sec"><h3>Why tips are not enough</h3><p class="dq-big">Tips calm things for a day. To settle a dosha, you need a rhythm: the right practice, food and breath, every day for a week, until your body remembers it. Ayurveda is a whole science, and a standard person does not exist. That is what the course gives you.</p><img class="dq-kind" src="https://sadhama.com/wp-content/uploads/2024/09/web1.-pitta-landing-18.png" alt="You are one of a kind, so you need a one-of-a-kind practice" loading="lazy"></section>
        <section class="dq-sec"><h3>What balancing ${N} brings</h3><div class="dq-gifts dq-ben">${C.benefits.map(([t, x]) => `<div><b>${t}</b><p>${x}</p></div>`).join('')}</div></section>` : ''}
      </div>
      <section class="dq-course"><div class="dq-col">
        ${C.tile ? `<img class="dq-tile" src="${C.tile}" alt="${esc(C.course)}" loading="lazy">` : ''}<p class="dq-k">The ${top === 'b' ? '' : '7-day '}course</p><h2>${C.course}</h2><p class="dq-lede">${C.courseSub}. ${top === 'b' ? 'A short course on all three doshas, with yoga, breath and food for each, so you can spot an imbalance early and retune.' : 'A daily practice with Dmitry and Karen: yoga and breath for your state, food and herbs, and a simple routine that holds it all together. About 30 to 45 minutes a day.'}</p>
        ${C.dayText.length ? `<ol class="dq-days">${C.dayText.map(([t, x], i) => `<li><img src="${pic(DAYPICS[i])}" alt="" loading="lazy"><div><span>Day ${i + 1}</span><b>${t}</b><p>${x}</p></div></li>`).join('')}</ol>` : ''}
        <div class="dq-buy"><a class="dq-btn" href="${app(cid)}" data-go>Start free in the app</a><span><b>£88</b> for the full course · the first ${free} lessons are free · yours for life · 14-day refund if under ¼ watched</span></div></div></section>
      <div class="dq-col">
        <section class="dq-sec dq-app"><img class="dq-tiger" src="${API}/app/tiger.webp" alt="" aria-hidden="true" title="The painted tiger from the Sadhama sauna: guardian of the taiga and of practice"><p class="dq-k">☸︎ In the Sadhama app</p><h3>Your course, in your pocket</h3><p>It opens on your phone, tablet or computer, with no app store: add it to your home screen and it is there each morning.</p>
          <ul><li><b>Up next</b> takes you straight back to where you left off, with progress beads like a mala</li><li>Karen's full ${top === 'b' ? '' : N + ' '}menus and recipes, a practice plan for your calendar, and a certificate when you finish</li><li>Your reflections in your notes, and favourite lessons saved to come back to</li><li>Free extras: a meditation timer, guided loving-kindness, Ask Ananda and the Dhamma library</li><li>Questions? Write to Dmitry and Karen from the app</li></ul>
          <a class="dq-btn dq-ghost" href="${app(cid)}" data-go>Start the free lessons</a></section>
        ${C.quotes.length ? `<section class="dq-sec"><h3>What students say</h3>${C.quotes.map(([q, w]) => `<blockquote class="dq-quote"><p>“${q}”</p><cite>${w}</cite></blockquote>`).join('')}</section>` : ''}
        <section class="dq-sec"><h3>Questions</h3>
          <details><summary>How long does it take each day?</summary><p>About 30 to 45 minutes: a yoga or breath practice and a short lesson. Days can be repeated or spread out; the course is yours for life.</p></details>
          <details><summary>Do I need yoga experience?</summary><p>No. Every practice is shown step by step, and it starts gently. If you have practised for years, you will learn to fit your practice to your state.</p></details>
          <details><summary>What if two doshas are raised?</summary><p>Start with the one that scored highest. The course shows how to keep the second in check, and most people find it settles too.</p></details>
          <details><summary>What if my result changes?</summary><p>It should: that is the point. Take the check-in again on day seven. If a different dosha rises later in the year, the course for it is there too.</p></details>
          <details><summary>And if it is not for me?</summary><p>Write to us within 14 days of buying and we will refund you in full, as long as you have opened no more than a quarter of the paid lessons.</p></details></section>
        <section class="dq-sec dq-us"><img src="${img('karen-dmitry')}" alt="Karen Buckland and Dmitry Glazkov by the River Thames at Hardwick" loading="lazy"><div class="dq-us-t"><h3>${C.close}</h3>
          <p>We made this check-in because we have both been where you are: out of balance, and not sure why. Ayurveda gave us a way back, and we would love to share it with you. Start with the free lessons, and write to us if you have any questions. We read every message.</p>
          <p class="dq-sign">With warmth, Dmitry and Karen</p>
          <p><a class="dq-btn" href="${app(cid)}" data-go>Start free in the app</a></p><p class="dq-small"><button type="button" class="dq-link dq-again">Take the check-in again</button> · <a href="mailto:info@sadhama.com">info@sadhama.com</a></p></div></section>
      </div>`;
      const f = $('.dq-offer', view); if (f) f.onsubmit = async e => {
        e.preventDefault(); const em = $('#dq-e', f).value.trim(), msg = $('.dq-mmsg', f);
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { msg.textContent = 'Please check the email address.'; return; }
        msg.textContent = 'Sending…';
        try { const x = await fetch(`${API}/api/lead`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: em, source: 'dosha', vikruti: top, level, scores: s, nature: nat }) });
          const j = x.ok ? await x.json().catch(() => ({})) : null;
          msg.textContent = !x.ok ? 'Sorry, that did not go through. Please try again later.' : j.sent ? `Thank you. Your ${N} reset is on its way to your inbox.` : 'Thank you, we have your details.'; }
        catch (err) { msg.textContent = 'Sorry, that did not go through. Please try again later.'; }
      };
      view.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', () => track('course', { vikruti: top })));
      view.querySelectorAll('.dq-again').forEach(b => b.onclick = () => { history.replaceState(null, '', location.pathname + location.search); ans = []; step = 0; show('quiz'); question(); });
      store.set('dq-last', h); show('result');
    }

    if (/r=v\d/.test(location.hash)) result(location.hash); else start();
  }
})();
