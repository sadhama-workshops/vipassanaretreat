// Keep files on this device for use with no connection. The service worker (sw.js) serves them from the "sadhama-offline"
// cache, which app updates keep. Used by the meditation timer (guided meditations) and the Dhamma library (books, recordings).
(function () {
  const C = 'sadhama-offline', ok = 'caches' in window && 'serviceWorker' in navigator;
  const abs = f => new URL(f, location.href).pathname;
  const fmt = b => b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB';
  async function has(files) { if (!ok) return false; const c = await caches.open(C); for (const f of files) if (!(await c.match(abs(f), { ignoreSearch: true }))) return false; return true; }
  async function save(files, prog) {
    const c = await caches.open(C); try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
    let n = 0; for (const f of files) { const k = abs(f);
      if (!(await c.match(k, { ignoreSearch: true }))) { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error('could not save ' + k); await c.put(k, r); }
      if (prog) prog(++n, files.length); }
  }
  async function remove(files) { const c = await caches.open(C); await Promise.all(files.map(f => c.delete(abs(f), { ignoreSearch: true }))); }
  const books = () => { try { return JSON.parse(localStorage.getItem('app-books') || '[]'); } catch (e) { return []; } };
  const setBook = (slug, on) => { const b = books().filter(x => x !== slug); if (on) b.push(slug); try { localStorage.setItem('app-books', JSON.stringify(b)); } catch (e) {} };
  // every file a library book needs offline: its contents, its chapters and, if asked, George's recordings with their timings
  async function bookFiles(slug, withAudio) {
    const toc = (await (await fetch(`/library/${slug}/index.json`)).json()).toc, out = [`/library/${slug}/index.json`, ...toc.map(t => `/library/${slug}/${t.id}.json`)];
    if (!withAudio) return out;
    let rec = {}; try { rec = (await (await fetch('/assets/library-audio.json')).json())[slug] || {}; } catch (e) {}
    for (const t of toc) if (rec[t.id]) { const j = `/library/${slug}/${t.id}.audio.json`; out.push(j);
      try { const a = await (await fetch(j)).json(); if (a.url) out.push(a.url); } catch (e) {} }
    return out;
  }
  window.SadOffline = { ok, has, save, remove, fmt, books, setBook, bookFiles };
  // a small notice when the connection drops, so people know what still works
  if (ok && window.top === window && !document.querySelector('#v-today')) {
    const bar = () => { let b = document.getElementById('off-bar'); if (navigator.onLine) { if (b) b.remove(); return; }
      if (b) return; b = document.createElement('p'); b.id = 'off-bar'; b.setAttribute('role', 'status');
      b.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:99;margin:0;padding:10px 18px;border-radius:999px;background:#3a2a22;color:#fff;font:14px/1.4 system-ui,sans-serif;max-width:92vw;text-align:center';
      b.textContent = 'You are offline. What you have saved on this device still works.'; document.body.appendChild(b); };
    addEventListener('online', bar); addEventListener('offline', bar); if (document.readyState !== 'loading') bar(); else addEventListener('DOMContentLoaded', bar);
  }
})();
