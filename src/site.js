// inside the Sadhama app the page runs in a frame: hide the website's own header, footer and pop-ups
if (window.self !== window.top) { document.documentElement.classList.add('in-app'); try { window.parent.postMessage({ sadhama: 'page' }, location.origin); } catch (e) {} }
{
  const btn = document.querySelector('.menu-btn'), nav = document.getElementById('nav');
  if (btn && nav) btn.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  // label stacked table cells on phones
  for (const c of document.querySelectorAll('.stack td:not([data-l])')) {
    let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan;
    c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || '';
  }
}
{
  // newsletter (Brevo). Hidden until a Brevo form link is configured.
  const action = window.NL_ACTION, pop = document.getElementById('nl-pop');
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  if (action) {
    document.querySelectorAll('[data-nl]').forEach(el => { if (el !== pop) el.hidden = false; });
    document.querySelectorAll('.nl-form').forEach(f => f.addEventListener('submit', async e => {
      e.preventDefault();
      const msg = f.querySelector('.nl-msg'), em = f.querySelector('[name=EMAIL]');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em.value.trim())) { msg.textContent = 'Please enter a valid email address.'; em.focus(); return; }
      const fd = new FormData(f); fd.append('email_address_check', ''); fd.append('locale', 'en'); fd.append('html_type', 'simple');
      msg.textContent = 'Subscribing…';
      try { await fetch(action, { method: 'POST', mode: 'no-cors', body: fd }); msg.textContent = 'Thank you. Please check your inbox to confirm your subscription.'; f.querySelector('button').disabled = true; store.set('nl-done', '1'); }
      catch (err) { msg.textContent = 'Sorry, that didn’t go through. Please try again, or email info@sadhama.com.'; }
    }));
    // Gentle invitation: a small corner card, never a blocking window.
    // Shows only after a real read (60s on the page AND half-way down), at most once a month,
    // stays away for 3 months after "No thanks" or ×, never on the booking page, never steals focus.
    const DAY = 864e5, now = Date.now();
    const quiet = +store.get('nl-quiet') || 0, done = store.get('nl-done');
    const close = (days) => { pop.classList.remove('in'); setTimeout(() => pop.hidden = true, 400); store.set('nl-quiet', String(Date.now() + days * DAY)); };
    if (pop && !done && now > quiet && !document.querySelector('.bookbox')) {
      let timeOk = false, scrollOk = false, shown = false;
      const maybe = () => { if (shown || !timeOk || !scrollOk) return; shown = true; pop.hidden = false; requestAnimationFrame(() => pop.classList.add('in')); store.set('nl-quiet', String(Date.now() + 30 * DAY)); };
      setTimeout(() => { timeOk = true; maybe(); }, 60000);
      addEventListener('scroll', () => { if (scrollY + innerHeight > document.body.scrollHeight * 0.5) { scrollOk = true; maybe(); } }, { passive: true });
      pop.querySelector('.nl-x').onclick = () => close(90);
      pop.querySelector('.nl-later').onclick = () => close(90);
      addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) close(90); });
    }
  }
}

// feedback forms: answers go straight to Sadhama's private feedback sheet (Google Forms), nothing else is collected
const FB_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSecX8TV3kWxwfo-U9TARwpDssPWiIiWkHCDZJjEJnc8PGhybQ/formResponse';
const FB = {topic: 'entry.360835631', rating: 'entry.322985553', answers: 'entry.713991253', who: 'entry.1050298097', page: 'entry.1593519344'};
document.querySelectorAll('form[data-fb]').forEach(f => {
  let stars = 0;
  const sb = [...f.querySelectorAll('.fb-stars button')], msg = f.querySelector('.fb-msg'), btn = f.querySelector('button[type=submit]');
  sb.forEach(b => b.addEventListener('click', () => { stars = +b.dataset.v; sb.forEach(x => x.classList.toggle('on', +x.dataset.v <= stars)); }));
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const parts = [];
    f.querySelectorAll('textarea').forEach(t => { if (t.value.trim()) parts.push(t.dataset.q + '\n' + t.value.trim()); });
    if (!stars && !parts.length) { msg.textContent = 'Add a rating or a few words first.'; return; }
    const d = new FormData();
    d.append(FB.topic, f.dataset.fb); d.append(FB.rating, stars ? String(stars) : '');
    d.append(FB.answers, parts.join('\n\n')); d.append(FB.who, f.querySelector('[name=who]').value.trim());
    d.append(FB.page, location.pathname);
    btn.disabled = true; msg.textContent = 'Sending…';
    try {
      await fetch(FB_URL, {method: 'POST', mode: 'no-cors', body: d});
      f.innerHTML = '<h2>Thank you</h2><p>Your feedback has reached us. We read every word, and it helps shape what we share next.</p>';
    } catch (err) { btn.disabled = false; msg.textContent = 'Sorry, that did not send. Please try again, or email info@sadhama.com.'; }
  });
});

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
  new MutationObserver(later).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','class']});
  addEventListener('resize',later); if(document.fonts) document.fonts.ready.then(later); later();
}
brushFit('.band h2, .band h1, .article h1, .page-hero h1');
