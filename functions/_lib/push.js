// Web Push for the opt-in daily reminder and bell of mindfulness.
// Needs (Cloudflare Pages → Settings): KV namespace bound as PUSH; secrets VAPID_PRIVATE_JWK and TICK_SECRET.
export const VAPID_PUBLIC = 'BOQGb2AtYWBk5Ey-AA7Zf5CgFSFnOTVxSXMiKj3FWTcLfczCWhaW1sjUFqupJ5CfPedYXAee-_SfQnWxxL_BWeU';
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
export async function vapidAuth(env, endpoint) {
  const jwk = JSON.parse(env.VAPID_PRIVATE_JWK);
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = enc({ typ: 'JWT', alg: 'ES256' }), body = enc({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:info@sadhama.com' });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${VAPID_PUBLIC}`;
}
// a push with no payload: the app's service worker asks /api/push/last which message it is
export async function sendPush(env, sub) {
  const r = await fetch(sub.endpoint, { method: 'POST', headers: { Authorization: await vapidAuth(env, sub.endpoint), TTL: '1800', Urgency: 'normal', 'Content-Length': '0' } });
  return r.status;
}
export async function idFor(endpoint) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return b64u(h).slice(0, 32);
}
