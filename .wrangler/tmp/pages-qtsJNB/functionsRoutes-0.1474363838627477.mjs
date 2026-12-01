import { onRequestGet as __api_push_last_js_onRequestGet } from "/home/claude/vipassanaretreat/functions/api/push/last.js"
import { onRequestPost as __api_push_subscribe_js_onRequestPost } from "/home/claude/vipassanaretreat/functions/api/push/subscribe.js"
import { onRequestPost as __api_push_tick_js_onRequestPost } from "/home/claude/vipassanaretreat/functions/api/push/tick.js"
import { onRequestPost as __api_checkout_js_onRequestPost } from "/home/claude/vipassanaretreat/functions/api/checkout.js"
import { onRequestGet as __api_lesson_js_onRequestGet } from "/home/claude/vipassanaretreat/functions/api/lesson.js"
import { onRequestPost as __api_restore_js_onRequestPost } from "/home/claude/vipassanaretreat/functions/api/restore.js"
import { onRequestGet as __api_unlock_js_onRequestGet } from "/home/claude/vipassanaretreat/functions/api/unlock.js"

export const routes = [
    {
      routePath: "/api/push/last",
      mountPath: "/api/push",
      method: "GET",
      middlewares: [],
      modules: [__api_push_last_js_onRequestGet],
    },
  {
      routePath: "/api/push/subscribe",
      mountPath: "/api/push",
      method: "POST",
      middlewares: [],
      modules: [__api_push_subscribe_js_onRequestPost],
    },
  {
      routePath: "/api/push/tick",
      mountPath: "/api/push",
      method: "POST",
      middlewares: [],
      modules: [__api_push_tick_js_onRequestPost],
    },
  {
      routePath: "/api/checkout",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_checkout_js_onRequestPost],
    },
  {
      routePath: "/api/lesson",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_lesson_js_onRequestGet],
    },
  {
      routePath: "/api/restore",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_restore_js_onRequestPost],
    },
  {
      routePath: "/api/unlock",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_unlock_js_onRequestGet],
    },
  ]