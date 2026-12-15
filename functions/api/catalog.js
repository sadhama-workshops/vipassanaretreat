// GET /api/catalog → the courses imported from Gurucan (titles, prices, lesson lists; no lesson content), for the app's Courses tab.
// Draft or live comes from the dashboard's choices (KV "settings".draft) over what the import said.
import { json, draftMap, isDraft, tidyCourse } from '../_lib/util.js';
export async function onRequestGet({ env }) {
  const cat = env.COURSE_CONTENT ? await env.COURSE_CONTENT.get('catalog', { type: 'json', cacheTtl: 60 }) : null, dr = await draftMap(env);
  const list = ((cat && cat.courses) || []).map(c => Object.assign(tidyCourse(c), { draft: isDraft(c, dr) }));
  const r = json(list); r.headers.set('Cache-Control', 'public, max-age=60'); return r;
}
