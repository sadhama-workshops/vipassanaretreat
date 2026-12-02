// GET /api/sync → this person's notes; PUT /api/sync {notes} → merged with what is stored, returns the merged list.
// Each note has an id and an update time (u); deleted notes stay as {id, del: true, u} so a deletion reaches every device.
import { json, verify } from '../_lib/util.js';
const who = async (env, request) => { const t = await verify(env, (request.headers.get('Authorization') || '').replace(/^Bearer\s+/, '')); return t && t.kind === 'user' ? t : null; };
const merge = (a, b) => { const m = new Map(); for (const n of [...a, ...b]) { if (!n || typeof n.id !== 'string') continue; const o = m.get(n.id); if (!o || (n.u || n.t || 0) > (o.u || o.t || 0)) m.set(n.id, n); }
  return [...m.values()].sort((x, y) => (y.t || 0) - (x.t || 0)); };
export async function onRequestGet({ request, env }) {
  if (!env.USERS) return json({ error: 'not configured' }, 503);
  const u = await who(env, request); if (!u) return json({ error: 'signed out' }, 401);
  return json({ notes: JSON.parse(await env.USERS.get(`notes:${u.u}`) || '[]') });
}
export async function onRequestPut({ request, env }) {
  if (!env.USERS) return json({ error: 'not configured' }, 503);
  const u = await who(env, request); if (!u) return json({ error: 'signed out' }, 401);
  const body = await request.text(); if (body.length > 5e6) return json({ error: 'too large' }, 413);
  let incoming; try { incoming = JSON.parse(body).notes; } catch (e) { return json({ error: 'bad request' }, 400); }
  if (!Array.isArray(incoming)) return json({ error: 'bad request' }, 400);
  const k = `notes:${u.u}`, merged = merge(JSON.parse(await env.USERS.get(k) || '[]'), incoming).slice(0, 5000);
  await env.USERS.put(k, JSON.stringify(merged));
  return json({ notes: merged });
}
