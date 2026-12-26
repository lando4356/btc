// Cloudflare Pages relay for the BTC radar page (v47.1).
// Upload ONLY this folder (index.html + _worker.js) to your Cloudflare Pages project.
// NEVER upload the Mac bot folder: it holds your Kalshi key.
//   /k          -> the current KXBTC15M market, with live order-book prices (same as the Mac bot's relay)
//   /kr?ticker= -> Kalshi's official result for a finished window (for the scorecard)
//   /pm         -> Polymarket's matching 15-minute BTC market (+ its order-book token ids for the call page's live stream)
//   /auth/*     -> Sign in with Whop for the paid /model page (worker/whop-auth.js); members only, checked on sign-in
//   /model/*    -> the owner's Python model, run on GitHub (model/runner.py): latest call, Run now (page: /model)
//   /books      -> buy/sell books on every BTC Up/Down prediction market (Polymarket 5m-4h, Kalshi 15m + hourly), cached 5 s
//   /pm/beat    -> Polymarket's price to beat for the current BTC 15-min window (from its crypto-price API)
//   /one/market -> ONE (/one): Polymarket's BTC 5-minute Up/Down market (the last, current or next round): its Up + Down tokens, both live books, its price to beat
//   /pm5        -> Polymarket's BTC 5-minute Up/Down round now: its price to beat + the live Up/Down book (for the 5M box)
//   /pm/whales  -> big Polymarket bets on the current 15-min window + WHALE CALLs (page: /calls), and the last window's calls with its result
//   /bucko/hook?k= -> TradingView sends each Bucko alert here (webhook); we log it with the Polymarket price at that moment
//   /bucko/log  -> the logged Bucko calls, scored on Polymarket's result once their 15-minute window is over (page: /bucko)
//   anything else -> the page itself
import { keyOk, parseAlert, readPolymarket, scoreCall, summarize, windowStart, pmSlug, WINDOW_MS } from "../worker/bucko.js";
import { fee as pmFee } from "./engine-model.js";
import { whaleReport, fetchWindowTrades, readCondition, WHALE_DEFAULTS } from "../worker/whales.js";
import { allBooks } from "../worker/books.js";
import { modelRoute } from "../worker/model.js";
import { cockpitRoute } from "../worker/cockpit.js"; // /cockpit: the owner's Cockpit screen for everyone, fake money, read only
import { whopGate } from "../worker/whop-auth.js";
import { novaKalshi } from "../worker/nova-bet.js"; // /nova/kalshi: passes the owner phone's signed Kalshi bets on (no key here)
import { novaApi } from "../worker/nova-api.js"; // /nova (NOVA15 page): its Kalshi / Coinbase / Bybit data routes
import { kalshiLive, kalshiPush } from "../worker/kalshi-live.js"; // Kalshi relay for /takeoff + /takeoff3d: pushes every price change to the page
import { takeoffClaude } from "../worker/takeoff-claude.js"; // /takeoff: Claude reads the chart, says buy / hold / sell
import { takeoffAgents } from "../worker/takeoff-agents.js"; // TAKEOFF finplot: 3 AI agents (Cloudflare's own AI, no key)
import { deskAgent } from "../worker/desk-agent.js"; // /unified desk: the AI agent (Claude, key = Cloudflare secret)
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
// The Bucko call log: one JSON list in Workers KV (newest first, last 2000 calls). KV free plan: 100k reads / 1k writes a day,
// so one write per alert plus one per scoring pass is plenty. (A Durable Object was tried first: this account's free DO quota is used up.)
const LOG_KEY = "bucko-calls";
const loadLog = async (env) => (await env.BUCKO_KV.get(LOG_KEY, "json")) || [];
const saveLog = (env, calls) => env.BUCKO_KV.put(LOG_KEY, JSON.stringify(calls.slice(0, 2000)));

// ---- Calls engine log: one JSON list in KV (newest first). The page posts a call when it shows one and again when it
// says SELL / CUT; calls still open at the end of the window are scored here on Polymarket's own result.
const ENG_KEY = "engine-calls";
const loadEng = async (env) => (await env.BUCKO_KV.get(ENG_KEY, "json")) || [];
const saveEng = (env, calls) => env.BUCKO_KV.put(ENG_KEY, JSON.stringify(calls.slice(0, 3000)));
const px = (x) => (x == null ? null : Math.round(Number(x) * 1000) / 1000);
const sane = (p) => p != null && p > 0 && p < 1;
async function engineCall(request, env) {
  let b; try { b = await request.json(); } catch { return J({ error: "bad json" }, 400); }
  const at = Date.now(), winStart = windowStart(at);
  const side = b.side === "Up" ? "Up" : b.side === "Down" ? "Down" : null, entry = px(b.entry);
  if (!side || !sane(entry)) return J({ error: "need side Up/Down and entry 0..1" }, 400);
  const calls = await loadEng(env);
  if (calls.filter((c) => c.at > at - 60000).length >= 6) return J({ error: "too many calls" }, 429); // keeps junk out
  const id = calls.reduce((m, c) => Math.max(m, c.id || 0), 0) + 1;
  calls.unshift({ id, at, winStart, side, kind: String(b.kind || "swing").slice(0, 12), entry, target: px(b.target), cut: px(b.cut), fair: px(b.fair),
    beat: Number(b.beat) || null, btc: Number(b.btc) || null, secsLeft: Math.round(Number(b.secsLeft) || 0), exit: null, why: null, won: null, pnl: null, winner: null, final: null });
  await saveEng(env, calls);
  return J({ ok: true, id });
}
async function engineClose(request, env) {
  let b; try { b = await request.json(); } catch { return J({ error: "bad json" }, 400); }
  const calls = await loadEng(env), c = calls.find((x) => x.id === Number(b.id));
  if (!c) return J({ error: "no such call" }, 404);
  if (c.why) return J({ ok: true, already: true });
  const exit = px(b.exit); if (!sane(exit)) return J({ error: "need exit 0..1" }, 400);
  c.exit = exit; c.why = b.why === "stop" ? "stop" : "take"; c.closedAt = Date.now();
  c.pnl = Math.round((exit - pmFee(exit) - c.entry - pmFee(c.entry)) * 10000) / 10000; c.won = c.pnl > 0;
  await saveEng(env, calls);
  return J({ ok: true });
}
async function engineLog(env, url) {
  const calls = await loadEng(env), now = Date.now();
  const due = [...new Set(calls.filter((c) => c.why == null && c.won == null && c.winStart + WINDOW_MS + 30000 < now).map((c) => c.winStart))].slice(0, 12);
  let changed = false;
  for (const ws of due) {
    let pm = null; try { pm = await polymarketWindow(ws, 2500); } catch {}
    if (!pm || !pm.resolved) continue;
    for (const c of calls.filter((x) => x.winStart === ws && x.why == null && x.won == null)) {
      const won = c.side === pm.winner;
      Object.assign(c, { why: "settle", exit: won ? 1 : 0, winner: pm.winner, final: pm.final, won, pnl: Math.round(((won ? 1 : 0) - c.entry - pmFee(c.entry)) * 10000) / 10000 });
      changed = true;
    }
  }
  if (changed) await saveEng(env, calls);
  const done = calls.filter((c) => c.pnl != null);
  const sum = (list) => { const n = list.length; return { n, won: list.filter((c) => c.won).length, cents: n ? Math.round(list.reduce((a, c) => a + c.pnl, 0) / n * 1000) / 10 : null, dollars: Math.round(list.reduce((a, c) => a + c.pnl, 0) * 100) / 100 }; };
  const byKind = {}; for (const c of done) (byKind[c.kind] ||= []).push(c);
  const byWhy = {}; for (const c of done) (byWhy[c.why] ||= []).push(c);
  const limit = Math.min(Number(url.searchParams.get("limit")) || 200, 3000);
  return J({ now, total: sum(done), byKind: Object.fromEntries(Object.entries(byKind).map(([k, v]) => [k, sum(v)])), byWhy: Object.fromEntries(Object.entries(byWhy).map(([k, v]) => [k, sum(v)])), open: calls.filter((c) => c.pnl == null).length, calls: calls.slice(0, limit) });
}

// ---- Whale calls (page: /calls): Polymarket's own taker trades on the BTC 15-min market. Cached a few seconds so many
// open phones don't hammer Polymarket; a finished window is cached for good once its result is in.
const WCOND = new Map(), WMEMO = new Map();
async function windowCondition(start) {
  const c = WCOND.get(start); if (c && (c.winner || start + WINDOW_MS > Date.now())) return c;
  const r = await fetch("https://gamma-api.polymarket.com/events?slug=" + pmSlug(start), { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(2500) });
  if (!r.ok) throw new Error(`Polymarket answered ${r.status}`);
  const got = readCondition(await r.json()); if (!got || !got.conditionId) return null;
  WCOND.set(start, got); if (WCOND.size > 40) WCOND.delete(WCOND.keys().next().value);
  return got;
}
async function whaleWindow(start, opt, ttl) {
  const key = `${start}|${opt.minTrade}|${opt.burst}`, m = WMEMO.get(key);
  if (m && (m.final || Date.now() - m.at < ttl)) return m.data;
  const c = await windowCondition(start); if (!c) return null;
  const data = { ...whaleReport(await fetchWindowTrades(c.conditionId), start, opt), winner: c.winner || null };
  WMEMO.set(key, { at: Date.now(), data, final: !!c.winner }); if (WMEMO.size > 60) WMEMO.delete(WMEMO.keys().next().value);
  return data;
}
let BOOKS = null; // { at, data }
// Polymarket's own "price to beat" for the BTC 15-min window running now, the same number its page shows
// (its crypto-price API; the browser can't call it directly). Fixed once the window starts, so it's kept per window.
const BEAT_MEMO = new Map();
async function pmBeat() {
  const start = windowStart(Date.now());
  const hit = BEAT_MEMO.get(start);
  if (hit) return J({ start, beat: hit, source: "polymarket" });
  const iso = (t) => new Date(t).toISOString().replace(".000Z", "Z");
  const u = `https://polymarket.com/api/crypto/crypto-price?symbol=BTC&eventStartTime=${iso(start)}&variant=fifteen&endDate=${iso(start + WINDOW_MS)}&twapEnabled=true&twapLookbackSeconds=60`;
  try {
    const r = await fetch(u, { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (btc-radar-relay)" }, cf: { cacheTtl: 5 } });
    if (r.ok) {
      const j = await r.json(), v = Number(j && j.openPrice);
      if (v > 0) { BEAT_MEMO.set(start, v); if (BEAT_MEMO.size > 8) BEAT_MEMO.delete(BEAT_MEMO.keys().next().value); return J({ start, beat: v, source: "polymarket" }); }
    }
  } catch (e) {}
  return J({ start, beat: null, source: null });
}

// the owner (Dec 19): the chart page's 5M box runs his MICRO engine on Polymarket's 5-minute BTC Up/Down rounds.
// One call: the round (gamma event btc-updown-5m-<start>), the live CLOB book for its Up token (Down = Up flipped:
// Down ask = 1 - Up bid) and Polymarket's own price to beat (its crypto-price API, variant=fiveminute, 60-s TWAP, the
// same number its page shows; kept per round once known). Public data, no key. Cached 1.5 s.
let PM5 = null; const BEAT5 = new Map();
async function pm5() {
  if (PM5 && Date.now() - PM5.at < 1500) return J(PM5.data);
  const start = Math.floor(Date.now() / 1000 / 300) * 300, slug = "btc-updown-5m-" + start;
  const hdr = { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (btc-radar-relay)" }, signal: AbortSignal.timeout(3500) };
  const pj = (x) => (typeof x === "string" ? JSON.parse(x) : x);
  const out = { slug, start, end: start + 300, title: null, upAsk: null, upBid: null, downAsk: null, downBid: null, beat: BEAT5.get(start) || null, at: Date.now() };
  try {
    const ev = (await (await fetch("https://gamma-api.polymarket.com/events?slug=" + slug, hdr)).json())[0], m = ev && ev.markets && ev.markets[0];
    if (m) {
      out.title = String(ev.title || "").replace(/^Bitcoin Up or Down - /, "");
      const outs = pj(m.outcomes) || [], toks = pj(m.clobTokenIds) || [], iu = outs.findIndex((o) => String(o).toLowerCase() === "up");
      if (iu >= 0 && toks[iu]) {
        const b = await (await fetch("https://clob.polymarket.com/book?token_id=" + toks[iu], hdr)).json();
        const bids = (b.bids || []).map((x) => +x.price).filter((v) => v > 0 && v < 1), asks = (b.asks || []).map((x) => +x.price).filter((v) => v > 0 && v < 1);
        const bb = bids.length ? Math.max(...bids) : null, ba = asks.length ? Math.min(...asks) : null, c = (v) => (v == null ? null : Math.round(v * 100));
        Object.assign(out, { upAsk: c(ba), upBid: c(bb), downAsk: bb == null ? null : c(1 - bb), downBid: ba == null ? null : c(1 - ba) });
      }
    }
  } catch (e) { out.error = String(e && e.message || e); }
  if (!out.beat) {
    try {
      const iso = (t) => new Date(t * 1000).toISOString().replace(".000Z", "Z");
      const r = await fetch(`https://polymarket.com/api/crypto/crypto-price?symbol=BTC&eventStartTime=${iso(start)}&variant=fiveminute&endDate=${iso(start + 300)}&twapEnabled=true&twapLookbackSeconds=60`, hdr);
      const v = r.ok ? Number((await r.json()).openPrice) : 0;
      if (v > 0) { out.beat = v; BEAT5.set(start, v); if (BEAT5.size > 8) BEAT5.delete(BEAT5.keys().next().value); }
    } catch (e) {}
  }
  PM5 = { at: Date.now(), data: out };
  return J(out);
}

// ONE (/one, owner Dec 19): the single-bot page for Polymarket's 5-minute BTC Up/Down market. Discovery: gamma event
// btc-updown-5m-<round start>, its Up / Down clobTokenIds (kept per round), then both CLOB books (best bid / ask, $).
// ?start= the last, current or next round (the page asks for the next one before each :00/:05/:10 … to roll with no lag).
// Price to beat once the round has started: polymarket.com/api/equity/price-to-beat/<slug> if it answers, else its
// crypto-price API (variant=fiveminute, the number its page shows). Public data, no key. Cached 1 s.
const TOKR = new Map(), ONEM = new Map(), ONEB = new Map();
async function oneMarket(url) {
  const tf15 = url.searchParams.get("tf") === "15", P = tf15 ? 900 : 300, now = Math.floor(Date.now() / 1000 / P) * P; // ?tf=15: the 15-minute market (/takeoff)
  let start = Number(url.searchParams.get("start")) || now;
  if (start % P || start < now - P || start > now + P) start = now;
  const key = P + ":" + start, hit = ONEM.get(key);
  if (hit && Date.now() - hit.at < 1000) return J(hit.data);
  const slug = (tf15 ? "btc-updown-15m-" : "btc-updown-5m-") + start, hdr = { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (btc-one-relay)" }, signal: AbortSignal.timeout(3500) };
  const pj = (x) => (typeof x === "string" ? JSON.parse(x) : x);
  const out = { slug, start, end: start + P, title: null, upToken: null, downToken: null, up: { bid: null, ask: null }, down: { bid: null, ask: null }, beat: ONEB.get(key) || null, beatSrc: ONEB.get(key) ? "polymarket" : null, at: Date.now() };
  try {
    let tk = TOKR.get(key);
    if (!tk) {
      const ev = (await (await fetch("https://gamma-api.polymarket.com/events?slug=" + slug, hdr)).json())[0], m = ev && ev.markets && ev.markets[0];
      if (m) {
        const outs = (pj(m.outcomes) || []).map((o) => String(o).toLowerCase()), toks = pj(m.clobTokenIds) || [];
        if (toks[outs.indexOf("up")] && toks[outs.indexOf("down")]) {
          tk = { title: String(ev.title || "").replace(/^Bitcoin Up or Down - /, ""), up: toks[outs.indexOf("up")], down: toks[outs.indexOf("down")] };
          TOKR.set(key, tk); if (TOKR.size > 8) TOKR.delete(TOKR.keys().next().value);
        }
      }
    }
    if (tk) {
      Object.assign(out, { title: tk.title, upToken: tk.up, downToken: tk.down });
      const best = async (id) => {
        const b = await (await fetch("https://clob.polymarket.com/book?token_id=" + id, hdr)).json();
        const bids = (b.bids || []).map((x) => +x.price).filter((v) => v > 0 && v < 1), asks = (b.asks || []).map((x) => +x.price).filter((v) => v > 0 && v < 1);
        return { bid: bids.length ? Math.max(...bids) : null, ask: asks.length ? Math.min(...asks) : null };
      };
      [out.up, out.down] = await Promise.all([best(tk.up), best(tk.down)]);
    }
  } catch (e) { out.error = String(e && e.message || e); }
  if (!out.beat && start * 1000 <= Date.now()) {
    const num = (j) => { for (const k of ["priceToBeat", "price_to_beat", "openPrice", "price", "value"]) { const v = Number(j && j[k]); if (v > 1000) return v; } return 0; };
    try {
      const r = await fetch("https://polymarket.com/api/equity/price-to-beat/" + slug, hdr);
      const v = r.ok ? num(await r.json()) : 0;
      if (v > 0) { out.beat = v; out.beatSrc = "polymarket"; }
    } catch (e) {}
    if (!out.beat) try {
      const iso = (t) => new Date(t * 1000).toISOString().replace(".000Z", "Z");
      const r = await fetch(`https://polymarket.com/api/crypto/crypto-price?symbol=BTC&eventStartTime=${iso(start)}&variant=${tf15 ? "fifteen" : "fiveminute"}&endDate=${iso(start + P)}&twapEnabled=true&twapLookbackSeconds=60`, hdr);
      const v = r.ok ? Number((await r.json()).openPrice) : 0;
      if (v > 0) { out.beat = v; out.beatSrc = "polymarket"; }
    } catch (e) {}
    if (out.beat) { ONEB.set(key, out.beat); if (ONEB.size > 8) ONEB.delete(ONEB.keys().next().value); }
  }
  ONEM.set(key, { at: Date.now(), data: out }); if (ONEM.size > 6) ONEM.delete(ONEM.keys().next().value);
  return J(out);
}

async function books() {
  if (BOOKS && Date.now() - BOOKS.at < 5000) return J(BOOKS.data);
  const fetchJson = async (u) => { const r = await fetch(u, { headers: { Accept: "application/json", "User-Agent": "btc-radar-relay" }, signal: AbortSignal.timeout(3500) }); if (!r.ok) throw new Error(`answered ${r.status}`); return r.json(); };
  const data = await allBooks({ fetchJson, kalshiApi: API });
  BOOKS = { at: Date.now(), data };
  return J(data);
}
async function whales(url) {
  const clamp = (v, lo, hi, d) => { const n = Number(v); return n >= lo && n <= hi ? n : d; };
  const opt = { minTrade: clamp(url.searchParams.get("min"), 100, 100000, WHALE_DEFAULTS.minTrade), burst: clamp(url.searchParams.get("burst"), 500, 100000, WHALE_DEFAULTS.burst) };
  const start = windowStart(Date.now());
  const [cur, prev] = await Promise.all([whaleWindow(start, opt, 4000), whaleWindow(start - WINDOW_MS, opt, 20000).catch(() => null)]);
  if (!cur) return J({ error: "no Polymarket market for this window yet", start });
  return J({ ...cur, asOf: Date.now(), prev: prev ? { start: prev.start, winner: prev.winner, calls: prev.calls } : null });
}

async function buckoHook(request, env, url) {
  if (!(await keyOk(url.searchParams.get("k")))) return J({ error: "bad key" }, 403);
  const raw = (await request.text()).slice(0, 2000), a = parseAlert(raw);
  if (!a) return J({ error: "not a Bucko LONG/SHORT alert", got: raw.slice(0, 200) }, 400);
  const at = Date.now(), winStart = windowStart(at);
  let pm = null;
  try { pm = await polymarketWindow(winStart); } catch {}
  const entry = pm ? (a.side === "LONG" ? pm.upAsk : pm.downAsk) : null;
  const calls = await loadLog(env), id = calls.reduce((m, c) => Math.max(m, c.id || 0), 0) + 1;
  calls.unshift({ id, at, winStart, side: a.side, rev: a.rev, test: a.test, price: a.price, ticker: a.ticker, tf: a.tf, barTime: a.barTime,
    upAsk: pm?.upAsk ?? null, downAsk: pm?.downAsk ?? null, entry, beat: pm?.beat ?? null, winner: null, final: null, won: null, pnl: null, raw: raw.slice(0, 300) });
  await saveLog(env, calls);
  return J({ ok: true, logged: (a.rev ? "REV " : "") + a.side, entry });
}

async function buckoLog(env, url) {
  const calls = await loadLog(env);
  // score finished windows (Polymarket settles a minute or so after the window ends); a few windows per request
  const now = Date.now(), due = [...new Set(calls.filter((c) => c.won == null && c.winStart + WINDOW_MS + 30000 < now).map((c) => c.winStart))].slice(0, 12);
  let changed = false;
  for (const ws of due) {
    let pm = null;
    try { pm = await polymarketWindow(ws, 2500); } catch {}
    if (!pm || !pm.resolved) continue;
    for (const c of calls.filter((x) => x.winStart === ws && x.won == null)) {
      const s = scoreCall(c, pm.winner);
      Object.assign(c, { winner: pm.winner, final: pm.final, beat: c.beat ?? pm.beat, won: s.won, pnl: s.pnl });
      changed = true;
    }
  }
  if (changed) await saveLog(env, calls);
  const limit = Math.min(Number(url.searchParams.get("limit")) || 300, 2000);
  return J({ now, summary: summarize(calls), calls: calls.slice(0, limit) });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith("/auth/") || url.pathname === "/model" || url.pathname.startsWith("/model") || url.pathname === "/one" || url.pathname === "/one.html" || url.pathname === "/takeoff" || url.pathname === "/takeoff.html" || url.pathname === "/engines" || url.pathname === "/engines.html" || url.pathname === "/takeoff3d" || url.pathname === "/takeoff3d.html" || url.pathname === "/whale" || url.pathname === "/whale.html" || url.pathname === "/oracle" || url.pathname === "/oracle.html" || url.pathname === "/btc15" || url.pathname === "/btc15.html" || url.pathname === "/nova" || url.pathname === "/nova.html" || url.pathname === "/unified" || url.pathname === "/unified.html" || url.pathname === "/candle5" || url.pathname === "/candle5.html") { const g = await whopGate(request, env, url); if (g) return g; }
      if (url.pathname.startsWith("/cockpit/")) return await cockpitRoute(request, env, url, J);
      if (url.pathname === "/kalshi/live") return kalshiLive(request, url);
      if (url.pathname === "/kalshi/ws") return await kalshiPush(request, env, url);
      if (url.pathname === "/nova/kalshi") return await novaKalshi(request, env);
      if (url.pathname.startsWith("/nova/api/")) return await novaApi(request, url);
      if (url.pathname === "/takeoff/claude") return await takeoffClaude(request, env);
      if (url.pathname === "/takeoff/agents") return await takeoffAgents(request, env);
      if (url.pathname === "/unified/agent") return await deskAgent(request, env);
      if (url.pathname === "/bucko/hook" && request.method === "POST") return await buckoHook(request, env, url);
      if (url.pathname === "/bucko/log") return await buckoLog(env, url);
      if (url.pathname === "/pm/whales") return await whales(url);
      if (url.pathname === "/books") return await books();
      if (url.pathname === "/pm/beat") return await pmBeat();
      if (url.pathname === "/pm5") return await pm5();
      if (url.pathname === "/one/market") return await oneMarket(url);
      if (url.pathname.startsWith("/model/")) { const r = await modelRoute(request, env, url, J); if (r) return r; }
      if (url.pathname === "/bucko/now") { // Polymarket's own numbers for the current 15-min window (exact price to beat)
        const start = windowStart(Date.now());
        const [cur, prev] = await Promise.all([polymarketWindow(start, 2500).catch(() => null), polymarketWindow(start - WINDOW_MS, 2500).catch(() => null)]);
        return J({ start, end: start + WINDOW_MS, beat: cur?.beat ?? prev?.final ?? null, beatSource: cur?.beat != null ? "polymarket" : prev?.final != null ? "last window's final" : null,
          upAsk: cur?.upAsk ?? null, downAsk: cur?.downAsk ?? null, upToken: cur?.upToken ?? null, downToken: cur?.downToken ?? null,
          prev: prev ? { beat: prev.beat, final: prev.final, winner: prev.winner } : null });
      }
      // ---- Calls engine (page: /engine): the page makes the calls; here they are logged and scored on Polymarket's result ----
      if (url.pathname === "/engine/call" && request.method === "POST") return await engineCall(request, env);
      if (url.pathname === "/engine/close" && request.method === "POST") return await engineClose(request, env);
      if (url.pathname === "/engine/log") return await engineLog(env, url);
      if (url.pathname === "/bucko/clear-tests" && request.method === "POST") {
        if (!(await keyOk(url.searchParams.get("k")))) return J({ error: "bad key" }, 403);
        const calls = await loadLog(env);
        await saveLog(env, calls.filter((c) => !c.test));
        return J({ ok: true, removed: calls.filter((c) => c.test).length });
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
