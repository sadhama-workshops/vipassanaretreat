// GET → the public half of the signing key, which the app needs to switch notifications on
import { json } from '../../_lib/util.js';
import { pushKey } from '../../_lib/push.js';
export async function onRequestGet({ env }) { const k = await pushKey(env).catch(() => null); return k ? json({ key: k.pub }) : json({ error: 'not configured' }, 503); }
