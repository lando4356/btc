// Before/after replay of the v47 strike-box + flip-learner entry, with the chart-confirmation gate.
//
//   node tools/chart-confirm-replay.mjs     (reads bot/live/ticks-*.csv + data/results-cache.json, no network)
//
// BASELINE ("before"): the page's box read — flip watch fires OR the proven flip learner is >=60% — buy that cheap
// side, plus the existing PLUS guards (5s after a strike cross, <3 crosses in 3 min, 3c/8c fee-aware edge).
// AFTER: the same, plus the chart gate (momentum over 4s points the bet's way, that direction held 2.5s, no
// direction reversal in the last 5s).
// Also reported: a "raw box" with only the 5s-after-cross and chop guards (no edge, no chart gate), so you can
// see how much each layer cuts.
//
// LIMITS vs the live page (same as strike-box-confirm.mjs): Coinbase-only price, ~1 tick per 1.3s (the page used a
// 4-exchange composite at ~5 Hz), +4.7 BRTI-vs-Coinbase gap, no trade sizes for the learner's "big trades" feature.
// A 2.5s hold check is only about two ticks here, so this is coarser than the live chart.
// TRADE MODEL: one trade per window, 10 contracts, fill one tick late at that tick's ASK, Kalshi taker fee rounded
// up per order, hold to settlement. First 81 windows vs last 81 reported separately.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const argv = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const GAP = +argv("gap", 4.7), CONTRACTS = +argv("contracts", 10), MINLEFT = +argv("minleft", 45), MINPX = +argv("minpx", 5), MAXPX = +argv("maxpx", 60);
const TICKDIR = path.resolve(HERE, argv("ticks", "../../bot/live")), CACHE = path.join(HERE, "../data/results-cache-combined.json");
const ORIG_CACHE = path.join(HERE, "../data/results-cache.json");
const OUT = path.join(HERE, "../data/high-conf-replay-results.json");

const GATE = {
  confirmSec: +argv("confirmSec", 5),
  chopN: +argv("chopN", 3),
  chopSec: +argv("chopSec", 180),
  minEdge: +argv("minEdge", 3),
  avoidLo: +argv("avoidLo", 46),
  avoidHi: +argv("avoidHi", 56),
  avoidNeedEdge: +argv("avoidNeedEdge", 8),
  chartMomSec: +argv("chartMomSec", 4),
  chartHoldSec: +argv("chartHoldSec", 2.5),
  chartRevSec: +argv("chartRevSec", 5),
  chartMinMove: +argv("chartMinMove", 1),
};

const ticks = [];
for (const f of fs.readdirSync(TICKDIR).filter((x) => /^ticks-.*\.csv$/.test(x)).sort()) {
  const lines = fs.readFileSync(path.join(TICKDIR, f), "utf8").trim().split("\n"); const head = lines.shift().split(",");
  for (const ln of lines) { const v = ln.split(","), o = {}; head.forEach((h, i) => (o[h] = h === "ticker" ? v[i] : +v[i])); if (o.ticker && Number.isFinite(o.yesBid) && Number.isFinite(o.noBid) && o.btc > 0) ticks.push(o); }
}
ticks.sort((a, b) => a.t - b.t);
const cache = JSON.parse(fs.readFileSync(CACHE, "utf8"));
const byWin = new Map(); for (const t of ticks) { const a = byWin.get(t.ticker) || []; a.push(t); byWin.set(t.ticker, a); }
const origCache = JSON.parse(fs.readFileSync(ORIG_CACHE, "utf8"));
const windows = [...byWin.entries()].map(([tk, ts]) => ({ tk, ts, r: cache[tk], holdout: !(origCache[tk]?.result === "yes" || origCache[tk]?.result === "no") })).filter((w) => (w.r?.result === "yes" || w.r?.result === "no") && w.ts.length >= 300).sort((a, b) => a.ts[0].closeTs - b.ts[0].closeTs);
const allTicks = windows.flatMap((w) => w.ts);
const GT = allTicks.map((t) => t.t), GP = allTicks.map((t) => t.btc + GAP);
const pre = [0]; for (const p of GP) pre.push(pre[pre.length - 1] + p);
const lowerBound = (x) => { let lo = 0, hi = GT.length; while (lo < hi) { const m = (lo + hi) >> 1; if (GT[m] < x) lo = m + 1; else hi = m; } return lo; };
const upperBound = (x) => { let lo = 0, hi = GT.length; while (lo < hi) { const m = (lo + hi) >> 1; if (GT[m] <= x) lo = m + 1; else hi = m; } return lo; };

const clp = (v, a, b) => Math.max(a, Math.min(b, v)), sgm = (z) => 1 / (1 + Math.exp(-z));
const tcdf4 = (z) => { const t = z * Math.SQRT2, q = 1 + t * t / 4, x = t / Math.sqrt(q); return 0.5 + 0.375 * x * (1 - (t * t / q) / 12); };
const priceAtSec = (sec) => { const i = upperBound(sec * 1000 + 999) - 1; if (i < 0) return null; return GT[i] >= (sec - 10) * 1000 ? GP[i] : null; };
const volCache = new Map();
function vol(now) {
  const key = Math.floor(now / 10000); if (volCache.has(key)) return volCache.get(key);
  const b = new Map(), lo = lowerBound(now - 600000), hi = upperBound(now);
  for (let i = lo; i < hi; i++) b.set(Math.floor(GT[i] / 10000), GP[i]);
  const k = [...b.keys()].sort((a, c) => a - c), rs = [];
  for (let i = 1; i < k.length; i++) rs.push(Math.log(b.get(k[i]) / b.get(k[i - 1])) / Math.sqrt(10 * (k[i] - k[i - 1])));
  const rms = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
  const own = rs.length >= 12 ? rms(rs) : 0;
  const nowSec = Math.floor(now / 1000), r60 = [];
  for (let s = nowSec - 3600; s + 60 <= nowSec; s += 60) { const a = priceAtSec(s), c = priceAtSec(s + 60); if (a && c) r60.push(Math.log(c / a) / Math.sqrt(60)); }
  const candle = r60.length >= 30 ? rms(r60) : null;
  const v = candle && own ? Math.max(Math.sqrt(0.7 * candle * candle + 0.3 * own * own), 2e-5) : Math.max(candle || own || 0, 2e-5);
  volCache.set(key, v); return v;
}
function settleFlip(price, S, left, now) {
  const sig = vol(now) * price, T = Math.max(0, left); let mean, sd;
  if (T > 60) { mean = price; sd = sig * Math.sqrt(T - 40); }
  else {
    const a = lowerBound(now - (60 - T) * 1000), b = upperBound(now), Ak = b > a ? (pre[b] - pre[a]) / (b - a) : price;
    mean = ((60 - T) * Ak + T * price) / 60; sd = (T / 60) * sig * Math.sqrt(Math.max(T, 0.001) / 3);
  }
  if (!(sd > 0)) return (mean > S) === (price > S) ? 0 : 1;
  const pAbove = 1 - tcdf4((S - mean) / sd);
  return price < S ? pAbove : 1 - pAbove;
}

const NF = 9, HZ = 120000, MINN = 150, W0 = [0, 3, 0, 0, 0, 0, 0, 0, 0];
let MW = W0.slice(), PEND = [], RES = [], lastS = 0;
const dotp = (w, x) => w.reduce((a, b, i) => a + b * x[i], 0);
function feats(price, S, left, now, t) {
  const d0 = price - S, dir = d0 < 0 ? 1 : -1, h = Math.min(left, HZ / 1000);
  const sdh = vol(now) * price * Math.sqrt(Math.max(h, 1));
  const pb = clp(2 * (1 - tcdf4(Math.abs(d0) / sdh)), 0.001, 0.999);
  const i10 = lowerBound(now - 10000), i45 = lowerBound(now - 45000), u = price * 0.0001;
  const m10 = (price - GP[i10]) * dir / u, m45 = (price - GP[i45]) * dir / u;
  const x = [1, clp(Math.log(pb / (1 - pb)), -5, 5) / 3, clp(Math.abs(d0) / sdh, 0, 4) / 2, left / 900, clp(m10, -3, 3) / 3, clp(m45, -3, 3) / 3, t.imb5 * dir, t.imb60 * dir, 0];
  return { x, pb, dir, h };
}
function learnerScore(now) {
  for (let i = PEND.length - 1; i >= 0; i--) {
    const q = PEND[i], qh = q.h * 1000; if (now - q.t < qh) continue;
    const a = lowerBound(q.t), b = upperBound(q.t + qh);
    if (b - a >= Math.min(20, Math.max(5, qh / 3000)) / 1.5) {
      let hit = 0; for (let k = a; k < b; k++) if (q.dir > 0 ? GP[k] >= q.strike : GP[k] <= q.strike) { hit = 1; break; }
      RES.push({ pl: q.pl, pb: q.pb, y: hit });
      const g = sgm(dotp(MW, q.x)) - hit; for (let k = 0; k < NF; k++) MW[k] -= 0.03 * (g * q.x[k] + 0.01 * (MW[k] - W0[k]));
    }
    PEND.splice(i, 1);
  }
}
function learnerOk() {
  const R = RES.slice(-200), n = R.length; if (n < MINN) return false;
  const bl = R.reduce((a, r) => a + (r.pl - r.y) ** 2, 0) / n, bb = R.reduce((a, r) => a + (r.pb - r.y) ** 2, 0) / n, br = R.reduce((a, r) => a + r.y, 0) / n;
  return bl < Math.min(bb, br * (1 - br));
}

let gi = 0;
for (const w of windows) {
  const S = w.r.strike || w.ts[0].strike, closeMs = w.ts[0].closeTs; w.S = S; w.up = w.r.result === "yes" ? 1 : 0; w.rd = [];
  let lastT = 0;
  for (const t of w.ts) {
    const now = t.t, price = GP[gi], left = (closeMs - now) / 1000; gi++;
    const R = { left, price, d: price - S, fwTp: null, fwSide: null, fwFire: false, pl: null, dir: null, ok: false, pb: null, fair: null, gi: gi - 1 };
    learnerScore(now);
    const gapStale = lastT && now - lastT > 15000; lastT = now;
    if (left >= 45 && price !== S) {
      const d0 = price - S, touch = Math.min(1, 2 * settleFlip(price, S, left, now)), side = d0 < 0 ? "up" : "down", dir = side === "up" ? 1 : -1;
      R.fwTp = Math.round(touch * 100); R.fwSide = side;
      const i10 = lowerBound(now - 10000), i45 = lowerBound(now - 45000), m10 = price - GP[i10], m45 = price - GP[i45], th = price * 0.00002;
      const a = m10 * dir > th && m45 * dir <= th * 2, b = t.imb5 * dir > 0.2 && t.imb60 * dir < 0.1;
      R.fwFire = touch >= 0.4 && (a || b);
    }
    if (left >= 30 && !gapStale && price !== S) {
      const f = feats(price, S, left, now, t); let pl = sgm(dotp(MW, f.x));
      const tcap = left <= 150 ? Math.min(1, 2 * settleFlip(price, S, left, now)) : 1; if (pl > tcap) pl = tcap;
      if (now - lastS >= 5000 && left >= 35) { lastS = now; PEND.push({ t: now, x: f.x, pl, pb: f.pb, dir: f.dir, strike: S, h: f.h }); if (PEND.length > 60) PEND.shift(); }
      R.pl = pl; R.dir = f.dir; R.pb = f.pb; R.ok = learnerOk();
    }
    if (left > 1 && price !== S) R.fair = 1 - settleFlip(price, S, left, now);
    w.rd.push(R);
  }
}


const feeD = (px, c) => Math.ceil(0.07 * c * (px / 100) * (1 - px / 100) * 100 - 1e-9) / 100;
const askOf = (t, side) => (side === "up" ? t.yesAsk : t.noAsk), bidOf = (t, side) => (side === "up" ? t.yesBid : t.noBid);
const midOf = (t, side) => { const a = askOf(t, side), b = bidOf(t, side); return a > 0 && b > 0 ? (a + b) / 2 : (a > 0 ? a : b); };
const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const sdOf = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
function summarize(trs) {
  const n = trs.length; if (!n) return { trades: 0, wins: 0, winRate: null, pnl: 0, perTrade: null, tStat: null, avgAsk: null, avgFee: null, avgMid: null };
  const p = trs.map((t) => t.pnl), m = mean(p), sd = sdOf(p), wr = trs.filter((t) => t.won).length / n;
  return {
    trades: n, wins: trs.filter((t) => t.won).length, winRate: +wr.toFixed(3),
    avgAsk: +mean(trs.map((t) => t.ask)).toFixed(1),
    avgMid: trs[0].mid != null ? +mean(trs.map((t) => t.mid)).toFixed(1) : null,
    avgFee: trs[0].fee != null ? +mean(trs.map((t) => t.fee)).toFixed(3) : null,
    pnl: +p.reduce((s, x) => s + x, 0).toFixed(2), perTrade: +m.toFixed(3),
    tStat: n > 1 && sd > 0 ? +(m / (sd / Math.sqrt(n))).toFixed(2) : null,
  };
}

const origWin = windows.filter((w) => !w.holdout);
const holdWin = windows.filter((w) => w.holdout);
const half = Math.floor(origWin.length / 2);
const trainWin = origWin.slice(0, half), testWin = origWin.slice(half);

// ---------- attach per-tick helpers (momentum, crosses, vol, fair vs mid) ----------
const sign = (d) => (d > 0 ? 1 : d < 0 ? -1 : 0);
function enrichWindow(w) {
  let lastCross = 0, crosses = [], winSign = 0, momDir = 0, momSince = 0, lastRev = 0, flatSince = 0;
  w.aux = [];
  for (let k = 0; k < w.ts.length; k++) {
    const q = w.rd[k], t = w.ts[k], now = t.t, price = q.price;
    const s = sign(q.d);
    if (s && !winSign) winSign = s;
    else if (s && s !== winSign) { lastCross = now; crosses.push(now); winSign = s; }
    crosses = crosses.filter((x) => now - x < GATE.chopSec * 1000);
    const i0 = lowerBound(now - GATE.chartMomSec * 1000);
    let mom = null;
    if (q.gi != null && i0 < q.gi && now - GT[i0] >= GATE.chartMomSec * 1000 * 0.6) mom = price - GP[i0];
    const dir = (mom == null || !Number.isFinite(mom)) ? 0 : (mom > GATE.chartMinMove ? 1 : mom < -GATE.chartMinMove ? -1 : 0);
    if (dir && dir !== momDir) { if (momDir) lastRev = now; momDir = dir; momSince = now; flatSince = 0; }
    else if (dir && dir === momDir) flatSince = 0;
    else if (!dir && momDir) { if (!flatSince) flatSince = now; if (now - flatSince > GATE.chartHoldSec * 1000) { momDir = 0; momSince = 0; } }
    const v = vol(now);
    w.aux[k] = {
      lastCross, chop: crosses.length, mom, momDir, momSince, lastRev,
      vol: v, volAbs: v * price, // $ per sqrt-second
    };
  }
}
for (const w of windows) enrichWindow(w);


// ---------- high-confidence floors: strike chart >= 90%, flip learner >= 85%, +EV after fees ----------
const STRIKE_MIN = +argv("strikeMinConf", 0.90);
const FLIP_MIN = +argv("flipMinConf", 0.85);
const MAXPX_HC = +argv("maxpx", 94);

function calib(ws, kind) {
  // kind: "strike" uses fwTp/100 >= STRIKE_MIN; "learner" uses ok && pl >= FLIP_MIN
  const rows = [];
  const windowsHit = new Set();
  for (const w of ws) {
    for (let k = 0; k < w.ts.length; k++) {
      const q = w.rd[k], t = w.ts[k];
      if (q.left < MINLEFT) continue;
      let conf = null, side = null;
      if (kind === "strike") {
        if (q.fwTp == null || q.fwTp / 100 < STRIKE_MIN || !q.fwSide) continue;
        conf = q.fwTp / 100; side = q.fwSide;
      } else {
        if (!q.ok || q.pl == null || q.pl < FLIP_MIN || !q.dir) continue;
        conf = q.pl; side = q.dir > 0 ? "up" : "down";
      }
      const ask = askOf(t, side), mid = midOf(t, side);
      if (!(ask > 0)) continue;
      const won = (w.up ? "up" : "down") === side;
      let touched = 0;
      const horizon = Math.min(120, q.left);
      for (let j = k; j < w.rd.length; j++) {
        if ((w.ts[j].t - t.t) / 1000 > horizon) break;
        if (side === "up" ? w.rd[j].price >= w.S : w.rd[j].price <= w.S) { touched = 1; break; }
      }
      windowsHit.add(w.tk);
      rows.push({ conf, ask, mid, won, touched, left: q.left });
    }
  }
  if (!rows.length) return { ticks: 0, windows: 0, winRate: null, touchRate: null, avgConf: null, avgAsk: null, avgMid: null };
  return {
    ticks: rows.length,
    windows: windowsHit.size,
    windowShare: +((windowsHit.size / (ws.length || 1))).toFixed(3),
    winRate: +mean(rows.map((r) => r.won ? 1 : 0)).toFixed(3),
    touchRate: +mean(rows.map((r) => r.touched)).toFixed(3),
    avgConf: +(mean(rows.map((r) => r.conf)) * 100).toFixed(1),
    avgAsk: +mean(rows.map((r) => r.ask)).toFixed(1),
    avgMid: +mean(rows.filter((r) => r.mid > 0).map((r) => r.mid)).toFixed(1),
    evCentsAskFee: +mean(rows.map((r) => (r.won ? 100 : 0) - r.ask - feeD(r.ask, 1) * 100)).toFixed(2),
  };
}

function firstTrade(w, { src, useChart }) {
  // src: "strike" | "learner" | "either" (prefer learner)
  for (let k = 1; k < w.ts.length - 1; k++) {
    const q = w.rd[k], t = w.ts[k], a = w.aux[k];
    if (q.left < MINLEFT) continue;
    if (a.lastCross && t.t - a.lastCross < GATE.confirmSec * 1000) continue;
    if (a.chop >= GATE.chopN) continue;
    const cands = [];
    if (src !== "strike" && q.ok && q.pl != null && q.pl >= FLIP_MIN && q.dir) {
      cands.push({ side: q.dir > 0 ? "up" : "down", conf: q.pl, src: "learner" });
    }
    if (src !== "learner" && q.fwTp != null && q.fwTp / 100 >= STRIKE_MIN && q.fwSide) {
      cands.push({ side: q.fwSide, conf: q.fwTp / 100, src: "watch" });
    }
    if (!cands.length) continue;
    const pick = cands.find((c) => c.src === "learner") || cands[0];
    const ask0 = askOf(t, pick.side), bid0 = bidOf(t, pick.side);
    if (!(ask0 >= MINPX && ask0 <= MAXPX_HC) || bid0 == null || ask0 - bid0 > 3) continue;
    const fill = askOf(w.ts[k + 1], pick.side);
    if (!(fill >= MINPX && fill <= MAXPX_HC)) continue;
    const fee = feeD(fill, CONTRACTS);
    if (!(pick.conf * 100 - fill - fee / CONTRACTS * 100 > 0)) continue; // +EV at the price we would actually pay
    if (useChart) {
      const want = pick.side === "up" ? 1 : -1;
      if (a.mom == null) continue;
      if (a.momDir !== want) continue;
      if (!(a.momSince && t.t - a.momSince >= GATE.chartHoldSec * 1000)) continue;
      if (a.lastRev && t.t - a.lastRev < GATE.chartRevSec * 1000) continue;
    }
    const won = (w.up ? "up" : "down") === pick.side;
    const cost = fill * CONTRACTS / 100 + fee;
    return { tk: w.tk, side: pick.side, src: pick.src, conf: pick.conf, ask: fill, mid: midOf(t, pick.side), fee, won, pnl: (won ? CONTRACTS : 0) - cost, left: q.left };
  }
  return null;
}

function run(ws, opts) {
  const trs = ws.map((w) => firstTrade(w, opts)).filter(Boolean);
  const s = summarize(trs);
  s.bySrc = {};
  for (const src of ["learner", "watch"]) {
    const g = trs.filter((t) => t.src === src);
    if (g.length) s.bySrc[src] = summarize(g);
  }
  if (trs.length) s.avgConf = +(mean(trs.map((t) => t.conf)) * 100).toFixed(1);
  s.windowsTried = ws.length;
  s.fireShare = +(trs.length / (ws.length || 1)).toFixed(3);
  return s;
}

const splits = {
  firstHalf: trainWin,
  secondHalf: testWin,
  original162: origWin,
  holdout46: holdWin,
};

const out = {
  generated: new Date().toISOString(),
  windows: { original: origWin.length, holdout: holdWin.length, firstHalf: trainWin.length, secondHalf: testWin.length, ticks: allTicks.length },
  time: {
    originalFrom: new Date(origWin[0].ts[0].t).toISOString(), originalTo: new Date(origWin.at(-1).ts.at(-1).t).toISOString(),
    holdoutFrom: holdWin[0] ? new Date(holdWin[0].ts[0].t).toISOString() : null,
    holdoutTo: holdWin[0] ? new Date(holdWin.at(-1).ts.at(-1).t).toISOString() : null,
  },
  settings: { strikeMinConf: STRIKE_MIN, flipMinConf: FLIP_MIN, contracts: CONTRACTS, gapAddedToCoinbase: GAP, fills: "next tick ask, taker fee rounded up, hold to settlement", otherGuards: "5s after a strike cross, <3 crosses in 3 min; optional chart hold/momentum gate", evRule: "confidence*100 - fill ask - fee > 0", note: "Strike-chart confidence is the flip-watch touch chance (fwTp). Flip-learner confidence is the proven learner reading (pl), only when its ok-flag is on. Coinbase-only ticks ~1/1.3s; live page is a faster multi-exchange chart." },
  calibration: {},
  trades: {},
};
for (const [name, ws] of Object.entries(splits)) {
  out.calibration[name] = { strikeChart: calib(ws, "strike"), flipLearner: calib(ws, "learner") };
  out.trades[name] = {
    either_guardsNoChart: run(ws, { src: "either", useChart: false }),
    either_guardsPlusChart: run(ws, { src: "either", useChart: true }),
    strikeOnly_guardsNoChart: run(ws, { src: "strike", useChart: false }),
    learnerOnly_guardsNoChart: run(ws, { src: "learner", useChart: false }),
    strikeOnly_guardsPlusChart: run(ws, { src: "strike", useChart: true }),
    learnerOnly_guardsPlusChart: run(ws, { src: "learner", useChart: true }),
  };
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log("Wrote", OUT);
console.log(`Original ${origWin.length} windows, holdout ${holdWin.length}. Strike chart >= ${STRIKE_MIN*100}%, flip learner >= ${FLIP_MIN*100}%, +EV after fees, 10 contracts, fill 1 tick late at ask.`);

function prCal(label, c) {
  if (!c || !c.ticks) { console.log(`  ${label}: never fired`); return; }
  console.log(`  ${label}: ${c.ticks} ticks across ${c.windows}/${c.windows != null ? "" : ""}${c.windowShare != null ? Math.round(c.windowShare * 100) + "% of windows" : "windows"}, realized settle win ${ (c.winRate*100).toFixed(1) }%, touch ${ (c.touchRate*100).toFixed(1) }%, avg reading ${c.avgConf}%, avg mid ${c.avgMid}c, avg ask ${c.avgAsk}c, EV if taken every tick ${c.evCentsAskFee}c/contract`);
}
function prTr(label, s) {
  if (!s || !s.trades) { console.log(`  ${label}: 0 trades`); return; }
  console.log(`  ${label}: ${s.trades} trades (${(s.fireShare*100).toFixed(0)}% of windows), ${s.wins} wins (${(s.winRate*100).toFixed(1)}%), P&L $${s.pnl} ($${s.perTrade}/trade, t=${s.tStat}), avg ask ${s.avgAsk}c, avg conf ${s.avgConf}%` + (s.bySrc && Object.keys(s.bySrc).length ? ", by src: " + Object.entries(s.bySrc).map(([k,v])=>`${k} ${v.trades}tr ${v.wins}w $${v.pnl}`).join("; ") : ""));
}

for (const name of ["firstHalf", "secondHalf", "original162", "holdout46"]) {
  console.log("\n======= " + name + " =======");
  console.log("CALIBRATION (every tick the reading is at the floor, no trading filter):");
  prCal("strike chart >=90%", out.calibration[name].strikeChart);
  prCal("flip learner >=85% (proven)", out.calibration[name].flipLearner);
  console.log("TRADES (one per window, 5s+chop, +EV at fill, hold to settlement):");
  const t = out.trades[name];
  prTr("either, no chart gate", t.either_guardsNoChart);
  prTr("either, WITH chart gate", t.either_guardsPlusChart);
  prTr("strike only, no chart gate", t.strikeOnly_guardsNoChart);
  prTr("learner only, no chart gate", t.learnerOnly_guardsNoChart);
  prTr("strike only, WITH chart gate", t.strikeOnly_guardsPlusChart);
  prTr("learner only, WITH chart gate", t.learnerOnly_guardsPlusChart);
}
console.log("\nHonest note: the 90%/85% reading is a chance of *touching* the strike (or the learner's touch forecast), not a settlement-win probability. If realized settlement wins are well below 90%/85%, paying a high ask still loses. The holdout was not used to pick these thresholds — they were requested.");
