// GET ?id= → which message the push that just arrived was ("bell" or "reminder"), for the service worker to show
import { json } from '../../_lib/util.js';
import { devices } from '../../_lib/push.js';
import { localNow, lastKind } from '../../_lib/bells.js';
export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get('id'), D = devices(env);
  const rec = D && /^[\w-]{10,64}$/.test(id || '') ? await D.get(id) : null;
  return json({ kind: rec ? lastKind(rec, localNow(rec.tz)) : 'bell' });
}
