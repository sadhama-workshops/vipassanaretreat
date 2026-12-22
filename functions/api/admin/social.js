// Dashboard only (X-Admin-Key). GET → connections and every post with its results. POST {do: meta|test|youtube|forget|retry, …}
import { json, isAdmin, sign } from '../../_lib/util.js';
import { getConn, saveConn, connectMeta, testMeta, publicStatus } from '../../_lib/social.js';
export async function onRequestGet({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: 'not allowed' }, 403); if (!env.ACCESS_SECRET) return json({ error: 'ACCESS_SECRET is not set' }, 503);
  const c = await getConn(env), K = env.COURSE_CONTENT, l = await K.list({ prefix: 'social/post/' }), posts = (await Promise.all(l.keys.slice(-40).map(k => K.get(k.name, 'json')))).filter(Boolean).sort((a, b) => b.at - a.at);
  return json({ meta: c.meta ? { page: c.meta.name, user: c.meta.user, at: c.meta.at, exp: c.meta.exp, weak: c.meta.weak } : null, yt: c.yt ? { on: !!c.yt.refresh, name: c.yt.name } : null, status: await publicStatus(env), posts });
}
export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: 'not allowed' }, 403); if (!env.ACCESS_SECRET) return json({ error: 'ACCESS_SECRET is not set' }, 503);
  const d = await request.json().catch(() => ({})), origin = new URL(request.url).origin;
  try {
    if (d.do === 'meta') return json(await connectMeta(env, d));
    if (d.do === 'test') return json({ steps: await testMeta(env, { images: ['c02-1', 'c02-5'].map(x => `https://social-media.vipassanaretreat.pages.dev/social/2027/${x}.jpg`), video: 'https://social-media.vipassanaretreat.pages.dev/social/2027/r10.mp4', collab: ['indriyaretreat'] }) });
    if (d.do === 'youtube') { const c = await getConn(env); c.yt = { id: String(d.id || '').trim(), secret: String(d.secret || '').trim() }; if (!c.yt.id || !c.yt.secret) return json({ error: 'Both boxes are needed' }, 400); await saveConn(env, c);
      return json({ go: 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: c.yt.id, redirect_uri: origin + '/api/social/youtube', response_type: 'code', access_type: 'offline', prompt: 'consent', scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly', state: await sign(env, { kind: 'yt', exp: Date.now() + 9e5 }) }) }); }
    if (d.do === 'forget') { const c = await getConn(env); delete c[d.what === 'yt' ? 'yt' : 'meta']; await saveConn(env, c); return json({ ok: true }); }
    if (d.do === 'retry') { const k = 'social/post/' + d.id, s = await env.COURSE_CONTENT.get(k, 'json'); if (!s) return json({ error: 'not found' }, 404); for (const x of Object.values(s.ch)) if (x.step === 'failed') Object.assign(x, { step: 'new', kids: null, box: null, tries: 0, retry: 0 }); await env.COURSE_CONTENT.put(k, JSON.stringify(s)); return json({ ok: true }); }
  } catch (e) { return json({ error: e.message }, 400); }
  return json({ error: 'unknown action' }, 400);
}
