// GET ?id= → which message the last push to this device was ("bell" or "reminder"), for the service worker to show
import { json } from '../../_lib/util.js';
export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get('id');
  const rec = env.PUSH && id ? await env.PUSH.get(id, 'json') : null;
  return json({ kind: rec?.last?.kind || 'bell' });
}
