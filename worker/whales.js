// Whale calls for the BTC Calls page (/calls): big bets on Polymarket's BTC 15-minute Up/Down market.
// Pure functions (checked by bot/test/whales.check.mjs) + one fetcher the worker uses for /pm/whales.
// Data: Polymarket's public trade feed (data-api.polymarket.com/v2/trades, taker trades only), the same feed
// engine/collect.mjs replays. Display only: nothing here places a bet.
//
// Direction of a trade = which side it backs:
//   BUY Up  or SELL Down -> backs Up      BUY Down or SELL Up -> backs Down
// A WHALE CALL = one side gets $2,000+ of taker money inside one 5-second slice of the window (counted from the window
// start, like the replay), more than 3x the other side in that slice, at a price of 10-90c for that side, with a
// minute or more left. That is exactly the rule replayed on 14 days of real trades (Dec 1-15): see PROGRESS.md.

export const WHALE_DEFAULTS = { minTrade: 500, burst: 2000, lo: 0.10, hi: 0.90, lastSec: 840, slice: 5 };

const num = (x) => (x == null || x === "" || isNaN(Number(x)) ? null : Number(x));
const r2 = (x) => Math.round(x * 100) / 100;
const r3 = (x) => Math.round(x * 1000) / 1000;

// one raw trade -> { t (ms), dir "Up"/"Down", usd, px (price of the side it backs), outcome, action, who }
export function readTrade(tr) {
  const ts = num(tr.timestamp), price = num(tr.price), size = num(tr.size);
  if (ts == null || !(price > 0 && price < 1) || !(size > 0)) return null;
  const isUp = tr.outcome ? /^up$/i.test(String(tr.outcome)) : Number(tr.outcome_index ?? tr.outcomeIndex) === 0;
  const isBuy = String(tr.side).toUpperCase() === "BUY";
  const dir = isUp === isBuy ? "Up" : "Down";
  const px = isBuy ? price : 1 - price; // what the side it backs cost
  const wallet = String(tr.proxy_wallet || tr.proxyWallet || "");
  const who = String(tr.name || tr.pseudonym || (wallet ? wallet.slice(0, 6) + "…" + wallet.slice(-4) : "someone")).slice(0, 24);
  return { t: (ts < 1e12 ? ts * 1000 : ts), dir, usd: r2(price * size), px: r3(px), outcome: isUp ? "Up" : "Down", action: isBuy ? "BUY" : "SELL", who };
}

// all of one window's taker trades -> whale trades, totals and WHALE CALLs
export function whaleReport(rows, startMs, opt = {}) {
  const o = { ...WHALE_DEFAULTS, ...opt };
  const trades = (rows || []).map(readTrade).filter((x) => x && x.t >= startMs && x.t < startMs + 900000).sort((a, b) => a.t - b.t);
  const flow = { Up: 0, Down: 0 }, big = { Up: 0, Down: 0 }, nBig = { Up: 0, Down: 0 };
  const slices = new Map();
  for (const x of trades) {
    flow[x.dir] += x.usd;
    if (x.usd >= o.minTrade) { big[x.dir] += x.usd; nBig[x.dir]++; }
    const k = Math.floor((x.t - startMs) / 1000 / o.slice) * o.slice;
    let s = slices.get(k); if (!s) slices.set(k, (s = { k, Up: 0, Down: 0, pxUsd: { Up: 0, Down: 0 }, sh: { Up: 0, Down: 0 }, n: { Up: 0, Down: 0 } }));
    s[x.dir] += x.usd; s.n[x.dir]++;
    const shares = x.usd / (x.action === "BUY" ? x.px : 1 - x.px); // shares of the token actually traded
    s.pxUsd[x.dir] += x.px * shares; s.sh[x.dir] += shares;
  }
  const calls = [];
  for (const s of [...slices.values()].sort((a, b) => a.k - b.k)) {
    if (s.k > o.lastSec) continue;
    const dir = s.Up >= o.burst && s.Up > 3 * s.Down ? "Up" : s.Down >= o.burst && s.Down > 3 * s.Up ? "Down" : null;
    if (!dir) continue;
    const px = s.pxUsd[dir] / s.sh[dir];
    if (!(px >= o.lo && px <= o.hi)) continue;
    calls.push({ t: startMs + (s.k + o.slice) * 1000, sec: s.k, dir, usd: r2(s[dir]), against: r2(s[dir === "Up" ? "Down" : "Up"]), px: r3(px), trades: s.n[dir] });
  }
  const whales = trades.filter((x) => x.usd >= o.minTrade).slice(-30).reverse(); // newest first
  return {
    start: startMs, end: startMs + 900000, calls, whales,
    tally: { upUsd: r2(big.Up), downUsd: r2(big.Down), nUp: nBig.Up, nDown: nBig.Down },
    flow: { upUsd: r2(flow.Up), downUsd: r2(flow.Down), trades: trades.length },
    opt: { minTrade: o.minTrade, burst: o.burst },
  };
}

// fetch one window's taker trades (newest first, a few pages at most)
export async function fetchWindowTrades(conditionId, fetchFn = fetch, maxPages = 3) {
  const all = []; let cursor = null;
  for (let page = 0; page < maxPages; page++) {
    const u = `https://data-api.polymarket.com/v2/trades?condition=${conditionId}&limit=1000&taker_only=true${cursor ? "&cursor=" + encodeURIComponent(cursor) : ""}`;
    const r = await fetchFn(u, { headers: { Accept: "application/json", "User-Agent": "btc-calls-whales" }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error(`Polymarket trades answered ${r.status}`);
    const j = await r.json(), rows = Array.isArray(j?.data) ? j.data : Array.isArray(j) ? j : [];
    all.push(...rows);
    cursor = j?.pagination?.next_cursor || null;
    if (!cursor || !rows.length) break;
  }
  return all;
}

// the window's market id, from Polymarket's event page data
export function readCondition(json) {
  const ev = Array.isArray(json) ? json[0] : json, m = ev && Array.isArray(ev.markets) ? ev.markets[0] : null;
  if (!m) return null;
  const pj = (x) => { try { return typeof x === "string" ? JSON.parse(x) : x; } catch { return null; } };
  const outs = (pj(m.outcomes) || []).map(String), prices = (pj(m.outcomePrices) || []).map(num);
  const iUp = outs.findIndex((x) => /^up$/i.test(x));
  const resolved = m.resolutionStatus === "resolved" || (m.closed === true && prices.some((p) => p === 1));
  const winner = resolved && iUp >= 0 ? (prices[iUp] === 1 ? "Up" : "Down") : null;
  return { conditionId: m.conditionId || null, winner };
}
