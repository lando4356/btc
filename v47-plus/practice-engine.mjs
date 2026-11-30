// Paper-only practice engine that runs on the Mac process, not in the browser tab.
// Lag catch-up, reachable chart divergence, and late-gap. No real orders.
import fs from "fs";
import path from "path";
import { getAggrLiteSnapshot, getBars1s, getProxyPx } from "./aggr-feeds.mjs";
import {
  lagCatchEntry, lagCatchExit, lateGapPracticeEntry, chartDivEntry,
  practiceFeeCents, LAG_CATCH, CHART_DIV, practiceEntriesEnabled,
} from "./pro-chart-reader.mjs";

const START_BANK = 20;
const MAX_FRAC = 0.25;
const MAX_RISK = 5;
const HOLD_MAX = 2;
const MAX_CONTRACTS = 200;
const STOP_AFTER = 5;
const RULES_VER = "lag-late-v4";
const SERIES = "KXBTC15M";
const TAPE_CAP = 30;
const MID_KEEP = 30;

let opts = { paper: true, dir: ".", apiBase: "https://api.elections.kalshi.com/trade-api/v2" };
let stateFile = null;
let timer = null;
let started = false;
let state = null;
let market = null;
let marketAt = 0;
let book = null;
let lastTickErr = null;
let lastStatus = "watching lag catch-up, chart divergence, and late gap";
const midHist = [];

function expandBar(a) {
  if (!a) return null;
  if (!Array.isArray(a)) return a;
  return { t: a[0], o: a[1], h: a[2], l: a[3], c: a[4], v: a[5], vBuy: a[6], vSell: a[7], liqUsd: a[8], liqBuy: a[9], liqSell: a[10], carry: a[11] ? 1 : 0, last: a[12] != null ? a[12] : a[4] };
}
function barsFromSnap(snap) {
  const raw = (typeof getBars1s === "function" && getBars1s()) || (snap && snap.bars) || [];
  return raw.map(expandBar).filter(Boolean);
}
function feeDollars(count, px) {
  return (practiceFeeCents(px) * count) / 100;
}
function chicagoDayKey(t) {
  return new Date(t).toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
}
function typeLabel(k) {
  return k === "lateGap" ? "late gap" : k === "chartDiv" ? "chart divergence" : k === "lagCatch" ? "lag catch-up" : k || "";
}
function emptyState() {
  return { bank: START_BANK, open: null, trades: [], win: {}, lastExit: 0, lastLagExit: 0, lastDivExit: 0, streak: 0, stopped: null, started: Date.now(), rulesVer: RULES_VER };
}
function loadState() {
  try {
    if (stateFile && fs.existsSync(stateFile)) {
      const s = JSON.parse(fs.readFileSync(stateFile, "utf8"));
      if (s && typeof s.bank === "number") return s;
    }
  } catch {}
  return emptyState();
}
function saveState() {
  if (!stateFile) return;
  try {
    fs.mkdirSync(path.dirname(stateFile), { recursive: true });
    const tmp = stateFile + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(state));
    fs.renameSync(tmp, stateFile);
  } catch (e) { lastTickErr = "save: " + (e && e.message || e); }
}

async function fetchT(url, ms = 4000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try { return await fetch(url, { headers: { Accept: "application/json" }, signal: ac.signal }); }
  finally { clearTimeout(t); }
}
async function openMarket() {
  const r = await fetchT(`${opts.apiBase}/markets?series_ticker=${SERIES}&status=open&limit=10`);
  if (!r.ok) throw new Error("markets " + r.status);
  const j = await r.json();
  const ms = (j.markets || []).sort((a, b) => new Date(a.close_time) - new Date(b.close_time));
  return ms[0] || null;
}
function cents(n, dollars) {
  if (dollars != null && isFinite(+dollars)) return Math.round(Number(dollars) * 100);
  if (n == null || !isFinite(+n)) return null;
  const x = +n;
  return x <= 1 ? Math.round(x * 100) : Math.round(x);
}
async function liveQuote(ticker) {
  const r = await fetchT(`${opts.apiBase}/markets/${ticker}/orderbook?depth=5`);
  if (!r.ok) return null;
  const j = await r.json();
  const fp = j.orderbook_fp, ob = j.orderbook;
  const best = (rows, dollars) => {
    if (!Array.isArray(rows) || !rows.length) return null;
    let m = null;
    for (const x of rows) {
      const c = dollars ? Math.round(Number(x[0]) * 100) : Number(x[0]);
      if (Number(x[1]) > 0 && (m == null || c > m)) m = c;
    }
    return m;
  };
  let yb = null, nb = null;
  if (fp) { yb = best(fp.yes_dollars || fp.yes, !!fp.yes_dollars); nb = best(fp.no_dollars || fp.no, !!fp.no_dollars); }
  if (yb == null && nb == null && ob) { yb = best(ob.yes_dollars || ob.yes, !!ob.yes_dollars); nb = best(ob.no_dollars || ob.no, !!ob.no_dollars); }
  if (yb == null && nb == null) return null;
  return { yesBid: yb, noBid: nb, yesAsk: nb != null ? 100 - nb : null, noAsk: yb != null ? 100 - yb : null };
}
function midAgo(now, sec) {
  const want = now - (sec || 3) * 1000;
  let best = null, bestD = 1e15;
  for (const r of midHist) { const d = Math.abs(r.t - want); if (d < bestD) { bestD = d; best = r; } }
  return best && bestD <= 1500 ? best.mid : null;
}

function sizeCount(ask) {
  if (!(ask > 0) || !(state.bank > 0)) return 0;
  let count = Math.min(MAX_CONTRACTS, Math.floor(state.bank * MAX_FRAC / (ask / 100)));
  count = Math.min(count, Math.floor(MAX_RISK * 100 / ask));
  count = Math.min(count, Math.floor(HOLD_MAX * 100 / ask));
  while (count > 0 && count * ask / 100 + feeDollars(count, ask) > state.bank) count--;
  return count;
}
function openPos({ setup, side, ask, now, ticker, strike, close, why, entryPx, extra }) {
  const count = sizeCount(ask);
  if (count < 1) return false;
  const cost = count * ask / 100 + feeDollars(count, ask);
  state.bank = +(state.bank - cost).toFixed(4);
  const win = state.win[ticker] || (state.win[ticker] = { buys: 0 });
  win.buys++;
  if (setup === "lateGap") win.lateGap = true;
  state.open = {
    ticker, side, count, entry: ask, cost, t: now, setup, close, strike, peak: ask,
    entryPx, why, origCount: count, origCost: cost, ...(extra || {}),
  };
  lastStatus = `${typeLabel(setup)} ${side.toUpperCase()} @ ${ask}¢ · ${why}`;
  saveState();
  return true;
}
function closePos({ now, exitPx, ev, why }) {
  const P = state.open;
  if (!P) return;
  const px = exitPx == null ? P.entry : exitPx;
  const proceeds = P.count * px / 100 - (px > 0 && px < 100 ? feeDollars(P.count, px) : 0);
  state.bank = +(state.bank + proceeds).toFixed(4);
  const pnl = +(proceeds - P.cost).toFixed(2);
  const rec = { t: now, ticker: P.ticker, setup: P.setup, side: P.side, count: P.origCount || P.count, entry: P.entry, exit: px, peak: P.peak, pnl, how: why, ev, hold: (now - P.t) / 1000 };
  state.trades.unshift(rec);
  if (state.trades.length > 300) state.trades.length = 300;
  if (pnl > 0) state.streak = 0;
  else {
    state.streak = (state.streak || 0) + 1;
    if (state.streak >= STOP_AFTER) state.stopped = STOP_AFTER + " losses in a row";
  }
  state.lastExit = now;
  if (P.setup === "chartDiv") state.lastDivExit = now;
  else if (P.setup === "lagCatch") state.lastLagExit = now;
  state.open = null;
  lastStatus = `${ev} ${typeLabel(rec.setup)} ${rec.side} ${rec.entry}¢→${rec.exit}¢  ${pnl >= 0 ? "+" : ""}$${pnl.toFixed(2)}`;
  saveState();
}

function paperScore(kalshi) {
  const T = (state.trades || []).filter((t) => t.setup === "lagCatch" || t.setup === "lateGap" || t.setup === "chartDiv");
  const day = chicagoDayKey(Date.now());
  const today = T.filter((t) => chicagoDayKey(t.t) === day);
  const w = today.filter((t) => t.pnl > 0).length, l = today.length - w, net = today.reduce((a, t) => a + (+t.pnl || 0), 0);
  const O = state.open;
  const bid = O && kalshi && kalshi.tk === O.ticker ? (O.side === "up" || O.side === "yes" ? kalshi.yb : kalshi.nb) : null;
  const openView = O ? { ...O, side: O.side === "yes" || O.side === "up" ? "yes" : "no" } : null;
  return {
    w, l, n: today.length, net, wr: today.length ? Math.round(100 * w / today.length) : null,
    last: T[0] || null, open: openView, bid, bank: state.bank, stopped: state.stopped, recent: T.slice(0, 30),
  };
}

function kalshiView(now) {
  if (!market) return null;
  const close = market.close_time ? Date.parse(market.close_time) : 0;
  return {
    tk: market.ticker,
    ticker: market.ticker,
    strike: +(market.floor_strike || market.strike || 0) || null,
    close,
    left: close ? (close - now) / 1000 : null,
    ya: book && book.yesAsk, yb: book && book.yesBid, na: book && book.noAsk, nb: book && book.noBid,
  };
}

export function getPracticeState() { return state || loadState(); }

export function getUiSnapshot() {
  const now = Date.now();
  const snap = (typeof getAggrLiteSnapshot === "function" && getAggrLiteSnapshot()) || { ok: true, t: now };
  if (snap.tape && snap.tape.length > TAPE_CAP) snap.tape = snap.tape.slice(0, TAPE_CAP);
  if (snap.liqs && snap.liqs.length > TAPE_CAP) snap.liqs = snap.liqs.slice(0, TAPE_CAP);
  const proxy = (typeof getProxyPx === "function" && getProxyPx(now)) || (snap.bar && snap.bar.c) || null;
  const k = kalshiView(now);
  const gap = (proxy > 0 && k && k.strike > 0) ? proxy - k.strike : null;
  if (!state) state = loadState();
  return {
    ...snap,
    t: now,
    proxy,
    price: (snap.bar && (snap.bar.last || snap.bar.c)) || proxy,
    gap,
    kalshi: k,
    paper: {
      rulesVer: RULES_VER,
      serverDriven: true,
      entriesEnabled: practiceEntriesEnabled(),
      status: lastStatus,
      err: lastTickErr,
      score: paperScore(k),
    },
  };
}

export function practiceReset() {
  state = emptyState();
  lastStatus = "practice bank reset";
  saveState();
  return { ok: true, bank: state.bank };
}
export function practiceUnstop() {
  if (!state) state = loadState();
  state.stopped = null;
  state.streak = 0;
  saveState();
  return { ok: true };
}
export function practiceSeed(incoming) {
  if (!incoming || typeof incoming !== "object") return { ok: false, why: "bad state" };
  if (!state) state = loadState();
  if ((state.trades && state.trades.length) || state.open) return { ok: false, why: "server already has practice trades" };
  if (typeof incoming.bank !== "number") return { ok: false, why: "no bank" };
  const trades = Array.isArray(incoming.trades) ? incoming.trades.slice(0, 300) : [];
  state = {
    ...emptyState(),
    bank: incoming.bank,
    trades,
    streak: incoming.streak || 0,
    stopped: incoming.stopped || null,
    started: incoming.started || Date.now(),
    lastExit: incoming.lastExit || 0,
    lastLagExit: incoming.lastLagExit || 0,
    lastDivExit: incoming.lastDivExit || 0,
    win: incoming.win && typeof incoming.win === "object" ? incoming.win : {},
    rulesVer: RULES_VER,
  };
  // If the browser was mid-trade, do not import the open leg (server will decide fresh).
  state.open = null;
  lastStatus = "seeded practice bank from this Mac's earlier browser session";
  saveState();
  return { ok: true, bank: state.bank, trades: state.trades.length };
}

export async function practiceTick() {
  if (!opts.paper) return;
  if (!state) state = loadState();
  const now = Date.now();
  try {
    if (!market || now - marketAt > 8000 || (market.close_time && Date.parse(market.close_time) <= now + 500)) {
      market = await openMarket() || market;
      marketAt = now;
    }
    if (market && market.ticker) {
      const q = await liveQuote(market.ticker);
      if (q) book = q;
    }
  } catch (e) {
    lastTickErr = "kalshi: " + (e && e.message || e);
  }

  const k = kalshiView(now);
  if (k && k.ya != null && k.yb != null) {
    midHist.push({ t: now, mid: (k.ya + k.yb) / 2 });
    while (midHist.length > 200) midHist.shift();
    const cut = now - MID_KEEP * 1000;
    while (midHist.length && midHist[0].t < cut) midHist.shift();
  }

  const snap = (typeof getAggrLiteSnapshot === "function" && getAggrLiteSnapshot()) || {};
  const bars = barsFromSnap(snap);
  const lastPx = (snap.bar && (snap.bar.last || snap.bar.c)) || (bars.length ? bars[bars.length - 1].c : null);
  const proxy = (typeof getProxyPx === "function" && getProxyPx(now)) || lastPx;
  const strike = k && k.strike;
  const left = k && k.left;
  const ticker = k && k.tk;
  const closeTs = k && k.close;
  const askUp = k && k.ya, askDown = k && k.na, bidUp = k && k.yb, bidDown = k && k.nb;

  if (state.open) {
    const P = state.open;
    if (P.peak == null || ((P.side === "up" || P.side === "yes") ? (bidUp > P.peak) : (bidDown > P.peak))) {
      const bid = (P.side === "up" || P.side === "yes") ? bidUp : bidDown;
      if (bid != null) P.peak = bid;
    }
    if (ticker && P.ticker && ticker !== P.ticker) {
      closePos({ now, exitPx: lastPx != null && P.strike ? (((P.side === "up" || P.side === "yes") ? lastPx > P.strike : lastPx < P.strike) ? 100 : 0) : ((P.side === "up" || P.side === "yes") ? bidUp : bidDown), ev: "WINDOW", why: "window ended" });
      return;
    }
    if (closeTs && now >= closeTs) {
      const won = lastPx != null && P.strike > 0 ? (((P.side === "up" || P.side === "yes") ? lastPx > P.strike : lastPx < P.strike)) : null;
      const exitPx = won == null ? ((P.side === "up" || P.side === "yes") ? bidUp : bidDown) : (won ? 100 : 0);
      closePos({ now, exitPx, ev: won == null ? "WINDOW" : (won ? "SETTLE_WIN" : "SETTLE_LOSS"), why: "window close" });
      return;
    }
    if (P.setup === "lateGap") {
      lastStatus = `holding late gap ${P.side} @ ${P.entry}¢ to settlement`;
      return;
    }
    const bid = (P.side === "up" || P.side === "yes") ? bidUp : bidDown;
    const pos = { ...P, side: (P.side === "yes" || P.side === "up") ? "up" : "down" };
    const x = lagCatchExit({ pos, bid, now, left, barsAgg1s: bars, entryPx: P.entryPx });
    if (x && x.exit) {
      if (bid == null) return;
      closePos({ now, exitPx: bid, ev: x.ev, why: x.why });
    } else {
      lastStatus = `holding ${typeLabel(P.setup)} ${pos.side} @ ${P.entry}¢` + (bid != null ? ` · now ${bid}¢` : "") + ` · held ${((now - P.t) / 1000).toFixed(0)}s`;
    }
    return;
  }

  if (state.stopped) { lastStatus = "stopped: " + state.stopped; return; }
  if (!k || !ticker || book == null) { lastStatus = lastTickErr ? ("Kalshi: " + lastTickErr) : "waiting for Kalshi quotes"; return; }

  const gap = (proxy > 0 && strike > 0) ? proxy - strike : null;
  if (left != null && left <= 180 && gap != null) {
    const sideWant = gap > 0 ? "up" : "down";
    const ask = sideWant === "up" ? askUp : askDown;
    const already = !!(state.win[ticker] && (state.win[ticker].lateGap || state.win[ticker].buys >= 1));
    const r = lateGapPracticeEntry({ paper: true, left, gap, ask, quotesOk: ask != null, alreadyEntered: already, entriesEnabled: true });
    if (r && r.ok) {
      if (!practiceEntriesEnabled()) { lastStatus = "WATCH " + r.why; lastTickErr = null; return; }
      openPos({ setup: "lateGap", side: r.side, ask: r.ask, now, ticker, strike, close: closeTs, why: r.why, entryPx: lastPx });
      return;
    }
  }

  const lagCd = state.lastLagExit ? Math.max(0, (LAG_CATCH.cooldownSec || 10) - (now - state.lastLagExit) / 1000) : 0;
  const lag = lagCatchEntry({
    paper: true, open: false, cooldownLeft: lagCd, barsAgg1s: bars, entriesEnabled: true,
    askUp, askDown, midNow: (askUp != null && (k.yb != null) && k.ya != null && k.yb != null) ? (k.ya + k.yb) / 2 : null,
    midPrev: midAgo(now, LAG_CATCH.winSec || 3), left, quotesOk: askUp != null || askDown != null,
  });
  if (lag && lag.ok) {
    if (!practiceEntriesEnabled()) { lastStatus = "WATCH " + lag.why; lastTickErr = null; return; }
    openPos({ setup: "lagCatch", side: lag.side, ask: lag.ask, now, ticker, strike, close: closeTs, why: lag.why, entryPx: lag.entryPx, extra: { move: lag.move } });
    return;
  }

  const divCd = state.lastDivExit ? Math.max(0, (CHART_DIV.cooldownSec || 15) - (now - state.lastDivExit) / 1000) : 0;
  const div = chartDivEntry({
    paper: true, open: false, cooldownLeft: divCd, barsAgg1s: bars, entriesEnabled: true,
    askUp, askDown, left, px: proxy || lastPx, strike,
  });
  if (div && div.ok) {
    if (!practiceEntriesEnabled()) { lastStatus = "WATCH " + div.why; lastTickErr = null; return; }
    openPos({ setup: "chartDiv", side: div.side, ask: div.ask, now, ticker, strike, close: closeTs, why: div.why, entryPx: div.entryPx, extra: { needed: div.needed, reach: div.reach, move: div.move } });
    return;
  }
  lastStatus = (div && div.why) || (lag && lag.why) || "watching lag catch-up, chart divergence, and late gap";
  lastTickErr = null;
}

export function startPracticeEngine(cfg = {}) {
  if (started) return;
  opts = {
    paper: cfg.paper !== false,
    dir: cfg.dir || ".",
    apiBase: cfg.apiBase || opts.apiBase,
    intervalMs: cfg.intervalMs || 1000,
  };
  if (!opts.paper) return;
  stateFile = path.join(opts.dir, "data", "practice-state.json");
  state = loadState();
  started = true;
  const loop = async () => {
    if (!started) return;
    try { await practiceTick(); }
    catch (e) { lastTickErr = String(e && e.message || e); }
  };
  loop();
  timer = setInterval(loop, opts.intervalMs);
}

export function stopPracticeEngine() {
  started = false;
  if (timer) { clearInterval(timer); timer = null; }
}

// Test helpers (no network)
export function _setTestDeps({ state: s, market: m, book: b, fetchImpl } = {}) {
  if (s) state = s;
  if (m !== undefined) market = m;
  if (b !== undefined) book = b;
  if (fetchImpl) {
    // not replacing global fetch here; tests can pass market+book
  }
}
export function _testState() { return state; }
