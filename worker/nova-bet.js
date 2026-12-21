// /nova/kalshi: lets the NOVA page (/nova) bet on Kalshi's BTC 15-minute round from the owner's phone.
//
// The Kalshi key never comes here. It lives only on the owner's phone (non-extractable, inside the browser) and the page
// signs every request itself (KALSHI-ACCESS-KEY / -TIMESTAMP / -SIGNATURE). This route only passes those signed
// requests on to Kalshi, because Kalshi refuses requests sent straight from a web page.
//
// Limits, so this can't be used for anything else:
//   - only these calls: cash balance, positions, buying/selling immediately (immediate-or-cancel) on a KXBTC15M market,
//     and moving the account's own cash between Kalshi's exchange sections (event contracts only)
//   - only for the owner's key: the first key that reads its balance through here is remembered (Workers KV) and
//     every other key is refused. "Remove key from this phone" on the page clears that, signed with the same key.
//   - the request body is checked here; nothing is stored except the owner's key ID (not secret: it's an ID).
const KALSHI = "https://api.elections.kalshi.com";
const BASE = "/trade-api/v2";
const OWNER = "nova-kalshi-owner";
const J = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const bad = (msg, status = 400) => J({ status, data: { error: { message: msg } } }, status);

const isTicker = (t) => typeof t === "string" && /^KXBTC15M-[A-Z0-9-]{4,40}$/.test(t);
const money = (s) => typeof s === "string" && /^0\.\d{2,4}$/.test(s) && Number(s) >= 0.01 && Number(s) <= 0.99;
const count = (s) => typeof s === "string" && /^\d{1,4}(\.\d{1,2})?$/.test(s) && Number(s) >= 1 && Number(s) <= 2000;

// returns an error message, or "" when the call is allowed
export function checkCall(method, path, body) {
  if (typeof path !== "string" || path.length > 300 || !path.startsWith(BASE + "/")) return "not a Kalshi trade API path";
  const [p, q = ""] = path.split("?");
  if (method === "GET" && p === BASE + "/portfolio/balance" && !q) return "";
  if (method === "GET" && p === BASE + "/portfolio/positions") {
    const sp = new URLSearchParams(q);
    for (const k of sp.keys()) if (!["ticker", "count_filter", "settlement_status", "limit"].includes(k)) return "positions: unexpected " + k;
    if (sp.has("ticker") && !isTicker(sp.get("ticker"))) return "positions: only BTC 15-minute markets";
    return "";
  }
  if (method === "POST" && p === BASE + "/portfolio/events/orders" && !q) {
    if (!body || typeof body !== "object") return "order: no body";
    const allowed = ["ticker", "client_order_id", "side", "count", "price", "time_in_force", "self_trade_prevention_type", "reduce_only"];
    for (const k of Object.keys(body)) if (!allowed.includes(k)) return "order: unexpected " + k;
    if (!isTicker(body.ticker)) return "order: only BTC 15-minute markets";
    if (body.side !== "bid" && body.side !== "ask") return "order: side must be bid or ask";
    if (!count(body.count)) return "order: bad contract count";
    if (!money(body.price)) return "order: price must be 0.01 to 0.99";
    if (body.time_in_force !== "immediate_or_cancel") return "order: only orders that fill now (immediate-or-cancel)";
    if (body.self_trade_prevention_type !== "taker_at_cross") return "order: bad self-trade setting";
    if (body.reduce_only !== undefined && body.reduce_only !== true) return "order: bad reduce_only";
    if (body.client_order_id !== undefined && !/^[0-9a-f-]{36}$/.test(body.client_order_id)) return "order: bad client_order_id";
    return "";
  }
  if (method === "POST" && p === BASE + "/portfolio/intra_exchange_instance_transfer" && !q) {
    if (!body || typeof body !== "object") return "transfer: no body";
    const allowed = ["source", "destination", "amount", "source_exchange_shard", "destination_exchange_shard", "client_transfer_id"];
    for (const k of Object.keys(body)) if (!allowed.includes(k)) return "transfer: unexpected " + k;
    if (body.source !== "event_contract" || body.destination !== "event_contract") return "transfer: event contracts only";
    if (!Number.isInteger(body.amount) || body.amount < 1 || body.amount > 1e9) return "transfer: bad amount";
    for (const k of ["source_exchange_shard", "destination_exchange_shard"]) if (!Number.isInteger(body[k]) || body[k] < 0 || body[k] > 100) return "transfer: bad shard";
    if (body.source_exchange_shard === body.destination_exchange_shard) return "transfer: same shard";
    return "";
  }
  return "this call isn't allowed here";
}

export async function novaKalshi(request, env, { fetchFn = fetch, kv = env?.BUCKO_KV } = {}) {
  if (request.method !== "POST") return bad("POST only", 405);
  const raw = await request.text();
  if (raw.length > 4000) return bad("too big", 413);
  let r; try { r = JSON.parse(raw); } catch { return bad("not JSON"); }
  const { method, path, body, key, ts, sig, unpin } = r || {};
  if (!["GET", "POST"].includes(method)) return bad("method not allowed");
  if (typeof key !== "string" || !/^[A-Za-z0-9-]{8,80}$/.test(key)) return bad("missing key ID");
  if (typeof ts !== "string" || !/^\d{13}$/.test(ts) || Math.abs(Number(ts) - Date.now()) > 60000) return bad("clock off: check your phone's time");
  if (typeof sig !== "string" || sig.length < 40 || sig.length > 1200) return bad("missing signature");
  const why = checkCall(method, path, body);
  if (why) return bad(why, 403);
  if (!kv) return bad("storage unavailable", 500);
  const owner = await kv.get(OWNER);
  const isBalance = method === "GET" && path === BASE + "/portfolio/balance";
  if (owner && owner !== key) return bad("This page only bets for its owner's Kalshi key.", 403);
  if (!owner && !isBalance) return bad("Save your key first (it is checked with your balance).", 403);
  const headers = { Accept: "application/json", "User-Agent": "nova-phone/1.0", "KALSHI-ACCESS-KEY": key, "KALSHI-ACCESS-TIMESTAMP": ts, "KALSHI-ACCESS-SIGNATURE": sig };
  if (body) headers["Content-Type"] = "application/json";
  let res, text;
  try {
    res = await fetchFn(KALSHI + path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(9000) });
    text = await res.text();
  } catch (e) { return bad("Kalshi didn't answer: " + (e && e.message || e), 502); }
  let data; try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 500) }; }
  if (res.ok && isBalance) {
    if (!owner) await kv.put(OWNER, key);
    else if (unpin === true && owner === key) await kv.delete(OWNER);
  }
  return J({ status: res.status, data }, 200);
}
