// GET /api/catalog → the courses imported from Gurucan (titles, prices, lesson lists; no lesson content), for the app's Courses tab.
import { json } from '../_lib/util.js';
export async function onRequestGet({ env }) {
  const cat = env.COURSE_CONTENT ? await env.COURSE_CONTENT.get('catalog', { type: 'json', cacheTtl: 60 }) : null;
  const r = json((cat && cat.courses) || []); r.headers.set('Cache-Control', 'public, max-age=300'); return r;
}
