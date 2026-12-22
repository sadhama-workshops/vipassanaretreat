// GET → is the publisher connected, what went out (public links only), what needs attention, and what works best.
import { json } from '../../_lib/util.js';
import { publicStatus } from '../../_lib/social.js';
export async function onRequestGet({ env }) { return env.COURSE_CONTENT && env.ACCESS_SECRET ? json(await publicStatus(env)) : json({ ready: false, missing: [!env.COURSE_CONTENT && 'COURSE_CONTENT', !env.ACCESS_SECRET && 'ACCESS_SECRET'].filter(Boolean) }); }
