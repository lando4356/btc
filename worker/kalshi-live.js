// The Kalshi relay for TAKEOFF and TAKEOFF 3D (owner, Dec 22 2026: "Have a bot watch Kalshi and relay it back to the bot on my page").
//   /kalshi/live?ticker=  -> free, no key: watches the round's public order book once a second and streams every change (server-sent events).
//                            One connection does up to 45 checks (Cloudflare's free plan allows 50 fetches a request), then the page reconnects.
//   /kalshi/ws?key&ts&sig -> Kalshi's own live push feed (needs a login). The key stays on the owner's phone: the page signs only this one
//                            connection (time + "GET" + the feed's path) and this route passes it on. Same owner lock as /nova/kalshi. That feed
//                            can't place orders.
const HOST = "https://api.elections.kalshi.com", WS_PATH = "/trade-api/ws/v2", OWNER = "nova-kalshi-owner", EVERY = 1000, CHECKS = 45;
const no = (m, s) => new Response(JSON.stringify({ error: m }), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const seen = new Map(); // viewers on the same server share one check
export const best = (rows, dollars) => { let b = null; for (const [p, n] of rows || []) { const v = dollars ? Number(p) : Number(p) / 100; if (Number(n) > 0 && (b == null || v > b)) b = v; } return b; };
export function quote(j) { const fp = j.orderbook_fp, o = fp || j.orderbook || {}, yb = best(fp ? o.yes_dollars : o.yes, !!fp), nb = best(fp ? o.no_dollars : o.no, !!fp), r = (v) => (v == null ? null : Math.round(v * 10000) / 10000); return { yb: r(yb), ya: nb == null ? null : r(1 - nb), nb: r(nb), na: yb == null ? null : r(1 - yb) }; }
async function check(ticker, fetchFn) {
  const c = seen.get(ticker); if (c && Date.now() - c.at < EVERY * 0.7) return c.p; // someone just asked
  const p = (async () => { const r = await fetchFn(`${HOST}/trade-api/v2/markets/${ticker}/orderbook?depth=1`, { headers: { Accept: "application/json", "User-Agent": "btc-radar-relay" }, cf: { cacheTtl: 0 }, signal: AbortSignal.timeout(3000) }); if (!r.ok) throw Object.assign(new Error("Kalshi " + r.status), { status: r.status }); return quote(await r.json()); })();
  seen.clear(); seen.set(ticker, { at: Date.now(), p }); return p;
}
export function kalshiLive(request, url, { fetchFn = fetch, every = EVERY, checks = CHECKS } = {}) {
  const ticker = url.searchParams.get("ticker") || ""; if (!/^KXBTC15M-[A-Z0-9-]{4,40}$/.test(ticker)) return no("bad ticker", 400);
  let stop = false; request.signal?.addEventListener("abort", () => (stop = true)); const enc = new TextEncoder();
  const body = new ReadableStream({ async start(c) {
    const put = (s) => { try { c.enqueue(enc.encode(s)); } catch { stop = true; } }; put("retry: 1000\n\n"); let last = "";
    for (let i = 0; i < checks && !stop; i++) {
      const t0 = Date.now(); let wait = every;
      try { const q = await check(ticker, fetchFn), s = JSON.stringify(q); put(s === last ? "event: same\ndata: 1\n\n" : `data: ${s}\n\n`); last = s; } catch (e) { wait = e.status === 429 ? 5000 : 2000; put("event: miss\ndata: 1\n\n"); } // Kalshi says slow down: slow down
      if (i < checks - 1 && !stop) await new Promise((r) => setTimeout(r, Math.max(0, wait - (Date.now() - t0))));
    }
    try { c.close(); } catch {}
  }, cancel() { stop = true; } });
  return new Response(body, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform", "x-accel-buffering": "no" } });
}
export async function kalshiPush(request, env, url, { fetchFn = fetch } = {}) {
  if ((request.headers.get("Upgrade") || "").toLowerCase() !== "websocket") return no("websocket only", 426);
  const origin = request.headers.get("Origin"); if (origin && origin !== url.origin) return no("wrong site", 403);
  const key = url.searchParams.get("key") || "", ts = url.searchParams.get("ts") || "", sig = url.searchParams.get("sig") || "";
  if (!/^[A-Za-z0-9-]{8,80}$/.test(key) || !/^\d{13}$/.test(ts) || Math.abs(Number(ts) - Date.now()) > 60000 || !/^[A-Za-z0-9+/=]{40,1200}$/.test(sig)) return no("bad signature", 400);
  const owner = await env?.BUCKO_KV?.get(OWNER); if (!owner || owner !== key) return no("only for the owner's key, saved on /nova", 403);
  return fetchFn(HOST + WS_PATH, { headers: { Upgrade: "websocket", "KALSHI-ACCESS-KEY": key, "KALSHI-ACCESS-TIMESTAMP": ts, "KALSHI-ACCESS-SIGNATURE": sig } }); // handed straight through, nothing read here
}
