// Coinbase's volume with no holes, for Fireworks (the /chart page counts Coinbase the same way). The stream alone isn't enough: on Dec 24 2026 it dropped
// every few seconds, and after a restart most trades never came for 20 minutes, so a buy was made on a sliver of the volume. Coinbase numbers its trades one by one, so a
// skipped number (or a heartbeat naming a trade that never came) = a hole: the missing ones are read from its public history. Until the whole last minute is known, read() is null.
const PAGE = "https://api.exchange.coinbase.com/products/BTC-USD/trades?limit=1000";
export async function coinbaseTrades(after) {
  const r = await fetch(PAGE + (after ? `&after=${after}` : ""), { headers: { "User-Agent": "kalshi-bot-v48" }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error("Coinbase history HTTP " + r.status); return r.json();
}

export function createCoinbaseTape({ get = coinbaseTrades, clock = Date.now, log = () => {} } = {}) {
  let T = [], hi = null, from = null, pending = new Map(), named = 0, namedAt = 0, heard = 0, readAt = 0, tried = 0, busy = false; // T = every trade up to number hi, complete since time `from`
  const stats = { fills: 0, failed: 0, error: null };
  const hole = () => pending.size > 0 || (hi != null && named > hi && clock() - namedAt > 1500);
  const follow = () => { while (pending.has(hi + 1)) { T.push(pending.get(hi + 1)); pending.delete(++hi); } for (const id of pending.keys()) if (id <= hi) pending.delete(id); };
  function add(id, t, size, buy) { heard = clock(); if (!(size > 0) || (hi != null && id <= hi)) return; pending.set(id, { t, size, buy }); if (hi != null) follow(); }
  function head(id) { heard = clock(); if (id > named) { if (hi == null || named <= hi) namedAt = heard; named = id; } }

  async function fill() {
    const rows = []; let after = null;
    for (let i = 0; i < 6; i++) {
      const page = await get(after); if (!Array.isArray(page) || !page.length) break; rows.push(...page); const last = page[page.length - 1]; after = last.trade_id;
      if ((hi != null && after <= hi + 1) || Date.parse(last.time) <= clock() - 65000) break;
    }
    if (!rows.length) throw new Error("Coinbase history is empty");
    const got = rows.map((x) => [x.trade_id, { t: Date.parse(x.time), size: +x.size, buy: x.side === "sell" }]).sort((a, b) => a[0] - b[0]); // side = the maker's: maker sold = taker bought
    if (hi == null || got[0][0] > hi + 1) { T = []; hi = got[0][0] - 1; from = got[0][1].t; } // nothing to join on to: start over from this page
    for (const [id, x] of got) if (id > hi) { T.push(x); hi = id; } follow(); readAt = clock(); stats.fills++;
  }
  // once a second
  async function tick() {
    const now = clock(), old = now - 70000; let k = 0; while (k < T.length && T[k].t < old) k++; if (k) T.splice(0, k);
    if (busy || now - tried < 2000 || !(hi == null || hole() || now - heard > 3000)) return; busy = true; tried = now;
    try { await fill(); stats.error = null; } catch (e) { stats.failed++; if (stats.error !== e.message) log({ event: "COINBASE_HISTORY_FAILED", error: e.message }); stats.error = e.message; } finally { busy = false; }
  }
  // the buyers' share of the last 5 and 60 seconds, 0 to 1; null unless every trade of that minute is in
  function read() {
    const now = clock(); if (hi == null || hole() || from > now - 60000 || now - Math.max(heard, readAt) > 5000) return null;
    const share = (ms) => { let b = 0, n = 0; for (let i = T.length - 1; i >= 0 && T[i].t > now - ms; i--) { n += T[i].size; if (T[i].buy) b += T[i].size; } return n ? b / n : 0.5; }; return { s5: share(5000), s60: share(60000) };
  }
  return { add, head, tick, read, stats };
}
