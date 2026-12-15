// Bucko call tracker: the pure logic (no Cloudflare imports, so Node can test it).
// TradingView sends each Bucko alert (LONG / SHORT / REV LONG / REV SHORT) to /bucko/hook on the worker.
// We note the Polymarket 15-minute BTC Up/Down market at that moment (what buying the called side cost),
// then, once the window is over, Polymarket's own result: did the called side win, and what $1 on it would have made.
// Display only. Nothing here places a trade.

export const WINDOW_MS = 15 * 60 * 1000;

// sha-256 of the webhook key that goes in the TradingView alert URL (the key itself is never in the repo)
export const HOOK_KEY_SHA256 = "7f0510709063e703bd1637c91c89a2db1d285bd24599d345022e98a3d7cdd719";

export async function sha256hex(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(s)));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function keyOk(k) {
  return typeof k === "string" && k.length >= 16 && (await sha256hex(k)) === HOOK_KEY_SHA256;
}

export const windowStart = (ms) => Math.floor(ms / WINDOW_MS) * WINDOW_MS;
export const pmSlug = (startMs) => "btc-updown-15m-" + Math.floor(startMs / 1000);

const num = (x) => {
  if (x == null || x === "") return null;
  const n = Number(String(x).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
};

// Reads one alert. Works with Bucko's own message ("Bucko LONG | BTCUSD 1 | Price: 45650.3")
// and with the JSON message we put in the alert ({"bucko":"REV SHORT","p":45650.3,...}).
export function parseAlert(body) {
  const text = String(body ?? "").slice(0, 2000);
  let j = null;
  try { j = JSON.parse(text); } catch {}
  const label = String((j && (j.bucko || j.signal || j.side)) || text).toUpperCase();
  const isLong = /\bLONG\b/.test(label), isShort = /\bSHORT\b/.test(label);
  if (isLong === isShort) return null; // neither, or both: not a Bucko call
  let price = j ? num(j.p ?? j.price ?? j.close) : null;
  if (price == null) { const m = text.match(/price\s*[:=]\s*\$?([\d,]+(?:\.\d+)?)/i); if (m) price = num(m[1]); }
  return {
    side: isLong ? "LONG" : "SHORT",
    rev: /\bREV\b/.test(label),
    test: /\bTEST\b/.test(text.toUpperCase()),
    price,
    ticker: String((j && (j.t ?? j.ticker)) || (text.match(/\|\s*([A-Z0-9:._-]+)\s+\S+\s*\|/) || [])[1] || "").slice(0, 40),
    tf: String((j && (j.i ?? j.interval)) || "").slice(0, 10),
    barTime: String((j && (j.bt ?? j.time)) || "").slice(0, 40),
  };
}

// Reads Polymarket's gamma "events?slug=" answer for one 15-minute window.
export function readPolymarket(json) {
  const ev = Array.isArray(json) ? json[0] : json;
  const m = ev && Array.isArray(ev.markets) ? ev.markets[0] : null;
  if (!m) return null;
  const pj = (x) => { try { return typeof x === "string" ? JSON.parse(x) : x; } catch { return null; } };
  const outs = (pj(m.outcomes) || []).map((o) => String(o));
  const prices = (pj(m.outcomePrices) || []).map(num);
  const iUp = outs.findIndex((o) => o.toLowerCase() === "up"), iDown = outs.findIndex((o) => o.toLowerCase() === "down");
  if (iUp < 0 || iDown < 0) return null;
  // bestBid / bestAsk are for the first outcome's token
  const bid0 = num(m.bestBid), ask0 = num(m.bestAsk);
  const askOf = (i) => (i === 0 ? ask0 : bid0 != null ? round4(1 - bid0) : null);
  const meta = ev.eventMetadata || {};
  const resolved = m.resolutionStatus === "resolved" || (m.closed === true && prices.length === 2 && prices.some((p) => p === 1) && prices.some((p) => p === 0));
  let winner = null;
  if (resolved) { if (prices[iUp] === 1) winner = "Up"; else if (prices[iDown] === 1) winner = "Down"; }
  const toks = (pj(m.clobTokenIds) || []).map(String);
  return {
    upAsk: askOf(iUp), downAsk: askOf(iDown), upToken: toks[iUp] || null, downToken: toks[iDown] || null,
    beat: num(meta.priceToBeat), final: num(meta.finalPrice),
    resolved: winner != null, winner,
  };
}

const round4 = (x) => Math.round(x * 10000) / 10000;

// LONG = buy Up, SHORT = buy Down.  pnl = what $1 on the called side made, held to the end (before Polymarket fees).
export function scoreCall(call, winner) {
  if (!winner) return null;
  const want = call.side === "LONG" ? "Up" : "Down";
  const won = winner === want;
  const e = num(call.entry);
  const pnl = e != null && e > 0 && e < 1 ? round4(won ? 1 / e - 1 : -1) : null;
  return { won, pnl };
}

// Trading sessions in Central time (rough, for splitting the record)
const CT = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "numeric", hourCycle: "h23" });
export function sessionOf(ms) {
  const p = Object.fromEntries(CT.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const h = (Number(p.hour) % 24) + Number(p.minute) / 60;
  if (h >= 19 || h < 2) return "Asia";
  if (h < 8.5) return "London";
  if (h < 15) return "New York";
  return "After hours";
}

export function priceBand(entry) {
  const e = num(entry);
  if (e == null) return "unknown";
  if (e < 0.4) return "cheap (under 40¢)";
  if (e <= 0.6) return "middle (40–60¢)";
  return "pricey (over 60¢)";
}

// Splits the scored, non-test calls into groups: won / lost / $ per $1.
export function summarize(calls) {
  const done = calls.filter((c) => !c.test && (c.won === true || c.won === false));
  const group = (rows) => {
    const w = rows.filter((c) => c.won).length, withPnl = rows.filter((c) => c.pnl != null);
    return { n: rows.length, won: w, lost: rows.length - w, rate: rows.length ? Math.round((w / rows.length) * 1000) / 10 : null,
      pnl: withPnl.length ? round2(withPnl.reduce((s, c) => s + c.pnl, 0)) : null, pnlN: withPnl.length };
  };
  const by = (key) => {
    const o = {};
    for (const c of done) { const k = key(c); (o[k] = o[k] || []).push(c); }
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, group(v)]));
  };
  return {
    all: group(done),
    type: by((c) => (c.rev ? "REV " : "") + c.side),
    session: by((c) => sessionOf(c.at)),
    band: by((c) => priceBand(c.entry)),
    pending: calls.filter((c) => !c.test && c.won == null).length,
  };
}

const round2 = (x) => Math.round(x * 100) / 100;
