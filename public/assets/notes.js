// My notes: select any passage in a book, article or answer and keep it, with a title and why it matters (typed or spoken).
// Notes live on this device (localStorage 'sad-notes'), shared by the website and the Sadhama app.
(() => {
  const KEY = 'sad-notes';
  const raw = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const get = () => raw().filter(n => !n.del);
  const store = a => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, 5000))); } catch (e) {} };
  // keep deleted notes as small markers, so the deletion also reaches your other devices
  const put = a => { const keep = new Set(a.map(n => n.id)), now = Date.now();
    const gone = raw().filter(n => !keep.has(n.id)).map(n => n.del ? n : {id: n.id, del: true, u: now});
    store([...a, ...gone]); sync(); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const inApp = window.self !== window.top;

  // where a passage comes from: the reader tells us exactly; other pages use their heading
  const context = node => {
    if (window.__noteCtx) { const c = window.__noteCtx(node); if (c) return c; }
    const h1 = document.querySelector('main h1, h1');
    return {source: (h1 ? h1.textContent : document.title.split('|')[0]).trim(), link: location.pathname + location.search + location.hash};
  };
  const AREAS = location.pathname.startsWith('/app/') ? '#verse' : '#text, .prose, .article, .bubble, .verse, main';
  const inArea = node => { const el = node && (node.nodeType === 1 ? node : node.parentElement); return el && el.closest(AREAS) && !el.closest('input, textarea, .nsheet, .mini, nav, header.site, footer'); };

  // ---------- the floating "Save to notes" button over a selection ----------
  const pill = document.createElement('button');
  pill.type = 'button'; pill.className = 'npill'; pill.hidden = true; pill.innerHTML = '<span aria-hidden="true">✎</span> Save to my notes';
  if (document.body) document.body.append(pill);
  // a word or two selected: offer its meaning as well
  const dpill = document.createElement('button');
  dpill.type = 'button'; dpill.className = 'npill ndpill'; dpill.hidden = true; dpill.innerHTML = '<span aria-hidden="true">Aa</span> Meaning';
  if (document.body) document.body.append(dpill);
  let holding = false;
  const hold = p => { holding = true; try { window.dispatchEvent(new CustomEvent('sad-hold', {detail: {node: p.start || p.node, off: p.off || 0}})); } catch (e) {} };
  const release = () => { if (!holding) return; holding = false; try { window.dispatchEvent(new CustomEvent('sad-release')); } catch (e) {} };
  const isWordish = t => t.length <= 40 && t.split(' ').length <= 4;
  let picked = null;
  const placePill = () => {
    const sel = getSelection(); const t = sel && sel.toString().replace(/\s+/g, ' ').trim();
    if (!t || t.length < 2 || !sel.rangeCount || !inArea(sel.anchorNode)) { pill.hidden = true; dpill.hidden = true; return; }
    const rg = sel.getRangeAt(0); picked = {text: t, node: sel.anchorNode, start: rg.startContainer, off: rg.startOffset};
    const r = sel.getRangeAt(0).getBoundingClientRect(), touch = matchMedia('(pointer: coarse)').matches;
    pill.hidden = false;
    // phones show their own copy menu above the text, so ours goes below it
    const top = touch ? r.bottom + 14 : r.top - 48;
    pill.style.top = Math.max(8, Math.min(innerHeight - 60, top < 8 ? r.bottom + 10 : top)) + 'px';
    dpill.hidden = !isWordish(t); dpill.style.top = pill.style.top;
    const w = pill.offsetWidth + (dpill.hidden ? 0 : dpill.offsetWidth + 8);
    const left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    if (dpill.hidden) pill.style.left = left + 'px'; else { dpill.style.left = left + 'px'; pill.style.left = (left + dpill.offsetWidth + 8) + 'px'; }
  };
  let st; document.addEventListener('selectionchange', () => { clearTimeout(st); st = setTimeout(placePill, 220); });
  addEventListener('scroll', () => { if (!pill.hidden) placePill(); }, {passive: true});
  pill.addEventListener('pointerdown', e => e.preventDefault());   // keep the selection while tapping
  dpill.addEventListener('pointerdown', e => e.preventDefault());
  dpill.onclick = () => { if (!picked) return; pill.hidden = dpill.hidden = true; hold(picked); lookUp(picked.text); getSelection().removeAllRanges(); };
  pill.onclick = () => { if (!picked) return; const c = context(picked.node); pill.hidden = dpill.hidden = true; hold(picked); open({text: picked.text, ...c}); getSelection().removeAllRanges(); };
  // desktop: Ctrl/Cmd+Shift+S saves the selection
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's' && !pill.hidden) { e.preventDefault(); pill.click(); } });


  // ---------- dictionary: meaning of a selected word, Pāli terms explained, and a translation into your language ----------
  const PALI = {
    dhamma: 'The Buddha’s teaching; also the truth it points to, and (in the plural) mental objects or phenomena.',
    dukkha: 'Suffering, stress, unsatisfactoriness: the first noble truth.',
    sangha: 'The community of monks and nuns; in a wider sense, all who have realised the path.',
    sutta: 'A discourse of the Buddha or one of his great disciples.',
    metta: 'Loving-kindness: the wish that beings be well and happy.',
    karuna: 'Compassion: the wish that beings be free from suffering.',
    mudita: 'Appreciative joy: gladness at the happiness and success of others.',
    upekkha: 'Equanimity: balance of mind that is neither drawn in nor pushed away.',
    anicca: 'Impermanence: everything conditioned arises and passes away.',
    anatta: 'Not-self: nothing in experience is a lasting self or belongs to one.',
    kamma: 'Intentional action, of body, speech and mind, which shapes future experience.',
    nibbana: 'Extinguishing of greed, hatred and delusion; the end of suffering and the goal of the path.',
    samadhi: 'Collectedness or concentration: the mind steady and unified on its object.',
    sati: 'Mindfulness: clear, present awareness of what is happening.',
    samatha: 'Calm or serenity meditation, which stills the mind.',
    vipassana: 'Insight: seeing directly the impermanent, unsatisfactory and not-self nature of experience.',
    jhana: 'Absorption: a deep state of meditative concentration.',
    bhikkhu: 'A fully ordained Buddhist monk (literally “one who lives on alms”); Sujato translates it “mendicant”.',
    bhikkhuni: 'A fully ordained Buddhist nun.',
    tathagata: 'A title the Buddha uses for himself: “one who has thus come” or “thus gone”.',
    dana: 'Generosity, giving; also the gift itself.',
    sila: 'Ethical conduct, virtue: the foundation of the path.',
    panna: 'Wisdom: understanding things as they really are.',
    piti: 'Rapture, joyful interest that arises with deepening concentration.',
    sukha: 'Happiness, ease, pleasure.',
    nimitta: 'A sign or mental image, especially one that arises in concentration.',
    kilesa: 'Defilement: greed, hatred, delusion and the states that come from them.',
    tanha: 'Craving, literally “thirst”: the cause of suffering, the second noble truth.',
    avijja: 'Ignorance: not seeing the four noble truths.',
    vedana: 'Feeling tone: pleasant, unpleasant or neutral.',
    sankhara: 'Choices or volitional formations; in a wider sense, all conditioned things.',
    khandha: 'Aggregate: the five groups that make up experience (form, feeling, perception, choices, consciousness).',
    arahant: 'A perfected one, fully awakened, free from all defilements.',
    paticcasamuppada: 'Dependent origination: how suffering arises through a chain of conditions, and how it ceases.',
    satipatthana: 'The four foundations (establishments) of mindfulness: body, feelings, mind and phenomena.',
    anapanasati: 'Mindfulness of breathing.',
    brahmavihara: 'The four divine abidings: loving-kindness, compassion, appreciative joy and equanimity.',
    parami: 'Perfection: a quality developed over many lives on the way to awakening, such as generosity or patience.',
    bodhisatta: 'A being on the way to becoming a Buddha; the Buddha before his awakening.',
    sadhu: '“It is good!”: said to show appreciation and agreement.',
    uposatha: 'The observance day at the new and full moon, when lay people keep extra precepts.',
    vinaya: 'The monastic code of discipline.',
    abhidhamma: 'The “higher teaching”: systematic analysis of mind and matter, the third basket of the canon.',
    nikaya: 'A collection of discourses, such as the Majjhima Nikāya (Middle Discourses).',
    nivarana: 'Hindrance: sensual desire, ill will, dullness and drowsiness, restlessness and remorse, and doubt.',
    bojjhanga: 'Factor of awakening: mindfulness, investigation, energy, rapture, tranquillity, concentration, equanimity.',
    magga: 'Path, especially the noble eightfold path.',
    sotapanna: 'Stream-enterer: one who has reached the first stage of awakening.',
    deva: 'A god or deity, a being in a heavenly realm.',
    mara: 'The tempter, who personifies death and the forces that keep beings bound.',
    brahmin: 'A member of the priestly caste of ancient India.',
    ascetic: 'In the suttas, a wandering renunciant (samaṇa) outside the brahmin tradition.',
    mendicant: 'Sujato’s translation of bhikkhu: a monk who lives on alms.',
    realised: 'In Sujato’s translation, “the Realised One” is the Tathāgata, the Buddha.',
  };
  const plain = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, '');
  const paliOf = w => { const k = plain(w); return PALI[k] || PALI[k.replace(/s$/, '')] || PALI[k.replace(/(a|o|e|i|u|am|ena|assa|aya|ani)$/, '')] || null; };
  const LANGS = [['', 'English only'], ['ru', 'Russian'], ['uk', 'Ukrainian'], ['pl', 'Polish'], ['lt', 'Lithuanian'], ['cs', 'Czech'], ['de', 'German'], ['fr', 'French'], ['es', 'Spanish'], ['it', 'Italian'], ['pt', 'Portuguese'], ['nl', 'Dutch'], ['el', 'Greek'], ['tr', 'Turkish'], ['ar', 'Arabic'], ['he', 'Hebrew'], ['hi', 'Hindi'], ['ml', 'Malayalam'], ['si', 'Sinhala'], ['my', 'Burmese'], ['th', 'Thai'], ['vi', 'Vietnamese'], ['zh-CN', 'Chinese'], ['ja', 'Japanese'], ['ko', 'Korean']];
  const getLang = () => { try { const v = localStorage.getItem('dict-lang'); if (v != null) return v; } catch (e) {}
    const n = (navigator.language || '').toLowerCase(); const hit = LANGS.find(([c]) => c && n.startsWith(c.toLowerCase().split('-')[0])); return hit ? hit[0] : ''; };
  let dsheet;
  function lookUp(raw) {
    const word = raw.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').trim(); if (!word) return;
    if (!dsheet) {
      dsheet = document.createElement('div'); dsheet.className = 'nsheet ndict'; dsheet.hidden = true; dsheet.setAttribute('role', 'dialog'); dsheet.setAttribute('aria-label', 'Meaning');
      dsheet.innerHTML = `<div class="nbox"><div class="nhead"><b class="dw"></b><button type="button" class="nx" aria-label="Close">×</button></div>
        <div class="dpali" hidden><p class="dlab">In the suttas</p><p class="dpdef"></p></div>
        <div class="den"><p class="dlab">Meaning</p><div class="dendef"><p class="dmuted">Looking it up…</p></div></div>
        <div class="dtr"><label class="dlab" for="dlang">In my language</label><div class="drow"><select id="dlang"></select><span class="dtrout" aria-live="polite"></span></div></div>
        <p class="dsrc"></p></div>`;
      document.body.append(dsheet);
      const sel = dsheet.querySelector('#dlang'); sel.innerHTML = LANGS.map(([c, n]) => `<option value="${c}">${n}</option>`).join('');
      sel.onchange = () => { try { localStorage.setItem('dict-lang', sel.value); } catch (e) {} translate(dsheet.dataset.word); };
      const shut = () => { if (dsheet.hidden) return; dsheet.hidden = true; release(); };
      dsheet.querySelector('.nx').onclick = shut;
      dsheet.addEventListener('click', e => { if (e.target === dsheet) shut(); });
      document.addEventListener('keydown', e => { if (!dsheet.hidden && e.key === 'Escape') shut(); });
    }
    const q = s => dsheet.querySelector(s);
    dsheet.dataset.word = word; q('.dw').textContent = word; q('#dlang').value = getLang();
    const p = paliOf(word), looksPali = /[āīūṭḍṇṅñṃṁḷ]/i.test(word);
    q('.dpali').hidden = !p && !looksPali;
    q('.dpdef').innerHTML = p ? esc(p) : '';
    if (p || looksPali) q('.dpdef').insertAdjacentHTML('beforeend', ` <a href="https://suttacentral.net/define/${encodeURIComponent(plain(word))}" target="_blank" rel="noopener">More in the Pāli dictionary ↗</a>`);
    const multi = word.includes(' ');
    q('.dendef').innerHTML = multi ? '<p class="dmuted">Select a single word for its dictionary meaning.</p>' : '<p class="dmuted">Looking it up…</p>';
    q('.dsrc').textContent = 'Meanings from the Free Dictionary; translations by MyMemory.';
    dsheet.hidden = false;
    if (!multi) fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(word.toLowerCase()))
      .then(r => r.ok ? r.json() : null).then(j => {
        if (dsheet.dataset.word !== word) return;
        const out = []; (Array.isArray(j) ? j : []).forEach(e => (e.meanings || []).forEach(m => (m.definitions || []).slice(0, 2).forEach(d => { if (out.length < 4) out.push([m.partOfSpeech, d.definition]); })));
        q('.dendef').innerHTML = out.length ? '<ol>' + out.map(([pos, d]) => `<li><i>${esc(pos || '')}</i> ${esc(d)}</li>`).join('') + '</ol>'
          : `<p class="dmuted">${p || looksPali ? 'This is a Pāli word, so it is not in the English dictionary.' : 'No dictionary meaning found for this word.'}</p>`;
      }).catch(() => { if (dsheet.dataset.word === word) q('.dendef').innerHTML = '<p class="dmuted">The dictionary needs an internet connection.</p>'; });
    translate(word);
  }
  function translate(word) {
    const out = dsheet.querySelector('.dtrout'), lang = dsheet.querySelector('#dlang').value;
    if (!lang) { out.textContent = 'Choose a language to see a translation.'; return; }
    out.textContent = 'Translating…';
    fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(word)}&langpair=en|${lang}`).then(r => r.json()).then(j => {
      if (dsheet.dataset.word !== word || dsheet.querySelector('#dlang').value !== lang) return;
      const t = j && j.responseData && j.responseData.translatedText;
      out.innerHTML = t ? `<b>${esc(t)}</b>` : 'No translation found.';
      out.insertAdjacentHTML('beforeend', ` <a href="https://translate.google.com/?sl=en&tl=${lang}&text=${encodeURIComponent(word)}&op=translate" target="_blank" rel="noopener">Google Translate ↗</a>`);
    }).catch(() => { out.textContent = 'Translation needs an internet connection.'; });
  }

  // ---------- the sheet: title, why, dictation ----------
  let sheet;
  function build() {
    sheet = document.createElement('div'); sheet.className = 'nsheet'; sheet.hidden = true; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Save to my notes');
    sheet.innerHTML = `<div class="nbox"><div class="nhead"><b>Save to my notes</b><button type="button" class="nx" aria-label="Close">×</button></div>
      <blockquote class="nq"></blockquote><p class="nsrc"></p>
      <label class="nl">Title <span>(optional)</span></label><div class="nrow"><input class="nt" type="text" placeholder="A few words to remember it by"><button type="button" class="nmic" data-f="nt" aria-label="Say the title">🎤</button></div>
      <label class="nl">Why I saved it <span>(optional)</span></label><div class="nrow"><textarea class="nw" rows="3" placeholder="What struck you, or what to come back to"></textarea><button type="button" class="nmic" data-f="nw" aria-label="Say why you saved it">🎤</button></div>
      <p class="nstat" aria-live="polite"></p>
      <div class="nbtns"><button type="button" class="nsave">Save note</button><a class="nall" href="${inApp ? '#' : '/app/#notes'}" target="${inApp ? '_self' : '_blank'}">See all my notes</a></div></div>`;
    document.body.append(sheet);
    const $ = s => sheet.querySelector(s);
    $('.nx').onclick = () => close(false);
    sheet.addEventListener('click', e => { if (e.target === sheet) close(false); });
    $('.nsave').onclick = () => close(true);
    $('.nall').onclick = e => { if (inApp) { e.preventDefault(); close(true); try { window.top.postMessage({sadhama: 'notes'}, '*'); } catch (x) {} } };
    sheet.querySelectorAll('.nmic').forEach(b => { if (!SR) b.hidden = true; b.onclick = () => listen($('.' + b.dataset.f), b); });
    document.addEventListener('keydown', e => { if (!sheet.hidden && e.key === 'Escape') close(false); });
  }
  let cur = null, rec = null, autoSave = null, afterCb = null, editing = false;
  function open(n) {
    if (!sheet) build();
    const $ = s => sheet.querySelector(s);
    afterCb = n.after || null; editing = !!n.id; cur = {id: 'n' + Date.now().toString(36), t: Date.now(), ...n}; delete cur.after;
    $('.nq').textContent = n.text.length > 600 ? n.text.slice(0, 600) + '…' : n.text; $('.nq').hidden = !n.text;
    sheet.querySelector('.nhead b').textContent = n.text ? 'Save to my notes' : 'New note';
    sheet.querySelector('.nw').placeholder = n.text ? 'What struck you, or what to come back to' : 'Your note';
    $('.nsrc').textContent = n.source ? '— ' + n.source : '';
    $('.nt').value = n.title || ''; $('.nw').value = n.why || ''; $('.nstat').textContent = '';
    sheet.hidden = false;
    if (n.speak && SR) { $('.nstat').textContent = 'Listening for a title… say it, or tap Save.'; listen($('.nt'), sheet.querySelector('.nmic'), true); }
    else if (!matchMedia('(pointer: coarse)').matches) $('.nt').focus();
  }
  function close(save) {
    if (rec) try { rec.abort(); } catch (e) {} rec = null; clearTimeout(autoSave);
    if (save && cur) {
      const $ = s => sheet.querySelector(s);
      cur.title = $('.nt').value.trim(); cur.why = $('.nw').value.trim(); delete cur.speak;
      if (!cur.text && !cur.title && !cur.why) { save = false; }
      else {
      const all = get(), i = all.findIndex(x => x.id === cur.id);
      cur.u = Date.now(); if (editing && i >= 0) all[i] = cur; else all.unshift(cur); put(all); toast(editing ? 'Note updated' : 'Saved to your notes');
      try { window.dispatchEvent(new CustomEvent('sad-note-saved', {detail: cur})); } catch (e) {}
    } }
    sheet.hidden = true; const done = cur && cur.after || afterCb; cur = null; afterCb = null; if (done) done(save); release();
  }
  // dictation: speak the title, then (hands-free) the reason, then it saves itself
  function listen(field, btn, chain) {
    if (!SR) return; if (rec) { try { rec.stop(); } catch (e) {} return; }
    rec = new SR(); rec.lang = 'en-GB'; rec.interimResults = true; rec.continuous = false;
    const base = field.value ? field.value + ' ' : '', stat = sheet.querySelector('.nstat');
    btn.classList.add('on'); stat.textContent = field.classList.contains('nt') ? 'Listening… say a title' : 'Listening… say why you saved it';
    let heard = '';
    rec.onresult = e => { heard = [...e.results].map(r => r[0].transcript).join(''); field.value = base + heard; };
    rec.onerror = e => { stat.textContent = e.error === 'not-allowed' ? 'The microphone is not allowed for this page. You can type instead.' : ''; };
    rec.onend = () => { btn.classList.remove('on'); rec = null;
      if (!chain || sheet.hidden) { stat.textContent = heard ? 'Got it.' : stat.textContent; return; }
      if (field.classList.contains('nt') && heard) { const w = sheet.querySelector('.nw'); setTimeout(() => listen(w, sheet.querySelectorAll('.nmic')[1], true), 300); }
      else { stat.textContent = 'Saving…'; autoSave = setTimeout(() => close(true), 1200); } };
    try { rec.start(); } catch (e) { rec = null; btn.classList.remove('on'); }
  }
  function toast(t) {
    let el = document.querySelector('.ntoast'); if (!el) { el = document.createElement('div'); el.className = 'ntoast'; el.setAttribute('role', 'status'); document.body.append(el); }
    el.textContent = t; el.hidden = false; clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, 2600);
  }
  // ---------- account: the same notes on every device ----------
  const SK = 'sad-session';
  const sess = () => { try { return JSON.parse(localStorage.getItem(SK)); } catch (e) { return null; } };
  let syncing = null, again = false, st2;
  function sync(now) {
    const se = sess(); if (!se) return Promise.resolve(false);
    clearTimeout(st2); if (!now) { st2 = setTimeout(() => sync(true), 1200); return Promise.resolve(true); }
    if (syncing) { again = true; return syncing; }
    syncing = fetch('/api/sync', {method: 'PUT', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + se.s}, body: JSON.stringify({notes: raw()})})
      .then(async r => { if (r.status === 401) { localStorage.removeItem(SK); return false; } if (!r.ok) return false;
        const {notes} = await r.json(); const before = localStorage.getItem(KEY);
        // anything added here while the request was on its way stays
        const m = new Map(notes.map(n => [n.id, n])); for (const n of raw()) { const o = m.get(n.id); if (!o || (n.u || n.t || 0) > (o.u || o.t || 0)) m.set(n.id, n); }
        store([...m.values()].sort((x, y) => (y.t || 0) - (x.t || 0)));
        localStorage.setItem('sad-synced', String(Date.now()));
        if (localStorage.getItem(KEY) !== before) window.dispatchEvent(new CustomEvent('sad-notes-synced'));
        return true; })
      .catch(() => false).finally(() => { syncing = null; if (again) { again = false; sync(true); } });
    return syncing;
  }
  const post = (u, b) => fetch(u, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(b)}).then(async r => ({ok: r.ok, ...(await r.json().catch(() => ({})))})).catch(() => ({ok: false, error: 'No connection. Please try again.'}));
  const account = {
    email: () => (sess() || {}).email || null,
    start: email => post('/api/auth/start', {email}),
    finish: async b => { const r = await post('/api/auth/finish', b); if (r.ok && r.session) { localStorage.setItem(SK, JSON.stringify({s: r.session, email: r.email})); await sync(true); } return r; },
    signOut: () => { localStorage.removeItem(SK); localStorage.removeItem('sad-synced'); },
    synced: () => +localStorage.getItem('sad-synced') || 0,
    sync: () => sync(true)
  };
  if (sess()) setTimeout(() => sync(true), 1500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && sess()) sync(true); });
  window.SadNotes = {open, all: get, save: n => put([{...n, u: Date.now()}, ...get()]), set: put, account};
})();
