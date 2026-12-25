// The letters after Salute the Day, and after the free lessons of a paid course (functions/_lib/follow.js).
// GET  ?stop=<signed link>   a small page with one button (mail scanners open links, so opening it alone changes nothing)
// POST ?stop=<signed link>   stops the letters (that button, or the mail app's own "Unsubscribe")
// POST                       from .github/workflows/bells.yml: sends the letters that are due
import { json, verify } from '../_lib/util.js';
import { fromOurWorkflow } from '../_lib/gh.js';
import { stop, tick } from '../_lib/follow.js';
const page = (h, status = 200) => new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Letters from Sadhama</title><body style="margin:0;background:#fbf6ee;color:#2b2320;font:18px/1.6 Helvetica,Arial,sans-serif"><main style="max-width:480px;margin:89px auto;padding:0 21px">${h}</main></body></html>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
const H1 = t => `<h1 style="font:600 30px/1.2 Georgia,serif;color:#6b1f24;margin:0 0 13px">${t}</h1>`;
const who = async (env, request) => { const k = await verify(env, new URL(request.url).searchParams.get('stop') || ''); return k && k.kind === 'follow' ? k.e : ''; };
export async function onRequestGet({ request, env }) {
  if (!(await who(env, request))) return page(H1('This link is not complete') + '<p>Please write to <a href="mailto:info@sadhama.com">info@sadhama.com</a> and we will stop the letters for you.</p>', 404);
  return page(H1('Stop the letters?') + '<p>We will send no more letters from this series. Your free lessons stay open to you.</p><form method="post"><button style="background:#f15a29;color:#fff;border:0;border-radius:34px;padding:13px 26px;font:600 17px Helvetica,Arial,sans-serif;cursor:pointer">Stop the letters</button></form>');
}
export async function onRequestPost({ request, env }) {
  if (new URL(request.url).searchParams.has('stop')) {
    const e = await who(env, request); if (!e) return page(H1('This link is not complete'), 404);
    await stop(env, e); return page(H1('The letters have stopped') + '<p>Thank you for reading. May your practice go well.</p><p><a href="/app/" style="color:#b3400f">Open the Sadhama app</a></p>');
  }
  if (!(await fromOurWorkflow(request, 'sadhama-bells'))) return json({ error: 'forbidden' }, 403);
  if (!env.COURSE_CONTENT || !env.ACCESS_SECRET) return json({ error: 'not configured' }, 503);
  return json(Object.assign({ ok: true }, await tick(env, new URL(request.url).origin)));
}
