// Google sends the browser back here after Dmitry allows the channel; the key it carries was signed by our own dashboard minutes before.
import { verify } from '../../_lib/util.js';
import { getConn, saveConn } from '../../_lib/social.js';
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url), st = await verify(env, u.searchParams.get('state') || ''), go = m => Response.redirect(`${u.origin}/app/admin.html?yt=${m}#social`, 302);
  if (!st || st.kind !== 'yt' || !u.searchParams.get('code')) return go('no');
  const c = await getConn(env); if (!c.yt) return go('no');
  const r = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: String(new URLSearchParams({ code: u.searchParams.get('code'), client_id: c.yt.id, client_secret: c.yt.secret, redirect_uri: u.origin + '/api/social/youtube', grant_type: 'authorization_code' })) })).json().catch(() => ({}));
  if (!r.refresh_token) return go('no');
  const ch = await (await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { Authorization: 'Bearer ' + r.access_token } })).json().catch(() => ({}));
  c.yt.refresh = r.refresh_token; c.yt.name = ch.items && ch.items[0] ? ch.items[0].snippet.title : ''; await saveConn(env, c); return go('ok');
}
