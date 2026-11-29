// Replay the frozen Nov 22 "old brain" AI nets (3 x 12x27) on the 162 windows + 46-window holdout.
//
//   node tools/old-brain-replay.mjs
//
// The net's trained target is NOT settlement: it predicts whether that side's bid will hit about +6c
// within 60s before a -6c stop. We score both that target (honest) and settlement (the thing you actually
// get paid on if you hold). Feature vector matches v47-plus aiFeat(), with these gaps vs the live page:
// Coinbase-only price + $4.7 BRTI gap, ~1 tick / 1.3s (live is a faster 4-exchange chart), no order-book
// imbalance, no perp lead, no 30s imbalance (imb5 and imb60 are present; feature 14 is left 0), no chart-brain
// probability (feature 26 = 0). Fair (feature 17) uses a simple Student-t settlement chance, not the page's
// smoothed oneP blend. The nets were frozen 2026-11-22 2:12 PM America/Chicago; these ticks start Nov 26, so
// the 162 and the holdout are both after the freeze (not used to train these weights). Still, features are
// degraded, so treat results as a lower-fidelity out-of-sample test, not proof.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const argv = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const GAP = +argv("gap", 4.7), CONTRACTS = +argv("contracts", 10), MINLEFT = +argv("minleft", 70), MINPX = +argv("minpx", 10), MAXPX = +argv("maxpx", 80);
const EDGE = +argv("edge", 3); // cents of p*100 - ask - fee required
const TICKDIR = path.resolve(HERE, argv("ticks", "../../bot/live"));
const CACHE = path.join(HERE, "../data/results-cache-combined.json");
const ORIG_CACHE = path.join(HERE, "../data/results-cache.json");
const BRAIN = path.resolve(HERE, argv("brain", "../old-brain-v22.json"));
const OUT = path.join(HERE, "../data/old-brain-replay-results.json");
const AIT = 6, AIS = 6, AIH = 60, NI = 27, NH = 12;

const ticks = [];
for (const f of fs.readdirSync(TICKDIR).filter((x) => /^ticks-.*\.csv$/.test(x)).sort()) {
  const lines = fs.readFileSync(path.join(TICKDIR, f), "utf8").trim().split("\n"); const head = lines.shift().split(",");
  for (const ln of lines) { const v = ln.split(","), o = {}; head.forEach((h, i) => (o[h] = h === "ticker" ? v[i] : +v[i])); if (o.ticker && Number.isFinite(o.yesAsk) && Number.isFinite(o.noAsk) && o.btc > 0) ticks.push(o); }
}
ticks.sort((a, b) => a.t - b.t);
const cache = JSON.parse(fs.readFileSync(CACHE, "utf8"));
const origCache = JSON.parse(fs.readFileSync(ORIG_CACHE, "utf8"));
const byWin = new Map(); for (const t of ticks) { const a = byWin.get(t.ticker) || []; a.push(t); byWin.set(t.ticker, a); }
const windows = [...byWin.entries()].map(([tk, ts]) => ({ tk, ts, r: cache[tk], holdout: !(origCache[tk]?.result === "yes" || origCache[tk]?.result === "no") })).filter((w) => (w.r?.result === "yes" || w.r?.result === "no") && w.ts.length >= 300).sort((a, b) => a.ts[0].closeTs - b.ts[0].closeTs);
const allTicks = windows.flatMap((w) => w.ts);
const GT = allTicks.map((t) => t.t), GP = allTicks.map((t) => t.btc + GAP);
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
  volCache.set(key, { v, candle }); return volCache.get(key);
}

const rawBrain = JSON.parse(fs.readFileSync(BRAIN, "utf8"));
const AI = typeof rawBrain.btcAI === "string" ? JSON.parse(rawBrain.btcAI) : rawBrain.btcAI;
if (!AI?.nets?.length) throw new Error("brain missing btcAI.nets");
for (const N of AI.nets) {
  if (!N.W1 || N.W1.length !== NH || N.W1[0].length !== NI || N.W2.length !== NH) throw new Error("unexpected net shape");
}
const netFwd = (N, x) => { const h = N.W1.map((w, j) => Math.tanh(w.reduce((a, v, i) => a + v * x[i], N.b1[j]))); return sgm(h.reduce((a, v, j) => a + v * N.W2[j], N.b2)); };
const aiWts = () => { const w = AI.nets.map((N) => Math.exp(-25 * N.loss)), t = w.reduce((a, b) => a + b, 0); return w.map((v) => v / t); };
const WTS = aiWts();
const aiFwd = (x) => AI.nets.reduce((a, N, i) => a + WTS[i] * netFwd(N, x), 0);

const feeD = (px, c) => Math.ceil(0.07 * c * (px / 100) * (1 - px / 100) * 100 - 1e-9) / 100;
const kfeeC = (px) => 0.07 * (px / 100) * (1 - px / 100) * 100;
const askOf = (t, side) => (side === "up" ? t.yesAsk : t.noAsk);
const bidOf = (t, side) => (side === "up" ? t.yesBid : t.noBid);
const midOf = (t, side) => { const a = askOf(t, side), b = bidOf(t, side); return a > 0 && b > 0 ? (a + b) / 2 : (a > 0 ? a : b); };
const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const sdOf = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };

function aiFeat(sd, now, left, price, useS, t, kWin) {
  const d = sd === "up" ? 1 : -1, a = askOf(t, sd);
  const sig = vol(now).v * price;
  const ret = (s) => {
    const idx = lowerBound(now - s * 1000);
    const q = idx < GT.length && GT[idx] <= now ? GP[idx] : null;
    // find first tick at or after now-s*1000, as hist.find does
    if (q == null || idx >= GT.length) return 0;
    const p0 = GP[idx];
    return clp((price - p0) / (sig * Math.sqrt(s)) * d, -4, 4) / 2;
  };
  const ka = (s) => {
    const cut = now - s * 1000;
    let q = null;
    for (let i = 0; i < kWin.length; i++) { if (kWin[i].t >= cut) { q = kWin[i]; break; } }
    if (!q) return 0;
    const old = sd === "up" ? q.yesAsk : q.noAsk;
    if (!Number.isFinite(old)) return 0;
    return clp((a - old) / 10, -3, 3);
  };
  const k60 = kWin.filter((k) => k.t >= now - 60000);
  const asks = k60.map((k) => (sd === "up" ? k.yesAsk : k.noAsk)).filter(Number.isFinite).concat([a]);
  const mn = Math.min(...asks), mx = Math.max(...asks);
  const loH = lowerBound(now - 300000), hiH = upperBound(now);
  const h5 = [];
  for (let i = loH; i < hiH; i++) h5.push(GP[i]);
  h5.push(price);
  const hi = Math.max(...h5), lo = Math.min(...h5);
  const old = [];
  for (let i = loH; i < hiH; i++) if (GT[i] < now - 10000) old.push(GP[i]);
  const ohi = old.length ? Math.max(...old) : hi, olo = old.length ? Math.min(...old) : lo;
  const s5 = sig * Math.sqrt(300);
  const lo2 = lowerBound(now - 120000);
  const h2t = [], h2p = [];
  for (let i = lo2; i < hiH; i++) { h2t.push(GT[i]); h2p.push(GP[i]); }
  let slope = 0, zs = 0;
  if (h2p.length > 20) {
    const n = h2p.length, mt = h2t.reduce((q, x) => q + x, 0) / n, mp = h2p.reduce((q, x) => q + x, 0) / n;
    let sxy = 0, sxx = 0, v = 0;
    for (let i = 0; i < n; i++) { sxy += (h2t[i] - mt) * (h2p[i] - mp); sxx += (h2t[i] - mt) ** 2; v += (h2p[i] - mp) ** 2; }
    slope = sxx ? clp(sxy / sxx * 120000 / (sig * Math.sqrt(120)) * d, -4, 4) / 2 : 0;
    const sdv = Math.sqrt(v / n) || sig;
    zs = clp((price - mp) / sdv * d, -3, 3) / 1.5;
  }
  const s60 = new Map();
  const lo60 = lowerBound(now - 60000);
  for (let i = lo60; i < hiH; i++) s60.set(Math.floor(GT[i] / 1000), GP[i]);
  const ks = [...s60.keys()].sort((a, b) => a - b);
  let up = 0, dn = 0;
  for (let i = 1; i < ks.length; i++) { const m = s60.get(ks[i]) - s60.get(ks[i - 1]); if (m > 0) up += m; else dn -= m; }
  const rsi = up + dn > 0 ? ((up / (up + dn)) * 2 - 1) * d : 0;
  const brk = price >= ohi && ohi > olo ? 1 : price <= olo && ohi > olo ? -1 : 0;
  const vv = vol(now);
  const regime = vv.candle ? clp(vv.v / vv.candle - 1, -1, 2) : 0;
  const pUp = tcdf4((price - useS) / (sig * Math.sqrt(Math.max(left, 1))));
  const fair = (sd === "up" ? pUp : 1 - pUp) * 100;
  const imb5 = Number.isFinite(t.imb5) ? t.imb5 * d : 0;
  // feature 14 (30s imb), 15 (book imb), 16 (perp), 26 (chart brain) are 0 — not in these ticks
  return [1, ret(3), ret(10), ret(30), ret(60), ret(180), ka(5), ka(15), ka(30), ka(60), mx > mn ? (a - mn) / (mx - mn) * 2 - 1 : 0,
    clp((price - useS) / (sig * Math.sqrt(Math.max(left, 1))) * d, -4, 4) / 2, left / 450 - 1, imb5, 0,
    0, 0, clp((fair - a) / 20, -2, 2),
    hi > lo ? ((price - lo) / (hi - lo) * 2 - 1) * d : 0, clp((hi - price) / s5, 0, 3) / 1.5, clp((price - lo) / s5, 0, 3) / 1.5, brk * d, slope, zs, rsi, regime,
    0];
}

function scalpY(w, i, side, tgt, stop) {
  const t0 = w.ts[i].t, end = t0 + AIH * 1000, winEnd = w.ts[0].closeTs;
  for (let j = i + 1; j < w.ts.length; j++) {
    const t = w.ts[j];
    if (t.t > end || t.t > winEnd) break;
    const bd = bidOf(t, side);
    if (!Number.isFinite(bd)) continue;
    if (bd >= tgt) return { y: 1, exit: bd, how: "target", j };
    if (bd <= stop) return { y: 0, exit: bd, how: "stop", j };
  }
  // expired: last bid at or before end
  let last = null;
  for (let j = i + 1; j < w.ts.length; j++) {
    if (w.ts[j].t > end || w.ts[j].t > winEnd) break;
    const bd = bidOf(w.ts[j], side);
    if (Number.isFinite(bd)) last = { exit: bd, j };
  }
  return { y: 0, exit: last ? last.exit : bidOf(w.ts[i], side), how: "expire", j: last ? last.j : i };
}

function summarizeTrades(trs) {
  const n = trs.length; if (!n) return { trades: 0, wins: 0, winRate: null, pnl: 0, perTrade: null, tStat: null, avgAsk: null, avgP: null };
  const p = trs.map((t) => t.pnl), m = mean(p), sd = sdOf(p), wr = trs.filter((t) => t.won).length / n;
  return { trades: n, wins: trs.filter((t) => t.won).length, winRate: wr, pnl: +trs.reduce((s, t) => s + t.pnl, 0).toFixed(2), perTrade: +m.toFixed(3), tStat: sd ? +(m / (sd / Math.sqrt(n))).toFixed(2) : null, avgAsk: +mean(trs.map((t) => t.ask)).toFixed(2), avgP: +mean(trs.map((t) => t.p)).toFixed(3) };
}

function binCalib(rows, keyP = "p", keyY = "y") {
  const bins = [];
  for (let b = 0; b < 10; b++) {
    const lo = b / 10, hi = (b + 1) / 10;
    const sub = rows.filter((r) => r[keyP] >= lo && r[keyP] < (b === 9 ? 1.01 : hi));
    if (!sub.length) { bins.push({ lo, hi, n: 0 }); continue; }
    bins.push({ lo, hi, n: sub.length, realized: +mean(sub.map((r) => r[keyY])).toFixed(3), avgP: +mean(sub.map((r) => r[keyP])).toFixed(3) });
  }
  const n = rows.length;
  const brier = n ? rows.reduce((s, r) => s + (r[keyP] - r[keyY]) ** 2, 0) / n : null;
  return { n, brier: brier != null ? +brier.toFixed(4) : null, baseRate: n ? +mean(rows.map((r) => r[keyY])).toFixed(4) : null, meanP: n ? +mean(rows.map((r) => r[keyP])).toFixed(4) : null, bins };
}

// Collect every eligible snapshot (every ~2s, same as the live AI) and first qualifying trade per window.
const fires = []; // {holdout, p, y60, ySet, mid, ask, side, tk}
const settleTrades = { orig: [], hold: [] };
const scalpTrades = { orig: [], hold: [] };

for (const w of windows) {
  const wonSet = w.r.result === "yes"; // yes = BTC finished above strike (Up wins)
  let lastSnap = 0, tookSettle = false, tookScalp = false;
  const kWin = w.ts;
  for (let i = 0; i < w.ts.length; i++) {
    const t = w.ts[i];
    const now = t.t, left = (t.closeTs - now) / 1000, price = t.btc + GAP, useS = t.strike;
    if (left < MINLEFT || left > 880) continue;
    if (now - lastSnap < 2000) continue;
    lastSnap = now;
    const midUp = midOf(t, "up");
    if (!(midUp > 0)) continue;
    const cands = [];
    for (const sd of ["up", "down"]) {
      const a = askOf(t, sd), b = bidOf(t, sd);
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
      if (a < MINPX || a > MAXPX) continue;
      if (a - b > 3) continue;
      const x = aiFeat(sd, now, left, price, useS, t, kWin);
      if (x.length !== NI) throw new Error("feat len " + x.length);
      const p = aiFwd(x);
      const tgt = Math.ceil(a + AIT + kfeeC(a) * 2);
      const stop = Math.floor(a - AIS);
      const sc = scalpY(w, i, sd, tgt, stop);
      const ySet = sd === "up" ? (wonSet ? 1 : 0) : (wonSet ? 0 : 1);
      const mid = midOf(t, sd);
      cands.push({ sd, p, a, b, mid, y60: sc.y, ySet, sc, left });
      fires.push({ holdout: !!w.holdout, p, y60: sc.y, ySet, mid: mid / 100, ask: a / 100, side: sd, tk: w.tk, left });
    }
    if (!cands.length) continue;
    // pick higher p (the live AI picks the side with p>=0.6 and the larger p)
    const best = cands.sort((a, b) => b.p - a.p)[0];
    const fillTick = w.ts[i + 1] || t;
    if (!tookSettle) {
      const fill = askOf(fillTick, best.sd);
      if (Number.isFinite(fill) && fill >= MINPX && fill <= MAXPX) {
        const fee = feeD(fill, CONTRACTS);
        const ev = best.p * 100 - fill - fee / CONTRACTS * 100;
        if (ev >= EDGE) {
          const won = best.sd === "up" ? wonSet : !wonSet;
          const cost = fill * CONTRACTS / 100 + fee;
          const rec = { tk: w.tk, side: best.sd, p: best.p, ask: fill, fee, won, pnl: (won ? CONTRACTS : 0) - cost, left: best.left, ev };
          (w.holdout ? settleTrades.hold : settleTrades.orig).push(rec);
          tookSettle = true;
        }
      }
    }
    if (!tookScalp && best.p >= 0.6) {
      const fill = askOf(fillTick, best.sd);
      if (Number.isFinite(fill) && fill >= MINPX && fill <= MAXPX) {
        const sc = scalpY(w, i + 1 <= w.ts.length - 1 ? i : i, best.sd, Math.ceil(fill + AIT + kfeeC(fill) * 2), Math.floor(fill - AIS));
        const feeIn = feeD(fill, CONTRACTS);
        const feeOut = sc.exit != null ? feeD(sc.exit, CONTRACTS) : 0;
        const pnl = (sc.exit - fill) * CONTRACTS / 100 - feeIn - feeOut;
        const rec = { tk: w.tk, side: best.sd, p: best.p, ask: fill, exit: sc.exit, how: sc.how, y60: sc.y, won: pnl > 0, pnl, left: best.left };
        (w.holdout ? scalpTrades.hold : scalpTrades.orig).push(rec);
        tookScalp = true;
      }
    }
  }
}

function splitFires(pred) { return { all: fires.filter(pred), orig: fires.filter((r) => pred(r) && !r.holdout), hold: fires.filter((r) => pred(r) && r.holdout) }; }
const allF = splitFires(() => true);

function packCalib(rows) {
  const vs60 = binCalib(rows, "p", "y60");
  const vsSet = binCalib(rows, "p", "ySet");
  const midSet = binCalib(rows.map((r) => ({ p: r.mid, y: r.ySet })), "p", "y");
  // does (p - mid) predict (ySet - mid)?
  let num = 0, denP = 0, denY = 0, n = 0;
  for (const r of rows) {
    if (!(r.mid > 0)) continue;
    const x = r.p - r.mid, y = r.ySet - r.mid;
    num += x * y; denP += x * x; denY += y * y; n++;
  }
  const corr = denP && denY ? num / Math.sqrt(denP * denY) : null;
  return { n: rows.length, vs60sTarget: vs60, vsSettlement: vsSet, kalshiMidVsSettlement: midSet, modelMinusMidCorrVsSettlement: corr != null ? +corr.toFixed(3) : null };
}

function half(arr) { const n = Math.floor(arr.length / 2); return { first: arr.slice(0, n), second: arr.slice(n) }; }
const origWin = windows.filter((w) => !w.holdout);
const holdWin = windows.filter((w) => w.holdout);
const origFires = fires.filter((r) => !r.holdout);
const holdFires = fires.filter((r) => r.holdout);
// tick-level first/second half by original windows' time order: tag fires by ticker set
const H = half(origWin);
const firstTk = new Set(H.first.map((w) => w.tk)), secondTk = new Set(H.second.map((w) => w.tk));

function highP(rows, th) {
  const sub = rows.filter((r) => r.p >= th);
  if (!sub.length) return { n: 0, th };
  return { th, n: sub.length, realized60: +mean(sub.map((r) => r.y60)).toFixed(3), realizedSettle: +mean(sub.map((r) => r.ySet)).toFixed(3), avgP: +mean(sub.map((r) => r.p)).toFixed(3), avgAsk: +mean(sub.map((r) => r.ask * 100)).toFixed(1) };
}

const out = {
  generatedAt: new Date().toISOString(),
  brain: { file: path.basename(BRAIN), exportT: rawBrain.t, nets: AI.nets.length, learnSteps: AI.n, oosKept: (AI.oos || []).length, input: NI, hidden: NH, output: "sigmoid P(side bid hits +~6c within 60s before -6c stop), ensemble of 3 nets" },
  limits: { gapAddedToCoinbase: GAP, missingFeatures: ["imb30 (feat 14=0)", "order-book imb (15=0)", "perp lead (16=0)", "chart-brain P (26=0)"], fairFeature: "simple tcdf settlement P, not the page oneP blend", ticks: "Coinbase-only ~1.3s; live page is 4-exchange ~5Hz", freezeNote: "Nets frozen Nov 22, 2026 2:12 PM America/Chicago. These windows start Nov 26, so they were not used to train these weights. Feature reconstruction is still degraded." },
  windows: { original: origWin.length, holdout: holdWin.length, firstHalf: H.first.length, secondHalf: H.second.length, ticks: allTicks.length, snapshots: fires.length, origFrom: origWin[0] ? new Date(origWin[0].ts[0].t).toISOString() : null, origTo: origWin[0] ? new Date(origWin.at(-1).ts.at(-1).t).toISOString() : null, holdoutFrom: holdWin[0] ? new Date(holdWin[0].ts[0].t).toISOString() : null, holdoutTo: holdWin[0] ? new Date(holdWin.at(-1).ts.at(-1).t).toISOString() : null },
  calibration: {
    original162: packCalib(origFires),
    firstHalf: packCalib(origFires.filter((r) => firstTk.has(r.tk))),
    secondHalf: packCalib(origFires.filter((r) => secondTk.has(r.tk))),
    holdout46: packCalib(holdFires),
    highP: {
      original162: [0.6, 0.7, 0.8, 0.85, 0.9].map((th) => highP(origFires, th)),
      holdout46: [0.6, 0.7, 0.8, 0.85, 0.9].map((th) => highP(holdFires, th)),
    },
  },
  settlementPnL: {
    note: "One trade per window, 10 contracts, fill next tick's ask, taker fee rounded up, hold to settlement, when ensemble p*100 - ask - fee >= 3c. WARNING: p is a 60s +6c-hit chance, not a settlement-win chance — this is the test that was requested, and it is a category mismatch.",
    firstHalf: summarizeTrades(settleTrades.orig.filter((t) => firstTk.has(t.tk))),
    secondHalf: summarizeTrades(settleTrades.orig.filter((t) => secondTk.has(t.tk))),
    original162: summarizeTrades(settleTrades.orig),
    holdout46: summarizeTrades(settleTrades.hold),
  },
  scalpPnL: {
    note: "Closer to how the net was trained and how the old AI entered: first time in the window that p>=0.60, buy, exit at +~6c target, -6c stop, or 60s bid (fees both ways). Not hold-to-settlement.",
    firstHalf: summarizeTrades(scalpTrades.orig.filter((t) => firstTk.has(t.tk))),
    secondHalf: summarizeTrades(scalpTrades.orig.filter((t) => secondTk.has(t.tk))),
    original162: summarizeTrades(scalpTrades.orig),
    holdout46: summarizeTrades(scalpTrades.hold),
  },
};

fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log(`Windows orig ${out.windows.original} holdout ${out.windows.holdout}, snapshots ${out.windows.snapshots}.`);
console.log("Freeze:", out.limits.freezeNote);
console.log("\nCalibration (p vs 60s +6c target, then vs settlement, vs Kalshi mid vs settlement):");
for (const name of ["original162", "firstHalf", "secondHalf", "holdout46"]) {
  const c = out.calibration[name];
  console.log(`  ${name}: n=${c.n}  Brier60=${c.vs60sTarget.brier} (base ${c.vs60sTarget.baseRate}, meanP ${c.vs60sTarget.meanP})  BrierSettle=${c.vsSettlement.brier} (base ${c.vsSettlement.baseRate})  midBrierSettle=${c.kalshiMidVsSettlement.brier}  (p-mid) corr=${c.modelMinusMidCorrVsSettlement}`);
}
console.log("\nHigh-p snapshots:");
for (const name of ["original162", "holdout46"]) {
  console.log("  " + name, out.calibration.highP[name]);
}
console.log("\nSettlement hold P&L (mismatched target, requested test):");
for (const name of ["firstHalf", "secondHalf", "original162", "holdout46"]) {
  const s = out.settlementPnL[name];
  console.log(`  ${name}: trades=${s.trades} wins=${s.wins} wr=${s.winRate != null ? (s.winRate * 100).toFixed(1) + "%" : "—"} avgAsk=${s.avgAsk} avgP=${s.avgP} PnL=$${s.pnl} per=$${s.perTrade} t=${s.tStat}`);
}
console.log("\n60s scalp P&L (closer to the net's job):");
for (const name of ["firstHalf", "secondHalf", "original162", "holdout46"]) {
  const s = out.scalpPnL[name];
  console.log(`  ${name}: trades=${s.trades} wins=${s.wins} wr=${s.winRate != null ? (s.winRate * 100).toFixed(1) + "%" : "—"} avgAsk=${s.avgAsk} avgP=${s.avgP} PnL=$${s.pnl} per=$${s.perTrade} t=${s.tStat}`);
}
console.log("\nWrote", OUT);
