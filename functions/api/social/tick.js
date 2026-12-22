// POST {posts:[…]} from .github/workflows/social.yml → publishes what is due and collects results. Only our own workflow on main can call it.
import { json } from '../../_lib/util.js';
import { fromOurWorkflow } from '../../_lib/gh.js';
import { tick } from '../../_lib/social.js';
export async function onRequestPost({ request, env }) {
  if (!env.COURSE_CONTENT || !env.ACCESS_SECRET) return json({ ready: false });
  if (!(await fromOurWorkflow(request, 'sadhama-social'))) return json({ error: 'forbidden' }, 403);
  const q = await request.json().catch(() => null); if (!q || !Array.isArray(q.posts)) return json({ error: 'bad queue' }, 400);
  return json(await tick(env, q));
}
