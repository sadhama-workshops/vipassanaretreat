// The course dashboard (/app/admin.html), admin only (X-Admin-Key):
//   GET  ?students            everyone, from the KV list's metadata (fast: no per-person reads)
//   GET  ?student=<id>         one person's full record
//   GET  ?courses              every course and class with live/draft, price and lesson counts
//   GET  ?steps               from the free lessons to buying: how many people reached each step of each paid course
//   GET  ?health               what is set up in Cloudflare, and whether Stripe answers (live or test key); no charge is made
//   GET  ?sales                the latest 100 paid Stripe checkouts
//   POST {draft: {id: bool}}   publish or hide courses (kept in KV "settings".draft)
//   POST {give: {course, email, name, how, amount, note, send, msg}}   give or gift a course (cash, by arrangement, team, Gurucan buyer)
//   POST {note: {id, text, name, tags}}   your private notes on a student
//   POST {preview: true}       unlock keys for every course and class, valid 30 days, so you can check paid lessons on this device
//   POST {importSales: true}   put the latest 100 Stripe purchases into the student list
import { json, isAdmin, getCourses, draftMap, isDraft, shopClasses, sign, stripe, crmUpdate, grantCourse, PASS, STEPS, COURSES, DRAFT_DEFAULT } from '../../_lib/util.js';
const K = env => env.COURSE_CONTENT;
async function listAll(env, prefix, max = 5000) {
  const out = []; let cursor;
  do { const l = await K(env).list({ prefix, cursor }); out.push(...l.keys); cursor = l.list_complete ? null : l.cursor; } while (cursor && out.length < max);
  return out;
}
async function sales(env) {
  const all = await getCourses(env), l = await stripe(env, 'checkout/sessions', { limit: '100', status: 'complete' }, 'GET');
  return l.data.filter(s => s.payment_status === 'paid').map(s => ({ at: s.created * 1000, id: s.id, email: s.customer_details?.email || '', name: s.customer_details?.name || '',
    course: s.metadata?.course || '', title: (all[s.metadata?.course] || {}).title || s.metadata?.course || '', amount: s.amount_total || 0, currency: s.currency, gift: s.metadata?.gift === '1', to: s.metadata?.gift_to || '', ref: s.metadata?.ref || '', live: s.livemode }));
}
export async function onRequestGet({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: 'not allowed' }, 403);
  const q = new URL(request.url).searchParams;
  if (q.has('health')) {
    const h = { bindings: { COURSE_CONTENT: !!env.COURSE_CONTENT, COURSE_MEDIA: !!env.COURSE_MEDIA, USERS: !!env.USERS },
      secrets: { STRIPE_SECRET_KEY: !!env.STRIPE_SECRET_KEY, ACCESS_SECRET: !!env.ACCESS_SECRET, BREVO_API_KEY: !!env.BREVO_API_KEY, ADMIN_KEY: true }, stripe: null };
    if (env.STRIPE_SECRET_KEY) {
      h.stripe = { mode: /^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY) ? 'live' : /^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY) ? 'test' : 'unknown' };
      try { const b = await stripe(env, 'balance'); h.stripe.ok = true; h.stripe.currencies = (b.available || []).map(x => x.currency); }
      catch (e) { h.stripe.ok = false; h.stripe.error = String(e.message || e).slice(0, 200); }
    }
    return json(h);
  }
  if (!K(env)) return json({ error: 'COURSE_CONTENT is not bound' }, 503);
  if (q.has('students')) {
    const keys = await listAll(env, 'crm/');
    return json(keys.map(k => Object.assign({ id: k.name.slice(4) }, k.metadata || {})).sort((a, b) => (b.last || 0) - (a.last || 0)));
  }
  if (q.get('student')) {   // an anonymous device that has since signed in or bought points to the person's record
    let id = q.get('student'), r = await K(env).get('crm/' + id, 'json');
    if (!r && id.startsWith('d:')) { const to = await K(env).get('crm-alias/' + id); if (to) r = await K(env).get('crm/' + to, 'json'); }
    return json(r || { error: 'not found' }, r ? 200 : 404);
  }
  if (q.has('courses')) {
    const cat = (await K(env).get('catalog', 'json')) || { courses: [] }, dr = await draftMap(env), cls = await shopClasses(env), out = [];
    for (const [id, c] of Object.entries(COURSES)) out.push({ id, title: c.title, kind: 'built-in', draft: false, amount: c.amount || 0, lessons: (c.lessons || []).length + (c.free || []).length, fixed: true });
    for (const c of cat.courses) out.push({ id: c.id, title: c.title, kind: 'course', draft: isDraft(c, dr), amount: c.amount || 0, price: c.price, lessons: (c.stages || []).reduce((n, s) => n + s.lessons.length, 0), cover: c.coverFile || '' });
    for (const c of cls.classes) out.push({ id: c.id, title: c.title, kind: 'class', draft: !!c.draft, amount: c.amount || 0, lessons: 1, fixed: true });
    if (cls.pass && cls.pass.amount) out.push({ id: PASS, title: cls.pass.title || 'All yoga classes', kind: 'pass', draft: !!cls.pass.off, amount: cls.pass.amount, lessons: 0, fixed: true });
    return json(out);
  }
  if (q.has('steps')) {      // how many people reached each step, course by course
    const all = await getCourses(env), n = {};
    for (const k of await listAll(env, 'step/', 50000)) { const [, c, s] = k.name.split('/'); (n[c] = n[c] || {})[s] = (n[c][s] || 0) + 1; }
    return json({ steps: STEPS, courses: Object.entries(all).filter(([, c]) => c.amount && !c.kind && !c.draft).map(([id, c]) => ({ id, title: c.title, free: (c.free || []).length, n: n[id] || {} })) });
  }
  if (q.has('sales')) {
    if (!env.STRIPE_SECRET_KEY) return json({ error: 'STRIPE_SECRET_KEY is not set for this site (Production or Preview)' }, 503);
    try { return json(await sales(env)); } catch (e) { return json({ error: String(e.message || e) }, 502); }
  }
  return json({ error: 'unknown' }, 400);
}
export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: 'not allowed' }, 403);
  if (!K(env)) return json({ error: 'COURSE_CONTENT is not bound' }, 503);
  const d = await request.json().catch(() => ({})), origin = new URL(request.url).origin;
  if (d.draft && typeof d.draft === 'object') {
    const set = (await K(env).get('settings', 'json')) || {}; set.draft = Object.assign({}, set.draft || DRAFT_DEFAULT);
    for (const [id, v] of Object.entries(d.draft)) if (/^[a-z0-9-]{2,60}$/.test(id)) set.draft[id] = !!v;
    await K(env).put('settings', JSON.stringify(set)); return json({ ok: true, draft: set.draft });
  }
  if (d.give) { const r = await grantCourse(env, origin, d.give); return json(r, r.error ? 400 : 200); }
  if (d.note && d.note.id) {
    const r = await crmUpdate(env, String(d.note.id).slice(0, 200), r => { if (d.note.text != null) r.note = String(d.note.text).slice(0, 4000);
      if (d.note.name != null) r.name = String(d.note.name).slice(0, 80); if (Array.isArray(d.note.tags)) r.tags = d.note.tags.slice(0, 12).map(t => String(t).slice(0, 30)); });
    return json(r || { error: 'not saved' });
  }
  if (d.preview) {
    if (!env.ACCESS_SECRET) return json({ error: 'ACCESS_SECRET is not set for this site' }, 503);
    const all = await getCourses(env), tokens = {}, exp = Date.now() + 30 * 864e5;
    for (const id of Object.keys(all)) tokens[id] = await sign(env, { kind: 'access', c: id, e: 'admin-preview', t: Date.now(), exp });
    return json({ tokens });
  }
  if (d.menus === 'status') { const st = await K(env).get('staging/menus', 'json'), live = await K(env).get('menus', 'json');
    return json({ staged: st ? { at: st.at, menus: st.menus.length, recipes: st.menus.reduce((n, m) => n + m.recipes.length, 0) } : null, live: live ? { menus: live.menus.length, recipes: live.menus.reduce((n, m) => n + m.recipes.length, 0) } : null }); }
  if (d.menus === 'apply') return json(await applyMenus(env));
  if (d.importSales) {
    if (!env.STRIPE_SECRET_KEY) return json({ error: 'STRIPE_SECRET_KEY is not set' }, 503);
    let n = 0;
    for (const s of await sales(env)) {
      if (!s.email || await K(env).get(`crm-paid/${s.id}`)) continue;
      await crmUpdate(env, 'e:' + s.email.toLowerCase(), r => { if (s.name && !r.name) r.name = s.name.slice(0, 80); if (!s.gift) r.courses[s.course] = { via: 'stripe', at: s.at, amount: s.amount, session: s.id };
        r.ev.push({ at: s.at, t: s.gift ? 'bought-gift' : 'bought', course: s.course, amount: s.amount }); });
      await K(env).put(`crm-paid/${s.id}`, '1', { expirationTtl: 864e5 * 90 }); n++;
    }
    return json({ ok: true, added: n });
  }
  return json({ error: 'unknown' }, 400);
}

// Karen's menus from Gurucan → KV "menus", with every picture copied into R2 "menus/<file>" (Gurucan's CDN only)
const slug = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'x';
const dosha = t => /pitta/i.test(t) ? 'pitta' : /vata/i.test(t) ? 'vata' : /kapha/i.test(t) ? 'kapha' : 'all';
const clean = h => String(h || '').replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, '').replace(/\son\w+="[^"]*"/gi, '').replace(/javascript:/gi, '');
async function copyImg(env, src, name) {
  if (!src || !/^https:\/\/cdn(-temp\d*)?\.gurucan\.com\//.test(src) || !env.COURSE_MEDIA) return '';
  const ext = (src.match(/\.(png|jpe?g|webp|gif)(\?|$)/i) || [, 'png'])[1].toLowerCase().replace('jpeg', 'jpg'), file = `${name}.${ext}`;
  if (!(await env.COURSE_MEDIA.head('menus/' + file))) { const r = await fetch(encodeURI(decodeURI(src))); if (!r.ok) return '';
    await env.COURSE_MEDIA.put('menus/' + file, r.body, { httpMetadata: { contentType: ext === 'jpg' ? 'image/jpeg' : 'image/' + ext } }); }
  return '/api/menus?img=' + file;
}
async function applyMenus(env) {
  const st = await K(env).get('staging/menus', 'json'); if (!st) return { error: 'Nothing staged yet' };
  const out = [];
  for (const m of st.menus) {
    const mid = slug(m.title), recipes = [];
    for (const r of m.recipes || []) {
      const rid = mid + '-' + slug(r.title).slice(0, 30); let html = clean(r.html), i = 0;
      for (const p of r.pics || []) { const u = await copyImg(env, p, `${rid}-p${++i}`); html = html.split(p).join(u || ''); }
      recipes.push({ id: rid, title: String(r.title || '').trim(), desc: String(r.desc || '').slice(0, 400), img: await copyImg(env, r.img, rid), html });
    }
    out.push({ id: mid, title: String(m.title || '').trim(), desc: String(m.desc || '').slice(0, 600), dosha: dosha(m.title), img: await copyImg(env, m.img, mid), recipes });
  }
  await K(env).put('menus', JSON.stringify({ at: Date.now(), menus: out }));
  return { ok: true, menus: out.length, recipes: out.reduce((n, m) => n + m.recipes.length, 0) };
}
