// My notes: select any passage in a book, article or answer and keep it, with a title and why it matters (typed or spoken).
// Notes live on this device (localStorage 'sad-notes'), shared by the website and the Sadhama app.
(() => {
  const KEY = 'sad-notes';
  const get = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const put = a => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, 2000))); } catch (e) {} };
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
  let picked = null;
  const placePill = () => {
    const sel = getSelection(); const t = sel && sel.toString().replace(/\s+/g, ' ').trim();
    if (!t || t.length < 3 || !sel.rangeCount || !inArea(sel.anchorNode)) { pill.hidden = true; return; }
    picked = {text: t, node: sel.anchorNode};
    const r = sel.getRangeAt(0).getBoundingClientRect(), touch = matchMedia('(pointer: coarse)').matches;
    pill.hidden = false;
    // phones show their own copy menu above the text, so ours goes below it
    const top = touch ? r.bottom + 14 : r.top - 48;
    pill.style.top = Math.max(8, Math.min(innerHeight - 60, top < 8 ? r.bottom + 10 : top)) + 'px';
    pill.style.left = Math.max(8, Math.min(innerWidth - pill.offsetWidth - 8, r.left + r.width / 2 - pill.offsetWidth / 2)) + 'px';
  };
  let st; document.addEventListener('selectionchange', () => { clearTimeout(st); st = setTimeout(placePill, 220); });
  addEventListener('scroll', () => { if (!pill.hidden) placePill(); }, {passive: true});
  pill.addEventListener('pointerdown', e => e.preventDefault());   // keep the selection while tapping
  pill.onclick = () => { if (!picked) return; const c = context(picked.node); pill.hidden = true; open({text: picked.text, ...c}); getSelection().removeAllRanges(); };
  // desktop: Ctrl/Cmd+Shift+S saves the selection
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's' && !pill.hidden) { e.preventDefault(); pill.click(); } });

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
      if (editing && i >= 0) all[i] = cur; else all.unshift(cur); put(all); toast(editing ? 'Note updated' : 'Saved to your notes');
      try { window.dispatchEvent(new CustomEvent('sad-note-saved', {detail: cur})); } catch (e) {}
    } }
    sheet.hidden = true; const done = cur && cur.after || afterCb; cur = null; afterCb = null; if (done) done(save);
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
  window.SadNotes = {open, all: get, save: n => put([n, ...get()]), set: put};
})();
