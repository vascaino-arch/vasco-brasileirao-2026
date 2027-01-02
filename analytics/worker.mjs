import { adminPage } from "./admin.mjs";

const MINUTE = 60_000;
const RETENTION = 30 * 24 * 60 * MINUTE;
const ACTIVE = 2 * MINUTE;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const privateHeaders = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

function maskIp(ip) {
  if (!ip) return null;
  const v4 = /^(?:\d{1,3}\.){3}\d{1,3}$/;
  const address = ip.replace(/^::ffff:/i, "");
  if (v4.test(address)) return address.split(".").slice(0, 3).join(".") + ".0/24";
  if (!/^[a-f0-9:]+$/i.test(ip) || !ip.includes(":")) return null;
  const [left, right] = ip.split("::");
  const first = left ? left.split(":") : [];
  const last = right ? right.split(":") : [];
  if (right !== undefined) first.push(...Array(Math.max(0, 8 - first.length - last.length)).fill("0"), ...last);
  if (first.length !== 8 || first.some(part => !/^[a-f0-9]{1,4}$/i.test(part))) return null;
  return first.slice(0, 3).join(":") + "::/48";
}

async function authenticated(request, env) {
  const expected = env.ADMIN_TOKEN;
  const supplied = request.headers.get("Authorization") || "";
  if (!expected || expected.length < 32 || supplied.length > 512) return false;
  const digest = value => crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const [a, b] = await Promise.all([digest(supplied), digest("Bearer " + expected)]);
  const right = new Uint8Array(b);
  return new Uint8Array(a).reduce((diff, byte, i) => diff | (byte ^ right[i]), 0) === 0;
}

async function notify(env, now) {
  try {
    const response = await fetch("https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN + "/sendMessage", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_CHAT_ID,
        text: "Vascaíno 1898 · Nova sessão de audiência · " + new Date(now).toISOString(),
      }),
    });
    if (!response.ok) await env.DB.prepare("UPDATE totals SET alert_failures = alert_failures + 1 WHERE id = 1").run();
  } catch {
    await env.DB.prepare("UPDATE totals SET alert_failures = alert_failures + 1 WHERE id = 1").run().catch(() => {});
  }
}

async function collect(request, env, ctx, cors) {
  // O cliente envia texto simples para evitar uma requisição preflight por pulso.
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400, headers: cors });
  const bytes = new Uint8Array(512);
  let offset = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (offset + value.length > bytes.length) {
      await reader.cancel();
      return new Response(null, { status: 413, headers: cors });
    }
    bytes.set(value, offset);
    offset += value.length;
  }
  let event;
  try {
    event = JSON.parse(new TextDecoder().decode(bytes.subarray(0, offset)));
  } catch {
    return new Response(null, { status: 400, headers: cors });
  }
  if (![event?.browser, event?.session, event?.visit].every(value => typeof value === "string" && uuid.test(value))) {
    return new Response(null, { status: 400, headers: cors });
  }
  const now = Date.now();
  const geo = env.GEO_ENABLED === "true" && event.geo === true;
  const [session] = await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO sessions (id, started, city, region, network) VALUES (?, ?, ?, ?, ?)")
      .bind(event.session, now, geo ? request.cf?.city?.slice(0, 100) ?? null : null,
        geo ? request.cf?.regionCode?.slice(0, 20) ?? null : null,
        geo ? maskIp(request.headers.get("CF-Connecting-IP")) : null),
    env.DB.prepare(`INSERT INTO visits (id, browser, seen) VALUES (?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET seen = MAX(visits.seen, excluded.seen)
      WHERE visits.browser = excluded.browser AND excluded.seen - visits.seen >= 45000`)
      .bind(event.visit, event.browser, now),
  ]);
  if (session.meta.changes === 1 && env.ALERTS_ENABLED === "true" && env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    ctx.waitUntil(notify(env, now));
  }
  return new Response(null, { status: 204, headers: cors });
}

async function stats(env) {
  const now = Date.now();
  const today = saoPauloDay(now);
  const since = saoPauloDay(now - RETENTION);
  const [totals, active, unique, recent, opens] = await env.DB.batch([
    env.DB.prepare("SELECT views, alert_failures FROM totals WHERE id = 1"),
    env.DB.prepare("SELECT COUNT(DISTINCT browser) AS count FROM visits WHERE seen >= ?").bind(now - ACTIVE),
    env.DB.prepare("SELECT COUNT(DISTINCT browser) AS count FROM visits WHERE seen >= ?").bind(now - RETENTION),
    env.DB.prepare("SELECT started, city, region, network FROM sessions WHERE started >= ? ORDER BY started DESC LIMIT 30")
      .bind(now - RETENTION),
    env.DB.prepare(`SELECT
      COALESCE(SUM(CASE WHEN day = ? THEN opens END), 0) AS today,
      COALESCE(SUM(CASE WHEN day > ? THEN opens END), 0) AS month,
      COALESCE(SUM(opens), 0) AS total
      FROM daily_opens`).bind(today, since),
  ]);
  return {
    opensToday: opens.results[0].today,
    opens30: opens.results[0].month,
    opensTotal: opens.results[0].total,
    views: totals.results[0].views,
    alertFailures: totals.results[0].alert_failures,
    alertsEnabled: env.ALERTS_ENABLED === "true" && Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID),
    active: active.results[0].count,
    unique: unique.results[0].count,
    recent: recent.results,
  };
}

// Brasil sem horário de verão desde 2019: dia civil de Brasília = UTC-3.
function saoPauloDay(time) {
  return new Date(time - 3 * 60 * MINUTE).toISOString().slice(0, 10);
}

// Abertura anônima: nenhum identificador, cookie, IP ou localização é gravado.
async function countOpen(env, cors) {
  await env.DB.prepare(`INSERT INTO daily_opens (day, opens) VALUES (?, 1)
    ON CONFLICT(day) DO UPDATE SET opens = opens + 1`).bind(saoPauloDay(Date.now())).run();
  return new Response(null, { status: 204, headers: cors });
}

export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (path === "/admin" && request.method === "GET") return adminPage(privateHeaders);
    if (path === "/admin/data" && request.method === "GET") {
      if (!await authenticated(request, env)) return new Response(null, { status: 401, headers: privateHeaders });
      try {
        return Response.json(await stats(env), { headers: privateHeaders });
      } catch {
        return new Response(null, { status: 503, headers: privateHeaders });
      }
    }
    if (path === "/hit" && request.method === "POST" && request.headers.get("Origin") === env.PORTAL_ORIGIN) {
      const cors = { ...privateHeaders, "Access-Control-Allow-Origin": env.PORTAL_ORIGIN, Vary: "Origin" };
      try {
        const key = "hit:" + (maskIp(request.headers.get("CF-Connecting-IP")) || "unknown");
        const { success } = await env.EVENT_LIMIT.limit({ key });
        if (!success) return new Response(null, { status: 429, headers: cors });
        return await countOpen(env, cors);
      } catch {
        return new Response(null, { status: 503, headers: cors });
      }
    }
    if (path === "/event" && request.method === "POST" && request.headers.get("Origin") === env.PORTAL_ORIGIN) {
      const cors = { ...privateHeaders, "Access-Control-Allow-Origin": env.PORTAL_ORIGIN, Vary: "Origin" };
      try {
        const key = maskIp(request.headers.get("CF-Connecting-IP")) || "unknown";
        const { success } = await env.EVENT_LIMIT.limit({ key });
        if (!success) return new Response(null, { status: 429, headers: cors });
        return await collect(request, env, ctx, cors);
      } catch {
        return new Response(null, { status: 503, headers: cors });
      }
    }
    return new Response(null, { status: 404, headers: privateHeaders });
  },

  async scheduled(_event, env) {
    const cutoff = Date.now() - RETENTION;
    await env.DB.batch([
      env.DB.prepare("DELETE FROM visits WHERE seen < ?").bind(cutoff),
      env.DB.prepare("DELETE FROM sessions WHERE started < ?").bind(cutoff),
    ]);
  },
};
