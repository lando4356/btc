// Cloudflare Pages relay for the BTC radar page (v47.1).
// Upload ONLY this folder (index.html + _worker.js) to your Cloudflare Pages project.
// NEVER upload the Mac bot folder: it holds your Kalshi key.
//   /k          -> the current KXBTC15M market, with live order-book prices (same as the Mac bot's relay)
//   /kr?ticker= -> Kalshi's official result for a finished window (for the scorecard)
//   /pm         -> Polymarket's matching 15-minute BTC market (+ its order-book token ids for the call page's live stream)
//   /bucko/hook?k= -> TradingView sends each Bucko alert here (webhook); we log it with the Polymarket price at that moment
//   /bucko/log  -> the logged Bucko calls, scored on Polymarket's result once their 15-minute window is over (page: /bucko)
//   anything else -> the page itself
import { keyOk, parseAlert, readPolymarket, scoreCall, summarize, windowStart, pmSlug, WINDOW_MS } from "../worker/bucko.js";
const API = "https://api.elections.kalshi.com/trade-api/v2";
const H = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store", "Content-Type": "application/json" };
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: H });
async function get(u) {
  const r = await fetch(u, { headers: { Accept: "application/json", "User-Agent": "btc-radar-relay" }, cf: { cacheTtl: 0 } });
  if (!r.ok) throw new Error(`Kalshi answered ${r.status}`);
  return r.json();
}
function best(rows, dollars) {
  if (!Array.isArray(rows) || !rows.length) return null;
  let m = null;
  for (const x of rows) { const c = dollars ? Math.round(Number(x[0]) * 100) : Number(x[0]); if (Number(x[1]) > 0 && (m == null || c > m)) m = c; }
  return m;
}
async function currentMarket() {
  const now = Date.now();
  const pick = (list) => (list || []).filter((m) => Date.parse(m.close_time) > now).sort((a, b) => Date.parse(a.close_time) - Date.parse(b.close_time))[0];
  let m = pick((await get(`${API}/markets?series_ticker=KXBTC15M&status=open&limit=10`)).markets);
  if (!m) { // right at a rollover the "open" list can be empty for a moment
    const t = Math.floor(now / 1000);
    m = pick((await get(`${API}/markets?series_ticker=KXBTC15M&min_close_ts=${t}&max_close_ts=${t + 1800}&limit=10`)).markets);
  }
  return m || null;
}
async function polymarketWindow(startMs, ms = 1800) {
  const r = await fetch("https://gamma-api.polymarket.com/events?slug=" + pmSlug(startMs), { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`Polymarket answered ${r.status}`);
  return readPolymarket(await r.json());
}
const logStub = (env) => env.BUCKO.get(env.BUCKO.idFromName("bucko-calls"));
const toLog = (env, path, body) => logStub(env).fetch("https://log" + path, body === undefined ? undefined : { method: "POST", body: JSON.stringify(body) }).then((r) => r.json());

// Storage for the Bucko call log (one SQLite-backed Durable Object; see wrangler.jsonc)
export class BuckoLog {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS calls (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, win_start INTEGER, side TEXT, rev INTEGER,
      test INTEGER, price REAL, ticker TEXT, tf TEXT, bar_time TEXT, up_ask REAL, down_ask REAL, entry REAL, beat REAL,
      winner TEXT, final REAL, won INTEGER, pnl REAL, raw TEXT)`);
  }
  async fetch(request) {
    const path = new URL(request.url).pathname, body = request.method === "POST" ? await request.json() : null;
    if (path === "/add") {
      const c = body;
      this.sql.exec(`INSERT INTO calls (at, win_start, side, rev, test, price, ticker, tf, bar_time, up_ask, down_ask, entry, beat, raw)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, c.at, c.winStart, c.side, c.rev ? 1 : 0, c.test ? 1 : 0, c.price, c.ticker, c.tf,
        c.barTime, c.upAsk, c.downAsk, c.entry, c.beat, c.raw);
      return Response.json({ ok: true });
    }
    if (path === "/score") {
      for (const s of body) this.sql.exec(`UPDATE calls SET winner = ?, final = ?, beat = COALESCE(beat, ?), won = ?, pnl = ? WHERE id = ?`,
        s.winner, s.final, s.beat, s.won ? 1 : 0, s.pnl, s.id);
      return Response.json({ ok: true });
    }
    if (path === "/clear-tests") { this.sql.exec(`DELETE FROM calls WHERE test = 1`); return Response.json({ ok: true }); }
    // /list
    const rows = this.sql.exec(`SELECT * FROM calls ORDER BY id DESC LIMIT 2000`).toArray();
    return Response.json(rows.map((r) => ({ id: r.id, at: r.at, winStart: r.win_start, side: r.side, rev: !!r.rev, test: !!r.test, price: r.price,
      ticker: r.ticker, tf: r.tf, barTime: r.bar_time, upAsk: r.up_ask, downAsk: r.down_ask, entry: r.entry, beat: r.beat,
      winner: r.winner, final: r.final, won: r.won == null ? null : !!r.won, pnl: r.pnl })));
  }
}

async function buckoHook(request, env, url) {
  if (!(await keyOk(url.searchParams.get("k")))) return J({ error: "bad key" }, 403);
  const raw = (await request.text()).slice(0, 2000), a = parseAlert(raw);
  if (!a) return J({ error: "not a Bucko LONG/SHORT alert", got: raw.slice(0, 200) }, 400);
  const at = Date.now(), winStart = windowStart(at);
  let pm = null;
  try { pm = await polymarketWindow(winStart); } catch {}
  const entry = pm ? (a.side === "LONG" ? pm.upAsk : pm.downAsk) : null;
  await toLog(env, "/add", { ...a, at, winStart, upAsk: pm?.upAsk ?? null, downAsk: pm?.downAsk ?? null, entry, beat: pm?.beat ?? null, raw });
  return J({ ok: true, logged: (a.rev ? "REV " : "") + a.side, entry });
}

async function buckoLog(env, url) {
  let calls = await toLog(env, "/list");
  // score finished windows (Polymarket settles a minute or so after the window ends); a few windows per request
  const now = Date.now(), due = [...new Set(calls.filter((c) => c.won == null && c.winStart + WINDOW_MS + 30000 < now).map((c) => c.winStart))].slice(0, 12);
  const scores = [];
  for (const ws of due) {
    let pm = null;
    try { pm = await polymarketWindow(ws, 2500); } catch {}
    if (!pm || !pm.resolved) continue;
    for (const c of calls.filter((x) => x.winStart === ws && x.won == null)) {
      const s = scoreCall(c, pm.winner);
      scores.push({ id: c.id, winner: pm.winner, final: pm.final, beat: pm.beat, won: s.won, pnl: s.pnl });
    }
  }
  if (scores.length) { await toLog(env, "/score", scores); calls = await toLog(env, "/list"); }
  const limit = Math.min(Number(url.searchParams.get("limit")) || 300, 2000);
  return J({ now, summary: summarize(calls), calls: calls.slice(0, limit) });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/bucko/hook" && request.method === "POST") return await buckoHook(request, env, url);
      if (url.pathname === "/bucko/log") return await buckoLog(env, url);
      if (url.pathname === "/bucko/clear-tests" && request.method === "POST") {
        if (!(await keyOk(url.searchParams.get("k")))) return J({ error: "bad key" }, 403);
        return J(await toLog(env, "/clear-tests", {}));
      }
      if (url.pathname === "/k") {
        const m = await currentMarket();
        if (!m) return J({ error: "no open KXBTC15M market right now (between windows?)" });
        try { // the market summary lags; use the live order book like the Mac bot does
          const j = await get(`${API}/markets/${m.ticker}/orderbook?depth=5`), fp = j.orderbook_fp || j.orderbook || {};
          const yb = best(fp.yes_dollars || fp.yes, !!fp.yes_dollars), nb = best(fp.no_dollars || fp.no, !!fp.no_dollars);
          if (yb != null || nb != null) {
            const L = { yes_bid: yb, no_bid: nb, yes_ask: nb != null ? 100 - nb : null, no_ask: yb != null ? 100 - yb : null };
            for (const [k, v] of Object.entries(L)) { delete m[k]; m[k + "_dollars"] = v == null ? null : (v / 100).toFixed(4); }
            m.price_source = "order book";
          }
        } catch {}
        return J(m);
      }
      if (url.pathname === "/kr") {
        const t = url.searchParams.get("ticker") || "";
        if (!/^KXBTC15M-[A-Z0-9-]+$/.test(t)) return J({ error: "bad ticker" }, 400);
        const j = await get(`${API}/markets/${t}`);
        return J({ ticker: t, result: j.market?.result || null, status: j.market?.status || null });
      }
      if (url.pathname === "/pm") {
        const start = Math.floor(Date.now() / 1000 / 900) * 900, slug = "btc-updown-15m-" + start;
        const r = await fetch("https://gamma-api.polymarket.com/events?slug=" + slug, { headers: { Accept: "application/json" } });
        const j = await r.json(), ev = Array.isArray(j) ? j[0] : j, m = ev && ev.markets && ev.markets[0];
        if (!m) return J({ error: "no market for " + slug });
        const pj = (x) => (typeof x === "string" ? JSON.parse(x) : x), outs = pj(m.outcomes) || [], prs = pj(m.outcomePrices) || [];
        const iu = outs.findIndex((o) => String(o).toLowerCase() === "up");
        return J({ slug, up: iu >= 0 && prs[iu] != null ? Number(prs[iu]) : null, outcomes: outs, prices: prs, tokens: pj(m.clobTokenIds) || [], bestBid: m.bestBid, bestAsk: m.bestAsk }); // tokens: for the live order-book stream
      }
    } catch (e) {
      return J({ error: String(e && e.message || e) }, 502);
    }
    return env.ASSETS.fetch(request);
  },
};
