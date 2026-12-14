// GET /api/classes → the single yoga classes on sale (titles, prices, photos, levels; never the video itself) and the all-classes pass.
import { getClasses, PASS, json } from '../_lib/util.js';
export async function onRequestGet({ env }) {
  const { pass, classes } = await getClasses(env);
  const r = json({ pass: pass && pass.amount && !pass.off ? { id: PASS, title: pass.title || 'All yoga classes', price: pass.price, amount: pass.amount, note: pass.note || '' } : null,
    classes: classes.map(({ src, ...c }) => c) });
  r.headers.set('Cache-Control', 'public, max-age=120'); return r;
}
