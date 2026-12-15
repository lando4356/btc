// Replays the calls engine over past Polymarket BTC 15-min windows.
// Honest-replay rules:
//  - a decision at time T uses only data known at T (BTC ticks <= T, finished 1-min candles, trades before T)
//  - fills happen at what takers really paid in the NEXT 5 s bucket (taker BUY vwap to enter,
//    taker SELL vwap to exit), which also stands in for a human's tap delay
//  - Polymarket taker fee on every buy and every early sell; settlement pays $1/$0 with no fee
//  - settings are picked on the first half of the days and reported on the second half
// Usage: node engine/backtest.mjs <dataDir>
import { readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fee, fairUp, varPerSec, entrySignal, exitSignal, settleZ, fairFromZ, normCdf } from "./model.mjs";

const dir = process.argv[2] || "engine-data";
const load = (f) => JSON.parse(gunzipSync(readFileSync(`${dir}/${f}`)).toString());
const windows = load("windows.json.gz").filter((w) => !w.missing && w.beat && w.winner && w.trades?.length).sort((a, b) => a.start - b.start);
const candles = load("candles.json.gz"); // [time, low, high, open, close, vol]
const ticks = existsSync(`${dir}/ticks.json.gz`) ? load("ticks.json.gz") : [];
console.log(`windows ${windows.length}, candles ${candles.length}, 5s ticks ${ticks.length}`);

const closeAt = new Map(candles.map((c) => [c[0], c[4]]));
const tickAt = new Map(ticks);
function btcAt(T) { // last known price at or before T
  for (let s = Math.floor(T / 5) * 5, n = 0; n < 24; s -= 5, n++) { const p = tickAt.get(s); if (p) return p; }
  const m = Math.floor(T / 60) * 60 - 60;
  return closeAt.get(m) ?? closeAt.get(m - 60) ?? null;
}
const meanOver = (a, b) => { let s = 0, n = 0; for (let t = a; t < b; t += 5) { const p = btcAt(t); if (p) { s += p; n++; } } return n ? s / n : null; };
function closesBefore(T, n) {
  const out = []; const m0 = Math.floor(T / 60) * 60 - 60;
  for (let m = m0 - (n - 1) * 60; m <= m0; m += 60) { const c = closeAt.get(m); if (c) out.push(c); }
  return out;
}
const sd = (a) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
const q = (a, f) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(f * (b.length - 1))]; };

// ---- 1. which settlement rule matches the real winners, and how far is our price from Chainlink? ----
let agreeAvg = 0, agreePoint = 0, nRule = 0; const gapFinal = [], gapBeat = [];
for (const w of windows) {
  const kAvg = meanOver(w.start - 60, w.start), fAvg = meanOver(w.start + 840, w.start + 900);
  const kPt = btcAt(w.start), fPt = btcAt(w.start + 900);
  if (kAvg && fAvg && kPt && fPt) {
    nRule++;
    agreeAvg += ((fAvg >= kAvg ? "Up" : "Down") === w.winner);
    agreePoint += ((fPt >= kPt ? "Up" : "Down") === w.winner);
    gapFinal.push(w.final - fAvg); gapBeat.push(w.beat - kAvg);
  }
}
console.log(`\nRULE CHECK on ${nRule} windows: 60-s average rule matches ${(agreeAvg / nRule * 100).toFixed(1)}%, point-price rule ${(agreePoint / nRule * 100).toFixed(1)}%`);
console.log(`gap Chainlink vs our 60-s average: close median ${q(gapFinal, 0.5).toFixed(1)} sd ${sd(gapFinal).toFixed(1)}; open median ${q(gapBeat, 0.5).toFixed(1)} sd ${sd(gapBeat).toFixed(1)} ($)`);
const BASIS = sd(gapFinal.filter((g) => Math.abs(g) < 200));

// ---- 2. precompute every 5 s step ----
const steps = windows.map((w) => {
  const B = new Map(w.trades.map((r) => [r[0], r]));
  const last = { upAsk: [null, -99], downAsk: [null, -99], upBid: [null, -99], downBid: [null, -99] };
  const out = [];
  let lockedSum = 0, lockedN = 0;
  for (let k = 0; k < 900; k += 5) {
    const r = B.get(k);
    if (r) { // [k, upBuyMin, upBuyVwap, upSellMax, upSellVwap, downBuyMin, downBuyVwap, downSellMax, downSellVwap, ...]
      if (r[2] != null) last.upAsk = [r[2], k];
      if (r[4] != null) last.upBid = [r[4], k];
      if (r[6] != null) last.downAsk = [r[6], k];
      if (r[8] != null) last.downBid = [r[8], k];
    }
    const T = w.start + k + 5; // decision moment = end of this bucket
    const secsLeft = 900 - (k + 5);
    const price = btcAt(T);
    if (secsLeft < 60 && price) { // the 5 s that just ended are inside the settle window -> locked
      const p0 = btcAt(T - 5); if (p0) { lockedSum += p0; lockedN++; }
    }
    const fresh = (x) => (k - x[1] <= 15 ? x[0] : null);
    const nx = B.get(k + 5);
    const cl = closesBefore(T, 120);
    const vps = varPerSec(cl, 60);
    out.push({
      k: k + 5, secsLeft, price, vps,
      sigUsd: vps && price ? price * Math.sqrt(vps) : null,
      lockedSum: lockedSum * 1, lockedN,
      upAsk: fresh(last.upAsk), downAsk: fresh(last.downAsk), upBid: fresh(last.upBid), downBid: fresh(last.downBid),
      fill: nx ? { upBuy: nx[2], upSell: nx[4], downBuy: nx[6], downSell: nx[8] } : null,
    });
  }
  return { w, st: out };
});
const mid = windows[Math.floor(windows.length / 2)].start;
const train = steps.filter((x) => x.w.start < mid), test = steps.filter((x) => x.w.start >= mid);
console.log(`train ${train.length} windows (to ${new Date(mid * 1000).toISOString().slice(0, 16)}Z), test ${test.length}; basis used $${BASIS.toFixed(1)}`);

// fair value at a step (settlement-aware)
const fairAt = (w, s, volScale, basis) => fairFromZ(settleZ({ spot: s.price, beat: w.beat, secsLeft: s.secsLeft, sigUsd: s.sigUsd * volScale, lockedSum: s.lockedSum, lockedN: s.lockedN, basisUsd: basis }));

// ---- 3. who forecasts better: the market or the model? (Brier, lower = better) ----
console.log("\nFORECAST CHECK (Brier score, lower is better):");
for (const K of [300, 600, 780, 840, 870, 885]) {
  let bm = 0, bf = 0, bp = 0, n = 0;
  for (const { w, st } of steps) {
    const s = st.find((x) => x.k === K); if (!s || s.upAsk == null || s.upBid == null || !s.sigUsd) continue;
    const mkt = Math.min(0.99, Math.max(0.01, (s.upAsk + s.upBid) / 2));
    const f = fairAt(w, s, 1, BASIS);
    const fp = fairUp({ price: s.price, beat: w.beat, secsLeft: s.secsLeft, vps: s.vps, volScale: 1, basisUsd: BASIS });
    if (f == null || fp == null) continue;
    const y = w.winner === "Up" ? 1 : 0;
    bm += (mkt - y) ** 2; bf += (f - y) ** 2; bp += (fp - y) ** 2; n++;
  }
  console.log(`  ${(900 - K).toString().padStart(3)} s left: market ${(bm / n).toFixed(4)} | settle-aware model ${(bf / n).toFixed(4)} | old point model ${(bp / n).toFixed(4)}  (n=${n})`);
}

// calibration of the model in the last 90 s
const cal = {};
for (const { w, st } of steps) for (const s of st) {
  if (s.secsLeft > 90 || s.secsLeft < 5 || !s.sigUsd || s.upAsk == null) continue;
  const f = fairAt(w, s, 1, BASIS); if (f == null) continue;
  const b = f < 0.05 ? "0-5" : f < 0.2 ? "5-20" : f < 0.5 ? "20-50" : f < 0.8 ? "50-80" : f < 0.95 ? "80-95" : "95-100";
  (cal[b] ||= { n: 0, up: 0, mkt: 0 }); cal[b].n++; cal[b].up += w.winner === "Up"; cal[b].mkt += s.upAsk;
}
console.log("\nCALIBRATION, last 90 s (model chance -> how often Up really won | market's Up price):");
for (const b of ["0-5", "5-20", "20-50", "50-80", "80-95", "95-100"]) if (cal[b]) console.log(`  model ${b.padEnd(6)}%: Up won ${(cal[b].up / cal[b].n * 100).toFixed(1)}%  market avg ${(cal[b].mkt / cal[b].n * 100).toFixed(1)}c  (n=${cal[b].n})`);

// ---- 4. strategies ----
function stats(calls) {
  const n = calls.length; if (!n) return { n: 0 };
  const wins = calls.filter((c) => c.pnl > 0).length;
  const cents = calls.reduce((a, c) => a + c.pnl, 0) / n * 100; // net cents per share
  const ret = calls.reduce((a, c) => a + c.ret, 0); // $ profit if every call staked $1
  const days = {}; for (const c of calls) { const d = Math.floor(c.start / 86400); (days[d] ||= []).push(c.ret); }
  const dm = Object.values(days).map((a) => a.reduce((x, y) => x + y, 0));
  const se = dm.length > 2 ? sd(dm) * Math.sqrt(dm.length) : null; // sd of the total from day-to-day swings
  return { n, win: +(wins / n * 100).toFixed(1), centsPerShare: +cents.toFixed(2), profitPer1: +ret.toFixed(2), avgPrice: +(calls.reduce((a, c) => a + c.entry, 0) / n).toFixed(3), plusMinus: se ? +(2 * se).toFixed(2) : null, days: dm.length, posDays: dm.filter((x) => x > 0).length };
}
const settle = (w, side, px, inAt, extra = {}) => { const won = side === w.winner; const pnl = (won ? 1 : 0) - px - fee(px); return { start: w.start, side, entry: px, pnl, ret: pnl / (px + fee(px)), why: "settle", inAt, ...extra }; };

// A. endgame: first moment in the last L seconds where fair - ask - fee >= margin -> buy, hold to the end
function endgame(P, set) {
  const calls = [];
  for (const { w, st } of set) {
    for (const s of st) {
      if (s.secsLeft > P.L || s.secsLeft < P.minLeft || !s.sigUsd || !s.fill) continue;
      const f = fairAt(w, s, P.vol, P.basis); if (f == null) continue;
      const sig = entrySignal({ fairUpP: f, upAsk: s.upAsk, downAsk: s.downAsk, margin: P.margin, minPrice: P.minPx, maxPrice: P.maxPx });
      if (!sig) continue;
      const px = sig.side === "Up" ? s.fill.upBuy : s.fill.downBuy;
      if (px == null || px > sig.ask + 0.02) continue;
      calls.push(settle(w, sig.side, px, s.k, { fair: sig.fair }));
      break; // one call per window
    }
  }
  return calls;
}
// B. mid-window fair value with sell rules (the original plan), settlement-aware fair value
function swing(P, set) {
  const calls = [];
  for (const { w, st } of set) {
    let pos = null, cool = 0;
    for (const s of st) {
      if (!s.sigUsd) continue;
      const f = fairAt(w, s, P.vol, P.basis); if (f == null) continue;
      if (pos) {
        const fairSide = pos.side === "Up" ? f : 1 - f;
        const bid = pos.side === "Up" ? s.upBid : s.downBid;
        const why = exitSignal({ fairSide, bid, entry: pos.entry, stop: P.stop });
        const px = s.fill && (pos.side === "Up" ? s.fill.upSell : s.fill.downSell);
        if (why && px != null) {
          const pnl = px - fee(px) - pos.entry - fee(pos.entry);
          calls.push({ start: w.start, side: pos.side, entry: pos.entry, exit: px, why, pnl, ret: pnl / (pos.entry + fee(pos.entry)), inAt: pos.k });
          pos = null; cool = s.k + 30;
        }
        continue;
      }
      if (s.k < cool || s.secsLeft < 90 || s.secsLeft > 870 || !s.fill) continue;
      const sig = entrySignal({ fairUpP: f, upAsk: s.upAsk, downAsk: s.downAsk, margin: P.margin, minPrice: 0.05, maxPrice: 0.95 });
      if (!sig) continue;
      const px = sig.side === "Up" ? s.fill.upBuy : s.fill.downBuy;
      if (px == null || px > sig.ask + 0.02) continue;
      pos = { side: sig.side, entry: px, k: s.k };
    }
    if (pos) calls.push(settle(w, pos.side, pos.entry, pos.k));
  }
  return calls;
}

function sweep(name, fn, grid) {
  const scored = grid.map((P) => ({ P, tr: stats(fn(P, train)) })).filter((x) => x.tr.n >= 30);
  scored.sort((a, b) => b.tr.centsPerShare * Math.sqrt(b.tr.n) - a.tr.centsPerShare * Math.sqrt(a.tr.n));
  console.log(`\n${name}: top 6 settings on TRAIN -> the same settings on TEST`);
  for (const x of scored.slice(0, 6)) console.log(" ", JSON.stringify(x.P), "\n    train", JSON.stringify(x.tr), "\n    TEST ", JSON.stringify(stats(fn(x.P, test))));
  return scored[0]?.P;
}
const g1 = [];
for (const L of [30, 60, 90, 120, 180]) for (const margin of [0.01, 0.02, 0.03, 0.05]) for (const vol of [0.8, 1, 1.3, 1.7]) for (const bm of [0.5, 1, 2])
  for (const maxPx of [0.97, 0.99]) g1.push({ L, minLeft: 3, margin, vol, basis: +(BASIS * bm).toFixed(1), minPx: 0.03, maxPx });
const bestE = sweep("ENDGAME (buy in the last L seconds, hold to the end)", endgame, g1);
const g2 = [];
for (const margin of [0.03, 0.05, 0.08, 0.12]) for (const vol of [0.8, 1, 1.3, 1.7]) for (const stop of [0.08, 0.15]) g2.push({ margin, vol, basis: +BASIS.toFixed(1), stop });
sweep("SWING (mid-window buy low / sell when caught up)", swing, g2);

if (bestE) {
  const tc = endgame(bestE, test);
  const by = (key) => Object.entries(tc.reduce((a, c) => ((a[key(c)] ||= []).push(c), a), {})).map(([k, v]) => `${k}: ${JSON.stringify(stats(v))}`).join("\n    ");
  console.log("\n  best endgame, TEST by entry price:\n    " + by((c) => c.entry < 0.5 ? "<50c" : c.entry < 0.8 ? "50-80c" : c.entry < 0.9 ? "80-90c" : c.entry < 0.95 ? "90-95c" : "95c+"));
  console.log("  by seconds left at entry:\n    " + by((c) => { const l = 900 - c.inAt; return l > 60 ? ">60s" : l > 30 ? "30-60s" : l > 15 ? "15-30s" : "<15s"; }));
  console.log("  by side:\n    " + by((c) => c.side));
  console.log("  by day:\n    " + by((c) => new Date(c.start * 1000).toISOString().slice(5, 10)));
}

// ---- 5. simple baselines on TEST ----
const base = (name, pick) => { const calls = []; for (const { w, st } of test) { const c = pick(w, st); if (c) calls.push(c); } console.log(`baseline ${name}: ${JSON.stringify(stats(calls))}`); };
console.log("");
for (const left of [60, 30]) {
  base(`favorite with ${left}s left`, (w, st) => { const s = st.find((x) => x.secsLeft === left); if (!s?.fill || s.upAsk == null) return null; const up = s.upAsk >= 0.5; const px = up ? s.fill.upBuy : s.fill.downBuy; return px ? settle(w, up ? "Up" : "Down", px, s.k) : null; });
}
base("favorite at minute 10", (w, st) => { const s = st.find((x) => x.k === 600); if (!s?.fill || s.upAsk == null) return null; const up = s.upAsk >= 0.5; const px = up ? s.fill.upBuy : s.fill.downBuy; return px ? settle(w, up ? "Up" : "Down", px, 600) : null; });
