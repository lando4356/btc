// Kalshi real-money bot for the BTC radar page.
// Runs on your Mac. Serves the radar page at http://localhost:8787, relays Kalshi
// market data, and places REAL orders when the page's hold model calls a bet.
//
//   node kalshi-bot.mjs check   -> logs in, shows your balance and the current market. Places NO orders.
//   node kalshi-bot.mjs         -> starts the bot (real money)
//
// Kill switch: press Ctrl+C, or create a file named STOP in this folder (bot refuses all new orders).
// No installs needed beyond Node 18+.

import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";
import { readVersion, checkForUpdate, updateIfNeeded } from "./update.mjs";
import { startAggrFeeds, getAggrLiteSnapshot, applyDesktopAggrSnapshot } from "./aggr-feeds.mjs";
import { startPositionFeeds, getPositionSnapshot } from "./position-feeds.mjs";
import { startPracticeEngine, getUiSnapshot, practiceReset, practiceUnstop, practiceSeed } from "./practice-engine.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const CFG = JSON.parse(fs.readFileSync(path.join(DIR, "config.json"), "utf8"));
// v47-PLUS: PAPER by default. Real orders only when config.json has  "mode": "real"  AND  "confirmRealMoney": "I understand this uses real money".
const REAL = CFG.mode === "real" && CFG.confirmRealMoney === "I understand this uses real money";

process.on("unhandledRejection", (e) => {
  console.error("Unhandled promise rejection (bot stays up):", e && (e.stack || e.message || e));
});
process.on("uncaughtException", (e) => {
  console.error("Uncaught exception (bot stays up):", e && (e.stack || e.message || e));
});

// ---- hard limits (the page cannot override these) ----
const LIMITS = {
  maxFrac: Math.min(CFG.maxBetFraction ?? 0.25, 0.25), // never more than 25% of the balance on one bet
  floorDollars: Math.max(CFG.stopBelowDollars ?? 15, 1), // stop trading if the balance falls below this
  minPrice: 20, maxPrice: 50,                            // only buys contracts priced 20-50 cents (same as the model)
  maxSlip: 1,                                            // pays at most 1 cent more than the price the page saw
  minSecondsLeft: 120,                                   // never buys in the last 2 minutes of a window
  maxContracts: CFG.maxContractsPerBet ?? 200,           // extra cap per bet
};
const API = CFG.apiBase || "https://api.elections.kalshi.com/trade-api/v2";
const SERIES = "KXBTC15M";
const PORT = CFG.port || 8787;
const ORIGIN = `http://localhost:${PORT}`;
const STATE_FILE = path.join(DIR, "bot-state.json");
const LOG_FILE = path.join(DIR, "trades.log");
const STOP_FILE = path.join(DIR, "STOP");
const RESTART_FLAG = path.join(DIR, ".restart-after-update");
const VER = readVersion(DIR);
const STARTED_AT = Date.now();
let updateBusy = false;

function loadOldBrainFile() {
  const rel = CFG.oldBrainFile;
  if (!rel || typeof rel !== "string") return null;
  const resolved = path.resolve(DIR, rel);
  const root = path.resolve(DIR);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) return null;
  if (!fs.existsSync(resolved)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(resolved, "utf8"));
    const ai = typeof raw.btcAI === "string" ? JSON.parse(raw.btcAI) : (raw.btcAI || raw);
    const n0 = ai?.nets?.[0];
    if (!n0?.W1 || n0.W1.length !== 12 || n0.W1[0].length !== 27) return null;
    return { nets: ai.nets.map((N) => ({ W1: N.W1, b1: N.b1, W2: N.W2, b2: N.b2, lr: N.lr, loss: N.loss })), n: ai.n || 0, v: ai.v, exportT: raw.t || null };
  } catch { return null; }
}
const OLD_BRAIN = loadOldBrainFile();

try { startAggrFeeds(); } catch (e) { console.log("aggr feeds failed to start: " + (e && e.message || e)); }
try { startPositionFeeds(); } catch (e) { console.log("position feeds failed to start: " + (e && e.message || e)); }

// ---- signing ----
const keyPath = path.isAbsolute(CFG.privateKeyPath) ? CFG.privateKeyPath : path.join(DIR, CFG.privateKeyPath);
const PRIV = crypto.createPrivateKey(fs.readFileSync(keyPath, "utf8"));
function sign(ts, method, p) {
  const msg = Buffer.from(ts + method + p);
  const sig = PRIV.asymmetricKeyType === "ed25519"
    ? crypto.sign(null, msg, PRIV)
    : crypto.sign("sha256", msg, { key: PRIV, padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: crypto.constants.RSA_PSS_SALTLEN_DIGEST });
  return sig.toString("base64");
}
async function kalshi(method, p, body, tries = 0) {
  try { return await kalshiOnce(method, p, body); }
  catch (e) { if (e.status === 429 && tries < 4) { await new Promise((r) => setTimeout(r, 700 * (tries + 1))); return kalshi(method, p, body, tries + 1); } throw e; } // Kalshi said "too many requests": wait and retry
}
async function kalshiOnce(method, p, body) {
  const url = new URL(API + p);
  const ts = String(Date.now());
  const headers = { Accept: "application/json", "KALSHI-ACCESS-KEY": CFG.keyId, "KALSHI-ACCESS-TIMESTAMP": ts, "KALSHI-ACCESS-SIGNATURE": sign(ts, method, url.pathname) };
  if (body) headers["Content-Type"] = "application/json";
  const r = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let j; try { j = JSON.parse(text); } catch { j = { raw: text }; }
  if (!r.ok) { const e = new Error(`Kalshi ${method} ${url.pathname} -> ${r.status}: ${text.slice(0, 300)}`); e.status = r.status; e.body = j; throw e; }
  return j;
}

// ---- Kalshi order format (V2, /portfolio/events/orders) ----
// Every order is placed on the YES side: "bid" = buy YES, "ask" = sell YES.
// Buying NO at q cents  = selling YES at (100 - q).   Selling NO at q cents = buying YES at (100 - q).
function yesOrder(side, action, cents) {
  const buyYes = (side === "yes") === (action === "buy");
  const yesCents = side === "yes" ? cents : 100 - cents;
  return { side: buyYes ? "bid" : "ask", price: (yesCents / 100).toFixed(2) };
}
async function placeOrder({ ticker, side, action, count, cents, reduceOnly }) {
  const o = yesOrder(side, action, cents);
  const body = { ticker, client_order_id: crypto.randomUUID(), side: o.side, count: String(count), price: o.price,
    time_in_force: "immediate_or_cancel", self_trade_prevention_type: "taker_at_cross" };
  if (reduceOnly) body.reduce_only = true; // a sell can never open a new position by mistake
  const res = await kalshi("POST", "/portfolio/events/orders", body);
  const r = res.order || res;
  const out = { orderId: r.order_id, filled: Math.round(Number(r.fill_count ?? r.fill_count_fp ?? 0)), remaining: Math.round(Number(r.remaining_count ?? r.remaining_count_fp ?? 0)), avg: r.average_fill_price, body };
  if (!out.filled) await explainMiss(ticker, r, body); // record exactly why, so a miss can be diagnosed
  return out;
}

// When an order fills 0, write down Kalshi's full reply, the order's final status, and the top of the order book at that moment.
async function explainMiss(ticker, reply, body) {
  const info = { event: "MISS_DETAILS", ticker, sentSide: body.side, sentPrice: body.price, kalshiReply: reply };
  try { const o = await kalshi("GET", `/portfolio/orders/${reply.order_id}`); const x = o.order || o; info.orderStatus = { status: x.status, fill: x.fill_count ?? x.fill_count_fp, remaining: x.remaining_count ?? x.remaining_count_fp, yes_price: x.yes_price_dollars ?? x.yes_price, no_price: x.no_price_dollars ?? x.no_price, side: x.side, action: x.action }; }
  catch (e) { info.orderStatusErr = e.message.slice(0, 200); }
  try {
    const r = await fetch(`${API}/markets/${ticker}/orderbook?depth=3`, { headers: { Accept: "application/json" } });
    const ob = await r.json(); const b = ob.orderbook_fp || ob.orderbook || ob;
    info.book = JSON.stringify(b).slice(0, 600);
  } catch (e) { info.bookErr = String(e).slice(0, 200); }
  try { const m = await openMarket(); if (m && m.ticker === ticker) info.marketNow = { yes_bid: m.yes_bid_dollars ?? m.yes_bid, yes_ask: m.yes_ask_dollars ?? m.yes_ask, no_bid: m.no_bid_dollars ?? m.no_bid, no_ask: m.no_ask_dollars ?? m.no_ask }; } catch {}
  log(info);
}

// ---- helpers ----
const cents = (c, d) => (c != null && c !== "" ? Number(c) : d != null && d !== "" ? Math.round(Number(d) * 100) : null);
// ---- shards: Kalshi keeps a separate balance per "exchange shard". The app moves money automatically; bots must do it themselves. ----
async function shardBalances() {
  const b = await kalshi("GET", "/portfolio/balance");
  const out = {};
  for (const x of b.balance_breakdown || []) out[Number(x.exchange_index) || 0] = Math.round(Number(x.balance) * 100); // breakdown is in dollars -> cents
  return out;
}
// Move all cash on other shards to the shard this market trades on. Transfers are free and have no clearing delay.
async function fundShard(shard) {
  shard = Number(shard) || 0;
  let bal; try { bal = await shardBalances(); } catch (e) { log({ event: "SHARD_CHECK_FAILED", error: e.message }); return null; }
  let moved = 0;
  for (const [idx, cents] of Object.entries(bal)) {
    const from = Number(idx);
    if (from === shard || cents < 1) continue;
    try {
      await kalshi("POST", "/portfolio/intra_exchange_instance_transfer", { source: "event_contract", destination: "event_contract",
        amount: cents * 100, source_exchange_shard: from, destination_exchange_shard: shard, client_transfer_id: crypto.randomUUID() }); // amount is in centicents
      moved += cents; log({ event: "MOVED_FUNDS", fromShard: from, toShard: shard, dollars: cents / 100 });
    } catch (e) { log({ event: "MOVE_FUNDS_FAILED", fromShard: from, toShard: shard, error: e.message }); }
  }
  if (moved) await new Promise((r) => setTimeout(r, 1500)); // transfers process asynchronously
  try { const b2 = await shardBalances(); return b2[shard] ?? null; } catch { return null; }
}
async function balanceDollars() {
  const b = await kalshi("GET", "/portfolio/balance");
  const c = b.balance != null ? Number(b.balance) : b.balance_dollars != null ? Math.round(Number(b.balance_dollars) * 100) : null;
  if (c == null || Number.isNaN(c)) throw new Error("could not read balance: " + JSON.stringify(b).slice(0, 200));
  return c / 100;
}
async function openMarket() {
  const r = await fetch(`${API}/markets?series_ticker=${SERIES}&status=open&limit=10`, { headers: { Accept: "application/json" } });
  const j = await r.json();
  const ms = (j.markets || []).sort((a, b) => new Date(a.close_time) - new Date(b.close_time));
  return ms[0] || null;
}
function quote(m) {
  return {
    ticker: m.ticker,
    close: new Date(m.close_time).getTime(),
    yesAsk: cents(m.yes_ask, m.yes_ask_dollars), noAsk: cents(m.no_ask, m.no_ask_dollars),
    yesBid: cents(m.yes_bid, m.yes_bid_dollars), noBid: cents(m.no_bid, m.no_bid_dollars),
  };
}
// Live prices straight from the order book (the market summary can lag a few seconds behind on fast moves).
// Kalshi's book lists bids only: YES bids and NO bids. Buying YES costs (100 - best NO bid); buying NO costs (100 - best YES bid).
async function liveQuote(ticker) {
  try {
    const r = await fetch(`${API}/markets/${ticker}/orderbook?depth=5`, { headers: { Accept: "application/json" } });
    const j = await r.json();
    const fp = j.orderbook_fp, ob = j.orderbook;
    const best = (rows, dollars) => { if (!Array.isArray(rows) || !rows.length) return null; let m = null; for (const x of rows) { const c = dollars ? Math.round(Number(x[0]) * 100) : Number(x[0]); if (Number(x[1]) > 0 && (m == null || c > m)) m = c; } return m; };
    let yb = null, nb = null;
    if (fp) { yb = best(fp.yes_dollars || fp.yes, !!fp.yes_dollars); nb = best(fp.no_dollars || fp.no, !!fp.no_dollars); }
    if (yb == null && nb == null && ob) { yb = best(ob.yes_dollars || ob.yes, !!ob.yes_dollars); nb = best(ob.no_dollars || ob.no, !!ob.no_dollars); }
    if (yb == null && nb == null) return null;
    return { yesBid: yb, noBid: nb, yesAsk: nb != null ? 100 - nb : null, noAsk: yb != null ? 100 - yb : null };
  } catch { return null; }
}
let state = { win: {}, open: null, stopped: null };
try { state = { ...state, ...JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) }; } catch {}
state.win = state.win || {};
const saveState = () => fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 1));
function log(obj) {
  const line = JSON.stringify({ time: new Date().toISOString(), ...obj });
  fs.appendFileSync(LOG_FILE, line + "\n");
  console.log(line);
  try { notifyFor(obj); } catch {}
}
// ---- phone notifications (free ntfy app). Topic is a random private name saved in notify.txt ----
const NOTIFY_FILE = path.join(DIR, "notify.txt");
let TOPIC = null;
try { TOPIC = fs.readFileSync(NOTIFY_FILE, "utf8").trim(); } catch {}
if (!TOPIC) { TOPIC = "kbot-" + crypto.randomBytes(9).toString("hex"); fs.writeFileSync(NOTIFY_FILE, TOPIC + "\n"); }
let lastSkipNote = 0;
async function notify(title, msg, prio = 3, tag = "") {
  try { await fetch((CFG.ntfyBase || "https://ntfy.sh/") + TOPIC, { method: "POST", body: msg, headers: { Title: title.replace(/[^\x20-\x7E]/g, "").replace(/^\s+/, ""), Priority: String(prio), Tags: tag } }); } catch {} // headers must be plain text; the tag adds the emoji
}
const SIDE = (s) => (s === "yes" ? "Up" : s === "no" ? "Down" : s);
function notifyFor(o) {
  switch (o.event) {
    case "ORDER_DONE": if (o.filled > 0) notify(`💵 Bought ${SIDE(o.sent && o.sent.side === "bid" ? "yes" : "no")} x${o.filled}`, `${o.kind === "box" ? "Box trade" : "Hold bet"} on ${o.ticker}${o.avgPrice ? ` · avg $${o.avgPrice}` : ""}`, 4, "moneybag"); break;
    case "NO_FILL": notify("Order missed (nothing spent)", o.note || "", 2, "hourglass"); break;
    case "ORDER_REJECTED": notify("❌ Kalshi refused an order", String(o.error).slice(0, 300), 4, "warning"); break;
    case "SELL_DONE": notify(`✅ Sold x${o.sold} @ ${o.priceCents}c`, o.remaining ? `${o.remaining} left, retrying` : "Position closed", 4, "white_check_mark"); break;
    case "SELL_REJECTED": notify("❌ Sell refused — check Kalshi app", String(o.error).slice(0, 300), 5, "rotating_light"); break;
    case "WINDOW_ENDED_HOLDING": notify("Window ended while holding", `${o.count} contracts settle at the close (100¢ if right, 0¢ if wrong)`, 3, "clock3"); break;
    case "MOVE_FUNDS_FAILED": notify("❌ Couldn't move cash to the BTC shard", String(o.error).slice(0, 300), 4, "warning"); break;
    case "STOPPED": notify("🛑 Bot stopped", o.why || "", 5, "stop_sign"); break;
    case "TEST": notify("🧪 Test trade", o.msg || "", 4, "test_tube"); break;
  }
}
let calls = 0, skips = {};
function noteSkip(why) {
  calls++; const k = String(why).replace(/\d+/g, "#"); skips[k] = (skips[k] || 0) + 1;
  if (Date.now() - lastSkipNote > 10 * 60e3) { lastSkipNote = Date.now(); notify("Trade skipped", String(why).slice(0, 200), 2, "pause_button"); }
}
// hourly "still alive" note so silence never leaves you guessing
setInterval(async () => {
  let bal = status.balance; try { bal = await balanceDollars(); status.balance = bal; } catch {}
  const top = Object.entries(skips).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, n]) => `${n}× ${k}`).join("; ");
  notify("Bot is running", `Balance $${bal != null ? bal.toFixed(2) : "?"} · box called ${calls} trade${calls === 1 ? "" : "s"} in the last hour${state.open ? ` · holding ${state.open.count} ${SIDE(state.open.side)}` : ""}${top ? ` · skipped: ${top}` : ""}`, 2, "robot");
  calls = 0; skips = {};
}, 60 * 60e3);
let status = { balance: null, last: null, lastErr: null, busy: false };

// ---- the one thing that spends money ----
// Two kinds of real bets:
//  hold   = the hold-to-the-end model: 8c+ edge, 20-50c, 2+ min left, once per window, never sold (settles at the close)
//  box    = any trade the box makes (dip buys, takeoffs, AI): the box already picked it, 10-85c, 1+ min left,
//           sold when the box says SELL (or held to the end, same as the paper account)
const RULES = {
  hold: { minEdge: 0.08, minPrice: 20, maxPrice: 50, minSecondsLeft: 120 },
  box:  { minEdge: -1,   minPrice: 10, maxPrice: 85, minSecondsLeft: 60, chase: 2 }, // fast moves: may pay up to 2c over the ask to actually get filled
};
const MAX_BUYS_PER_WINDOW = 2;
// v45: trade types that are NOT allowed with real money until they're proven.
//  flip, ai = lost or unproven on paper (flip 4/8 for -63c; the flip learner says 90%+ when it wins ~55%)
//  hold     = bets purely on "model edge". Off until the page's scorecard shows the model beats Kalshi's price
//             (100+ windows). To turn hold bets back on, add  "allowHoldBets": true  to config.json.
const BLOCKED_SETUPS = new Set(["flip", "ai", "dip", "futures", "swing", "against", "bigmove", "oldbrain", "ride", "turn", "pullback", "nextWindow", "opp", "opposite", "lateGap", "lategap", "late-gap", "chartOnly", "chart-only", "chart only", "lineRide", "lineride", "line-ride"]); // real money: existing blocklist unchanged, plus paper-only late-gap and chart-only/line-ride. Chart-lag (and takeoffs) only. Old Nov 22 brain never trades real money.
const ALLOW_HOLD = CFG.allowHoldBets === true;
async function placeBet(req) {
  if (!REAL) { log({ event: "PAPER_BET_IGNORED", side: req.side, ask: req.ask, setup: req.setup }); return { ok: false, paper: true, why: "PAPER MODE: no real orders (config.json mode is not real)" }; }
  const side = req.side === "up" ? "yes" : req.side === "down" ? "no" : null;
  if (!side) return { ok: false, why: "bad side" };
  const kind = req.kind === "box" || req.kind === "rocket" ? "box" : "hold", R = RULES[kind];
  if (fs.existsSync(STOP_FILE)) return { ok: false, why: "STOP file present (kill switch on)" };
  if (kind === "box" && BLOCKED_SETUPS.has(req.setup)) return { ok: false, why: `${req.setup} trades are off for real money (v45)` };
  if (kind === "hold" && !ALLOW_HOLD) return { ok: false, why: "hold bets are off until the scorecard proves the model (v45)" };
  if (state.stopped) return { ok: false, why: "stopped: " + state.stopped };
  if (!(req.edge >= R.minEdge)) return { ok: false, why: `edge under ${R.minEdge * 100} cents` };
  if (state.open) {
    const m0 = await openMarket().catch(() => null);
    if (m0 && m0.ticker !== state.open.ticker) { log({ event: "WINDOW_ENDED_HOLDING", ticker: state.open.ticker, count: state.open.count }); state.open = null; saveState(); } // old window settled at the close
    else return { ok: false, why: "already holding a position, one at a time" };
  }
  if (status.busy) return { ok: false, why: "another order in progress" };
  status.busy = true;
  try {
    const m = await openMarket();
    if (!m) return { ok: false, why: "no open market" };
    const q = quote(m);
    const W = (state.win[q.ticker] = state.win[q.ticker] || { hold: false, buys: 0 });
    if (kind === "hold" && W.hold) return { ok: false, why: "already made the hold bet this window" };
    if (W.buys >= MAX_BUYS_PER_WINDOW) return { ok: false, why: `already ${W.buys} buys this window` };
    const secsLeft = (q.close - Date.now()) / 1000;
    if (secsLeft < R.minSecondsLeft) return { ok: false, why: `only ${Math.round(secsLeft)}s left` };
    const L = await liveQuote(q.ticker);
    const ask = L ? (side === "yes" ? L.yesAsk : L.noAsk) : (side === "yes" ? q.yesAsk : q.noAsk);
    if (ask == null) return { ok: false, why: "no sellers right now" };
    if (ask < R.minPrice || ask > R.maxPrice) return { ok: false, why: `price ${ask}c outside ${R.minPrice}-${R.maxPrice}c` };
    if (ask > Number(req.ask) + (R.chase || LIMITS.maxSlip)) return { ok: false, why: `price moved: page saw ${req.ask}c, live book now ${ask}c` };
    const total = await balanceDollars();
    status.balance = total;
    let bal = total;
    const shard = Number(m.exchange_index) || 0;
    const onShard = await fundShard(shard); // move the money to where BTC trades
    if (onShard != null) bal = Math.min(total, onShard / 100);
    if (bal < LIMITS.floorDollars) { state.stopped = `balance $${bal.toFixed(2)} under $${LIMITS.floorDollars}`; saveState(); log({ event: "STOPPED", why: state.stopped }); return { ok: false, why: state.stopped }; }
    const limitPx = Math.min(R.maxPrice, ask + 1); // live ask + 1c cushion; Kalshi fills at the best price available
    const count = Math.min(LIMITS.maxContracts, Math.floor((bal * LIMITS.maxFrac) / (limitPx / 100)));
    if (count < 1) return { ok: false, why: "bet would be under 1 contract" };
    W.buys++; if (kind === "hold") W.hold = true; saveState(); // claim it before sending, so a crash can't double-buy
    log({ event: "ORDER_SENT", kind, setup: req.setup, ticker: q.ticker, side, count, pageAskCents: Number(req.ask), liveAskCents: ask, priceSource: L ? "order book" : "market summary", maxPriceCents: limitPx, maxCostDollars: (count * limitPx) / 100, balanceBefore: bal, edge: req.edge });
    let o;
    // limit buy at the ask, fills right away or cancels (nothing left sitting on the book); never pays more than the ask
    try { o = await placeOrder({ ticker: q.ticker, side, action: "buy", count, cents: limitPx }); }
    catch (e) { W.buys--; if (kind === "hold") W.hold = false; saveState(); // nothing bought: give the slot back
      if (/insufficient_balance/.test(e.message)) log({ event: "NOTE", note: `Kalshi says the BTC shard (${shard}) is short on cash; bot tried moving funds there first` });
      log({ event: "ORDER_REJECTED", kind, ticker: q.ticker, error: e.message }); status.lastErr = e.message; return { ok: false, why: "Kalshi rejected: " + e.message.slice(0, 160) }; }
    const filled = o.filled;
    if (filled === 0) { W.buys--; if (kind === "hold") W.hold = false; } // a miss costs nothing and doesn't use up a buy
    const paid = o.avg != null ? Math.round(Number(o.avg) * 100) : ask; const entry = side === "yes" ? paid : (o.avg != null ? 100 - paid : ask);
    if (kind === "box" && filled > 0) state.open = { ticker: q.ticker, side, count: filled, entry, t: Date.now() };
    saveState();
    status.last = { kind, ticker: q.ticker, side: req.side, count, filled, ask, t: Date.now() };
    log({ event: "ORDER_DONE", kind, ticker: q.ticker, orderId: o.orderId, filled, remaining: o.remaining, avgPrice: o.avg, sent: o.body });
    if (filled === 0) log({ event: "NO_FILL", ticker: q.ticker, note: `nobody selling at ${limitPx}c or less in that instant; nothing spent` });
    return { ok: true, kind, filled, count, ask: filled ? entry : ask, ticker: q.ticker };
  } catch (e) {
    status.lastErr = e.message; log({ event: "ERROR", error: e.message });
    return { ok: false, why: e.message.slice(0, 200) };
  } finally { status.busy = false; }
}

// ---- selling the open takeoff position ----
async function sellOpen() {
  if (!REAL) return { ok: false, paper: true, why: "PAPER MODE: no real orders", remaining: 0 };
  const P = state.open;
  if (!P) return { ok: false, why: "no open position" };
  if (status.busy) return { ok: false, why: "another order in progress" };
  status.busy = true;
  try {
    const m = await openMarket();
    if (!m || m.ticker !== P.ticker) { log({ event: "WINDOW_ENDED_HOLDING", ticker: P.ticker, count: P.count }); state.open = null; saveState(); return { ok: false, why: "window ended, Kalshi settles it", remaining: 0 }; }
    const q = quote(m), L = await liveQuote(P.ticker), bid = L ? (P.side === "yes" ? L.yesBid : L.noBid) : (P.side === "yes" ? q.yesBid : q.noBid);
    if (bid == null || bid < 1) return { ok: false, why: "no buyers right now", remaining: P.count };
    const price = Math.max(1, bid - 2); // up to 2c under the bid so it actually fills
    log({ event: "SELL_SENT", ticker: P.ticker, side: P.side, count: P.count, minPriceCents: price, entryCents: P.entry });
    let o;
    try { o = await placeOrder({ ticker: P.ticker, side: P.side, action: "sell", count: P.count, cents: price, reduceOnly: true }); }
    catch (e) { log({ event: "SELL_REJECTED", ticker: P.ticker, error: e.message }); status.lastErr = e.message; return { ok: false, why: "Kalshi rejected sell: " + e.message.slice(0, 160), remaining: P.count }; }
    const sold = o.filled;
    P.count -= sold; const remaining = P.count;
    if (remaining <= 0) state.open = null;
    saveState();
    status.lastSell = { ticker: P.ticker, sold, price, remaining, t: Date.now() };
    log({ event: "SELL_DONE", ticker: P.ticker, orderId: o.orderId, sold, remaining, priceCents: price, avgPrice: o.avg, sent: o.body });
    return { ok: true, sold, remaining, price };
  } catch (e) { status.lastErr = e.message; log({ event: "ERROR", error: e.message }); return { ok: false, why: e.message.slice(0, 200) }; }
  finally { status.busy = false; }
}

// Live orders for the server-side turn / run70 engine only. Does not go through placeBet
// (that path keeps BLOCKED_SETUPS and the old 20–50¢ / last-2-minute limits).
const ENGINE_LIVE_SETUPS = new Set(["turn", "run70"]);
function engineSide(side) {
  if (side === "up" || side === "yes") return "yes";
  if (side === "down" || side === "no") return "no";
  return null;
}
function fillCents(side, avg, fallback) {
  if (avg == null) return fallback;
  const paid = Math.round(Number(avg) * 100);
  if (!Number.isFinite(paid)) return fallback;
  return side === "yes" ? paid : (100 - paid);
}
async function fetchLivePositions() {
  return kalshi("GET", "/portfolio/positions?settlement_status=unsettled&count_filter=position&limit=200");
}
async function fetchLiveFills({ tickers, ticker, minTs } = {}) {
  const qs = new URLSearchParams();
  qs.set("limit", "200");
  const tk = ticker || (Array.isArray(tickers) ? tickers.filter(Boolean).join(",") : "");
  if (tk) qs.set("ticker", tk);
  if (minTs) {
    const n = Number(minTs);
    qs.set("min_ts", String(Math.floor(n > 1e12 ? n / 1000 : n)));
  }
  const j = await kalshi("GET", "/portfolio/fills?" + qs.toString());
  return j.fills || [];
}
async function engineLiveQuote(ticker) {
  if (!ticker) return null;
  return liveQuote(ticker);
}
async function engineLiveBuy({ ticker, side, ask, count, setup, why }) {
  if (!REAL) return { ok: false, paper: true, why: "not live" };
  if (!ENGINE_LIVE_SETUPS.has(setup)) return { ok: false, why: "setup is not live" };
  if (fs.existsSync(STOP_FILE)) return { ok: false, why: "STOP file present (kill switch on)" };
  const ks = engineSide(side);
  if (!ks) return { ok: false, why: "bad side" };
  if (!(count >= 1) || !(ask > 0)) return { ok: false, why: "bad size" };
  if (status.busy) return { ok: false, why: "another order in progress" };
  status.busy = true;
  try {
    const m = await openMarket();
    if (!m) return { ok: false, why: "no open market" };
    if (ticker && m.ticker !== ticker) return { ok: false, why: "market moved" };
    await fundShard(Number(m.exchange_index) || 0);
    const limitPx = Math.min(99, Math.max(1, Math.round(Number(ask)) + 1));
    log({ event: "ORDER_SENT", kind: "engine", setup, ticker: m.ticker, side: ks, count, askCents: ask, maxPriceCents: limitPx, why });
    let o;
    try { o = await placeOrder({ ticker: m.ticker, side: ks, action: "buy", count, cents: limitPx }); }
    catch (e) {
      if (/insufficient_balance/.test(e.message)) log({ event: "NOTE", note: "Kalshi says the BTC shard is short on cash; bot tried moving funds there first" });
      log({ event: "ORDER_REJECTED", kind: "engine", setup, ticker: m.ticker, error: e.message });
      status.lastErr = e.message;
      return { ok: false, why: "Kalshi rejected: " + e.message.slice(0, 160) };
    }
    const filled = o.filled || 0;
    const entry = fillCents(ks, o.avg, ask);
    status.last = { kind: "engine", setup, ticker: m.ticker, side, count, filled, ask, t: Date.now() };
    log({ event: "ORDER_DONE", kind: "engine", setup, ticker: m.ticker, orderId: o.orderId, filled, remaining: o.remaining, avgPrice: o.avg, sent: o.body });
    if (!filled) { log({ event: "NO_FILL", ticker: m.ticker, setup, note: "nobody selling at " + limitPx + "c or less in that instant; nothing spent" }); return { ok: false, filled: 0, why: "no fill at " + limitPx + "c" }; }
    return { ok: true, filled, entry, orderId: o.orderId, ticker: m.ticker };
  } catch (e) {
    status.lastErr = e.message; log({ event: "ERROR", error: e.message });
    return { ok: false, why: e.message.slice(0, 200) };
  } finally { status.busy = false; }
}
async function engineLiveSell({ ticker, side, count, bid, setup }) {
  if (!REAL) return { ok: false, paper: true, why: "not live" };
  const ks = engineSide(side);
  if (!ks) return { ok: false, why: "bad side" };
  if (!(count >= 1)) return { ok: false, why: "bad size" };
  if (status.busy) return { ok: false, why: "another order in progress" };
  status.busy = true;
  try {
    const m = await openMarket();
    if (!m || (ticker && m.ticker !== ticker)) {
      log({ event: "WINDOW_ENDED_HOLDING", kind: "engine", setup, ticker, count });
      return { ok: true, settled: true, sold: 0, remaining: 0 };
    }
    const L = await liveQuote(m.ticker);
    const liveBid = L ? (ks === "yes" ? L.yesBid : L.noBid) : (bid > 0 && bid < 100 ? bid : null);
    if (liveBid == null || liveBid < 1) return { ok: false, why: "no buyers right now", sold: 0, remaining: count };
    const price = Math.max(1, Math.round(Number(liveBid)) - 2);
    log({ event: "SELL_SENT", kind: "engine", setup, ticker: m.ticker, side: ks, count, minPriceCents: price });
    let o;
    try { o = await placeOrder({ ticker: m.ticker, side: ks, action: "sell", count, cents: price, reduceOnly: true }); }
    catch (e) {
      log({ event: "SELL_REJECTED", kind: "engine", setup, ticker: m.ticker, error: e.message });
      status.lastErr = e.message;
      return { ok: false, why: "Kalshi rejected sell: " + e.message.slice(0, 160), sold: 0, remaining: count };
    }
    const sold = o.filled || 0;
    const remaining = Math.max(0, count - sold);
    const entry = fillCents(ks, o.avg, price);
    status.lastSell = { kind: "engine", setup, ticker: m.ticker, sold, price, remaining, t: Date.now() };
    log({ event: "SELL_DONE", kind: "engine", setup, ticker: m.ticker, orderId: o.orderId, sold, remaining, priceCents: price, avgPrice: o.avg, sent: o.body });
    if (!sold) return { ok: false, why: "sell did not fill", sold: 0, remaining: count };
    return { ok: true, sold, remaining, entry, orderId: o.orderId };
  } catch (e) {
    status.lastErr = e.message; log({ event: "ERROR", error: e.message });
    return { ok: false, why: e.message.slice(0, 200), sold: 0, remaining: count };
  } finally { status.busy = false; }
}

// ---- test trade: buys 1 contract of the cheaper side at the live price, then sells it right back ----
async function testTrade() {
  if (!REAL) return { ok: false, why: "PAPER MODE: the test trade is off (it would spend real money)" };
  if (fs.existsSync(STOP_FILE)) return { ok: false, why: "kill switch on" };
  if (state.open) return { ok: false, why: "already holding a position" };
  if (status.busy) return { ok: false, why: "busy" };
  status.busy = true;
  try {
    const m = await openMarket(); if (!m) return { ok: false, why: "no open market" };
    if ((new Date(m.close_time) - Date.now()) / 1000 < 60) return { ok: false, why: "under 1 min left, try next window" };
    await fundShard(Number(m.exchange_index) || 0);
    const L = await liveQuote(m.ticker); if (!L || L.yesAsk == null || L.noAsk == null) return { ok: false, why: "couldn't read the order book" };
    const side = L.yesAsk <= L.noAsk ? "yes" : "no", ask = side === "yes" ? L.yesAsk : L.noAsk;
    const b = await placeOrder({ ticker: m.ticker, side, action: "buy", count: 1, cents: Math.min(95, ask + 1) });
    if (!b.filled) { log({ event: "TEST", msg: `Buy didn't fill at ${ask + 1}¢ (nothing spent). Order book moved; try again.` }); return { ok: false, why: "buy didn't fill, nothing spent" }; }
    await new Promise((r) => setTimeout(r, 2000));
    const L2 = await liveQuote(m.ticker), bid = L2 ? (side === "yes" ? L2.yesBid : L2.noBid) : null;
    const sold = bid ? await placeOrder({ ticker: m.ticker, side, action: "sell", count: 1, cents: Math.max(1, bid - 2), reduceOnly: true }) : { filled: 0 };
    const msg = `Bought 1 ${SIDE(side)} @ ~${ask}¢, ${sold.filled ? `sold @ ~${bid}¢` : "SELL DIDN'T FILL, it will settle at the close"}. Buying and selling both work.`;
    log({ event: "TEST", msg });
    return { ok: true, msg };
  } catch (e) { log({ event: "TEST", msg: "Test failed: " + e.message.slice(0, 200) }); return { ok: false, why: e.message.slice(0, 200) }; }
  finally { status.busy = false; }
}

// ---- web server (localhost only) ----
const PAGE = path.join(DIR, "index.html");
function send(res, code, obj, type = "application/json") {
  res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(typeof obj === "string" ? obj : JSON.stringify(obj));
}
async function relayK(res) {
  try {
    const m = await openMarket();
    if (m) { const L = await liveQuote(m.ticker); // replace the lagging summary prices with the live order book
      if (L) { for (const [k, v] of [["yes_bid", L.yesBid], ["yes_ask", L.yesAsk], ["no_bid", L.noBid], ["no_ask", L.noAsk]]) { delete m[k]; m[k + "_dollars"] = v == null ? null : (v / 100).toFixed(4); } m.price_source = "order book"; } }
    send(res, 200, m || { error: "no open market" });
  }
  catch (e) { send(res, 502, { error: String(e) }); }
}
// v45: Kalshi's official result for a finished window, so the page's scorecard grades against the real outcome
async function relayResult(res, ticker) {
  if (!/^KXBTC15M-[A-Z0-9-]+$/.test(ticker || "")) return send(res, 400, { error: "bad ticker" });
  try {
    const r = await fetch(`${API}/markets/${ticker}`, { headers: { Accept: "application/json" } });
    const j = await r.json();
    const m = j.market || {};
    send(res, 200, { ticker, result: m.result || null, status: m.status || null, expiration_value: m.expiration_value || m.settlement_value || null, floor_strike: m.floor_strike || null });
  } catch (e) { send(res, 502, { error: String(e) }); }
}
async function relayPM(res) {
  try {
    const start = Math.floor(Date.now() / 1000 / 900) * 900, slug = "btc-updown-15m-" + start;
    const r = await fetch("https://gamma-api.polymarket.com/events?slug=" + slug, { headers: { Accept: "application/json" } });
    const j = await r.json(), ev = Array.isArray(j) ? j[0] : j, m = ev && ev.markets && ev.markets[0];
    if (!m) return send(res, 200, { error: "no market for " + slug });
    const pj = (x) => (typeof x === "string" ? JSON.parse(x) : x), outs = pj(m.outcomes) || [], prs = pj(m.outcomePrices) || [];
    const iu = outs.findIndex((o) => String(o).toLowerCase() === "up");
    send(res, 200, { slug, up: iu >= 0 && prs[iu] != null ? Number(prs[iu]) : null, outcomes: outs, prices: prs, bestBid: m.bestBid, bestAsk: m.bestAsk });
  } catch (e) { send(res, 502, { error: String(e) }); }
}
// ---- live tick / flow recorder (paper and real: write-only, never places orders) ----
const TICK_DIR = path.join(DIR, "data");
const BETTYPE_DEFAULTS = {
  takeoff: {enabled:true,require:["futures","momentum"],advisory:["pattern","pro"],minPayoffRatio:1.5,chartHold:true,futuresMinMove:10,futuresHoldSec:10,maxAsk:85,minEdge:5,exit:{futuresReverse:true,futuresExitMove:20,futuresReverseHoldSec:3,momentumFlip:true}},
  ride: {enabled:true,require:["chartShape","momentum","futures"],advisory:["pattern","pro"],minPayoffRatio:1.5,futuresMinMove:10,futuresHoldSec:10,maxAsk:75,minEdge:3,exit:{chartShapeBreak:true,momentumFlip:true,shapeBreakHoldSec:3,flow5AndChartTurn:true,sellAt90NearExpiry:true}},
  swing: {enabled:true,require:["strikeBox","momentum","futures"],advisory:["flow","pattern","pro"],minPayoffRatio:1,strikeMinConf:0.90,futuresMinMove:10,futuresHoldSec:10,flowMinPct:55,maxAsk:75,minEdge:3,exit:{boxBelowFloor:true,boxAgainst:true}},
  flip: {enabled:true,require:["flipLearner","momentum"],advisory:["pattern","pro"],minPayoffRatio:1,flipMinConf:0.85,maxAsk:94,minEdge:0,exit:{learnerBelow:0.85,learnerFlip:true}},
  chartLag: {enabled:true,require:["chartLead"],advisory:["pattern","pro"],minPayoffRatio:1,maxAsk:85,minEdge:6,exit:{kalshiCatchUp:true,bybitReverse:true,catchUpCents:1}},
  turn: {enabled:true,require:["momFlip","chartTurn"],advisory:["flow5","divergence","flowConfirm","pattern","pro"],minPayoffRatio:1,bigMinPayoffRatio:1.5,shortMaxLossCents:6,chartHold:true,chartRevMove:15,chartHoldSec:2.5,flow5MinPct:55,maxAsk:85,minEdge:3,turnCooldownSec:15,turnMaxPerWindow:2,turnBigMove:40,bigTurnTakeProfitPct:80,bigTurnScalePct:50,bigTurnScaleProfitPct:40,bigTurnNearStrike:20,bigTurnTrailGive:0.18,shortTakeProfitCents:6,exit:{momentumFlip:true,chartTurnAgainst:true,divergenceAgainst:true}},
  pullback: {enabled:true,require:["pullbackSetup"],advisory:["pattern","pro","flow"],minPayoffRatio:1.5,maxAsk:45,minAsk:25,minEdge:3,minLeft:300,pullbackMaxFrac:0.5,pullbackMinP:0.40,pullbackMinTimeLeft:300,pullbackMinDipFrac:0.12,bigTurnTakeProfitPct:80,bigTurnScalePct:50,bigTurnScaleProfitPct:40,bigTurnNearStrike:20,bigTurnTrailGive:0.18,exit:{trendLineBreak:true,proAgainst:true}}
};
function mergeBetTypes(base, over) {
  const out = JSON.parse(JSON.stringify(base || {}));
  if (!over) return out;
  for (const k of Object.keys(over)) {
    const src = over[k] || {}, prev = out[k] || {};
    out[k] = Object.assign({}, prev, src, {
      require: Array.isArray(src.require) ? src.require.slice() : (prev.require || []).slice(),
      advisory: Array.isArray(src.advisory) ? src.advisory.slice() : (prev.advisory || []).slice(),
      exit: Object.assign({}, prev.exit || {}, src.exit || {})
    });
  }
  return out;
}
const TICK_FIELDS = ["t","ticker","closeTs","strike","btc","idx","fast","coinbase","kraken","bitstamp","gemini","binanceus","okx","bybit","bybitPerp","bybitSpot","bybitChart","chartSrc","yesBid","yesAsk","noBid","noAsk","imb5","imb60","buyPct5","buyPct60","perp","lead","futHeld","mom60","divergence","divState","flowConfirm","patRun1","patRun5","patTlDir","patTlSlope","patAbove","patName","patSide","proCall","proConf","proLock","tf4h","tf1h","tf15m","tf5m","tf1m","tfAlign","boxSide","boxConf","boxSrc","chartMom","chartDir","chartHeld","shTrend","shTrend1m","shTrend5m","shVsVwap","shVwap","shSwingHi","shSwingLo","shVsSwing","shNet","shRange","shEff","shWinX","shX3","shCons3","shDir","basis","proxy","usdPx","basisSrc","distProxy","legDir","legMin","legPct","legEta","noteCall","noteOdds","noteCp"];
const FLOW_FIELDS = ["t","tk","left","btc","perp","idx","buyUsd","sellUsd","n","ya","yb","na","nb","lagSec","lagMatch","fast","strike"];
const WINDOW_FLOW_FIELDS = ["t","ticker","closeTs","winStart","strike","cvd","buyVol","sellVol","n","cvd1m","buy1m","sell1m","n1m","src","srcLabel","priceStart","priceEnd","priceChg","label","partial"];
const WINDOW_MA_FIELDS = ["t","ticker","closeTs","winStart","ma5_1s","ma10_1s","ma20_1s","close_1s","open_1s","high_1s","low_1s","vol_1s","vs5_1s","vs10_1s","vs20_1s","stack_1s","nBars_1s","src_1s","ma5_1m","ma10_1m","ma20_1m","close_1m","open_1m","high_1m","low_1m","vol_1m","vs5_1m","vs10_1m","vs20_1m","stack_1m","nBars_1m","src_1m"];
const CHART_ONLY_FIELDS = ["t","event","ticker","side","ask","bid","entry","exit","pnl","why","pats","cvd","cvd1m","mom1s","boost","ev","source"];
function utcStamp(ms = Date.now()) { return new Date(ms).toISOString().slice(0, 10); }
function appendCsv(kind, fields, row) {
  try {
    if (!fs.existsSync(TICK_DIR)) fs.mkdirSync(TICK_DIR, { recursive: true });
    let file = path.join(TICK_DIR, `${kind}-${utcStamp(row.t || Date.now())}.csv`);
    const header = fields.join(",") + "\n";
    if (!fs.existsSync(file)) fs.writeFileSync(file, header);
    else {
      const existing = fs.readFileSync(file, "utf8").split("\n")[0] + "\n";
      if (existing !== header) {
        file = path.join(TICK_DIR, `${kind}-${utcStamp(row.t || Date.now())}-plus.csv`);
        if (!fs.existsSync(file)) fs.writeFileSync(file, header);
      }
    }
    const line = fields.map((k) => { const v = row[k]; return v == null || v === "" ? "" : String(v).replace(/[,\n\r]/g, ""); }).join(",") + "\n";
    fs.appendFileSync(file, line);
  } catch (e) { /* never let recording crash the bot */ }
}


const SETTLE_FIELDS = ["t","ticker","closeTs","strike","result","settleBrti","bybit","proxy","basis","basisSrc","usd","yesBid","yesAsk","proxyVsStrike","bybitVsStrike","proxyAbove","bybitAbove","officialAbove"];
const settlePending = new Map(); // ticker -> snap
function rememberSettleSnap(b) {
  if (!b || !b.ticker) return;
  const prev = settlePending.get(b.ticker) || {};
  settlePending.set(b.ticker, Object.assign({}, prev, b, { t: b.t || Date.now() }));
}
function appendSettleCheck(row) {
  appendCsv("settle-check", SETTLE_FIELDS, row);
}
async function flushSettleChecks() {
  const now = Date.now();
  for (const [ticker, snap] of settlePending) {
    const close = snap.closeTs > 1e12 ? snap.closeTs : (snap.closeTs ? snap.closeTs * 1000 : 0);
    if (!close || now < close + 20000) continue;
    if (snap.logged) continue;
    try {
      const r = await fetch(`${API}/markets/${ticker}`, { headers: { Accept: "application/json" } });
      const j = await r.json();
      const m = j.market || {};
      const result = m.result || null;
      if (!(result === "yes" || result === "no" || m.status === "finalized" || m.status === "determined")) continue;
      const strike = snap.strike != null ? +snap.strike : (m.floor_strike != null ? +m.floor_strike : null);
      const settleBrti = m.expiration_value != null && m.expiration_value !== "" ? +m.expiration_value : null;
      const bybit = snap.bybit != null ? +snap.bybit : null;
      const proxy = snap.proxy != null ? +snap.proxy : null;
      const officialAbove = result === "yes" ? 1 : result === "no" ? 0 : (settleBrti != null && strike != null ? (settleBrti >= strike ? 1 : 0) : null);
      const row = {
        t: snap.t || now, ticker, closeTs: snap.closeTs, strike,
        result, settleBrti: Number.isFinite(settleBrti) ? settleBrti : "",
        bybit, proxy, basis: snap.basis, basisSrc: snap.basisSrc || "", usd: snap.usd,
        yesBid: snap.yesBid, yesAsk: snap.yesAsk,
        proxyVsStrike: proxy != null && strike != null ? +(proxy - strike).toFixed(2) : "",
        bybitVsStrike: bybit != null && strike != null ? +(bybit - strike).toFixed(2) : "",
        proxyAbove: proxy != null && strike != null ? (proxy >= strike ? 1 : 0) : "",
        bybitAbove: bybit != null && strike != null ? (bybit >= strike ? 1 : 0) : "",
        officialAbove,
      };
      appendSettleCheck(row);
      snap.logged = true;
      settlePending.set(ticker, snap);
      log({ event: "SETTLE_CHECK", ticker, result, strike, settleBrti, bybit, proxy, basis: snap.basis, officialAbove, proxyAbove: row.proxyAbove, bybitAbove: row.bybitAbove });
    } catch (e) { /* retry next pass */ }
  }
  // drop stale
  for (const [ticker, snap] of settlePending) {
    const close = snap.closeTs > 1e12 ? snap.closeTs : (snap.closeTs ? snap.closeTs * 1000 : 0);
    if (snap.logged && close && now > close + 6 * 3600 * 1000) settlePending.delete(ticker);
  }
}

function proChartBrowserSrc() {
  try {
    const raw = fs.readFileSync(path.join(DIR, "pro-chart-reader.mjs"), "utf8");
    return raw.replace(/export\s+default[\s\S]*$/m, "").replace(/export\s+\{[\s\S]*$/m, "");
  } catch (e) { return "window.ProChart=window.ProChart||{};"; }
}
function attachPos(snap) {
  const out = snap && typeof snap === "object" ? snap : { ok: true, t: Date.now() };
  try { out.pos = getPositionSnapshot(); }
  catch (e) { out.pos = { ok: false, err: String(e && e.message || e) }; }
  return out;
}
function safeUiSnapshot() {
  try { return attachPos(getUiSnapshot()); }
  catch (e) {
    console.log("getUiSnapshot failed: " + (e && e.message || e));
    try {
      const snap = (typeof getAggrLiteSnapshot === "function" && getAggrLiteSnapshot()) || { ok: true, t: Date.now() };
      return attachPos({ ...snap, t: Date.now(), paper: { live: REAL, err: String(e && e.message || e), serverDriven: true } });
    } catch (e2) {
      return attachPos({ ok: true, t: Date.now(), venues: { n: 0, total: 16, live: [] }, paper: { live: REAL, err: String(e && e.message || e), serverDriven: true } });
    }
  }
}
function startServer() {
  const onReq = async (req, res) => {
    try {
    const u = new URL(req.url, ORIGIN);
    if (req.method === "GET" && (u.pathname === "/" || u.pathname === "/index.html" || u.pathname === "/lite")) {
      const plusCfg = {
        chartGate: CFG.chartGate !== false,
        chartMomSec: CFG.chartMomSec ?? 4,
        chartHoldSec: CFG.chartHoldSec ?? 2.5,
        chartRevSec: CFG.chartRevSec ?? 5,
        chartMinMove: CFG.chartMinMove ?? 1,
        confirmSec: CFG.confirmSec ?? 5,
        chopN: CFG.chopN ?? 3,
        chopSec: CFG.chopSec ?? 180,
        minEdge: CFG.minEdgeCents ?? 3,
        avoidNeedEdge: CFG.avoidNeedEdge ?? 8,
        warmSec: CFG.warmSec ?? 120,
        maxVel: CFG.maxVel ?? 50,
        strikeMinConf: CFG.strikeMinConf ?? 0.90,
        flipMinConf: CFG.flipMinConf ?? 0.85,
        confluence: CFG.confluence !== false && !REAL, // default on in paper; never on for real-money entries
        futuresMinMove: CFG.futuresMinMove ?? 10,
        futuresHoldSec: CFG.futuresHoldSec ?? 10,
        flowVote: CFG.flowVote !== false && !REAL,
        flowMinPct: CFG.flowMinPct ?? 55,
        chartShapeVote: CFG.chartShapeVote !== false && !REAL,
        futuresExitMove: CFG.futuresExitMove ?? 20,
        chartSource: (!REAL && (CFG.chartSource || "bybit") === "bybit") ? "bybit" : "composite",
        chartRevMove: CFG.chartRevMove ?? 15,
        trendMinMove: CFG.trendMinMove ?? 25,
        trendMaxRetrace: CFG.trendMaxRetrace ?? 12,
        trendMinSec: CFG.trendMinSec ?? 60,
        trendMaxSec: CFG.trendMaxSec ?? 180,
        turnSkipWait: !REAL && CFG.turnSkipWait !== false,
        turnCooldownSec: CFG.turnCooldownSec ?? 15,
        turnMaxPerWindow: CFG.turnMaxPerWindow ?? 2,
        turnFlipMaxAgeSec: CFG.turnFlipMaxAgeSec ?? 30,
        turnBigMove: CFG.turnBigMove ?? 40,
        bigTurnTakeProfitPct: CFG.bigTurnTakeProfitPct ?? 80,
        bigTurnScalePct: CFG.bigTurnScalePct ?? 50,
        bigTurnScaleProfitPct: CFG.bigTurnScaleProfitPct ?? 40,
        bigTurnNearStrike: CFG.bigTurnNearStrike ?? 20,
        bigTurnTrailGive: CFG.bigTurnTrailGive ?? 0.18,
        shortTakeProfitCents: CFG.shortTakeProfitCents ?? 6,
        waitDirMinMove: CFG.waitDirMinMove ?? 20,
        waitDirMaxRetrace: CFG.waitDirMaxRetrace ?? 10,
        waitDirMinSec: CFG.waitDirMinSec ?? 30,
        waitDirMaxSec: CFG.waitDirMaxSec ?? 60,
        divTurnEnabled: !REAL && CFG.divTurnEnabled !== false,
        divFuturesMin: CFG.divFuturesMin ?? 15,
        divMomMax: CFG.divMomMax ?? 5,
        divHitMove: CFG.divHitMove ?? 8,
        flowHeavyPct: CFG.flowHeavyPct ?? 60,
        flowHeavyPct60: CFG.flowHeavyPct60 ?? 55,
        patternVote: !REAL && CFG.patternVote !== false,
        patternRequire: false,
        proVote: !REAL && CFG.proVote !== false,
        proRequire: false,
        proLockLeftSec: CFG.proLockLeftSec ?? 420,
        minPayoffRatio: CFG.minPayoffRatio ?? 1,
        shortMaxLossCents: CFG.shortMaxLossCents ?? 6,
        basisWindowSec: CFG.basisWindowSec ?? 180,
        oppWhileHolding: !REAL && CFG.oppWhileHolding !== false,
        oppMinConf: CFG.oppMinConf ?? 70,
        oppMaxTotalFraction: CFG.oppMaxTotalFraction ?? 0.045,
        oppCooldownSec: CFG.oppCooldownSec ?? 20,
        oppMaxPerWindow: CFG.oppMaxPerWindow ?? 1,
        nextWindowEnabled: !REAL && CFG.nextWindowEnabled !== false,
        nextWindowLeftSec: CFG.nextWindowLeftSec ?? 150,
        nextWindowMinConf: CFG.nextWindowMinConf ?? 65,
        betTypes: mergeBetTypes(BETTYPE_DEFAULTS, CFG.betTypes),
        oldBrain: !!OLD_BRAIN,
        oldBrainTrade: !!CFG.oldBrainTrade && !REAL, // never on in real-money mode
        startedAt: STARTED_AT,
        practiceLateGapOnly: false,
        practiceOtherModes: CFG.practiceOtherModes === true,
        practiceChartOnly: !REAL,
      };
      const forceLite = u.pathname === "/lite" || u.searchParams.get("lite") === "1";
      const boot = "<head><script>window.__PAPER__=" + (REAL ? "false" : "true") + ";window.__LIVE__=" + (REAL ? "true" : "false") + ";window.__FORCE_THIN__=true;window.__FORCE_LITE__=" + (forceLite ? "true" : "false") + ";window.__PLUSCFG__=" + JSON.stringify(plusCfg) + ";window.__PLUSVER__=" + JSON.stringify({ short: VER.short, commit: VER.commit, branch: VER.branch, updatedAt: VER.updatedAt }) + ";</script><script>" + proChartBrowserSrc() + "</script>";
      return send(res, 200, fs.readFileSync(PAGE, "utf8").replace("<head>", boot), "text/html;charset=utf-8");
    }
    if (req.method === "GET" && (u.pathname === "/pro-chart-reader.mjs" || u.pathname === "/pro-chart-reader.js")) {
      return send(res, 200, fs.readFileSync(path.join(DIR, "pro-chart-reader.mjs"), "utf8"), "text/javascript;charset=utf-8");
    }
    if (req.method === "GET" && u.pathname === "/bot/bybit-kline") {
      const allowed = new Set(["1", "5", "15", "60", "240"]);
      const iv = String(u.searchParams.get("interval") || "1");
      if (!allowed.has(iv)) return send(res, 400, { ok: false, why: "bad interval" });
      const limit = Math.min(1000, Math.max(1, +(u.searchParams.get("limit") || 1000) || 1000));
      const url = "https://api.bybit.com/v5/market/kline?category=spot&symbol=BTCUSDT&interval=" + iv + "&limit=" + limit;
      try {
        const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
        const raw = await r.text();
        let j;
        try { j = JSON.parse(raw); } catch { return send(res, 502, { ok: false, why: "bad upstream" }); }
        return send(res, r.ok ? 200 : r.status, j);
      } catch (e) {
        return send(res, 502, { ok: false, why: "bybit kline proxy failed" });
      }
    }
    if (req.method === "GET" && u.pathname === "/k") return relayK(res);
    if (req.method === "GET" && u.pathname === "/pm") return relayPM(res);
    if (req.method === "GET" && u.pathname === "/kr") return relayResult(res, u.searchParams.get("ticker"));
    if (req.method === "GET" && u.pathname === "/bot/status")
      return send(res, 200, { on: true, paper: !REAL, kill: fs.existsSync(STOP_FILE), stopped: state.stopped, balance: status.balance, last: status.last, lastSell: status.lastSell, open: state.open, lastErr: status.lastErr, limits: LIMITS, rules: RULES, pageVer: VER.short, version: VER, startedAt: STARTED_AT });
    if (req.method === "POST" && u.pathname === "/bot/test") {
      if (req.headers.origin !== ORIGIN || !(req.headers["content-type"] || "").startsWith("application/json")) return send(res, 403, { ok: false, why: "forbidden" });
      for await (const _ of req) {}
      return send(res, 200, await testTrade());
    }
    if (req.method === "POST" && u.pathname === "/bot/sell") {
      if (req.headers.origin !== ORIGIN || !(req.headers["content-type"] || "").startsWith("application/json")) return send(res, 403, { ok: false, why: "forbidden" });
      for await (const _ of req) {}
      return send(res, 200, await sellOpen());
    }
    if (req.method === "POST" && u.pathname === "/bot/bet") {
      // only the radar page served by this bot may place bets (blocks other websites from triggering orders)
      if (req.headers.origin !== ORIGIN || !(req.headers["content-type"] || "").startsWith("application/json")) return send(res, 403, { ok: false, why: "forbidden" });
      let raw = ""; for await (const c of req) { raw += c; if (raw.length > 5000) return send(res, 413, { ok: false }); }
      let b; try { b = JSON.parse(raw); } catch { return send(res, 400, { ok: false, why: "bad json" }); }
      const r = await placeBet(b); if (r.ok) calls++; else noteSkip(r.why); return send(res, 200, r);
    }
    if (req.method === "POST" && (u.pathname === "/bot/tick" || u.pathname === "/bot/flow" || u.pathname === "/bot/window-flow" || u.pathname === "/bot/window-ma" || u.pathname === "/bot/chart-only")) {
      if (req.headers.origin !== ORIGIN || !(req.headers["content-type"] || "").startsWith("application/json")) return send(res, 403, { ok: false, why: "forbidden" });
      let raw = ""; for await (const c of req) { raw += c; if (raw.length > 8000) return send(res, 413, { ok: false }); }
      let b; try { b = JSON.parse(raw); } catch { return send(res, 400, { ok: false, why: "bad json" }); }
      if (u.pathname === "/bot/tick") { appendCsv("ticks", TICK_FIELDS, b); rememberSettleSnap(b); }
      else if (u.pathname === "/bot/window-flow") appendCsv("window-flow", WINDOW_FLOW_FIELDS, b); // end-of-window CVD, display/research only, never used to place orders
      else if (u.pathname === "/bot/window-ma") appendCsv("window-ma", WINDOW_MA_FIELDS, b); // end-of-window Bybit 1s/1m MA state, display/research only, never used to place orders
      else if (u.pathname === "/bot/chart-only") {
        appendCsv("chart-only", CHART_ONLY_FIELDS, b); // daily file
        // also a single stable log the user can find: data/chart-only.csv
        try {
          if (!fs.existsSync(TICK_DIR)) fs.mkdirSync(TICK_DIR, { recursive: true });
          let file = path.join(TICK_DIR, "chart-only.csv");
          const header = CHART_ONLY_FIELDS.join(",") + "\n";
          if (!fs.existsSync(file)) fs.writeFileSync(file, header);
          else {
            const existing = fs.readFileSync(file, "utf8").split("\n")[0] + "\n";
            if (existing !== header) {
              const prev = path.join(TICK_DIR, "chart-only-prev.csv");
              try { if (fs.existsSync(prev)) fs.appendFileSync(prev, fs.readFileSync(file)); else fs.renameSync(file, prev); } catch (e) {}
              fs.writeFileSync(file, header);
            }
          }
          const line = CHART_ONLY_FIELDS.map((k) => { const v = b[k]; return v == null || v === "" ? "" : String(v).replace(/[,\n\r]/g, ""); }).join(",") + "\n";
          fs.appendFileSync(file, line);
        } catch (e) {}
      }
      else appendCsv("flow", FLOW_FIELDS, b);
      return send(res, 200, { ok: true });
    }
    if (req.method === "POST" && (u.pathname === "/bot/gate" || u.pathname === "/bot/why")) {
      if (req.headers.origin !== ORIGIN || !(req.headers["content-type"] || "").startsWith("application/json")) return send(res, 403, { ok: false, why: "forbidden" });
      let raw = ""; for await (const c of req) { raw += c; if (raw.length > 8000) return send(res, 413, { ok: false }); }
      let b; try { b = JSON.parse(raw); } catch { return send(res, 400, { ok: false, why: "bad json" }); }
      if (u.pathname === "/bot/gate") {
        const ev = b.event || (b.ok ? "GATE_PASS" : "GATE_BLOCK");
        log({ event: ev, kind: b.kind || b.setup || b.type, setup: b.setup || b.type || b.kind, side: b.side, ask: b.ask, why: b.why, pnl: b.pnl, peak: b.peak, exit: b.exit, mv: b.mv, types: b.types, lagCents: b.lagCents, lagSec: b.lagSec, fair: b.fair, chartSrc: b.chartSrc, votes: b.votes, dir: b.dir, turnClass: b.turnClass, ev: b.ev, left: b.left, scaledPnl: b.scaledPnl, divergence: b.divergence, divState: b.divState, flowConfirm: b.flowConfirm, strength: b.strength, hit15: b.hit15, hit30: b.hit30, hit60: b.hit60, lead: b.lead, mom60: b.mom60, patRun1: b.patRun1, patTlDir: b.patTlDir, patSide: b.patSide, proCall: b.proCall, proConf: b.proConf, proLock: b.proLock, tfAlign: b.tfAlign, pAbove: b.pAbove, alignment: b.alignment, mid: b.mid, hit: b.hit, edge: b.edge, summary: b.summary }); // trades.log + console only; no phone alert
        if (!b.ok && ev !== "MISSED_MOVE" && ev !== "ENTRY" && ev !== "EXIT" && ev !== "TYPE_OPEN" && ev !== "REVERSAL" && ev !== "TREND" && ev !== "SCALE_OUT" && ev !== "TRAIL_EXIT" && ev !== "TP80" && ev !== "DIVERGENCE" && ev !== "DIVERGENCE_RESULT" && ev !== "PRO_VERDICT" && ev !== "OPP_ENTRY" && ev !== "OPP_EXIT" && ev !== "NEXT_WINDOW" && ev !== "CALL" && ev !== "CALL_SCORE" && ev !== "MANUAL_CALL" && ev !== "LEAD_TIME") noteSkip(b.why || "chart gate");
      } else {
        log({ event: "PAGE_WHY", why: b.why });
      }
      return send(res, 200, { ok: true });
    }

    if (req.method === "POST" && u.pathname === "/bot/settle-check") {
      if (req.headers.origin !== ORIGIN || !(req.headers["content-type"] || "").startsWith("application/json")) return send(res, 403, { ok: false, why: "forbidden" });
      let raw = ""; for await (const c of req) { raw += c; if (raw.length > 8000) return send(res, 413, { ok: false }); }
      let b; try { b = JSON.parse(raw); } catch { return send(res, 400, { ok: false, why: "bad json" }); }
      rememberSettleSnap(b);
      return send(res, 200, { ok: true });
    }
    if (req.method === "POST" && (u.pathname === "/bot/calls" || u.pathname === "/bot/manual-call")) {
      if (req.headers.origin !== ORIGIN || !(req.headers["content-type"] || "").startsWith("application/json")) return send(res, 403, { ok: false, why: "forbidden" });
      let raw = ""; for await (const c of req) { raw += c; if (raw.length > 16000) return send(res, 413, { ok: false }); }
      let b; try { b = JSON.parse(raw); } catch { return send(res, 400, { ok: false, why: "bad json" }); }
      const fields = ["t","ticker","closeTs","checkpoint","src","call","dir","conf","odds","pUp","pDown","price","strike","proxy","basis","pAbove","left","yesAsk","noAsk","mid","payoffOk","text","settle","hit","pnl","edge","scored","event"];
      appendCsv(u.pathname === "/bot/manual-call" ? "manual-calls" : "calls", fields, b);
      const ev = u.pathname === "/bot/manual-call" ? (b.event || "MANUAL_CALL") : (b.event || "CALL");
      log({ event: ev, ticker: b.ticker, checkpoint: b.checkpoint, call: b.call, conf: b.conf, odds: b.odds, hit: b.hit, pnl: b.pnl, src: b.src, mid: b.mid });
      return send(res, 200, { ok: true });
    }
    if (req.method === "GET" && u.pathname === "/bot/oldbrain") {
      if (!OLD_BRAIN) return send(res, 404, { ok: false, why: "old brain not loaded (set oldBrainFile in config.json, then restart)" });
      return send(res, 200, { ok: true, ...OLD_BRAIN, paper: !REAL, trade: !!CFG.oldBrainTrade && !REAL });
    }
    if (req.method === "GET" && u.pathname === "/bot/version") {
      const check = u.searchParams.get("check") === "1";
      if (!check) return send(res, 200, { ok: true, ...VER, paper: !REAL, startedAt: STARTED_AT });
      const r = await checkForUpdate(DIR);
      return send(res, 200, { ok: !!r.ok, ...VER, paper: !REAL, updateAvailable: !!r.updateAvailable, remote: r.remote || null, message: r.message, privateOrMissing: !!r.privateOrMissing, offline: !!r.offline });
    }
    if (req.method === "POST" && u.pathname === "/bot/update") {
      if (req.headers.origin !== ORIGIN || !(req.headers["content-type"] || "").startsWith("application/json")) return send(res, 403, { ok: false, why: "forbidden" });
      let raw = ""; for await (const c of req) { raw += c; if (raw.length > 2000) return send(res, 413, { ok: false }); }
      let b = {}; try { if (raw) b = JSON.parse(raw); } catch { return send(res, 400, { ok: false, why: "bad json" }); }
      if (b.check) {
        const r = await checkForUpdate(DIR);
        return send(res, 200, { ok: !!r.ok, updated: false, ...VER, updateAvailable: !!r.updateAvailable, remote: r.remote || null, message: r.message, privateOrMissing: !!r.privateOrMissing, offline: !!r.offline });
      }
      if (updateBusy) return send(res, 200, { ok: false, message: "An update is already running." });
      updateBusy = true;
      try {
        const r = await updateIfNeeded(DIR);
        if (r.ok && r.updated) {
          try { fs.writeFileSync(RESTART_FLAG, "1\n"); } catch {}
          setTimeout(() => process.exit(0), 800);
          return send(res, 200, { ok: true, updated: true, restarting: true, commit: r.commit, short: r.short, message: (r.message || "Updated.") + " Restarting the bot…" });
        }
        return send(res, 200, { ok: !!r.ok, updated: false, ...VER, updateAvailable: !!r.updateAvailable, remote: r.remote || null, message: r.message, privateOrMissing: !!r.privateOrMissing, offline: !!r.offline });
      } finally { updateBusy = false; }
    }
    if (req.method === "GET" && u.pathname === "/bot/position") {
      // Display-only positioning panel. No Origin lock — same as /bot/aggr-lite.
      try { return send(res, 200, getPositionSnapshot()); }
      catch (e) { return send(res, 200, { ok: false, err: String(e && e.message || e) }); }
    }
    if (req.method === "GET" && u.pathname === "/bot/aggr-lite") {
      // Thin main page and phone lite poll this. No Origin lock — the page may be opened at a LAN IP.
      return send(res, 200, safeUiSnapshot());
    }
    if (req.method === "GET" && u.pathname === "/bot/events") {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive", "Access-Control-Allow-Origin": "*" });
      const tick = () => { try { res.write("data: " + JSON.stringify(safeUiSnapshot()) + "\n\n"); } catch {} };
      tick();
      const iv = setInterval(tick, 250);
      const die = () => clearInterval(iv);
      req.on("close", die); req.on("aborted", die);
      return;
    }
    if (req.method === "POST" && (u.pathname === "/bot/practice-reset" || u.pathname === "/bot/practice-unstop" || u.pathname === "/bot/practice-seed")) {
      if (REAL) return send(res, 403, { ok: false, why: "paper only" });
      const origin = req.headers.origin || "";
      const okOrigin = !origin || origin === ORIGIN || origin === `http://127.0.0.1:${PORT}` || /^http:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+):\d+$/.test(origin);
      if (!okOrigin) return send(res, 403, { ok: false, why: "forbidden" });
      if (u.pathname === "/bot/practice-reset") return send(res, 200, practiceReset());
      if (u.pathname === "/bot/practice-unstop") return send(res, 200, practiceUnstop());
      let raw = ""; for await (const c of req) { raw += c; if (raw.length > 500000) return send(res, 413, { ok: false }); }
      let b = {}; try { if (raw) b = JSON.parse(raw); } catch { return send(res, 400, { ok: false, why: "bad json" }); }
      return send(res, 200, practiceSeed(b));
    }
    if (req.method === "POST" && u.pathname === "/bot/aggr-lite") {
      const origin = req.headers.origin || "";
      const okOrigin = origin === ORIGIN || origin === `http://127.0.0.1:${PORT}` || /^http:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+):\d+$/.test(origin);
      if (!okOrigin || !(req.headers["content-type"] || "").startsWith("application/json")) return send(res, 403, { ok: false, why: "forbidden" });
      let raw = ""; for await (const c of req) { raw += c; if (raw.length > 200000) return send(res, 413, { ok: false }); }
      let b; try { b = JSON.parse(raw); } catch { return send(res, 400, { ok: false, why: "bad json" }); }
      applyDesktopAggrSnapshot(b);
      return send(res, 200, { ok: true });
    }
    send(res, 404, { error: "not found" });
    } catch (e) {
      console.error("HTTP request failed: " + (e && e.message || e));
      try { if (!res.headersSent) send(res, 500, { ok: false, why: "server error" }); } catch {}
    }
  };
  function lanLiteUrls() {
    const urls = [];
    const nets = os.networkInterfaces();
    for (const addrs of Object.values(nets || {})) {
      for (const a of addrs || []) {
        const fam = a.family === "IPv4" || a.family === 4;
        if (fam && !a.internal) urls.push(`http://${a.address}:${PORT}/lite`);
      }
    }
    return urls;
  }
  try { startAggrFeeds(); } catch (e) { console.log("aggr feeds failed to start: " + (e && e.message || e)); }
try { startPositionFeeds(); } catch (e) { console.log("position feeds failed to start: " + (e && e.message || e)); }
  try {
    startPracticeEngine({
      paper: true,
      live: REAL,
      dir: DIR,
      apiBase: API,
      intervalMs: 1000,
      liveApi: REAL ? { buy: engineLiveBuy, sell: engineLiveSell, quote: engineLiveQuote, killed: () => fs.existsSync(STOP_FILE), positions: fetchLivePositions, fills: fetchLiveFills, busy: () => !!status.busy } : null,
    });
  } catch (e) { console.log("practice engine failed to start: " + (e && e.message || e)); }
  const announced = { n: 0 };
  const onListen = () => {
    if (announced.n++) return;
    const phone = lanLiteUrls();
    console.log(`\nBot running (${VER.short || "local"}). Open ${ORIGIN} in Chrome — the page is a live view only.`);
    if (REAL) console.log("LIVE: turn and run70 place real Kalshi orders at $5 per bet on this Mac even if you close the tab. Lag, divergence, and late-gap stay watch-only.");
    else console.log("Paper trades (turn and run70) run on this Mac even if you close the browser tab.");
    console.log(`Phone lite view: ${ORIGIN}/lite` + (phone.length ? ` or on the same Wi-Fi ${phone.join(" · ")}` : " (this Mac has no LAN address I can see)"));
    console.log(`Kill switch: Ctrl+C here, or create a file named STOP in ${DIR}\n`);
  };
  function bind(host, required) {
    const s = http.createServer(onReq);
    s.on("error", (e) => {
      if (e && e.code === "EADDRINUSE") {
        console.error("Port " + PORT + " is already in use on " + host + ". Close the other bot (or whatever is using that port) and run START.command again.");
        if (required) process.exit(1);
      } else {
        console.error("HTTP server error (" + host + "): " + (e && e.message || e));
      }
    });
    s.listen(PORT, host, onListen);
    return s;
  }
  // 0.0.0.0 covers 127.0.0.1 and the LAN. Also bind ::1 — Chrome often resolves localhost to IPv6, which 0.0.0.0 alone cannot accept.
  bind("0.0.0.0", true);
  bind("::1", false);
  setInterval(() => { flushSettleChecks().catch(() => {}); }, 15000);
}

// ---- start ----
const cmd = process.argv[2];
try {
  const bal = await balanceDollars();
  status.balance = bal;
  const m = await openMarket();
  console.log(`Logged in to Kalshi. Balance: $${bal.toFixed(2)}`);
  if (m) { const q = quote(m); console.log(`Current market: ${q.ticker} · Up ${q.yesAsk}c / Down ${q.noAsk}c · closes ${new Date(q.close).toLocaleTimeString()}`); }
  console.log(`Limits: max ${LIMITS.maxFrac * 100}% of balance per bet, stops under $${LIMITS.floorDollars}, max ${MAX_BUYS_PER_WINDOW} buys per window, one position open at a time.`);
  console.log(REAL ? "!! REAL MONEY MODE: the engine will place real Kalshi orders for turn and run70 at $5 per bet. The page will show LIVE. !!" : "PAPER MODE: the bot places NO real orders. The page trades its own fake paper account.");
  console.log("Recording live ticks to "+path.join(DIR, "data")+" (chart + Kalshi book). Replay later with those files, not Coinbase-only history.");
  console.log("Code version: "+(VER.short || "local")+(VER.commit ? " ("+VER.commit.slice(0,12)+")" : "")+". Auto-update: double-click START.command or use Check for updates on the page. Never overwrites config, keys, notify, or data/.");
  if (OLD_BRAIN) console.log("Old brain loaded from "+(CFG.oldBrainFile)+": frozen Nov 22 nets, shown on the page"+(CFG.oldBrainTrade && !REAL ? " and allowed to paper-trade (not real money)." : ". Display only — it will not place bets unless you set oldBrainTrade true in paper mode."));
  console.log(REAL
    ? "v47-PLUS live: only turn and run70 send real orders ($5 stake, same rules as paper). Lag, divergence, and late-gap stay watch-only. The existing kill switch still works (Ctrl+C or a STOP file). Page-side blocklist is unchanged."
    : "v47-PLUS paper: turn and run70 may place paper bets; lag, divergence, and late-gap stay watch-only. No real orders.");
  if (state.open) console.log(`NOTE: holding ${state.open.count} ${state.open.side} on ${state.open.ticker} from before.`);
  if (state.stopped) console.log(`NOTE: bot is stopped (${state.stopped}). Delete bot-state.json to reset after you add funds.`);
} catch (e) {
  console.error("Could not log in to Kalshi:", e.message);
  console.error("Check keyId and privateKeyPath in config.json.");
  process.exit(1);
}
try { const m0 = await openMarket(); if (m0) { const sh = Number(m0.exchange_index) || 0; const c = REAL ? await fundShard(sh) : ((await shardBalances().catch(() => ({})))[sh] ?? null); /* paper mode never moves money */ console.log(`BTC markets trade on shard ${sh}. Cash there: ${c == null ? "unknown" : "$" + (c / 100).toFixed(2)}`); } } catch (e) { console.log("Shard check skipped: " + e.message); }
console.log(`\n📱 Phone alerts: install the free "ntfy" app, tap +, subscribe to:  ${TOPIC}\n   (keep this name private; anyone with it can read your bot's alerts)`);
if (cmd !== "check") notify("Bot started", `Balance $${status.balance != null ? status.balance.toFixed(2) : "?"}. You'll get alerts for buys, sells, misses and errors, plus an hourly check-in.`, 3, "rocket");
if (cmd === "check") { console.log("\nCheck passed. No orders placed. Start the bot with: node kalshi-bot.mjs"); process.exit(0); }
startServer();
