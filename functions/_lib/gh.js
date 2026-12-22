// Proves that a request comes from this repository's own GitHub workflow on main, so no shared password is needed.
// The workflow asks GitHub for a short-lived signed token (permissions: id-token: write) and sends it as a Bearer token.
const ISS = 'https://token.actions.githubusercontent.com', REPO = 'sadhama-workshops/vipassanaretreat';
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const obj = s => JSON.parse(new TextDecoder().decode(b64(s)));
export async function fromOurWorkflow(request, audience, opts = {}) {
  try {
    const [h, p, s] = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').split('.');
    if (!h || !p || !s) return false;
    const head = obj(h), c = obj(p), now = Date.now() / 1000;
    if (head.alg !== 'RS256' || c.iss !== ISS || c.aud !== audience || c.repository !== REPO || c.ref !== 'refs/heads/main') return false;
    if (!(c.exp > now) || (c.nbf && c.nbf > now + 60)) return false;
    const { keys } = await (await (opts.fetch || fetch)(ISS + '/.well-known/jwks', { cf: { cacheTtl: 3600 } })).json();
    const jwk = keys.find(k => k.kid === head.kid); if (!jwk) return false;
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64(s), new TextEncoder().encode(`${h}.${p}`));
  } catch (e) { return false; }
}
