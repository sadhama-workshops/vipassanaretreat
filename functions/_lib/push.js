// Web Push for the opt-in daily reminder and bell of mindfulness. It sets itself up, with nothing to add in Cloudflare:
// - devices are kept in the KV namespace PUSH if there is one, otherwise in COURSE_CONTENT under "push/"
// - the signing key comes from VAPID_PRIVATE_JWK if set, otherwise it is made once by our own workflow and kept in KV, encrypted
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
const KEY = 'push-key', DEV = 'push/';
export const devices = env => {
  const K = env.PUSH || env.COURSE_CONTENT, pre = env.PUSH ? 'd/' : DEV; if (!K) return null;
  return { get: id => K.get(pre + id, 'json'), put: (id, v) => K.put(pre + id, JSON.stringify(v)), delete: id => K.delete(pre + id),
    async all() { const out = []; let cursor; do { const l = await K.list({ prefix: pre, cursor }); cursor = l.list_complete ? null : l.cursor; for (const k of l.keys) out.push(k.name.slice(pre.length)); } while (cursor); return out; },
    state: async () => (await K.get('push-state', 'json')) || {}, saveState: s => K.put('push-state', JSON.stringify(s)) };
};
const aes = async env => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode('push:' + env.ACCESS_SECRET)), 'AES-GCM', false, ['encrypt', 'decrypt']);
const pub = j => { const x = un(j.x), y = un(j.y), a = new Uint8Array(65); a[0] = 4; a.set(x, 1); a.set(y, 33); return b64u(a); };
// {jwk, pub} or null. create: only our own workflow makes a key, once; a key that cannot be read is reported and never replaced
export async function pushKey(env, create) {
  if (env.VAPID_PRIVATE_JWK) { const jwk = JSON.parse(env.VAPID_PRIVATE_JWK); return { jwk, pub: pub(jwk) }; }
  if (!env.COURSE_CONTENT || !env.ACCESS_SECRET) return null;
  const s = await env.COURSE_CONTENT.get(KEY);
  if (s) { try { const [i, d] = s.split('.'); const jwk = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(i) }, await aes(env), un(d)))); return { jwk, pub: pub(jwk) }; } catch (e) { return null; } }
  if (!create) return null;
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']), { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', kp.privateKey), jwk = { kty, crv, x, y, d };
  const iv = crypto.getRandomValues(new Uint8Array(12)); await env.COURSE_CONTENT.put(KEY, b64u(iv) + '.' + b64u(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(env), new TextEncoder().encode(JSON.stringify(jwk)))));
  return { jwk, pub: pub(jwk) };
}
export async function vapidAuth(k, endpoint) {
  const key = await crypto.subtle.importKey('jwk', k.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = enc({ typ: 'JWT', alg: 'ES256' }), body = enc({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:info@sadhama.com' });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${k.pub}`;
}
// a push with no payload: the app's service worker asks /api/push/last which message it is
export async function sendPush(k, sub) {
  const r = await fetch(sub.endpoint, { method: 'POST', headers: { Authorization: await vapidAuth(k, sub.endpoint), TTL: '1800', Urgency: 'normal', 'Content-Length': '0' } });
  return r.status;
}
// only the browsers' own notification services: never let a made-up address turn our server into a sender
export const goodEndpoint = u => { try { const x = new URL(u); return x.protocol === 'https:' && !x.port && /(^|\.)(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(x.hostname); } catch (e) { return false; } };
export async function idFor(endpoint) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return b64u(h).slice(0, 32);
}
