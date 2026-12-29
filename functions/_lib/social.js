// Sadhama's own social publisher: Instagram, Facebook and YouTube, with no paid service in between.
// The queue (only posts Dmitry approved in the planner) comes from social/queue.json on the social-media branch, sent by
// .github/workflows/social.yml. Everything the publisher remembers is in KV (COURSE_CONTENT), under "social/":
//   social/conn        the connections, encrypted with ACCESS_SECRET     social/post/<id>  what happened to each post, per channel
//   social/learn       what works, recalculated from the results         social/base       older Instagram posts, as a starting point
// Each channel moves through small steps, and every step is saved first, so a crash never posts twice: before trying again
// after an unclear answer, the publisher looks on the channel for a post with the same words.
// A card with schedule: true and only a YouTube title (yt) is sent to YouTube at once, private; YouTube makes it public at the card's date and time.
const G = 'https://graph.facebook.com/v25.0/', RUP = 'https://rupload.facebook.com/';
export const PAGE = '112454707744337';
const HOUR = 36e5, DAY = 24 * HOUR, LATE = 3 * HOUR, TRIES = 4;
const clip = (s, n = 300) => String(s == null ? '' : s).replace(/access_token=[^&\s"]+/g, 'access_token=…').slice(0, n);

// ---------- time: the planner's day and time are UK time ----------
export function ukTime(date, time) {
  const [y, m, d] = date.split('-').map(Number), [h, mi] = time.split(':').map(Number), want = Date.UTC(y, m - 1, d, h, mi);
  const off = t => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(t)).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t; };
  return want - off(want - off(want));
}

// ---------- secrets, encrypted in KV ----------
async function aes(env) { return crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode('social:' + env.ACCESS_SECRET)), 'AES-GCM', false, ['encrypt', 'decrypt']); }
const b = a => btoa(String.fromCharCode(...new Uint8Array(a))), u = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function saveConn(env, o) { const iv = crypto.getRandomValues(new Uint8Array(12)); await env.COURSE_CONTENT.put('social/conn', b(iv) + '.' + b(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(env), new TextEncoder().encode(JSON.stringify(o))))); }
export async function getConn(env) { const s = await env.COURSE_CONTENT.get('social/conn'); if (!s) return {}; try { const [i, d] = s.split('.'); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u(i) }, await aes(env), u(d)))); } catch (e) { return {}; } }

// ---------- talking to Meta ----------
export function client(token, F, count) {
  return async (path, params, method) => {
    count.n++;
    const q = new URLSearchParams(); for (const [k, v] of Object.entries(params || {})) if (v != null) q.set(k, typeof v === 'string' ? v : JSON.stringify(v));
    const url = /^https:/.test(path) ? path : G + path, post = method === 'POST';
    const r = await F(post ? url : url + (String(q) ? '?' + q : ''), post ? { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/x-www-form-urlencoded' }, body: String(q) } : { headers: { Authorization: 'Bearer ' + token } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) { const e = j.error || {}, x = new Error(clip(e.error_user_msg || e.message || 'HTTP ' + r.status)); x.code = e.code; x.sub = e.error_subcode; x.http = r.status; x.auth = e.code === 190; x.wait = [4, 17, 32, 613].includes(e.code) || r.status === 429; x.unclear = r.status >= 500 || !j.error; throw x; }
    return j;
  };
}
// one paste is enough: any token with the right permissions is turned into a Page token that does not expire
export async function connectMeta(env, d, F = fetch) {
  let tok = String(d.token || '').trim(); const n = { n: 0 };
  if (d.appId && d.appSecret) { const j = await (await F(G + 'oauth/access_token?' + new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: d.appId.trim(), client_secret: d.appSecret.trim(), fb_exchange_token: tok }))).json(); if (j.error) throw new Error('Meta says: ' + clip(j.error.message)); tok = j.access_token; }
  const g = client(tok, F, n);
  const pages = (await g('me/accounts', { fields: 'id,name,access_token,instagram_business_account{id,username}', limit: 100 })).data || [], p = pages.find(x => x.id === PAGE);
  if (!p) throw new Error('This access does not include the Sadhama Facebook page. Generate the token again and tick the Sadhama page and @sadhamayoga.');
  if (!p.instagram_business_account) throw new Error('The Sadhama page is not linked to @sadhamayoga in this access. Generate the token again and tick the Instagram account too.');
  const perms = ((await g('me/permissions').catch(() => ({ data: [] }))).data || []).filter(x => x.status === 'granted').map(x => x.permission);
  const need = ['pages_manage_posts', 'pages_read_engagement', 'instagram_basic', 'instagram_content_publish'], good = ['instagram_manage_insights', 'read_insights'];
  const missing = perms.length ? need.filter(x => !perms.includes(x)) : []; if (missing.length) throw new Error('These permissions are missing: ' + missing.join(', '));
  let exp = null; if (d.appId && d.appSecret) { const t = await (await F(G + 'debug_token?' + new URLSearchParams({ input_token: p.access_token, access_token: `${d.appId.trim()}|${d.appSecret.trim()}` }))).json().catch(() => ({})); exp = t.data && t.data.expires_at ? t.data.expires_at * 1000 : 0; }
  const c = await getConn(env); c.meta = { token: p.access_token, page: p.id, name: p.name, ig: p.instagram_business_account.id, user: p.instagram_business_account.username, at: Date.now(), exp, weak: perms.length ? good.filter(x => !perms.includes(x)) : [] };
  await saveConn(env, c); return { page: p.name, instagram: p.instagram_business_account.username, expires: exp, noInsights: c.meta.weak };
}
// prepares a real carousel, with a collaborator, right up to the last step and stops there: nothing is ever published
export async function testMeta(env, d, F = fetch) {
  const { meta } = await getConn(env); if (!meta) throw new Error('Connect Facebook and Instagram first'); const g = client(meta.token, F, { n: 0 }), out = [];
  const step = async (name, f) => { try { out.push({ name, ok: true, note: await f() }); } catch (e) { out.push({ name, ok: false, note: e.message }); } };
  await step('Instagram account', async () => '@' + (await g(meta.ig, { fields: 'username' })).username);
  await step('Carousel with a collaborator, prepared but not posted', async () => { const k = []; for (const x of d.images.slice(0, 2)) k.push((await g(meta.ig + '/media', { image_url: x, is_carousel_item: true, alt_text: 'Test' }, 'POST')).id);
    await g(meta.ig + '/media', { media_type: 'CAROUSEL', children: k, caption: 'Test, never published', collaborators: d.collab }, 'POST'); return 'Ready to post'; });
  await step('Reel with a collaborator, prepared but not posted', async () => { await g(meta.ig + '/media', { media_type: 'REELS', video_url: d.video, caption: 'Test, never published', collaborators: d.collab }, 'POST'); return 'Ready to post'; });
  await step('Facebook page photo, kept unpublished', async () => { await g(meta.page + '/photos', { url: d.images[0], published: false, temporary: true }, 'POST'); return meta.name; });
  await step('Results (reach, saves, sends)', async () => { const m = (await g(meta.ig + '/media', { fields: 'id', limit: 1 })).data[0]; await g(m.id + '/insights', { metric: 'reach,saved,shares' }); return 'Readable'; });
  return out;
}

// ---------- the channels ----------
const same = (a, c) => { const n = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 90); return n(a) && n(a) === n(c); };
// Instagram refuses the whole post when one invited name is wrong, private or closed to invitations
const people = e => !e.auth && !e.wait && /collab|invit|username|user ?id|user.*(not|cannot)/i.test(e.message);
const IG = {
  // prepares the post with its invitations (three at most); if a name is refused, each is tried alone and only the good ones stay
  async box(g, m, p, s, params) {
    const make = async names => (await g(m.ig + '/media', { ...params, collaborators: names.length ? names : null }, 'POST')).id, names = s.noCollab ? [] : (s.cols || p.collab || []).slice(0, 3);
    try { return await make(names); } catch (e) {
      if (names.length < 2 || !people(e)) throw e; const good = [];
      for (const n of names) try { await make([n]); good.push(n); } catch (x) { if (!people(x)) throw x; }
      if (!good.length || good.length === names.length) throw e;
      s.cols = good; s.warn = 'Not invited: ' + names.filter(n => !good.includes(n)).join(', ') + ' (' + clip(e.message, 160) + ')'; return make(good);
    }
  },
  async find(g, m, p) { const l = (await g(m.ig + '/media', { fields: 'id,caption,permalink,timestamp', limit: 8 })).data || []; return l.find(x => same(x.caption, p.ig) && Date.now() - Date.parse(x.timestamp) < 2 * DAY); },
  async step(g, m, p, s, save) {
    if (s.step === 'new') {
      if (p.format === 'carousel') { s.kids = s.kids || []; while (s.kids.length < p.files.length) { const i = s.kids.length, f = p.files[i]; s.kids.push((await g(m.ig + '/media', /\.mp4$/i.test(f) ? { media_type: 'VIDEO', video_url: f, is_carousel_item: true } : { image_url: f, is_carousel_item: true, alt_text: (p.alt || [])[i] || p.title }, 'POST')).id); } s.step = 'join'; }
      else s.box = await this.box(g, m, p, s, p.format === 'reel' ? { media_type: 'REELS', video_url: p.files[0], caption: p.ig, share_to_feed: true, ...(p.igcover && !s.noCover ? { cover_url: p.igcover } : { thumb_offset: p.thumb || 1200 }), trial_params: p.trial ? { graduation_strategy: 'MANUAL' } : null } : { image_url: p.files[0], caption: p.ig, alt_text: (p.alt || [])[0] || p.title }), s.step = 'wait';
      return true;
    }
    if (s.step === 'join') { for (const k of s.kids) { const c = (await g(k, { fields: 'status_code' })).status_code; if (c === 'ERROR' || c === 'EXPIRED') { s.kids = null; s.step = 'new'; throw new Error('Instagram could not read one of the pictures'); } if (c === 'IN_PROGRESS') return false; } s.box = await this.box(g, m, p, s, { media_type: 'CAROUSEL', children: s.kids, caption: p.ig }); s.step = 'wait'; return true; }
    if (s.step === 'wait') { const c = (await g(s.box, { fields: 'status_code,status' })); if (c.status_code === 'FINISHED') { s.step = 'send'; return true; } if (c.status_code === 'PUBLISHED') { s.sent = s.sent || Date.now(); s.step = 'send'; return true; } if (c.status_code === 'ERROR' || c.status_code === 'EXPIRED') { s.step = 'new'; s.kids = s.box = null; if (p.igcover && !s.noCover) { s.noCover = 1; s.warn = 'Posted without its designed cover: ' + clip(c.status, 120); } throw new Error('Instagram could not prepare it: ' + clip(c.status, 160)); } return false; }
    if (s.step === 'send') {
      const f = await this.find(g, m, p); if (f) { s.media = f.id; s.url = f.permalink; s.step = 'done'; return true; }
      if (s.sent) { const c = (await g(s.box, { fields: 'status_code' })).status_code; if (c === 'PUBLISHED' || Date.now() - s.sent < 3e5) return false; if (c !== 'FINISHED') { s.step = 'new'; s.kids = s.box = null; s.sent = 0; throw new Error('Instagram lost the prepared post'); } }
      s.sent = Date.now(); await save(); s.media = (await g(m.ig + '/media_publish', { creation_id: s.box }, 'POST')).id; s.step = 'after'; return true;
    }
    if (s.step === 'after') { s.url = (await g(s.media, { fields: 'permalink' }).catch(() => ({}))).permalink || 'https://www.instagram.com/' + m.user + '/'; s.step = 'done'; return true; }
  }
};
const FB = {
  async find(g, m, p) { const l = (await g(m.page + '/feed', { fields: 'id,message,permalink_url,created_time', limit: 8 })).data || []; return l.find(x => same(x.message, p.fb) && Date.now() - Date.parse(x.created_time) < 2 * DAY); },
  async step(g, m, p, s, save, tok, F) {
    const link = async id => { try { const r = await g(id, { fields: 'permalink_url' }); return r.permalink_url && (/^http/.test(r.permalink_url) ? r.permalink_url : 'https://www.facebook.com' + r.permalink_url); } catch (e) { return 'https://www.facebook.com/' + id; } };
    const found = async () => { const f = await this.find(g, m, p); if (f) { s.media = f.id; s.url = f.permalink_url; s.step = 'done'; } return !!f; };
    if (s.step === 'new') {
      if (p.format === 'reel' && (p.secs || 999) <= 90) { const r = await g(m.page + '/video_reels', { upload_phase: 'start' }, 'POST'); s.box = r.video_id; const up = await F(r.upload_url || RUP + 'video-upload/v25.0/' + s.box, { method: 'POST', headers: { Authorization: 'OAuth ' + tok, file_url: p.files[0] } }); if (!up.ok) throw new Error('Facebook could not fetch the video'); s.step = 'reel'; return true; }
      if (p.format === 'carousel') { s.kids = s.kids || []; while (s.kids.length < p.files.length) { const i = s.kids.length; s.kids.push((await g(m.page + '/photos', { url: p.files[i], published: false, alt_text_custom: (p.alt || [])[i] || p.title }, 'POST')).id); } }
      s.step = 'send'; return true;
    }
    if (s.step === 'reel') { const v = ((await g(s.box, { fields: 'status' })).status) || {}; if (v.video_status === 'error') { s.step = 'new'; throw new Error('Facebook could not read the video'); } if (((v.uploading_phase || {}).status || 'complete') !== 'complete') return false; s.step = 'send'; return true; }
    if (s.step === 'send') {
      if (await found()) return true; if (s.sent && Date.now() - s.sent < 3e5) return false;
      s.sent = Date.now(); await save();
      if (s.box) { await g(m.page + '/video_reels', { upload_phase: 'finish', video_id: s.box, video_state: 'PUBLISHED', title: p.title, description: p.fb }, 'POST'); s.media = s.box; }
      else if (p.format === 'reel') s.media = (await g(m.page + '/videos', { file_url: p.files[0], title: p.title, description: p.fb }, 'POST')).id;
      else if (p.format === 'carousel') s.media = (await g(m.page + '/feed', { message: p.fb, attached_media: s.kids.map(id => ({ media_fbid: id })) }, 'POST')).id;
      else { const r = await g(m.page + '/photos', { url: p.files[0], message: p.fb, alt_text_custom: (p.alt || [])[0] || p.title }, 'POST'); s.media = r.post_id || r.id; }
      s.step = 'after'; await save(); return true;
    }
    if (s.step === 'after') { s.url = await link(s.media); if (s.box && (p.fbCollab || []).length) for (const id of p.fbCollab) await g(s.media + '/collaborators', { target_id: id }, 'POST').catch(e => { s.warn = 'Facebook collaborator: ' + e.message; }); s.step = 'done'; return true; }
  }
};
const YT = {
  async step(y, p, s, save, F, count) {
    const t = await (await F('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: String(new URLSearchParams({ client_id: y.id, client_secret: y.secret, refresh_token: y.refresh, grant_type: 'refresh_token' })) })).json(); count.n++;
    if (!t.access_token) { const e = new Error('YouTube needs connecting again'); e.auth = true; throw e; } const H = { Authorization: 'Bearer ' + t.access_token };
    if (s.step === 'new') { s.step = 'send'; return true; }
    { const ch = await (await F('https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true', { headers: H })).json(), pl = ch.items && ch.items[0] && ch.items[0].contentDetails.relatedPlaylists.uploads; const l = pl ? await (await F('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=8&playlistId=' + pl, { headers: H })).json() : {}; count.n += 2; const f = (l.items || []).find(x => same(x.snippet.title, p.yt)); if (f) { s.media = f.snippet.resourceId.videoId; s.url = 'https://youtube.com/shorts/' + s.media; s.step = 'done'; if (p.schedule) s.until = ukTime(p.date, p.time); return true; } }
    if (s.sent && Date.now() - s.sent < 3e5) return false; s.sent = Date.now(); await save(); const v = await F(p.files[0]); if (!v.ok) throw new Error('The video file could not be fetched'); const body = await v.arrayBuffer();
    const when = p.schedule ? ukTime(p.date, p.time) : 0, status = when > Date.now() ? { privacyStatus: 'private', publishAt: new Date(when).toISOString() } : { privacyStatus: 'public' };
    const i = await F('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', { method: 'POST', headers: { ...H, 'Content-Type': 'application/json', 'X-Upload-Content-Type': 'video/mp4', 'X-Upload-Content-Length': String(body.byteLength) }, body: JSON.stringify({ snippet: { title: p.yt.slice(0, 100), description: p.ytd || '', categoryId: '22', defaultLanguage: 'en-GB' }, status: { ...status, selfDeclaredMadeForKids: false } }) }); count.n += 3;
    const loc = i.headers.get('Location'); if (!loc) throw new Error('YouTube did not accept the video: HTTP ' + i.status);
    const r = await (await F(loc, { method: 'PUT', headers: { 'Content-Type': 'video/mp4' }, body })).json(); if (!r.id) { const e = new Error('YouTube upload: ' + clip((r.error || {}).message)); e.unclear = true; throw e; }
    s.media = r.id; s.url = 'https://youtube.com/shorts/' + r.id; s.step = 'done'; if (status.publishAt) s.until = when;
    if (p.cover) try { const c = await F(p.cover); if (!c.ok) throw new Error('the picture could not be fetched'); const a = await F('https://www.googleapis.com/upload/youtube/v3/thumbnails/set?uploadType=media&videoId=' + r.id, { method: 'POST', headers: { ...H, 'Content-Type': 'image/jpeg' }, body: await c.arrayBuffer() }); if (!a.ok) throw new Error(((await a.json().catch(() => ({}))).error || {}).message || 'HTTP ' + a.status); } catch (e) { s.warn = 'YouTube cover picture: ' + clip(e.message, 160); }
    return true;
  }
};

// ---------- one round of work ----------
export function checkCard(p) {
  const w = []; if (!/^\d{4}-\d\d-\d\d$/.test(p.date || '') || !/^\d\d:\d\d$/.test(p.time || '')) w.push('no date or time'); if (!(p.files || []).length || !p.files.every(f => /^https:\/\//.test(f))) w.push('the picture or video is missing');
  if (!['reel', 'carousel', 'photo'].includes(p.format)) w.push('unknown format'); if (p.format === 'carousel' && (p.files || []).length > 10) w.push('more than 10 pictures'); if (p.format === 'carousel' && (p.files || []).length < 2) w.push('a carousel needs two pictures');
  if (!p.ig && !p.fb && !(p.schedule && p.yt)) w.push('no caption'); if (p.schedule && (!p.yt || p.ig || p.fb || p.format !== 'reel')) w.push('only a YouTube film can be scheduled ahead'); if ((p.ig || '').length > 2200) w.push('the Instagram caption is too long'); if (((p.ig || '').match(/#[^\s#]+/g) || []).length > 5) w.push('more than 5 hashtags'); return w;
}
const channels = (p, conn) => [p.ig && conn.meta && 'ig', p.fb && conn.meta && 'fb', p.format === 'reel' && p.yt && conn.yt && conn.yt.refresh && !p.noYt && 'yt'].filter(Boolean);
export async function tick(env, queue, { F = fetch, now = () => Date.now(), budget = 44, gap = 1100 } = {}) {
  const K = env.COURSE_CONTENT, conn = await getConn(env), count = { n: 0 }; if (!conn.meta) return { ready: false };
  const g = client(conn.meta.token, F, count), out = { ready: true, next: null, pending: 0, problems: [], posted: [] }, posts = (queue && queue.posts) || []; let films = 0;
  if (queue && queue.paused) return { ...out, paused: true };
  for (const p of posts.slice().sort((a, c) => (a.date + a.time).localeCompare(c.date + c.time))) {
    const bad = checkCard(p); const at = bad.includes('no date or time') ? 0 : ukTime(p.date, p.time), key = 'social/post/' + p.id, t = now();
    if (at && at > t && !(p.schedule && !bad.length)) { if (bad.length && at - t < DAY) out.problems.push({ id: p.id, title: p.title, what: bad.join(', ') }); if (!bad.length) out.next = out.next == null ? at : Math.min(out.next, at); continue; }
    const st = (await K.get(key, 'json')) || { id: p.id, title: p.title, format: p.format, pillar: p.pillar, campaign: p.campaign, date: p.date, time: p.time, at, hook: hookOf(p.ig), len: lenOf(p.ig), ch: {} };
    let wrote = 0; const save = async () => { for (let i = 0; ; i++) { const w = wrote + gap - Date.now(); if (w > 0) await new Promise(z => setTimeout(z, w)); wrote = Date.now(); try { return await K.put(key, JSON.stringify(st)); } catch (e) { if (i > 2) throw e; } } };   // KV takes one write a second per key
    const todo = channels(p, conn); const open = todo.filter(c => !st.ch[c] || !['done', 'failed'].includes(st.ch[c].step)); if (!open.length) continue;
    if (bad.length) { out.problems.push({ id: p.id, title: p.title, what: bad.join(', ') }); continue; }
    if (!Object.keys(st.ch).length && t - at > LATE) { if (t - at < 2 * DAY) out.problems.push({ id: p.id, title: p.title, what: 'missed its time by more than 3 hours, so it was not posted' }); continue; }
    for (const c of open) {
      const s = st.ch[c] = st.ch[c] || { step: 'new', tries: 0 }; if (s.retry && s.retry > t) { out.pending++; continue; }
      if (c === 'yt' && films++) { out.pending++; continue; }   // one film per round: they are held in memory while they travel
      try {
        while (!['done', 'failed'].includes(s.step) && count.n < budget) {
          const moved = c === 'ig' ? await IG.step(g, conn.meta, p, s, save) : c === 'fb' ? await FB.step(g, conn.meta, p, s, save, conn.meta.token, F) : await YT.step(conn.yt, p, s, save, F, count);
          if (!moved) break;
        }
        if (s.step === 'done') { s.doneAt = now(); delete s.err; delete s.kids; }
      } catch (e) {
        s.err = clip(e.message); if (s.sent && e.http && !e.unclear) s.sent = 0;   // a clear "no" means nothing was posted; anything else is checked on the channel first
        // an invitation must never cost the post: without it when the names are refused, and, whatever the reason, before giving up
        const last = (s.tries || 0) >= TRIES - 2 && !e.auth && !e.wait && (!e.unclear || ['new', 'join'].includes(s.step));
        if (c === 'ig' && !s.noCollab && (p.collab || []).length && (people(e) || last)) { s.noCollab = true; s.warn = 'Posted without the collaborator: ' + s.err; s.step = 'new'; s.kids = s.box = null; }
        else { s.tries = (s.tries || 0) + 1; if (e.auth) { out.auth = c; s.retry = now() + 15 * 6e4; s.tries = Math.min(s.tries, TRIES - 1); if (now() - at > LATE) s.step = 'failed'; } else if (s.tries >= TRIES) s.step = 'failed'; else s.retry = now() + (e.wait ? 15 : 2 ** s.tries) * 6e4; }
      }
      await save();
      if (!['done', 'failed'].includes(s.step)) out.pending++;
      if (s.step === 'failed') out.problems.push({ id: p.id, title: p.title, what: `${{ ig: 'Instagram', fb: 'Facebook', yt: 'YouTube' }[c]}: ${s.err}` });
    }
    out.posted.push(p.id); if (count.n >= budget) { out.pending++; break; }
  }
  if (!out.pending && count.n < budget - 12) await learn(env, conn, g, count, budget, now()).catch(e => { out.learnError = clip(e.message, 120); });
  await K.put('social/last', JSON.stringify({ at: now(), problems: out.problems, auth: out.auth || null, next: out.next, queued: posts.length })); return out;
}

// ---------- learning from results ----------
const AGES = [[1, 'd1'], [3, 'd3'], [7, 'd7'], [30, 'd30']];
const insight = async (g, id, reel) => { const r = await g(id + '/insights', { metric: 'reach,saved,shares,likes,comments' + (reel ? ',ig_reels_avg_watch_time' : ',follows') }); return Object.fromEntries(r.data.map(x => [x.name, (x.values && x.values[0] && x.values[0].value) || (x.total_value || {}).value || 0])); };
// a send reaches new people, a save means it was worth keeping: they count most
export const value = m => (4 * (m.shares || 0) + 3 * (m.saved || 0) + 2 * (m.comments || 0) + (m.likes || 0) + 5 * (m.follows || 0));
const mid = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
export function lessons(rows) {
  if (rows.length < 4) return { posts: rows.length, enough: false };
  const rate = r => (value(r.m) + 1) / ((r.m.reach || 0) + 20), R = mid(rows.map(r => r.m.reach || 0)) || 1, Q = mid(rows.map(rate)) || 1e-6;
  const idx = rows.map(r => ({ ...r, i: Math.sqrt(Math.max(.05, Math.min(20, ((r.m.reach || 0) + 5) / (R + 5))) * Math.max(.05, Math.min(20, rate(r) / Q))) }));
  const by = f => { const o = {}; for (const r of idx) { const k = f(r); if (k) (o[k] = o[k] || []).push(Math.log(r.i)); } return Object.entries(o).map(([k, a]) => ({ k, n: a.length, x: +Math.exp(a.reduce((s, v) => s + v, 0) / (a.length + 3)).toFixed(2) })).sort((x, y) => y.x - x.x); };   // +3: a few posts cannot swing the result
  return { posts: rows.length, enough: rows.length >= 8, format: by(r => r.format), slot: by(r => r.slot), pillar: by(r => r.pillar), hook: by(r => r.hook), length: by(r => r.len), best: idx.slice().sort((x, y) => y.i - x.i).slice(0, 5).map(r => ({ id: r.id, title: r.title, x: +r.i.toFixed(2), url: r.url })), weak: idx.slice().sort((x, y) => x.i - y.i).slice(0, 3).map(r => ({ id: r.id, title: r.title, x: +r.i.toFixed(2) })) };
}
const hookOf = s => { const l = String(s || '').split('\n')[0]; return /\?/.test(l) ? 'question' : /^["“'‘]/.test(l) ? 'quote' : /\d/.test(l) ? 'number' : 'statement'; };
const slotOf = t => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(t)).map(x => [x.type, x.value])); const h = +p.hour; return `${p.weekday} ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}`; };
const lenOf = s => { const n = String(s || '').length; return n < 400 ? 'short caption' : n < 800 ? 'medium caption' : 'long caption'; };
async function learn(env, conn, g, count, budget, t) {
  const K = env.COURSE_CONTENT, L = (await K.get('social/learn', 'json')) || {}; if (conn.meta.weak && conn.meta.weak.includes('instagram_manage_insights')) return;
  let base = (await K.get('social/base', 'json')) || null, changed = false; if (base && L.at && t - L.at < 3 * HOUR && !base.list.some(x => !x.m && !x.no)) return;
  if (!base) { const l = (await g(conn.meta.ig + '/media', { fields: 'id,caption,permalink,timestamp,media_type,media_product_type', limit: 50 })).data || []; base = { list: l.filter(x => t - Date.parse(x.timestamp) > 7 * DAY).map(x => ({ id: x.id, url: x.permalink, title: String(x.caption || '').split('\n')[0].slice(0, 80), format: x.media_product_type === 'REELS' ? 'reel' : x.media_type === 'CAROUSEL_ALBUM' ? 'carousel' : 'photo', slot: slotOf(x.timestamp), hook: hookOf(x.caption), len: lenOf(x.caption) })) }; changed = true; }
  for (const x of base.list) { if (x.m || x.no || count.n >= budget - 8) continue; try { x.m = await insight(g, x.id, x.format === 'reel'); } catch (e) { x.no = 1; } changed = true; }
  if (changed) await K.put('social/base', JSON.stringify(base));
  const rows = base.list.filter(x => x.m).map(x => ({ ...x })), l = await K.list({ prefix: 'social/post/' });
  for (const k of l.keys.slice(-120)) { const st = await K.get(k.name, 'json'); const s = st && st.ch.ig; if (!s || !s.media || !s.doneAt) continue; st.m = st.m || {};
    for (const [d, n] of AGES) if (!st.m[n] && t - s.doneAt >= d * DAY && t - s.doneAt < (d + 3) * DAY && count.n < budget - 2) { try { st.m[n] = await insight(g, s.media, st.format === 'reel'); if (st.ch.fb && st.ch.fb.media) { const f = await g(st.ch.fb.media, { fields: 'reactions.summary(true).limit(0),comments.summary(true).limit(0),shares' }).catch(() => null); if (f) st.fb = { likes: ((f.reactions || {}).summary || {}).total_count || 0, comments: ((f.comments || {}).summary || {}).total_count || 0, shares: (f.shares || {}).count || 0 }; } } catch (e) { st.m[n] = null; } await K.put(k.name, JSON.stringify(st)); changed = true; }
    const m = st.m.d7 || st.m.d3; if (m) rows.push({ id: st.id, title: st.title, url: s.url, format: st.format, pillar: st.pillar, slot: slotOf(st.at), hook: st.hook, len: st.len, m }); }
  await K.put('social/learn', JSON.stringify({ at: t, ...lessons(rows) }));
}
export { hookOf, lenOf, slotOf };
// what Claude and the planner may see without a password: links that are public anyway, plain problems, and relative scores (1 = usual)
export async function publicStatus(env) {
  const K = env.COURSE_CONTENT, conn = await getConn(env), last = (await K.get('social/last', 'json')) || {}, l = await K.list({ prefix: 'social/post/' }), posts = [];
  for (const k of l.keys.slice(-40)) { const s = await K.get(k.name, 'json'); if (s) posts.push({ id: s.id, at: s.at, channels: Object.fromEntries(Object.entries(s.ch).map(([c, x]) => [c, { state: x.step === 'done' ? (x.until > Date.now() ? 'scheduled' : 'posted') : x.step === 'failed' ? 'failed' : 'working', url: x.url, problem: x.step === 'failed' ? x.err : undefined, note: x.warn }])) }); }
  const learnt = (await K.get('social/learn', 'json')) || {}; return { ready: !!conn.meta, youtube: !!(conn.yt && conn.yt.refresh), lastRun: last.at || null, reconnect: last.auth || null, queued: last.queued || 0, next: last.next || null, problems: last.problems || [], posts, working: learnt };
}
