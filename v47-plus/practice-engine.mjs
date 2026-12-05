// Practice engine that runs on the Mac process, not in the browser tab.
// Lag/div/late and the old fav75, move20, and turn50 rules stay watch-only.
// "turn" and "run70" may place paper bets, and real Kalshi orders when the bot is in live mode.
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
const RULES_VER = "turn-run70-live-v1";
const SERIES = "KXBTC15M";
const TAPE_CAP = 30;
const MID_KEEP = 30;

let opts = { paper: true, dir: ".", apiBase: "https://api.elections.kalshi.com/trade-api/v2" };
let stateFile = null;
let timer = null;
let recTimer = null;
let started = false;
let state = null;
let market = null;
let marketAt = 0;
let book = null;
let lastTickErr = null;
let lastStatus = "watching turn and run70 (other signals stay watch-only)";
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
  return k === "lateGap" ? "late gap" : k === "chartDiv" ? "chart divergence" : k === "lagCatch" ? "lag catch-up" : k === "turn50" || k === "turn80" ? "turn50" : k === "move20" || k === "early15" ? "move20" : k === "fav75" ? "fav75" : k === "turn" ? "turn" : k === "run70" ? "run70" : k || "";
}
const LIVE_SETUPS = new Set(["turn", "run70"]);
function liveOn() { return !!(opts.live && opts.liveApi); }
function liveKilled() { return !!(opts.liveApi && typeof opts.liveApi.killed === "function" && opts.liveApi.killed()); }
function isLiveSetup(setup) { return liveOn() && LIVE_SETUPS.has(setup); }
function liveAskCap(setup) {
  if (setup === "turn") return { min: TURN.minAsk, max: TURN.maxAsk };
  if (setup === "run70") return { min: 1, max: RUN70.maxAsk };
  return null;
}

// When Kalshi favors one side and the 1s aggregated (16-venue VWAP) chart turns the other way,
// wait until price is $50 past the swing extreme (high before a down turn, low before an up turn)
// and still moving that way, then buy the chart side with a $5 stake. Paper only.
const TURN50 = { pastUsd: 50, stakeDollars: 5, turnConfirmUsd: 15, stillSec: 5, minAsk: 5, maxAsk: 95, takeProfitMult: 1.75, takeProfitCap: 99 };
let turn50Swing = null; // { ticker, fav, extreme, locked, chartSide }

function kalshiFavoredSide(k) {
  if (!k || k.ya == null || k.yb == null) return null;
  const mid = (k.ya + k.yb) / 2;
  if (mid > 50) return "up";
  if (mid < 50) return "down";
  return null;
}
function stillMoving(bars, side, sec) {
  const n = sec > 0 ? sec : 5;
  if (!bars || bars.length < n + 1) return false;
  const cur = bars[bars.length - 1] && bars[bars.length - 1].c;
  const prev = bars[bars.length - 1 - n] && bars[bars.length - 1 - n].c;
  if (!(cur > 0) || !(prev > 0)) return false;
  return side === "down" ? cur < prev : cur > prev;
}
function barPx(b) {
  if (!b) return null;
  const c = b.last != null ? +b.last : +b.c;
  return c > 0 ? c : null;
}
function updateTurn80Swing(ticker, fav, bars) {
  const last = bars && bars.length ? bars[bars.length - 1] : null;
  const px = barPx(last);
  if (!ticker || !fav || !(px > 0)) return null;
  if (!turn50Swing || turn50Swing.ticker !== ticker || turn50Swing.fav !== fav) {
    turn50Swing = { ticker, fav, extreme: fav === "up" ? (last.h || px) : (last.l || px), locked: false, chartSide: null };
  }
  const s = turn50Swing;
  const hi = (last.h > 0 ? last.h : px);
  const lo = (last.l > 0 ? last.l : px);
  // If a locked swing is invalidated by a new extreme in Kalshi's favored direction, unlock and keep tracking.
  if (s.locked) {
    if (s.fav === "up" && hi > s.extreme) { s.locked = false; s.chartSide = null; s.extreme = hi; }
    else if (s.fav === "down" && lo < s.extreme) { s.locked = false; s.chartSide = null; s.extreme = lo; }
  }
  if (!s.locked) {
    if (s.fav === "up") {
      if (hi > s.extreme) s.extreme = hi;
      if (px <= s.extreme - TURN50.turnConfirmUsd) { s.locked = true; s.chartSide = "down"; }
    } else {
      if (lo < s.extreme || s.extreme == null) s.extreme = lo;
      if (px >= s.extreme + TURN50.turnConfirmUsd) { s.locked = true; s.chartSide = "up"; }
    }
  }
  const past = s.locked ? (s.chartSide === "down" ? s.extreme - px : px - s.extreme) : 0;
  return { ...s, px, past };
}
function turn50Entry({ paper, open, bars, k, ticker, already }) {
  const no = (why) => ({ ok: false, why, side: null, ask: null, past: null, extreme: null, mode: "turn50" });
  if (paper !== true) return no("paper only");
  if (open) return no("already holding");
  const fav = kalshiFavoredSide(k);
  if (!fav) return no("Kalshi has no favored side");
  const st = updateTurn80Swing(ticker, fav, bars);
  if (!st || !st.locked) return no(st && st.extreme != null ? ("waiting for a turn against Kalshi " + fav) : "waiting for a turn against Kalshi");
  const side = st.chartSide;
  if (already && already[side]) return no("already took turn50 " + side + " this window");
  if (!(st.past >= TURN50.pastUsd)) return no("turn50: " + side + " only $" + st.past.toFixed(0) + " past the " + (side === "down" ? "high" : "low") + " (need $50)");
  if (!stillMoving(bars, side, TURN50.stillSec)) return no("turn50: $" + st.past.toFixed(0) + " past the extreme but not still moving " + side);
  const ask = side === "up" ? k.ya : k.na;
  if (ask == null || !isFinite(+ask)) return no("Kalshi ask missing");
  if (ask < TURN50.minAsk || ask > TURN50.maxAsk) return no("ask " + ask + "c is outside " + TURN50.minAsk + "–" + TURN50.maxAsk + "c");
  return {
    ok: true, side, ask, past: st.past, extreme: st.extreme, fav, feeC: practiceFeeCents(ask),
    entryPx: st.px, stakeDollars: TURN50.stakeDollars, mode: "turn50",
    why: "turn50: Kalshi favored " + fav + ", chart turned " + side + ", $" + st.past.toFixed(0) + " past the " + (side === "down" ? "high" : "low") + " $" + st.extreme.toFixed(0) + " — $5 stake",
  };
}
const MOVE20 = { moveUsd: 20, seconds: 10, stakeDollars: 5, maxAsk: 70, minAsk: 5, takeProfitMult: 1.75, takeProfitCap: 99, maxFlips: 2 };

// Most recent 10s span (and any 10s span in the last few bars) with a net $20+ move.
function move20Move(bars) {
  const n = MOVE20.seconds;
  if (!bars || bars.length < n + 1) return null;
  const slice = bars.slice(-(n + 6));
  const closes = [];
  for (const b of slice) {
    const c = b && (b.last != null ? +b.last : +b.c);
    if (!(c > 0)) return null;
    closes.push(c);
  }
  if (closes.length < n + 1) return null;
  let best = null;
  for (let i = n; i < closes.length; i++) {
    const net = closes[i] - closes[i - n];
    if (Math.abs(net) >= MOVE20.moveUsd) best = { side: net > 0 ? "up" : "down", net };
  }
  return best;
}
function move20Entry({ paper, open, bars, k }) {
  const no = (why) => ({ ok: false, why, side: null, ask: null, net: null, mode: "move20" });
  if (paper !== true) return no("paper only");
  if (open) return no("already holding");
  const mv = move20Move(bars);
  if (!mv) return no("no $20 move in 10s");
  const ask = mv.side === "up" ? k.ya : k.na;
  if (ask == null || !isFinite(+ask)) return no("Kalshi ask missing");
  if (ask < MOVE20.minAsk || ask > MOVE20.maxAsk) return no("ask " + ask + "c is outside " + MOVE20.minAsk + "–" + MOVE20.maxAsk + "c");
  return {
    ok: true, side: mv.side, ask, net: mv.net, feeC: practiceFeeCents(ask),
    entryPx: bars.length ? (bars[bars.length - 1].c || bars[bars.length - 1].last) : null,
    stakeDollars: MOVE20.stakeDollars, mode: "move20",
    why: "move20: chart " + (mv.net >= 0 ? "+" : "−") + "$" + Math.abs(mv.net).toFixed(0) + " " + mv.side + " in 10s — $5 stake",
  };
}

const FAV75 = { maxLeft: 60, minAsk: 75, maxAsk: 98, stakeDollars: 5, reentrySec: 15, takeProfitMult: 1.75, takeProfitCap: 99, stopMult: 0.65 };

function takeProfitTarget(entry, cfg) {
  const cap = cfg && cfg.takeProfitCap != null ? cfg.takeProfitCap : 99;
  const m = cfg && cfg.takeProfitMult != null ? cfg.takeProfitMult : 1.75;
  return Math.min(cap, entry * m);
}
function hitsTakeProfit(entry, bid, cfg) {
  if (bid == null || entry == null || !isFinite(+bid) || !isFinite(+entry)) return false;
  return (bid - practiceFeeCents(bid)) >= takeProfitTarget(entry, cfg);
}
function fav75Pick(k) {
  if (!k) return null;
  const cands = [];
  if (k.ya != null && k.ya >= FAV75.minAsk && k.ya <= FAV75.maxAsk) cands.push({ side: "up", ask: k.ya });
  if (k.na != null && k.na >= FAV75.minAsk && k.na <= FAV75.maxAsk) cands.push({ side: "down", ask: k.na });
  if (!cands.length) return null;
  cands.sort((a, b) => b.ask - a.ask);
  return cands[0];
}

// Paper "turn": buy the underdog (ask 20–45¢) only on a sustained 1s-chart turnaround
// toward that side — $30 past the swing extreme in the new direction, with 10s and 30s
// aggregated volume delta (buy USD − sell USD) agreeing with the side. $5 stake.
const TURN = {
  pastUsd: 30,
  holdSec: 10,
  retraceFrac: 0.5,
  slopeSec: [30, 60],
  volSec: [10, 30],
  minAsk: 20,
  maxAsk: 45,
  stakeDollars: 5,
  takeProfitMult: 1.75,
  takeProfitCap: 99,
};
let turnSwing = null; // { ticker, up: { extreme, locked, peak, heldSince }, down: {...} }

function emptySwingSide() {
  return { extreme: null, locked: false, peak: 0, heldSince: 0 };
}
function windowSlope(bars, sec) {
  if (!bars || bars.length < sec + 1) return null;
  const last = bars[bars.length - 1];
  const cur = barPx(last);
  let prev = null;
  const lastT = last && last.t != null ? +last.t : null;
  if (lastT > 0) {
    // bars are 1s; t may be unix seconds or ms
    const span = lastT > 1e12 ? sec * 1000 : sec;
    for (let i = bars.length - 2; i >= 0; i--) {
      const ti = bars[i] && bars[i].t != null ? +bars[i].t : null;
      if (ti > 0 && lastT - ti >= span) { prev = barPx(bars[i]); break; }
    }
  }
  if (prev == null) prev = barPx(bars[bars.length - 1 - sec]);
  if (!(cur > 0) || !(prev > 0)) return null;
  return cur - prev;
}
function slopesAgree(bars, side) {
  const s30 = windowSlope(bars, TURN.slopeSec[0]);
  const s60 = windowSlope(bars, TURN.slopeSec[1]);
  if (s30 == null || s60 == null) return { ok: false, s30, s60, why: "need 60s of 1s bars for slopes" };
  const ok = side === "up" ? (s30 > 0 && s60 > 0) : (s30 < 0 && s60 < 0);
  return { ok, s30, s60, why: ok ? null : ("30s/60s slopes do not agree with " + side + " (" + s30.toFixed(0) + "/" + s60.toFixed(0) + ")") };
}
function windowVolDelta(bars, sec) {
  if (!bars || !bars.length || !(sec > 0)) return null;
  const last = bars[bars.length - 1];
  const lastT = last && last.t != null ? +last.t : null;
  const span = lastT > 0 ? (lastT > 1e12 ? sec * 1000 : sec) : null;
  let sum = 0, n = 0, oldestT = null;
  for (let i = bars.length - 1; i >= 0; i--) {
    const b = bars[i];
    if (!b) continue;
    if (span != null && b.t != null && lastT - +b.t > span) break;
    if (span == null && n >= sec) break;
    sum += (+b.vBuy || 0) - (+b.vSell || 0);
    n++;
    if (b.t != null) oldestT = +b.t;
  }
  if (n < 1) return null;
  if (span == null) { if (n < sec) return null; }
  else if (oldestT == null || lastT - oldestT < span * 0.9) return null;
  return sum;
}
function volDeltaAgrees(bars, side) {
  const d10 = windowVolDelta(bars, TURN.volSec[0]);
  const d30 = windowVolDelta(bars, TURN.volSec[1]);
  if (d10 == null || d30 == null) return { ok: false, d10, d30, why: "need 30s of 1s volume for buy/sell delta" };
  const ok = side === "up" ? (d10 > 0 && d30 > 0) : (d10 < 0 && d30 < 0);
  const fmt = (v) => (v >= 0 ? "+" : "−") + "$" + Math.abs(v).toFixed(0);
  return { ok, d10, d30, why: ok ? null : ("10s/30s volume delta does not agree with " + side + " (" + fmt(d10) + "/" + fmt(d30) + ")") };
}
function stepSwingSide(st, side, px, hi, lo, now) {
  if (side === "up") {
    if (st.locked) {
      if (lo < st.extreme) {
        st.extreme = lo; st.locked = false; st.peak = 0; st.heldSince = 0;
      } else {
        const past = px - st.extreme;
        const peakPast = Math.max(st.peak || 0, hi - st.extreme, past);
        if (past < TURN.pastUsd) {
          st.locked = false; st.peak = 0; st.heldSince = 0;
        } else if (st.peak > 0 && past < st.peak * TURN.retraceFrac) {
          st.peak = past; st.heldSince = now;
        } else {
          st.peak = peakPast;
          if (!st.heldSince) st.heldSince = now;
        }
      }
    } else {
      if (st.extreme == null || lo < st.extreme) st.extreme = lo;
      const past = px - st.extreme;
      if (st.extreme != null && past >= TURN.pastUsd) {
        st.locked = true;
        st.peak = Math.max(past, hi - st.extreme);
        st.heldSince = now;
      }
    }
  } else {
    if (st.locked) {
      if (hi > st.extreme) {
        st.extreme = hi; st.locked = false; st.peak = 0; st.heldSince = 0;
      } else {
        const past = st.extreme - px;
        const peakPast = Math.max(st.peak || 0, st.extreme - lo, past);
        if (past < TURN.pastUsd) {
          st.locked = false; st.peak = 0; st.heldSince = 0;
        } else if (st.peak > 0 && past < st.peak * TURN.retraceFrac) {
          st.peak = past; st.heldSince = now;
        } else {
          st.peak = peakPast;
          if (!st.heldSince) st.heldSince = now;
        }
      }
    } else {
      if (st.extreme == null || hi > st.extreme) st.extreme = hi;
      const past = st.extreme != null ? st.extreme - px : 0;
      if (st.extreme != null && past >= TURN.pastUsd) {
        st.locked = true;
        st.peak = Math.max(past, st.extreme - lo);
        st.heldSince = now;
      }
    }
  }
  const past = st.locked && st.extreme != null ? (side === "up" ? px - st.extreme : st.extreme - px) : 0;
  const held = st.locked && st.heldSince ? (now - st.heldSince) / 1000 : 0;
  return { extreme: st.extreme, locked: st.locked, peak: st.peak, heldSince: st.heldSince, px, past, held };
}
function updateTurnSwing(ticker, bars, now) {
  const last = bars && bars.length ? bars[bars.length - 1] : null;
  const px = barPx(last);
  if (!ticker || !(px > 0)) return null;
  if (!turnSwing || turnSwing.ticker !== ticker) turnSwing = { ticker, up: emptySwingSide(), down: emptySwingSide() };
  const hi = (last.h > 0 ? last.h : px);
  const lo = (last.l > 0 ? last.l : px);
  return {
    ticker, px,
    up: stepSwingSide(turnSwing.up, "up", px, hi, lo, now),
    down: stepSwingSide(turnSwing.down, "down", px, hi, lo, now),
  };
}
function resetTurnHold(side) {
  if (!turnSwing) return;
  const st = side === "down" ? turnSwing.down : turnSwing.up;
  if (st) { st.heldSince = 0; }
}
function turnEntry({ paper, open, bars, k, now }) {
  const no = (why) => ({ ok: false, why, side: null, ask: null, mode: "turn" });
  if (paper !== true) return no("paper only");
  if (open) return no("already holding");
  if (!k || !bars || !bars.length) return no("waiting for chart and Kalshi");
  const st = updateTurnSwing(k.tk || k.ticker, bars, now || Date.now());
  if (!st) return no("waiting for a turnaround on the 1s chart");
  const cands = [];
  const notes = [];
  for (const side of ["up", "down"]) {
    const ask = side === "up" ? k.ya : k.na;
    if (ask == null || !isFinite(+ask) || ask < TURN.minAsk || ask > TURN.maxAsk) continue;
    const sw = st[side];
    if (!sw || !sw.locked || !(sw.past >= TURN.pastUsd)) {
      notes.push(side + " underdog " + ask + "c, waiting for a $" + TURN.pastUsd + " turn past the swing " + (side === "up" ? "low" : "high"));
      continue;
    }
    if (!(sw.held >= TURN.holdSec)) {
      notes.push(side + " $" + sw.past.toFixed(0) + " past the swing, holding " + sw.held.toFixed(0) + "s / " + TURN.holdSec + "s");
      continue;
    }
    const sl = slopesAgree(bars, side);
    if (!sl.ok) { notes.push(side + ": " + sl.why); continue; }
    const vd = volDeltaAgrees(bars, side);
    if (!vd.ok) { notes.push(side + ": " + vd.why); continue; }
    cands.push({ side, ask, past: sw.past, extreme: sw.extreme, held: sw.held, s30: sl.s30, s60: sl.s60, d10: vd.d10, d30: vd.d30, px: st.px });
  }
  if (!cands.length) return no(notes[0] || "waiting for an underdog turnaround (ask 20–45¢, $30 past the swing extreme)");
  cands.sort((a, b) => (b.past - a.past) || (a.ask - b.ask));
  const c = cands[0];
  return {
    ok: true, side: c.side, ask: c.ask, past: c.past, extreme: c.extreme, held: c.held,
    feeC: practiceFeeCents(c.ask), entryPx: c.px, stakeDollars: TURN.stakeDollars, mode: "turn",
    why: "turn: " + c.side + " underdog " + c.ask + "c, chart reversed, $" + c.past.toFixed(0) + " past the " + (c.side === "up" ? "low" : "high") + " $" + c.extreme.toFixed(0) + ", 30s/60s slopes with, 10s/30s volume delta with, held " + c.held.toFixed(0) + "s — $5 stake",
  };
}

const RUN70 = { pastUsd: 70, stakeDollars: 5, maxAsk: 95, maxLeft: 180 };
function run70Entry({ paper, openRun, bars, k, lastPx, strike, already, left }) {
  const no = (why) => ({ ok: false, why, side: null, ask: null, mode: "run70" });
  if (paper !== true) return no("paper only");
  if (openRun) return no("already holding run70");
  if (already) return no("already took run70 this window");
  if (!k || !bars || !bars.length) return no("waiting for chart and Kalshi");
  const secLeft = left != null ? +left : (k && k.left != null ? +k.left : null);
  if (!(secLeft > 0) || secLeft > RUN70.maxLeft) return no(secLeft == null || !(secLeft > 0) ? "run70: waiting for the last 3 minutes" : ("run70: " + secLeft.toFixed(0) + "s left (need ≤180s)"));
  const px = lastPx > 0 ? lastPx : barPx(bars[bars.length - 1]);
  const kStrike = strike > 0 ? strike : k.strike;
  if (!(px > 0) || !(kStrike > 0)) return no("waiting for aggr price and strike");
  const gap = px - kStrike;
  let side = null;
  if (gap >= RUN70.pastUsd) side = "up";
  else if (gap <= -RUN70.pastUsd) side = "down";
  if (!side) return no("run70: aggr is $" + gap.toFixed(0) + " from the strike (need $70)");
  const ask = side === "up" ? k.ya : k.na;
  if (ask == null || !isFinite(+ask) || !(ask > 0)) return no("run70: Kalshi ask missing");
  if (ask > RUN70.maxAsk) return no("run70: " + side + " ask " + ask + "c is above " + RUN70.maxAsk + "c");
  return {
    ok: true, side, ask, gap, entryPx: px, stakeDollars: RUN70.stakeDollars, mode: "run70",
    why: "run70: aggr $" + Math.abs(gap).toFixed(0) + " " + side + " of the strike $" + kStrike.toFixed(0) + " — $5 stake, hold to settlement",
  };
}

function sizeCountStake(ask, stake) {
  if (!(ask > 0) || !(state.bank > 0) || !(stake > 0)) return 0;
  const unit = ask / 100 + feeDollars(1, ask);
  let count = Math.min(MAX_CONTRACTS, Math.floor(stake / unit));
  while (count > 0 && count * unit > state.bank) count--;
  return count;
}
function emptyState() {
  return { bank: START_BANK, open: null, run70: null, fav75: [], lastFav75Entry: 0, trades: [], win: {}, lastExit: 0, lastLagExit: 0, lastDivExit: 0, streak: 0, stopped: null, started: Date.now(), rulesVer: RULES_VER, external: [] };
}
function loadState() {
  try {
    if (stateFile && fs.existsSync(stateFile)) {
      const s = JSON.parse(fs.readFileSync(stateFile, "utf8"));
      if (s && typeof s.bank === "number") {
        if (!Array.isArray(s.fav75)) s.fav75 = [];
        if (s.lastFav75Entry == null) s.lastFav75Entry = 0;
        if (s.run70 === undefined) s.run70 = null;
        if (!Array.isArray(s.external)) s.external = [];
        return s;
      }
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
async function openPos({ setup, side, ask, now, ticker, strike, close, why, entryPx, extra, stakeDollars }) {
  let useAsk = ask;
  let count = stakeDollars > 0 ? sizeCountStake(useAsk, stakeDollars) : sizeCount(useAsk);
  if (count < 1) return false;
  let live = null;
  if (isLiveSetup(setup)) {
    if (liveKilled()) { lastStatus = "LIVE kill switch on (STOP) — no new " + typeLabel(setup) + " order"; return false; }
    if (opts.liveApi && typeof opts.liveApi.quote === "function") {
      try {
        const q = await opts.liveApi.quote(ticker);
        const ks = (side === "up" || side === "yes") ? "yes" : "no";
        const bookAsk = q && (ks === "yes" ? q.yesAsk : q.noAsk);
        if (bookAsk > 0) useAsk = bookAsk;
      } catch (e) { lastStatus = "LIVE quote failed: " + (e && e.message || e); return false; }
    }
    const cap = liveAskCap(setup);
    if (cap && (useAsk < cap.min || useAsk > cap.max)) { lastStatus = "LIVE " + typeLabel(setup) + " ask " + useAsk + "c is outside " + cap.min + "–" + cap.max + "c"; return false; }
    count = stakeDollars > 0 ? sizeCountStake(useAsk, stakeDollars) : sizeCount(useAsk);
    if (count < 1) { lastStatus = "LIVE " + typeLabel(setup) + " signaled but $5 stake cannot fund the live ask"; return false; }
    try {
      live = await opts.liveApi.buy({ ticker, side, ask: useAsk, count, setup, why });
    } catch (e) { lastStatus = "LIVE buy failed: " + (e && e.message || e); lastTickErr = String(e && e.message || e); return false; }
    if (!live || !live.filled) { lastStatus = "LIVE " + typeLabel(setup) + " missed: " + ((live && live.why) || "no fill") + " — nothing spent"; return false; }
    count = live.filled;
    if (live.entry > 0) useAsk = live.entry;
  }
  const cost = count * useAsk / 100 + feeDollars(count, useAsk);
  state.bank = +(state.bank - cost).toFixed(4);
  const win = state.win[ticker] || (state.win[ticker] = { buys: 0 });
  win.buys++;
  if (setup === "lateGap") win.lateGap = true;
  if (setup === "run70") win.run70 = true;
  if (setup === "turn50") {
    if (side === "up") win.turn50Up = true;
    else win.turn50Down = true;
  }
  const P = {
    ticker, side, count, entry: useAsk, cost, t: now, setup, close, strike, peak: useAsk,
    entryPx, why, origCount: count, origCost: cost, live: !!live, orderId: live && live.orderId, ...(extra || {}),
  };
  if (setup === "fav75") {
    if (!Array.isArray(state.fav75)) state.fav75 = [];
    state.fav75.push(P);
    state.lastFav75Entry = now;
  } else if (setup === "run70") {
    state.run70 = P;
  } else {
    state.open = P;
  }
  lastStatus = (P.live ? "LIVE " : "") + `${typeLabel(setup)} ${side.toUpperCase()} @ ${useAsk}¢ · ${why}`;
  saveState();
  return true;
}
async function closeLeg(P, { now, exitPx, ev, why }) {
  if (!P) return;
  const settle = ev === "WINDOW" || ev === "SETTLE_WIN" || ev === "SETTLE_LOSS";
  const skipLive = ev === "MANUAL" || ev === "manual";
  if (P.live && !settle && !skipLive && opts.liveApi && typeof opts.liveApi.sell === "function") {
    let sold;
    try { sold = await opts.liveApi.sell({ ticker: P.ticker, side: P.side, count: P.count, bid: exitPx, setup: P.setup, ev }); }
    catch (e) { lastStatus = "LIVE sell failed: " + (e && e.message || e); lastTickErr = String(e && e.message || e); return; }
    if (sold && sold.settled) { /* window already ended — Kalshi settles; close the log */ }
    else if (!sold || !sold.sold) { lastStatus = "LIVE sell missed: " + ((sold && sold.why) || "no fill") + " — still holding " + typeLabel(P.setup); return; }
    else if (sold.remaining > 0) { P.count = sold.remaining; lastStatus = "LIVE partial sell, " + sold.remaining + " left on " + typeLabel(P.setup); saveState(); return; }
    else if (sold.entry > 0) exitPx = sold.entry;
  }
  const px = exitPx == null ? P.entry : exitPx;
  const proceeds = P.count * px / 100 - (px > 0 && px < 100 ? feeDollars(P.count, px) : 0);
  state.bank = +(state.bank + proceeds).toFixed(4);
  const pnl = +(proceeds - P.cost).toFixed(2);
  const rec = { t: now, ticker: P.ticker, setup: P.setup, side: P.side, count: P.origCount || P.count, entry: P.entry, exit: px, peak: P.peak, pnl, how: why, ev, hold: (now - P.t) / 1000, live: !!P.live };
  state.trades.unshift(rec);
  if (state.trades.length > 300) state.trades.length = 300;
  if (ev !== "MANUAL" && ev !== "manual") {
    if (pnl > 0) state.streak = 0;
    else {
      state.streak = (state.streak || 0) + 1;
      if (state.streak >= STOP_AFTER) state.stopped = STOP_AFTER + " losses in a row";
    }
  }
  state.lastExit = now;
  if (P.setup === "chartDiv") state.lastDivExit = now;
  else if (P.setup === "lagCatch") state.lastLagExit = now;
  if (P.setup === "turn") resetTurnHold((P.side === "up" || P.side === "yes") ? "up" : "down");
  if (state.open === P) state.open = null;
  if (state.run70 === P) state.run70 = null;
  if (Array.isArray(state.fav75)) {
    const i = state.fav75.indexOf(P);
    if (i >= 0) state.fav75.splice(i, 1);
  }
  lastStatus = (rec.live ? "LIVE " : "") + `${ev} ${typeLabel(rec.setup)} ${rec.side} ${rec.entry}¢→${rec.exit}¢  ${pnl >= 0 ? "+" : ""}$${pnl.toFixed(2)}`;
  saveState();
}
async function closePos(args) { return closeLeg(state.open, args); }

async function manageFav75Legs({ now, ticker, closeTs, lastPx, bidUp, bidDown }) {
  if (!state || !Array.isArray(state.fav75) || !state.fav75.length) return;
  for (const P of state.fav75.slice()) {
    const bid = (P.side === "up" || P.side === "yes") ? bidUp : bidDown;
    if (bid != null && (P.peak == null || bid > P.peak)) P.peak = bid;
    if (ticker && P.ticker && ticker !== P.ticker) {
      const exitPx = lastPx != null && P.strike > 0
        ? (((P.side === "up" || P.side === "yes") ? lastPx > P.strike : lastPx < P.strike) ? 100 : 0)
        : bid;
      await closeLeg(P, { now, exitPx, ev: "WINDOW", why: "window ended" });
      continue;
    }
    if (closeTs && now >= closeTs) {
      const won = lastPx != null && P.strike > 0 ? (((P.side === "up" || P.side === "yes") ? lastPx > P.strike : lastPx < P.strike)) : null;
      const exitPx = won == null ? bid : (won ? 100 : 0);
      await closeLeg(P, { now, exitPx, ev: won == null ? "WINDOW" : (won ? "SETTLE_WIN" : "SETTLE_LOSS"), why: "window close" });
      continue;
    }
    if (P.manualHold) { lastStatus = "manual — fav75 remainder not managed (no take-profit)"; continue; }
    if (hitsTakeProfit(P.entry, bid, FAV75)) {
      const feeC = practiceFeeCents(bid);
      await closeLeg(P, { now, exitPx: bid, ev: "TP", why: "fav75: +75% target, bid " + bid + "c minus " + feeC + "¢ fee (cap 99¢)" });
      continue;
    }
    if (bid != null && (bid - practiceFeeCents(bid)) <= P.entry * FAV75.stopMult) {
      const feeC = practiceFeeCents(bid);
      await closeLeg(P, { now, exitPx: bid, ev: "STOP", why: "fav75: −35% stop, bid " + bid + "c minus " + feeC + "¢ fee" });
      continue;
    }
  }
}

async function tryFav75Entry({ now, left, k, ticker, strike, closeTs, lastPx }) {
  if (!k || !ticker) return false;
  if (left == null || !isFinite(+left) || +left > FAV75.maxLeft || +left < 0) return false;
  if (state.lastFav75Entry && now - state.lastFav75Entry < FAV75.reentrySec * 1000) return false;
  const pick = fav75Pick(k);
  if (!pick) return false;
  const opened = await openPos({
    setup: "fav75", side: pick.side, ask: pick.ask, now, ticker, strike, close: closeTs,
    why: "fav75: " + pick.side + " ask " + pick.ask + "c with " + (+left).toFixed(0) + "s left — $5 stake",
    entryPx: lastPx, stakeDollars: FAV75.stakeDollars,
  });
  if (!opened) lastStatus = "fav75 signaled but bank cannot fund a $5 stake";
  return !!opened;
}

async function manageRun70({ now, ticker, closeTs, lastPx, bidUp, bidDown }) {
  const P = state && state.run70;
  if (!P) return;
  const bid = (P.side === "up" || P.side === "yes") ? bidUp : bidDown;
  if (bid != null && (P.peak == null || bid > P.peak)) P.peak = bid;
  if (ticker && P.ticker && ticker !== P.ticker) {
    const exitPx = lastPx != null && P.strike > 0
      ? (((P.side === "up" || P.side === "yes") ? lastPx > P.strike : lastPx < P.strike) ? 100 : 0)
      : bid;
    await closeLeg(P, { now, exitPx, ev: "WINDOW", why: "window ended" });
    return;
  }
  if (closeTs && now >= closeTs) {
    const won = lastPx != null && P.strike > 0 ? (((P.side === "up" || P.side === "yes") ? lastPx > P.strike : lastPx < P.strike)) : null;
    const exitPx = won == null ? bid : (won ? 100 : 0);
    await closeLeg(P, { now, exitPx, ev: won == null ? "WINDOW" : (won ? "SETTLE_WIN" : "SETTLE_LOSS"), why: "window close — run70 held to settlement" });
    return;
  }
  if (P.manualHold) { lastStatus = "manual — run70 remainder not managed (no take-profit)"; return; }
  lastStatus = "holding run70 " + ((P.side === "up" || P.side === "yes") ? "up" : "down") + " @ " + P.entry + "¢ to settlement" + (bid != null ? " · now " + bid + "c" : "") + " · held " + ((now - P.t) / 1000).toFixed(0) + "s";
}

function paperScore(kalshi) {
  const T = (state.trades || []).filter((t) => t.setup === "lagCatch" || t.setup === "lateGap" || t.setup === "chartDiv" || t.setup === "turn50" || t.setup === "turn80" || t.setup === "move20" || t.setup === "early15" || t.setup === "fav75" || t.setup === "turn" || t.setup === "run70");
  const day = chicagoDayKey(Date.now());
  const today = T.filter((t) => chicagoDayKey(t.t) === day);
  const w = today.filter((t) => t.pnl > 0).length, l = today.length - w, net = today.reduce((a, t) => a + (+t.pnl || 0), 0);
  const legs = [];
  if (state.open) legs.push(state.open);
  if (state.run70) legs.push(state.run70);
  if (Array.isArray(state.fav75)) legs.push(...state.fav75);
  const view = (O) => ({ ...O, side: O.side === "yes" || O.side === "up" ? "yes" : "no" });
  const O = legs[0] || null;
  const bid = O && kalshi && kalshi.tk === O.ticker ? (O.side === "up" || O.side === "yes" ? kalshi.yb : kalshi.nb) : null;
  return {
    w, l, n: today.length, net, wr: today.length ? Math.round(100 * w / today.length) : null,
    last: T[0] || null, open: O ? view(O) : null, opens: legs.map(view),
    external: Array.isArray(state.external) ? state.external.map((e) => ({ ...e, unmanaged: true })) : [],
    bid, bank: state.bank, stopped: state.stopped, recent: T.slice(0, 30),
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
  let snap = { ok: true, t: now };
  try { snap = (typeof getAggrLiteSnapshot === "function" && getAggrLiteSnapshot()) || snap; }
  catch (e) { lastTickErr = "snapshot: " + (e && e.message || e); }
  try {
    if (snap.tape && snap.tape.length > TAPE_CAP) snap.tape = snap.tape.slice(0, TAPE_CAP);
    if (snap.liqs && snap.liqs.length > TAPE_CAP) snap.liqs = snap.liqs.slice(0, TAPE_CAP);
  } catch {}
  try {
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
        live: liveOn(),
        killed: liveKilled(),
        entriesEnabled: practiceEntriesEnabled(),
        status: lastStatus,
        err: lastTickErr,
        score: paperScore(k),
      },
    };
  } catch (e) {
    lastTickErr = "ui: " + (e && e.message || e);
    return { ...snap, t: now, paper: { rulesVer: RULES_VER, serverDriven: true, live: liveOn(), killed: liveKilled(), status: lastStatus, err: lastTickErr } };
  }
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
  if ((state.trades && state.trades.length) || state.open || state.run70 || (state.fav75 && state.fav75.length)) return { ok: false, why: "server already has practice trades" };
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
  state.run70 = null;
  state.fav75 = [];
  state.lastFav75Entry = 0;
  lastStatus = "seeded practice bank from this Mac's earlier browser session";
  saveState();
  return { ok: true, bank: state.bank, trades: state.trades.length };
}


function ksSide(s) { return (s === "up" || s === "yes") ? "yes" : "no"; }
function liveManagedLegs() {
  const out = [];
  if (state && state.open && state.open.live && !state.open.external) out.push(state.open);
  if (state && state.run70 && state.run70.live && !state.run70.external) out.push(state.run70);
  if (state && Array.isArray(state.fav75)) {
    for (const P of state.fav75) if (P && P.live && !P.external) out.push(P);
  }
  return out;
}
function dollarsToCents(d) {
  if (d == null || d === "") return null;
  const n = Number(d);
  if (!Number.isFinite(n)) return null;
  if (n >= 0 && n <= 1) return Math.round(n * 100);
  return Math.round(n);
}
function fillTime(f) {
  if (f && f.created_time) { const n = Date.parse(f.created_time); if (n > 0) return n; }
  const ts = f && +f.ts;
  if (ts > 1e12) return ts;
  if (ts > 1e9) return ts * 1000;
  return 0;
}
function fillCount(f) { return Math.max(0, Math.round(Number((f && (f.count_fp ?? f.count)) || 0))); }
function fillCentsOf(f, side) {
  const yes = dollarsToCents(f && (f.yes_price_dollars ?? f.yes_price));
  const no = dollarsToCents(f && (f.no_price_dollars ?? f.no_price));
  if (side === "yes") return yes != null ? yes : (no != null ? 100 - no : null);
  return no != null ? no : (yes != null ? 100 - yes : null);
}
function isSellFill(f, ticker, side) {
  if (!f) return false;
  const tk = f.ticker || f.market_ticker;
  if (tk && ticker && tk !== ticker) return false;
  const want = ksSide(side);
  if (f.action === "sell" && f.side && ksSide(f.side) === want) return true;
  if (f.action === "buy" && f.side && ksSide(f.side) !== want) return true;
  if (f.book_side === "ask" && want === "yes") return true;
  if (f.book_side === "bid" && want === "no") return true;
  return false;
}
export function parseKalshiPositions(raw) {
  const rows = Array.isArray(raw) ? raw : (raw && (raw.market_positions || raw.marketPositions)) || [];
  const out = [];
  for (const row of rows) {
    if (!row || !row.ticker) continue;
    const n = Number(row.position_fp ?? row.position);
    if (!Number.isFinite(n) || n === 0) continue;
    out.push({ ticker: row.ticker, side: n > 0 ? "yes" : "no", count: Math.abs(Math.round(n)) });
  }
  return out;
}
function vwapSellCents(fills, ticker, side, afterTs, soldCount, skipOrderIds) {
  if (!(soldCount > 0) || !Array.isArray(fills)) return null;
  const skip = skipOrderIds || new Set();
  const rows = fills.filter((f) => isSellFill(f, ticker, side) && fillTime(f) >= (afterTs || 0) && fillCount(f) > 0 && !skip.has(f.order_id || f.orderId)).sort((a, b) => fillTime(b) - fillTime(a));
  let need = soldCount, num = 0, den = 0;
  for (const f of rows) {
    const c = Math.min(need, fillCount(f));
    const px = fillCentsOf(f, ksSide(side));
    if (!(px > 0) || !(c > 0)) continue;
    num += px * c; den += c; need -= c;
    if (need <= 0) break;
  }
  return den > 0 ? Math.round(num / den) : null;
}
function recordManualSlice(P, sold, exitPx, now) {
  if (!P || !(sold > 0)) return;
  const have = P.count;
  const sliceCost = +(P.cost * (sold / have)).toFixed(4);
  const px = exitPx == null ? P.entry : exitPx;
  const proceeds = sold * px / 100 - (px > 0 && px < 100 ? feeDollars(sold, px) : 0);
  state.bank = +(state.bank + proceeds).toFixed(4);
  const pnl = +(proceeds - sliceCost).toFixed(2);
  const rec = {
    t: now, ticker: P.ticker, setup: P.setup, side: P.side, count: sold, entry: P.entry, exit: px, peak: P.peak, pnl,
    how: "manual", ev: "MANUAL", hold: (now - P.t) / 1000, live: !!P.live,
  };
  state.trades.unshift(rec);
  if (state.trades.length > 300) state.trades.length = 300;
  state.lastExit = now;
  P.cost = +(P.cost - sliceCost).toFixed(4);
  P.count = have - sold;
  if (P.origCount == null) P.origCount = have;
  lastStatus = (P.live ? "LIVE " : "") + "MANUAL " + typeLabel(P.setup) + " " + P.side + " " + P.entry + "¢→" + px + "¢  " + (pnl >= 0 ? "+" : "") + "$" + pnl.toFixed(2);
  return rec;
}
function clearLeg(P) {
  if (state.open === P) state.open = null;
  if (state.run70 === P) state.run70 = null;
  if (Array.isArray(state.fav75)) {
    const i = state.fav75.indexOf(P);
    if (i >= 0) state.fav75.splice(i, 1);
  }
}

// Real mode only: every 5s, match the engine's live legs to Kalshi's actual positions.
// Paper mode is a no-op. Never places a take-profit (or any) order from this path.
export async function reconcileLivePositions(now = Date.now()) {
  if (!liveOn()) return { ok: true, skipped: "paper" };
  if (!state) state = loadState();
  if (opts.liveApi && typeof opts.liveApi.busy === "function" && opts.liveApi.busy()) return { ok: true, skipped: "busy" };
  if (typeof opts.liveApi.positions !== "function") return { ok: false, why: "no positions api" };
  let raw;
  try { raw = await opts.liveApi.positions(); }
  catch (e) {
    lastTickErr = "reconcile: " + (e && e.message || e);
    return { ok: false, why: String(e && e.message || e) };
  }
  const actual = parseKalshiPositions(raw);
  const pool = new Map();
  for (const p of actual) {
    const k = p.ticker + ":" + p.side;
    const e = pool.get(k) || { ticker: p.ticker, side: p.side, count: 0 };
    e.count += p.count;
    pool.set(k, e);
  }
  const legs = liveManagedLegs().slice().sort((a, b) => (a.t || 0) - (b.t || 0));
  const tickers = [...new Set(legs.map((P) => P.ticker).filter(Boolean))];
  let fills = [];
  if (tickers.length && typeof opts.liveApi.fills === "function") {
    const minTs = Math.min(...legs.map((P) => P.t || now));
    try { fills = (await opts.liveApi.fills({ tickers, minTs })) || []; }
    catch (e) { fills = []; }
  }
  const used = new Set();
  const closed = [], reduced = [];
  // Assign Kalshi contracts to bot legs, oldest first. Leftover count is "external".
  for (const P of legs) {
    const k = P.ticker + ":" + ksSide(P.side);
    const ev = pool.get(k);
    const have = ev ? ev.count : 0;
    const take = Math.min(P.count, have);
    if (ev) ev.count -= take;
    used.add(k);
    if (take >= P.count) continue;
    const sold = P.count - take;
    const px = vwapSellCents(fills, P.ticker, P.side, P.t || 0, sold, new Set([P.orderId, P.order_id].filter(Boolean)));
    const settled = P.close && now >= P.close;
    if (settled) {
      const exitPx = px != null ? px : (((P.side === "up" || P.side === "yes") ? 100 : 0));
      await closeLeg(P, { now, exitPx, ev: "WINDOW", why: "window ended" });
      closed.push(P.ticker);
      continue;
    }
    recordManualSlice(P, sold, px, now);
    if (P.count <= 0) {
      clearLeg(P);
      closed.push(P.ticker);
    } else {
      P.manualHold = true;
      reduced.push(P.ticker);
      lastStatus = "LIVE MANUAL reduced " + typeLabel(P.setup) + " — remaining " + P.count + " not managed (no take-profit)";
    }
  }
  const external = [];
  for (const ev of pool.values()) {
    if (ev.count > 0) external.push({ ticker: ev.ticker, side: ev.side, count: ev.count, unmanaged: true, t: now });
  }
  state.external = external;
  saveState();
  return { ok: true, closed, reduced, external };
}

export async function practiceTick() {
  if (!opts.paper && !opts.live) return;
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

  await manageFav75Legs({ now, ticker, closeTs, lastPx, bidUp, bidDown });
  await manageRun70({ now, ticker, closeTs, lastPx, bidUp, bidDown });
  if (k && ticker && book) {
    const already70 = !!(state.win[ticker] && state.win[ticker].run70);
    const r70 = run70Entry({ paper: true, openRun: !!state.run70, bars, k, lastPx, strike, already: already70, left });
    if (r70 && r70.ok) {
      const opened = await openPos({ setup: "run70", side: r70.side, ask: r70.ask, now, ticker, strike, close: closeTs, why: r70.why, entryPx: r70.entryPx, extra: { gap: r70.gap }, stakeDollars: r70.stakeDollars });
      if (!opened) lastStatus = "run70 signaled but bank cannot fund a $5 stake";
    }
  }

  if (state.open) {
    const P = state.open;
    if (P.peak == null || ((P.side === "up" || P.side === "yes") ? (bidUp > P.peak) : (bidDown > P.peak))) {
      const bid = (P.side === "up" || P.side === "yes") ? bidUp : bidDown;
      if (bid != null) P.peak = bid;
    }
    if (ticker && P.ticker && ticker !== P.ticker) {
      await closePos({ now, exitPx: lastPx != null && P.strike ? (((P.side === "up" || P.side === "yes") ? lastPx > P.strike : lastPx < P.strike) ? 100 : 0) : ((P.side === "up" || P.side === "yes") ? bidUp : bidDown), ev: "WINDOW", why: "window ended" });
      return;
    }
    if (closeTs && now >= closeTs) {
      const won = lastPx != null && P.strike > 0 ? (((P.side === "up" || P.side === "yes") ? lastPx > P.strike : lastPx < P.strike)) : null;
      const exitPx = won == null ? ((P.side === "up" || P.side === "yes") ? bidUp : bidDown) : (won ? 100 : 0);
      await closePos({ now, exitPx, ev: won == null ? "WINDOW" : (won ? "SETTLE_WIN" : "SETTLE_LOSS"), why: "window close" });
      return;
    }
    if (P.manualHold) {
      lastStatus = "manual — " + typeLabel(P.setup) + " remainder " + P.count + " not managed (no take-profit)";
      return;
    }
    if (P.setup === "lateGap") {
      lastStatus = `holding late gap ${P.side} @ ${P.entry}¢ to settlement`;
      return;
    }
    const bid = (P.side === "up" || P.side === "yes") ? bidUp : bidDown;
    const pos = { ...P, side: (P.side === "yes" || P.side === "up") ? "up" : "down" };
    if (P.setup === "move20" || P.setup === "early15") {
      if (hitsTakeProfit(P.entry, bid, MOVE20)) {
        const feeC = practiceFeeCents(bid);
        await closePos({ now, exitPx: bid, ev: "TP", why: "move20: +75% target, bid " + bid + "c minus " + feeC + "¢ fee (cap 99¢)" });
        return;
      }
      const flip = move20Move(bars);
      if (flip && flip.side !== pos.side) {
        const flips = (state.win[P.ticker] || {}).move20Flips || 0;
        if (bid != null) await closePos({ now, exitPx: bid, ev: "FLIP", why: "move20: chart flipped " + flip.side + " $" + flip.net.toFixed(0) + " in 10s" });
        else return;
        if (flips < MOVE20.maxFlips && k) {
          const ask = flip.side === "up" ? askUp : askDown;
          if (ask != null && ask >= MOVE20.minAsk && ask <= MOVE20.maxAsk) {
            const win = state.win[ticker] || (state.win[ticker] = { buys: 0 });
            win.move20Flips = flips + 1;
            const opened = await openPos({ setup: "move20", side: flip.side, ask, now, ticker, strike, close: closeTs, why: "move20: flipped to " + flip.side + " (flip " + (flips + 1) + "/" + MOVE20.maxFlips + ") — $5 stake", entryPx: lastPx, stakeDollars: MOVE20.stakeDollars });
            if (!opened) lastStatus = "move20 flipped but bank cannot fund a $5 stake";
          }
        }
        return;
      }
      lastStatus = `holding move20 ${pos.side} @ ${P.entry}¢` + (bid != null ? ` · now ${bid}¢` : "") + ` · held ${((now - P.t) / 1000).toFixed(0)}s`;
      return;
    }
    if ((P.setup === "turn" || P.setup === "turn50" || P.setup === "turn80") && hitsTakeProfit(P.entry, bid, P.setup === "turn" ? TURN : TURN50)) {
      const feeC = practiceFeeCents(bid);
      await closePos({ now, exitPx: bid, ev: "TP", why: (P.setup === "turn" ? "turn" : "turn50") + ": +75% target, bid " + bid + "c minus " + feeC + "¢ fee (cap 99¢)" });
      return;
    }
    if (P.setup === "turn") {
      lastStatus = `holding turn ${pos.side} @ ${P.entry}¢ to settlement` + (bid != null ? ` · now ${bid}¢` : "") + ` · held ${((now - P.t) / 1000).toFixed(0)}s`;
      return;
    }
    const x = lagCatchExit({ pos, bid, now, left, barsAgg1s: bars, entryPx: P.entryPx });
    if (x && x.exit) {
      if (bid == null) return;
      await closePos({ now, exitPx: bid, ev: x.ev, why: x.why });
    } else {
      lastStatus = `holding ${typeLabel(P.setup)} ${pos.side} @ ${P.entry}¢` + (bid != null ? ` · now ${bid}¢` : "") + ` · held ${((now - P.t) / 1000).toFixed(0)}s`;
    }
    return;
  }

  if (!k || !ticker || book == null) { lastStatus = lastTickErr ? ("Kalshi: " + lastTickErr) : "waiting for Kalshi quotes"; return; }

  // "turn" may place paper bets. fav75, move20, turn50, lag, div, and late stay watch-only.
  const tr = turnEntry({ paper: true, open: false, bars, k, now });
  if (tr && tr.ok) {
    const opened = await openPos({ setup: "turn", side: tr.side, ask: tr.ask, now, ticker, strike, close: closeTs, why: tr.why, entryPx: tr.entryPx, extra: { past: tr.past, extreme: tr.extreme, held: tr.held }, stakeDollars: tr.stakeDollars });
    if (opened) { lastTickErr = null; return; }
    lastStatus = "turn signaled but bank cannot fund a $5 stake";
  }

  if (state.stopped) { lastStatus = "stopped: " + state.stopped; return; }

  const gap = (proxy > 0 && strike > 0) ? proxy - strike : null;
  if (left != null && left <= 180 && gap != null) {
    const sideWant = gap > 0 ? "up" : "down";
    const ask = sideWant === "up" ? askUp : askDown;
    const already = !!(state.win[ticker] && (state.win[ticker].lateGap || state.win[ticker].buys >= 1));
    const r = lateGapPracticeEntry({ paper: true, left, gap, ask, quotesOk: ask != null, alreadyEntered: already, entriesEnabled: true });
    if (r && r.ok) {
      if (!practiceEntriesEnabled()) { lastStatus = "WATCH " + r.why; lastTickErr = null; return; }
      await openPos({ setup: "lateGap", side: r.side, ask: r.ask, now, ticker, strike, close: closeTs, why: r.why, entryPx: lastPx });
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
    await openPos({ setup: "lagCatch", side: lag.side, ask: lag.ask, now, ticker, strike, close: closeTs, why: lag.why, entryPx: lag.entryPx, extra: { move: lag.move } });
    return;
  }

  const divCd = state.lastDivExit ? Math.max(0, (CHART_DIV.cooldownSec || 15) - (now - state.lastDivExit) / 1000) : 0;
  const div = chartDivEntry({
    paper: true, open: false, cooldownLeft: divCd, barsAgg1s: bars, entriesEnabled: true,
    askUp, askDown, left, px: proxy || lastPx, strike,
  });
  if (div && div.ok) {
    if (!practiceEntriesEnabled()) { lastStatus = "WATCH " + div.why; lastTickErr = null; return; }
    await openPos({ setup: "chartDiv", side: div.side, ask: div.ask, now, ticker, strike, close: closeTs, why: div.why, entryPx: div.entryPx, extra: { needed: div.needed, reach: div.reach, move: div.move } });
    return;
  }
  if (!state.run70) lastStatus = (tr && tr.why) || (div && div.why) || (lag && lag.why) || "watching turn and run70 (other signals stay watch-only)";
  lastTickErr = null;
}

export function startPracticeEngine(cfg = {}) {
  if (started) return;
  opts = {
    paper: cfg.paper !== false,
    live: !!cfg.live,
    liveApi: cfg.liveApi || null,
    dir: cfg.dir || ".",
    apiBase: cfg.apiBase || opts.apiBase,
    intervalMs: cfg.intervalMs || 1000,
  };
  if (!opts.paper && !opts.live) return;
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
  if (recTimer) { clearInterval(recTimer); recTimer = null; }
  if (opts.live && opts.liveApi) {
    const rec = async () => {
      if (!started) return;
      try { await reconcileLivePositions(); }
      catch (e) { lastTickErr = "reconcile: " + (e && e.message || e); }
    };
    rec();
    recTimer = setInterval(rec, 5000);
  }
}

export function stopPracticeEngine() {
  started = false;
  if (timer) { clearInterval(timer); timer = null; }
  if (recTimer) { clearInterval(recTimer); recTimer = null; }
}

// Test helpers (no network)
export function _setTestDeps({ state: s, market: m, book: b, fetchImpl, live, liveApi } = {}) {
  if (s) state = s;
  if (m !== undefined) market = m;
  if (b !== undefined) book = b;
  if (live != null) opts.live = !!live;
  if (liveApi !== undefined) opts.liveApi = liveApi;
  if (fetchImpl) {
    // not replacing global fetch here; tests can pass market+book
  }
}
export function _testState() { return state; }
