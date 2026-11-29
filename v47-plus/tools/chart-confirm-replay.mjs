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
const TICKDIR = path.resolve(HERE, argv("ticks", "../../bot/live")), CACHE = path.join(HERE, "../data/results-cache.json");
const OUT = path.join(HERE, "../data/chart-confirm-replay-results.json");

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
const windows = [...byWin.entries()].map(([tk, ts]) => ({ tk, ts, r: cache[tk] })).filter((w) => (w.r?.result === "yes" || w.r?.result === "no") && w.ts.length >= 300).sort((a, b) => a.ts[0].closeTs - b.ts[0].closeTs);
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
const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1), sdOf = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
function summarize(trs) {
  const n = trs.length; if (!n) return { trades: 0, wins: 0, winRate: null, pnl: 0, perTrade: null, tStat: null, avgAsk: null };
  const p = trs.map((t) => t.pnl), m = mean(p), sd = sdOf(p), wr = trs.filter((t) => t.won).length / n;
  return { trades: n, wins: trs.filter((t) => t.won).length, winRate: +wr.toFixed(3), avgAsk: +mean(trs.map((t) => t.ask)).toFixed(1), pnl: +p.reduce((s, x) => s + x, 0).toFixed(2), perTrade: +m.toFixed(3), tStat: n > 1 && sd > 0 ? +(m / (sd / Math.sqrt(n))).toFixed(2) : null };
}

// Walk every tick, tracking chart momentum the same way the live gate does, and find the first qualifying box read.
function findBox(w, { useEdge, useChart }) {
  const rd = w.rd, ts = w.ts, n = ts.length, sign = (d) => (d > 0 ? 1 : d < 0 ? -1 : 0);
  let lastCross = 0, crosses = [], winSign = 0, momDir = 0, momSince = 0, lastRev = 0, flatSince = 0;
  const blocks = {};
  const no = (k) => { blocks[k] = (blocks[k] || 0) + 1; };
  for (let k = 1; k < n - 1; k++) {
    const q = rd[k], t = ts[k], now = t.t, price = q.price;
    const s = sign(q.d);
    if (s && !winSign) winSign = s;
    else if (s && s !== winSign) { lastCross = now; crosses.push(now); winSign = s; }
    crosses = crosses.filter((x) => now - x < GATE.chopSec * 1000);

    const i0 = lowerBound(now - GATE.chartMomSec * 1000);
    let mom = null;
    if (i0 < q.gi && now - GT[i0] >= GATE.chartMomSec * 1000 * 0.6) mom = price - GP[i0];
    const dir = (mom == null || !Number.isFinite(mom)) ? 0 : (mom > GATE.chartMinMove ? 1 : mom < -GATE.chartMinMove ? -1 : 0);
    if (dir && dir !== momDir) { if (momDir) lastRev = now; momDir = dir; momSince = now; flatSince = 0; }
    else if (dir && dir === momDir) flatSince = 0;
    else if (!dir && momDir) { if (!flatSince) flatSince = now; if (now - flatSince > GATE.chartHoldSec * 1000) { momDir = 0; momSince = 0; } }

    if (q.left < MINLEFT) continue;
    const fw = q.fwFire ? q.fwSide : null;
    const fl = q.ok && q.pl != null && q.pl >= 0.6 ? (q.dir > 0 ? "up" : "down") : null;
    const side = fl || fw;
    if (!side) continue;
    const ask = askOf(t, side), bid = bidOf(t, side);
    if (!(ask >= MINPX && ask <= MAXPX) || bid == null || ask - bid > 3) { no("price/spread"); continue; }

    if (lastCross && now - lastCross < GATE.confirmSec * 1000) { no("just crossed"); continue; }
    if (crosses.length >= GATE.chopN) { no("chop"); continue; }

    if (useEdge) {
      if (q.fair == null) { no("model not ready"); continue; }
      const onUp = q.d > 0, fair = ((side === "up") === onUp) ? q.fair : 1 - q.fair;
      const fillAsk = askOf(ts[k + 1], side); if (!(fillAsk > 0)) { no("no fill ask"); continue; }
      const edge = fair * 100 - fillAsk - feeD(fillAsk, 1) * 100;
      const inBand = fillAsk >= GATE.avoidLo && fillAsk <= GATE.avoidHi, need = inBand ? GATE.avoidNeedEdge : GATE.minEdge;
      if (edge < need) { no(inBand ? "near-50c price" : "edge after fees"); continue; }
    }

    if (useChart) {
      if (mom == null) { no("chart not ready"); continue; }
      const want = side === "up" ? 1 : -1;
      if (momDir !== want) { no("chart disagrees"); continue; }
      if (!(momSince && now - momSince >= GATE.chartHoldSec * 1000)) { no("hold check"); continue; }
      if (lastRev && now - lastRev < GATE.chartRevSec * 1000) { no("chart reversed"); continue; }
    }

    const f = ts[k + 1], fill = askOf(f, side); if (!(fill >= MINPX && fill <= MAXPX)) { no("fill band"); continue; }
    const buyCost = fill * CONTRACTS / 100 + feeD(fill, CONTRACTS);
    const won = (w.up ? "up" : "down") === side;
    return { k, side, ask: fill, won, pnl: (won ? CONTRACTS : 0) - buyCost, src: fl && fw ? "both" : fl ? "learner" : "watch", left: q.left, blocks };
  }
  return { k: null, blocks };
}

const half = Math.floor(windows.length / 2);
const trainWin = windows.slice(0, half), testWin = windows.slice(half);
const variants = [
  { name: "raw box (cross+chop only)", useEdge: false, useChart: false },
  { name: "before (PLUS guards, no chart gate)", useEdge: true, useChart: false },
  { name: "after (PLUS guards + chart gate)", useEdge: true, useChart: true },
];

function run(ws, rule) {
  const trs = [], blocks = {};
  for (const w of ws) {
    const e = findBox(w, rule);
    for (const [k, n] of Object.entries(e.blocks || {})) blocks[k] = (blocks[k] || 0) + n;
    if (e.k == null) continue;
    trs.push({ tk: w.tk, side: e.side, ask: e.ask, won: e.won, pnl: e.pnl, src: e.src, left: e.left });
  }
  return { ...summarize(trs), blocks, tradesDetail: trs.map((t) => ({ tk: t.tk, side: t.side, ask: t.ask, won: t.won, pnl: +t.pnl.toFixed(3), src: t.src, left: Math.round(t.left) })) };
}

const out = {
  generated: new Date().toISOString(),
  windows: windows.length,
  ticks: allTicks.length,
  train: { windows: trainWin.length, from: new Date(trainWin[0].ts[0].t).toISOString(), to: new Date(trainWin.at(-1).ts.at(-1).t).toISOString() },
  test: { windows: testWin.length, from: new Date(testWin[0].ts[0].t).toISOString(), to: new Date(testWin.at(-1).ts.at(-1).t).toISOString() },
  settings: { gapAddedToCoinbase: GAP, contracts: CONTRACTS, minLeftSec: MINLEFT, priceBand: [MINPX, MAXPX], fills: "next tick ask, taker fee, hold to settlement", gate: GATE, note: "Coinbase-only ticks ~1/1.3s; live page is a 4-exchange ~5 Hz chart. 2.5s hold is ~2 ticks here." },
  results: {},
};
for (const rule of variants) {
  out.results[rule.name] = { firstHalf: run(trainWin, rule), secondHalf: run(testWin, rule), all: run(windows, rule) };
}

fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log("Wrote", OUT);
console.log(`Windows ${out.windows}, ticks ${out.ticks}. First half ${out.train.windows} (${out.train.from} → ${out.train.to}), second ${out.test.windows} (${out.test.from} → ${out.test.to}).`);
console.log("Gap +$" + GAP + " on Coinbase, " + CONTRACTS + " contracts, fill 1 tick late at ask, hold to settlement, fees included.");
console.log("");
const fmt = (h) => h.trades ? `${h.trades} trades, ${h.wins} wins (${(h.winRate * 100).toFixed(1)}%), P&L $${h.pnl.toFixed(2)} ($${h.perTrade.toFixed(3)}/trade, t=${h.tStat}), avg ask ${h.avgAsk}c` : "0 trades";
const blk = (h) => Object.entries(h.blocks || {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n}× ${k}`).join(", ") || "none";
for (const [name, v] of Object.entries(out.results)) {
  console.log(name);
  console.log("  first half :", fmt(v.firstHalf));
  console.log("  SECOND HALF:", fmt(v.secondHalf), "  ← the number that matters");
  console.log("  all        :", fmt(v.all));
  console.log("  skipped (all windows, first qualifying attempt per window not counted):", blk(v.all));
  console.log("");
}
console.log("Honest caveat: this is not the live 4-exchange chart. A rule that looks good here can still lose live, and a rule that looks flat here might trade differently on a faster feed.");
