// POST /api/gift-class {pick, class}: our gift with a course, one single yoga class of the buyer's choice (the £10 classes).
// `pick` is the signed note /api/unlock gives after a course is paid for. One class per purchase: asking again returns the same class.
import { crmUpdate, shopClasses, json, sign, verify, EMAIL_RE } from '../_lib/util.js';
import { GIFT_AMOUNT } from '../_lib/follow.js';
export async function onRequestPost({ request, env }) {
  if (!env.COURSE_CONTENT || !env.ACCESS_SECRET) return json({ error: 'not configured' }, 503);
  const d = await request.json().catch(() => ({})), k = await verify(env, d.pick);
  if (!k || k.kind !== 'pick' || !k.s) return json({ error: 'invalid link' }, 403);
  const key = `gift-class/${k.s}`, had = await env.COURSE_CONTENT.get(key), { classes } = await shopClasses(env);
  const c = classes.find(x => x.id === (had || d.class)); if (!c || (!had && (c.draft || c.amount !== GIFT_AMOUNT))) return json({ error: 'unknown class' }, 404);
  if (!had) {
    await env.COURSE_CONTENT.put(key, c.id);
    if (EMAIL_RE.test(k.e || '')) await crmUpdate(env, 'e:' + k.e.toLowerCase(), r => { r.courses[c.id] = r.courses[c.id] || { via: 'gift-class', at: Date.now(), amount: 0, note: `Our gift with ${k.c}` }; r.ev.push({ at: Date.now(), t: 'given', course: c.id, how: 'gift-class', note: `Our gift with ${k.c}` }); });
  }
  return json({ course: c.id, title: c.title, already: !!had && had !== d.class, token: await sign(env, { kind: 'access', c: c.id, e: k.e, t: Date.now() }) });
}
