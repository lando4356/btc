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
const OUT = path.join(HERE, "../data/box-fail-diagnosis.json");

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

// box fire on a tick (same as the live page): learner >=60% proven OR flip-watch fire, buy that cheap side
function boxSide(q) {
  if (q.left < MINLEFT) return null;
  const fw = q.fwFire ? q.fwSide : null;
  const fl = q.ok && q.pl != null && q.pl >= 0.6 ? (q.dir > 0 ? "up" : "down") : null;
  return fl || fw;
}
function modelP(q, side) { // settlement win chance for the side we would buy
  if (q.fair == null) return null;
  const onUp = q.d > 0;
  return ((side === "up") === onUp) ? q.fair : 1 - q.fair;
}

// ---------- DIAGNOSIS: every box-fire tick in the original 162, plus first-per-window taker trades ----------
function collectFires(ws) {
  const fires = [];
  for (const w of ws) {
    for (let k = 1; k < w.ts.length - 1; k++) {
      const q = w.rd[k], t = w.ts[k], a = w.aux[k], side = boxSide(q);
      if (!side) continue;
      const ask = askOf(t, side), bid = bidOf(t, side), mid = midOf(t, side);
      if (!(ask > 0 && bid > 0)) continue;
      const p = modelP(q, side);
      const touchHorizon = Math.min(120, q.left);
      let touched = 0;
      for (let j = k; j < w.rd.length; j++) {
        if ((w.ts[j].t - t.t) / 1000 > touchHorizon) break;
        if (side === "up" ? w.rd[j].price >= w.S : w.rd[j].price <= w.S) { touched = 1; break; }
      }
      const wonSettle = (w.up ? "up" : "down") === side;
      const fee = feeD(ask, 1) * 100; // cents
      fires.push({
        tk: w.tk, k, t: t.t, side, src: (q.ok && q.pl >= 0.6 && (q.dir > 0 ? "up" : "down") === side) && q.fwFire ? "both" : (q.ok && q.pl >= 0.6 && (q.dir > 0 ? "up" : "down") === side) ? "learner" : "watch",
        ask, bid, mid, p, residual: p != null ? p * 100 - mid : null, // model cents minus market mid
        edgeAsk: p != null ? p * 100 - ask - fee : null,
        fee, left: q.left, dist: Math.abs(q.d), vol: a.volAbs, chop: a.chop,
        justCrossed: a.lastCross && (t.t - a.lastCross) < GATE.confirmSec * 1000,
        touched, wonSettle, holdout: !!w.holdout,
      });
    }
  }
  return fires;
}

function binSummary(rows, keyFn, wonFn, midFn) {
  const g = new Map();
  for (const r of rows) {
    const k = keyFn(r); if (k == null) continue;
    (g.get(k) || g.set(k, []).get(k)).push(r);
  }
  const out = {};
  for (const [k, a] of [...g.entries()].sort((x, y) => String(x[0]).localeCompare(String(y[0]), undefined, { numeric: true }))) {
    const n = a.length, wr = mean(a.map(wonFn));
    const mid = midFn ? mean(a.map(midFn)) : null;
    const p = a[0].p != null ? mean(a.map((x) => x.p)) : null;
    out[k] = { n, realized: +wr.toFixed(3), avgMid: mid != null ? +(mid / 100).toFixed(3) : null, avgModel: p != null ? +p.toFixed(3) : null, avgAsk: +mean(a.map((x) => x.ask)).toFixed(1) };
  }
  return out;
}

function ols(xs, ys) { // simple slope of y~x with intercept; returns {n, intercept, slope, r}
  const n = xs.length; if (n < 5) return null;
  const mx = mean(xs), my = mean(ys);
  let sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
  if (!(sxx > 0)) return null;
  const slope = sxy / sxx, intercept = my - slope * mx, r = syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
  const resid = ys.map((y, i) => y - (intercept + slope * xs[i]));
  const se = Math.sqrt(resid.reduce((s, e) => s + e * e, 0) / Math.max(1, n - 2) / sxx);
  return { n, intercept: +intercept.toFixed(4), slope: +slope.toFixed(4), r: +r.toFixed(3), tStat: se > 0 ? +(slope / se).toFixed(2) : null };
}

function brier(ps, ys) { return mean(ps.map((p, i) => (p - ys[i]) ** 2)); }

const firesOrig = collectFires(origWin);
const firesHold = collectFires(holdWin);
const firesTrain = collectFires(trainWin);
const firesTest = collectFires(testWin);

function calibReport(fires, label) {
  const rows = fires.filter((f) => f.p != null && f.mid > 0);
  if (!rows.length) return { label, n: 0 };
  const ys = rows.map((f) => f.wonSettle ? 1 : 0);
  const pModel = rows.map((f) => f.p);
  const pMid = rows.map((f) => f.mid / 100);
  const pAsk = rows.map((f) => f.ask / 100);
  const touch = mean(rows.map((f) => f.touched));
  const settle = mean(ys);
  const residual = rows.map((f) => f.residual);
  // Does model-minus-market predict the outcome residual (outcome - mid)?
  const yRes = rows.map((f, i) => ys[i] - pMid[i]);
  const pred = ols(residual, yRes);
  const predWin = ols(residual, ys);
  // If info is priced in, realized win rate should track mid, not a higher model p.
  const feeC = mean(rows.map((f) => f.fee));
  const evTaker = mean(rows.map((f) => (f.wonSettle ? 100 : 0) - f.ask - f.fee)); // cents per contract if taken every fire (not 1/window)
  const evMid = mean(rows.map((f) => (f.wonSettle ? 100 : 0) - f.mid - f.fee));
  const evNoFee = mean(rows.map((f) => (f.wonSettle ? 100 : 0) - f.ask));
  return {
    label, n: rows.length,
    touchRate: +touch.toFixed(3),
    settleWinRate: +settle.toFixed(3),
    avgModel: +mean(pModel).toFixed(3),
    avgMid: +mean(pMid).toFixed(3),
    avgAsk: +mean(rows.map((f) => f.ask)).toFixed(1),
    avgFeeCents: +feeC.toFixed(2),
    brierModel: +brier(pModel, ys).toFixed(4),
    brierMid: +brier(pMid, ys).toFixed(4),
    brierAsk: +brier(pAsk, ys).toFixed(4),
    modelMinusMidMean: +mean(residual).toFixed(2),
    residualPredictsOutcomeMinusMid: pred,
    residualPredictsWin: predWin,
    evCentsIfTakeEveryFire: { atAskAfterFee: +evTaker.toFixed(2), atMidAfterFee: +evMid.toFixed(2), atAskNoFee: +evNoFee.toFixed(2) },
    byModelBin: binSummary(rows, (f) => {
      const x = Math.floor(f.p * 10) * 10; return `${x}-${x + 10}c model`;
    }, (f) => f.wonSettle ? 1 : 0, (f) => f.mid),
    byResidualBin: binSummary(rows, (f) => {
      const r = f.residual; if (r < -8) return "model-mid < -8c"; if (r < -3) return "-8 to -3c"; if (r < 3) return "-3 to +3c"; if (r < 8) return "+3 to +8c"; return "model-mid >= +8c";
    }, (f) => f.wonSettle ? 1 : 0, (f) => f.mid),
    byLeft: binSummary(rows, (f) => f.left > 600 ? "10-15m left" : f.left > 360 ? "6-10m" : f.left > 180 ? "3-6m" : "45s-3m", (f) => f.wonSettle ? 1 : 0, (f) => f.mid),
    byDist: binSummary(rows, (f) => f.dist < 10 ? "$0-10 from strike" : f.dist < 25 ? "$10-25" : f.dist < 50 ? "$25-50" : "$50+", (f) => f.wonSettle ? 1 : 0, (f) => f.mid),
    byChop: binSummary(rows, (f) => f.chop >= 3 ? "3+ crosses / 3min" : `${f.chop} crosses / 3min`, (f) => f.wonSettle ? 1 : 0, (f) => f.mid),
  };
}

// one-per-window raw taker P&L broken down by buckets (existing 5s/chop applied)
function firstRawTrade(w, extraOk = () => true, how = "taker") {
  for (let k = 1; k < w.ts.length - 1; k++) {
    const q = w.rd[k], t = w.ts[k], a = w.aux[k], side = boxSide(q);
    if (!side) continue;
    const ask = askOf(t, side), bid = bidOf(t, side);
    if (!(ask >= MINPX && ask <= MAXPX) || bid == null || ask - bid > 3) continue;
    if (a.lastCross && t.t - a.lastCross < GATE.confirmSec * 1000) continue;
    if (a.chop >= GATE.chopN) continue;
    if (!extraOk(w, k, side, q, a, t)) continue;
    if (how === "taker") {
      const f = w.ts[k + 1], fill = askOf(f, side); if (!(fill >= MINPX && fill <= MAXPX)) continue;
      const fee = feeD(fill, CONTRACTS), cost = fill * CONTRACTS / 100 + fee;
      const won = (w.up ? "up" : "down") === side;
      const mid = midOf(t, side), p = modelP(q, side);
      return { tk: w.tk, k, side, ask: fill, mid, fee, won, pnl: (won ? CONTRACTS : 0) - cost, p, left: q.left, dist: Math.abs(q.d), vol: a.volAbs, chop: a.chop, residual: p != null && mid ? p * 100 - mid : null };
    }
    if (how === "maker15" || how === "maker30") {
      const lim = bid, wait = how === "maker15" ? 15000 : 30000, t0 = t.t;
      for (let m = k + 1; m < w.ts.length; m++) {
        if (w.ts[m].t - t0 > wait) return null; // no fill, skip window
        if (askOf(w.ts[m], side) <= lim) {
          const won = (w.up ? "up" : "down") === side; // maker: no taker fee
          const p = modelP(q, side), mid = midOf(t, side);
          return { tk: w.tk, k, side, ask: lim, mid, fee: 0, won, pnl: (won ? CONTRACTS : 0) - lim * CONTRACTS / 100, p, left: q.left, dist: Math.abs(q.d), vol: a.volAbs, chop: a.chop, residual: p != null && mid ? p * 100 - mid : null, filled: true };
        }
      }
      return null;
    }
  }
  return null;
}

function tradesOf(ws, extraOk, how) {
  return ws.map((w) => firstRawTrade(w, extraOk, how)).filter(Boolean);
}

function breakdown(trs) {
  const s = summarize(trs);
  const pnlIfMid = trs.filter((t) => t.mid > 0).map((t) => (t.won ? CONTRACTS : 0) - t.mid * CONTRACTS / 100 - (t.fee || 0));
  const pnlNoFee = trs.map((t) => (t.won ? CONTRACTS : 0) - t.ask * CONTRACTS / 100);
  return {
    ...s,
    pnlIfFilledAtMidAfterFee: pnlIfMid.length ? +pnlIfMid.reduce((a, b) => a + b, 0).toFixed(2) : null,
    pnlIfNoFee: +pnlNoFee.reduce((a, b) => a + b, 0).toFixed(2),
    feeDrag: +mean(trs.map((t) => t.fee || 0)).toFixed(3) * (trs.length ? 1 : 0),
    byLeft: bucketPnl(trs, (t) => t.left > 600 ? "10-15m" : t.left > 360 ? "6-10m" : t.left > 180 ? "3-6m" : "45s-3m"),
    byDist: bucketPnl(trs, (t) => t.dist < 10 ? "$0-10" : t.dist < 25 ? "$10-25" : t.dist < 50 ? "$25-50" : "$50+"),
    byChop: bucketPnl(trs, (t) => t.chop >= 3 ? "3+" : String(t.chop)),
    byVol: bucketPnl(trs, (t) => {
      // placeholder; replaced later with train-median labels when provided
      return t._volReg || "n/a";
    }),
  };
}
function bucketPnl(trs, keyFn) {
  const g = new Map();
  for (const t of trs) { const k = keyFn(t); (g.get(k) || g.set(k, []).get(k)).push(t); }
  const out = {};
  for (const [k, a] of g) out[k] = summarize(a);
  return out;
}

// vol regime from TRAIN only
const trainVols = [];
for (const w of trainWin) for (const a of w.aux) if (a.volAbs > 0) { trainVols.push(a.volAbs); break; }
const trainVolMed = trainVols.length ? [...trainVols].sort((a, b) => a - b)[Math.floor(trainVols.length / 2)] : 0;
function tagVol(trs) { for (const t of trs) t._volReg = t.vol <= trainVolMed ? "low/med vol" : "high vol"; return trs; }

// ---------- PRE-REGISTERED RULES (locked before looking at the 46-window holdout) ----------
// Cheap-side box reads (the failing strategy) + a small post-cross family previously seen in a large grid
// (post-cross is reported as a REPLICATION on the holdout, not a new discovery).
const always = () => true;
const edgeAtLeast = (x) => (w, k, side, q) => { const p = modelP(q, side), fill = askOf(w.ts[k + 1], side); if (!(p > 0 && fill > 0)) return false; return p * 100 - fill - feeD(fill, 1) * 100 >= x; };
const leftLE = (s) => (w, k, side, q) => q.left <= s;
const leftGE = (s) => (w, k, side, q) => q.left >= s;
const and = (...fns) => (w, k, side, q, a, t) => fns.every((f) => f(w, k, side, q, a, t));
const volLow = (w, k, side, q, a) => a.volAbs <= trainVolMed;
const volHigh = (w, k, side, q, a) => a.volAbs > trainVolMed;
const noChop = (w, k, side, q, a) => a.chop === 0;
const distGE = (d) => (w, k, side, q) => Math.abs(q.d) >= d;

const cheapRules = [
  { name: "cheap taker, chop+5s only", how: "taker", ok: always },
  { name: "cheap taker, edge>=4c", how: "taker", ok: edgeAtLeast(4) },
  { name: "cheap taker, edge>=6c", how: "taker", ok: edgeAtLeast(6) },
  { name: "cheap taker, edge>=8c", how: "taker", ok: edgeAtLeast(8) },
  { name: "cheap taker, only <=3m left", how: "taker", ok: leftLE(180) },
  { name: "cheap taker, edge>=6c and <=5m left", how: "taker", ok: and(edgeAtLeast(6), leftLE(300)) },
  { name: "cheap taker, only >=5m left", how: "taker", ok: leftGE(300) },
  { name: "cheap taker, low/med vol (train median)", how: "taker", ok: volLow },
  { name: "cheap taker, high vol", how: "taker", ok: volHigh },
  { name: "cheap maker 15s at bid (no fee, ask must hit bid)", how: "maker15", ok: always },
  { name: "cheap maker 30s at bid", how: "maker30", ok: always },
  { name: "cheap taker, 0 crosses in last 3min", how: "taker", ok: noChop },
  { name: "cheap taker, |dist|>=$15", how: "taker", ok: distGE(15) },
];

// Post-cross: wait until price actually crosses, stays holdN seconds, and is clearX past the strike.
// Optional: learnerOk must have pointed at this crossing in the prior 60s (arm=learnerOk).
function firstPostCross(w, { holdN, clearX, arm, maker }) {
  const rd = w.rd, ts = w.ts, n = ts.length;
  for (let c = 1; c < n - 1; c++) {
    const s0 = sign(rd[c - 1].d), s1 = sign(rd[c].d); if (!s0 || !s1 || s0 === s1) continue;
    const side = s1 > 0 ? "up" : "down", want = s1 > 0 ? 1 : -1;
    if (arm === "learnerOk") {
      let armed = false;
      for (let j = c - 1; j >= 0 && ts[c].t - ts[j].t <= 60000; j--) {
        const q = rd[j];
        if (q.pl != null && q.dir === want && q.pl >= 0.7 && q.ok) { armed = true; break; }
      }
      if (!armed) continue;
    }
    for (let k = c; k < n - 1; k++) {
      const q = rd[k]; if (sign(q.d) !== s1) break;
      if (q.left < MINLEFT) break;
      if ((ts[k].t - ts[c].t) / 1000 < holdN) continue;
      if (Math.abs(q.d) < clearX) continue;
      if (maker) {
        const lim = bidOf(ts[k], side); if (!(lim >= MINPX - 1 && lim <= MAXPX)) continue;
        for (let m = k + 1; m < n; m++) {
          if (ts[m].t - ts[k].t > 30000) return null;
          if (sign(rd[m].d) !== s1) return null;
          if (askOf(ts[m], side) <= lim) {
            const won = (w.up ? "up" : "down") === side;
            return { tk: w.tk, k, side, ask: lim, mid: midOf(ts[k], side), fee: 0, won, pnl: (won ? CONTRACTS : 0) - lim * CONTRACTS / 100, p: modelP(q, side), left: q.left, dist: Math.abs(q.d), vol: w.aux[k].volAbs, chop: w.aux[k].chop };
          }
        }
        return null;
      }
      const f = ts[k + 1], fill = askOf(f, side); if (!(fill >= MINPX && fill <= MAXPX)) continue;
      const fee = feeD(fill, CONTRACTS), won = (w.up ? "up" : "down") === side;
      return { tk: w.tk, k, side, ask: fill, mid: midOf(ts[k], side), fee, won, pnl: (won ? CONTRACTS : 0) - fill * CONTRACTS / 100 - fee, p: modelP(q, side), left: q.left, dist: Math.abs(q.d), vol: w.aux[k].volAbs, chop: w.aux[k].chop };
    }
  }
  return null;
}

const postRules = [
  { name: "post-cross taker, learnerOk, hold 5s, clear $5", kind: "post", holdN: 5, clearX: 5, arm: "learnerOk", maker: false },
  { name: "post-cross maker-cons 30s, learnerOk, hold 5s, clear $5", kind: "post", holdN: 5, clearX: 5, arm: "learnerOk", maker: true },
  { name: "post-cross taker, learnerOk, hold 3s, clear $5", kind: "post", holdN: 3, clearX: 5, arm: "learnerOk", maker: false },
];

function evalRule(rule, ws) {
  let trs;
  if (rule.kind === "post") trs = ws.map((w) => firstPostCross(w, rule)).filter(Boolean);
  else trs = tagVol(tradesOf(ws, rule.ok, rule.how));
  return summarize(trs);
}

function evalAll(ws) {
  const o = {};
  for (const r of cheapRules) o[r.name] = evalRule(r, ws);
  for (const r of postRules) o[r.name] = evalRule(r, ws);
  return o;
}

// Rolling folds on the original 162 (expanding train, next 27-window test block after the first half starts)
const foldDefs = [
  { name: "fold1: train 1-54, test 55-81", train: origWin.slice(0, 54), test: origWin.slice(54, 81) },
  { name: "fold2: train 1-81, test 82-108", train: origWin.slice(0, 81), test: origWin.slice(81, 108) },
  { name: "fold3: train 1-108, test 109-162", train: origWin.slice(0, 108), test: origWin.slice(108) },
];

const rawOrig = tagVol(tradesOf(origWin, always, "taker"));
const rawTrain = tagVol(tradesOf(trainWin, always, "taker"));
const rawTest = tagVol(tradesOf(testWin, always, "taker"));
const rawHold = tagVol(tradesOf(holdWin, always, "taker"));

const diagnosis = {
  generated: new Date().toISOString(),
  windows: { original: origWin.length, holdout: holdWin.length, train: trainWin.length, test: testWin.length, ticks: allTicks.length },
  time: {
    originalFrom: new Date(origWin[0].ts[0].t).toISOString(), originalTo: new Date(origWin.at(-1).ts.at(-1).t).toISOString(),
    holdoutFrom: holdWin.length ? new Date(holdWin[0].ts[0].t).toISOString() : null,
    holdoutTo: holdWin.length ? new Date(holdWin.at(-1).ts.at(-1).t).toISOString() : null,
  },
  settings: { gapAddedToCoinbase: GAP, contracts: CONTRACTS, trainVolMedianAbs: +trainVolMed.toFixed(4), note: "Holdout settlements were fetched from Kalshi's public market API after the earlier 162-window work; they were not used to pick rules. Tick files are Coinbase-only ~1/1.3s. Maker fill = ask traded at or through the resting bid within the wait; no fill = no trade. Post-cross rules were already inspected on the 162 in a large grid; only the 46-window holdout is a true replication." },
  realMoneyScorecardNote: "A separate real-money log (Nov 26 12:05 PM – Nov 28 2:28 AM America/Chicago, 113 bets, -$46.05 after fees) had almost no explicit flip/box-read type: Chart vs Kalshi +$0.79 on 18, futures -$12.26 on 40, dips -$26.37 on 37, big-move -$5.60 on 9, hold -$3.02 on 6. Losses were concentrated in riding losers to the end (-$84.37 on 23) and in 20-27c and 61c+ prices.",
  calibrationAllFires: {
    original: calibReport(firesOrig, "original 162, every box-fire tick"),
    firstHalf: calibReport(firesTrain, "first 81, every fire"),
    secondHalf: calibReport(firesTest, "second 81, every fire"),
    holdout: calibReport(firesHold, "holdout 46, every fire"),
  },
  onePerWindowRawTaker: {
    original: breakdown(rawOrig),
    firstHalf: breakdown(rawTrain),
    secondHalf: breakdown(rawTest),
    holdout: breakdown(rawHold),
  },
  preRegisteredRules: {
    firstHalf: evalAll(trainWin),
    secondHalf: evalAll(testWin),
    holdout: evalAll(holdWin),
    folds: foldDefs.map((f) => ({ name: f.name, test: evalAll(f.test) })),
  },
};

fs.writeFileSync(OUT, JSON.stringify(diagnosis, null, 2));
console.log("Wrote", OUT);
console.log(`Original windows ${origWin.length} (${diagnosis.time.originalFrom} → ${diagnosis.time.originalTo})`);
console.log(`Holdout windows  ${holdWin.length} (${diagnosis.time.holdoutFrom} → ${diagnosis.time.holdoutTo}) — true unseen settlements`);
console.log("Train vol median (abs $ / sqrt-sec):", trainVolMed.toFixed(4));

function prCal(c) {
  if (!c || !c.n) { console.log("  (no fires)"); return; }
  console.log(`  n=${c.n} fires  touch-rate ${c.touchRate}  settle-win ${c.settleWinRate}  avg model ${c.avgModel} vs avg mid ${c.avgMid} vs avg ask ${c.avgAsk}c  fee ${c.avgFeeCents}c`);
  console.log(`  Brier model ${c.brierModel} vs Kalshi mid ${c.brierMid} (lower is better). Model-minus-mid mean ${c.modelMinusMidMean}c.`);
  const p = c.residualPredictsOutcomeMinusMid;
  if (p) console.log(`  Does (model-mid) predict (outcome-mid)? slope=${p.slope} t=${p.tStat} r=${p.r} (0 = already in the price / no extra skill).`);
  console.log(`  EV if you took every fire (cents/contract): ask+fee ${c.evCentsIfTakeEveryFire.atAskAfterFee}, mid+fee ${c.evCentsIfTakeEveryFire.atMidAfterFee}, ask no fee ${c.evCentsIfTakeEveryFire.atAskNoFee}`);
  console.log("  residual bins:", JSON.stringify(c.byResidualBin));
  console.log("  time-left:", JSON.stringify(c.byLeft));
  console.log("  distance:", JSON.stringify(c.byDist));
  console.log("  chop:", JSON.stringify(c.byChop));
}
console.log("\n======= CALIBRATION (every box-fire tick) =======");
for (const [k, v] of Object.entries(diagnosis.calibrationAllFires)) { console.log(k); prCal(v); }

function prSum(label, s) {
  if (!s || !s.trades) { console.log(`  ${label}: 0 trades`); return; }
  console.log(`  ${label}: ${s.trades} trades, ${s.wins} wins (${(s.winRate * 100).toFixed(1)}%), P&L $${s.pnl} ($${s.perTrade}/trade, t=${s.tStat}), avg ask ${s.avgAsk}c` + (s.avgFee != null ? `, avg fee $${s.avgFee}` : ""));
}
console.log("\n======= RAW CHEAP-SIDE, one taker trade/window, 5s+chop =======");
for (const k of ["firstHalf", "secondHalf", "holdout", "original"]) prSum(k, diagnosis.onePerWindowRawTaker[k]);
const rawB = diagnosis.onePerWindowRawTaker.original;
console.log("  if filled at mid after fee (original):", rawB.pnlIfFilledAtMidAfterFee, "  if no fees at the ask:", rawB.pnlIfNoFee);
console.log("  by time:", JSON.stringify(rawB.byLeft));
console.log("  by distance:", JSON.stringify(rawB.byDist));
console.log("  by chop:", JSON.stringify(rawB.byChop));
console.log("  by vol:", JSON.stringify(rawB.byVol));

console.log("\n======= PRE-REGISTERED RULES (second half of 162, then HOLDOUT 46) =======");
const names = [...cheapRules.map((r) => r.name), ...postRules.map((r) => r.name)];
for (const name of names) {
  console.log(name);
  prSum("first half ", diagnosis.preRegisteredRules.firstHalf[name]);
  prSum("SECOND HALF", diagnosis.preRegisteredRules.secondHalf[name]);
  prSum("HOLDOUT   ", diagnosis.preRegisteredRules.holdout[name]);
  for (const f of diagnosis.preRegisteredRules.folds) prSum(f.name, f.test[name]);
  console.log("");
}
console.log("Multiple-testing caveat: 16 rules were pre-registered. Even one 'significant' holdout result should be discounted; we would want t>~2 with a consistent sign across the second half, the rolling folds, AND the holdout, not a single lucky cell.");
