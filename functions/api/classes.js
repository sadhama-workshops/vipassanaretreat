// GET /api/classes → the single yoga classes on sale (titles, prices, photos, levels; never the video itself) and the all-classes pass.
import { shopClasses, getCourses, PASS, json, shopCors, shopPreflight } from '../_lib/util.js';
export const onRequestOptions = shopPreflight;
export async function onRequestGet({ request, env }) {
  const { pass, classes } = await shopClasses(env);
  const set = env.COURSE_CONTENT ? (await env.COURSE_CONTENT.get('settings', { type: 'json', cacheTtl: 60 }).catch(() => null)) || {} : {};
  const all = set.bonus ? await getCourses(env) : {}, bonus = set.bonus && all[set.bonus] ? { id: set.bonus, title: all[set.bonus].title } : null;
  const r = json({ pass: pass && pass.amount && !pass.off ? { id: PASS, title: pass.title || 'All yoga classes', price: pass.price, amount: pass.amount, note: pass.note || '' } : null,
    classes: classes.map(({ src, ...c }) => c), bonus });
  r.headers.set('Cache-Control', 'public, max-age=120'); return shopCors(request, r);
}
