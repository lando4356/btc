#!/usr/bin/env node
// Backtest candle-pattern / run-length / swing-trend / pro-chart-reader signals
// on 1m (and aggregated 5m+) BTC history. Train/holdout split, vs 50/50 and fees,
// and vs Kalshi implied when tick files have a mid at 7:00 left.
// Usage: node tools/pattern-report.mjs [candle-json] [tick-dir]
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  BE50, FEE, color, runLength, swingTrendLine, aggregate, candlePatterns,
  proChartRead, readAllTimeframes, traderSummary,
} from "../pro-chart-reader.mjs";

const __dir = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dir, "..");
const CHI = "America/Chicago";
const CACHE = process.env.CANDLE_CACHE || "/workspace/candle-cache";

function loadCandles() {
  const arg = process.argv[2] && !process.argv[2].endsWith(".csv") && !fs.statSync(process.argv[2], { throwIfNoEntry: false })?.isDirectory?.()
    ? process.argv[2] : null;
  const candidates = [
    arg,
    path.join(CACHE, "btc-1m-coinbase.json"),
    path.join(CACHE, "btc-1m-binanceus.json"),
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      const rows = JSON.parse(fs.readFileSync(p, "utf8"));
      return { path: p, rows };
    }
  }
  throw new Error("No 1m candle JSON found. Put one at /workspace/candle-cache/btc-1m-coinbase.json");
}

function fillGaps(rows, fallbackPath) {
  if (!fallbackPath || !fs.existsSync(fallbackPath)) return rows;
  const fb = JSON.parse(fs.readFileSync(fallbackPath, "utf8"));
  const map = new Map(rows.map((r) => [r.t, r]));
  let filled = 0;
  for (const r of fb) if (!map.has(r.t)) { map.set(r.t, r); filled++; }
  const out = [...map.values()].sort((a, b) => a.t - b.t);
  return { rows: out, filled };
}

function findTickDirs() {
  const arg = process.argv.find((a, i) => i >= 2 && fs.existsSync(a) && fs.statSync(a).isDirectory());
  const roots = [arg, path.join(ROOT, "..", "bot", "live"), path.join(ROOT, "..", "bot", "archive")].filter(Boolean);
  const files = [];
  for (const r of roots) {
    if (!fs.existsSync(r)) continue;
    const walk = (d) => {
      for (const name of fs.readdirSync(d)) {
        const p = path.join(d, name);
        const st = fs.statSync(p);
        if (st.isDirectory() && !name.startsWith(".")) walk(p);
        else if (/ticks-.*\.csv$/.test(name)) files.push(p);
      }
    };
    walk(r);
  }
  return [...new Set(files)];
}

function loadKalshi(files) {
  const wins = new Map();
  for (const f of files) {
    const txt = fs.readFileSync(f, "utf8");
    const lines = txt.trim().split("\n");
    if (lines.length < 2) continue;
    const head = lines[0].split(",");
    const idx = Object.fromEntries(head.map((h, i) => [h.trim(), i]));
    if (idx.t == null || idx.closeTs == null || idx.strike == null) continue;
    for (let i = 1; i < lines.length; i++) {
      const c = lines[i].split(",");
      const t = +c[idx.t], closeTs = +c[idx.closeTs], strike = +c[idx.strike], btc = +c[idx.btc];
      if (!t || !closeTs || !strike || !btc) continue;
      const yb = idx.yesBid != null ? +c[idx.yesBid] : NaN;
      const ya = idx.yesAsk != null ? +c[idx.yesAsk] : NaN;
      const mid = Number.isFinite(yb) && Number.isFinite(ya) ? (yb + ya) / 2 / 100 : null;
      const id = closeTs + ":" + strike;
      let w = wins.get(id);
      if (!w) {
        w = { closeTs, strike, ticker: idx.ticker != null ? c[idx.ticker] : "", samples: [], lastBtc: btc, lastT: t };
        wins.set(id, w);
      }
      if (t > w.lastT && t <= closeTs) { w.lastBtc = btc; w.lastT = t; }
      const left = (closeTs - t) / 1000;
      if (Math.abs(left - 420) <= 20 && mid != null) {
        if (!w.at7 || Math.abs((closeTs - t) / 1000 - 420) < Math.abs(w.at7.left - 420)) {
          w.at7 = { t, left, mid, btc, yesBid: yb, yesAsk: ya };
        }
      }
    }
  }
  const out = [];
  for (const w of wins.values()) {
    if (w.lastBtc == null) continue;
    w.settleUp = w.lastBtc > w.strike;
    out.push(w);
  }
  return out;
}

function splitIdx(n, frac = 0.8) {
  const cut = Math.floor(n * frac);
  return { cut, isTrain: (i) => i < cut, isHold: (i) => i >= cut };
}

function fmtPct(p, digits = 1) {
  if (p == null || !Number.isFinite(p)) return "—";
  return (p * 100).toFixed(digits) + "%";
}

function se(p, n) {
  if (!n || p == null) return null;
  return Math.sqrt(p * (1 - p) / n);
}

function verdict(p, n, be = BE50) {
  if (!n || n < 80) return "too few (n<" + (n || 0) + ")";
  if (n < 200 && Math.abs(p - 0.5) < 2 * (se(p, n) || 1)) return "noise (small n, CI crosses 50%)";
  const s = se(p, n) || 0;
  if (p - 0.5 > 2 * s && p > be) return "real edge (holdout > 50% and > fee breakeven)";
  if (p - 0.5 > 2 * s) return "beats 50% but not fees at 50¢";
  if (0.5 - p > 2 * s) return "fades / mean-reverts (below 50%)";
  return "noise (indistinguishable from 50%)";
}

function acc(h, n) { return n ? h / n : null; }

function main() {
  const loaded = loadCandles();
  let rows = loaded.rows;
  const fb = path.join(CACHE, "btc-1m-binanceus.json");
  if (loaded.path.includes("coinbase") && fs.existsSync(fb)) {
    const r = fillGaps(rows, fb);
    if (r.filled) {
      rows = r.rows;
      console.log("Filled", r.filled, "Coinbase gaps from Binance.US");
    }
  }
  const t0 = rows[0].t, t1 = rows[rows.length - 1].t;
  const days = (t1 - t0) / 86400;
  console.log("Candles:", loaded.path, "n=" + rows.length, "days=" + days.toFixed(1));
  console.log("Range:", new Date(t0 * 1000).toISOString(), "->", new Date(t1 * 1000).toISOString());
  console.log("Fee breakeven at a 50¢ taker:", fmtPct(BE50), "(fee 0.07*P*(1-P))");
  console.log("Split: first 80% of time = train, last 20% = holdout. Hit = predicted direction matches the target.\n");

  const cutT = t0 + (t1 - t0) * 0.8;
  const isHold = (t) => t >= cutT;
  const tag = (t) => (isHold(t) ? "hold" : "train");

  // ---------- RUN LENGTHS ----------
  const runStats = { "1m": {}, "5m": {} };
  function bumpRun(tf, dirLab, n, turn, cont1, cont5, settle, split) {
    const key = dirLab + ":" + n;
    for (const sp of [split, "all"]) {
      const box = (runStats[tf][sp] = runStats[tf][sp] || {});
      const s = (box[key] = box[key] || { n: 0, turn: 0, cont1: 0, c1n: 0, cont5: 0, c5n: 0, settle: 0, sn: 0, dir: dirLab, len: n });
      s.n++;
      if (turn) s.turn++;
      if (cont1 != null) { s.c1n++; if (cont1) s.cont1++; }
      if (cont5 != null) { s.c5n++; if (cont5) s.cont5++; }
      if (settle != null) { s.sn++; if (settle) s.settle++; }
    }
  }
  const finished = { "1m": { green: [], red: [] }, "5m": { green: [], red: [] } };

  function scanRuns(bars, tf, stepSec) {
    for (let i = 2; i < bars.length - 6; i++) {
      const r = runLength(bars, i);
      if (!r.n || !r.dir) continue;
      const next = color(bars[i + 1]);
      const turn = next != null && next !== 0 && next !== r.dir;
      let c1 = null, c5 = null;
      if (i + 1 < bars.length) c1 = Math.sign(bars[i + 1].c - bars[i].c) === r.dir;
      if (i + Math.max(1, Math.round(300 / stepSec)) < bars.length) {
        const j = i + Math.max(1, Math.round(300 / stepSec));
        c5 = Math.sign(bars[j].c - bars[i].c) === r.dir;
      }
      const closeTs = Math.floor(bars[i].t / 900) * 900 + 900;
      let settle = null;
      // remaining to window end
      const endT = closeTs;
      let endBar = null;
      for (let k = i; k < bars.length && bars[k].t < endT; k++) endBar = bars[k];
      // use last close before window end; if 1m, find exact
      if (endBar && endT - bars[i].t >= stepSec) settle = Math.sign(endBar.c - bars[i].c) === r.dir;
      const lab = r.dir > 0 ? "green" : "red";
      const capped = Math.min(r.n, 15);
      bumpRun(tf, lab, capped, turn, c1, c5, settle, tag(bars[i].t));
      // finished run length (when next is opposite)
      if (turn) finished[tf][lab].push(r.n);
    }
  }
  scanRuns(rows, "1m", 60);
  const rows5 = aggregate(rows, 300);
  scanRuns(rows5, "5m", 300);

  function printRuns(tf) {
    console.log("\n========== RUN LENGTHS  " + tf + "  (P(next candle flips color | run of n), holdout) ==========");
    const hold = runStats[tf].hold || {};
    const train = runStats[tf].train || {};
    console.log("n  color   hold N  P(turn)  P(next 1 bar continues)  P(next ~5m continues)  P(rest of 15m window continues)  train P(turn)  verdict");
    for (const col of ["red", "green"]) {
      for (let n = 1; n <= 12; n++) {
        const h = hold[col + ":" + n], tr = train[col + ":" + n];
        if (!h || h.n < 30) continue;
        const pt = h.turn / h.n, pc1 = acc(h.cont1, h.c1n), pc5 = acc(h.cont5, h.c5n), ps = acc(h.settle, h.sn);
        const tpt = tr && tr.n ? tr.turn / tr.n : null;
        console.log(
          String(n).padStart(2),
          col.padEnd(6),
          String(h.n).padStart(7),
          fmtPct(pt).padStart(8),
          fmtPct(pc1).padStart(24),
          fmtPct(pc5).padStart(22),
          fmtPct(ps).padStart(32),
          fmtPct(tpt).padStart(13),
          "  " + verdict(1 - pt, h.n) // "turn" being high means fade, not follow
        );
      }
    }
    for (const col of ["red", "green"]) {
      const arr = finished[tf][col];
      if (!arr.length) continue;
      const s = [...arr].sort((a, b) => a - b);
      const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
      const med = s[Math.floor(s.length / 2)];
      const p90 = s[Math.floor(s.length * 0.9)];
      console.log(`Finished ${col} ${tf} runs: n=${arr.length}  mean=${mean.toFixed(2)}  median=${med}  p90=${p90}  max=${s[s.length - 1]}`);
    }
  }
  printRuns("1m");
  printRuns("5m");

  // ---------- SWING TREND LINE ----------
  console.log("\n========== SWING TREND LINE (lowest low → highest high, dir = up if low came first) ==========");
  const tlStats = {};
  function bumpTL(name, hitRemain, hitSettle, split, mid, kalshiHit) {
    for (const sp of [split, "all"]) {
      const s = (tlStats[name] = tlStats[name] || {});
      const b = (s[sp] = s[sp] || { n: 0, remain: 0, settle: 0, kn: 0, kHit: 0, kEdge: 0 });
      b.n++;
      if (hitRemain) b.remain++;
      if (hitSettle) b.settle++;
      if (mid != null) {
        b.kn++;
        if (kalshiHit) b.kHit++;
        // edge vs buying the side at mid: if we say up, we buy yes at mid
      }
    }
  }
  // Evaluate at each 15m window, at 7:00 left and at every 3rd minute, using only bars so far.
  const windows = [];
  const firstWin = Math.ceil(rows[0].t / 900) * 900;
  const lastWin = Math.floor(rows[rows.length - 1].t / 900) * 900;
  const byT = new Map(rows.map((r, i) => [r.t, i]));
  function idxAtOrBefore(t) {
    if (byT.has(t)) return byT.get(t);
    let i = Math.max(0, Math.floor((t - rows[0].t) / 60));
    i = Math.min(i, rows.length - 1);
    while (i + 1 < rows.length && rows[i + 1].t <= t) i++;
    while (i > 0 && rows[i].t > t) i--;
    return rows[i].t <= t ? i : -1;
  }
  for (let ws = firstWin; ws < lastWin; ws += 900) {
    const we = ws + 900;
    const iEnd = idxAtOrBefore(we - 60);
    const iOpen = idxAtOrBefore(ws);
    if (iEnd < 0 || iOpen < 0 || iEnd - iOpen < 5) continue;
    const settleClose = rows[iEnd].c;
    const openPx = rows[iOpen].o != null ? rows[iOpen].o : rows[iOpen].c;
    const settleUpOpen = settleClose > openPx;
    windows.push({ ws, we, iOpen, iEnd, openPx, settleClose, settleUpOpen });
  }
  console.log("15-min windows in candle history:", windows.length, "  holdout starts", new Date(cutT * 1000).toISOString());

  function evalLineAt(i, look, we, openPx, settleClose) {
    const i0 = Math.max(0, i - look + 1);
    const tl = swingTrendLine(rows, i0, i);
    if (!tl.dir) return null;
    const remainHit = Math.sign(settleClose - rows[i].c) === tl.dir || (settleClose === rows[i].c && false);
    const remain = Math.sign(settleClose - rows[i].c);
    const settleHit = Math.sign(settleClose - openPx) === tl.dir;
    return { tl, remainHit: remain === tl.dir, settleHit };
  }

  for (const w of windows) {
    const split = tag(w.ws);
    // at 7:00 left: last complete 1m starts at we-480
    const i7 = idxAtOrBefore(w.we - 480);
    if (i7 >= w.iOpen) {
      for (const look of [10, 15, 30]) {
        const ev = evalLineAt(i7, look, w.we, w.openPx, w.settleClose);
        if (ev) bumpTL("look" + look + "@7m", ev.remainHit, ev.settleHit, split);
      }
      const evW = (() => {
        const tl = swingTrendLine(rows, w.iOpen, i7);
        if (!tl.dir) return null;
        return {
          remainHit: Math.sign(w.settleClose - rows[i7].c) === tl.dir,
          settleHit: Math.sign(w.settleClose - w.openPx) === tl.dir,
        };
      })();
      if (evW) bumpTL("windowLine@7m", evW.remainHit, evW.settleHit, split);
    }
  }

  function printTL() {
    console.log("name".padEnd(22), "split".padEnd(7), "n".padStart(6), "P(matches remaining move)".padStart(28), "P(matches settle vs window-open)".padStart(34), "verdict");
    for (const name of Object.keys(tlStats)) {
      for (const sp of ["train", "hold"]) {
        const b = tlStats[name][sp];
        if (!b || !b.n) continue;
        const pr = acc(b.remain, b.n), ps = acc(b.settle, b.n);
        console.log(name.padEnd(22), sp.padEnd(7), String(b.n).padStart(6), fmtPct(pr).padStart(28), fmtPct(ps).padStart(34), "  " + verdict(ps, b.n));
      }
    }
  }
  printTL();

  // ---------- CLASSIC PATTERNS ----------
  console.log("\n========== CLASSIC CANDLE PATTERNS (1m close; targets: next 1m, next 5m, 15m-window remaining) ==========");
  const patStats = {};
  for (let i = 30; i < rows.length - 6; i++) {
    const pats = candlePatterns(rows, i);
    if (!pats.length) continue;
    const split = tag(rows[i].t);
    const d1 = Math.sign(rows[i + 1].c - rows[i].c);
    const j5 = Math.min(rows.length - 1, i + 5);
    const d5 = Math.sign(rows[j5].c - rows[i].c);
    const we = Math.floor(rows[i].t / 900) * 900 + 900;
    const iE = idxAtOrBefore(we - 60);
    const dW = iE > i ? Math.sign(rows[iE].c - rows[i].c) : 0;
    for (const p of pats) {
      if (!p.dir) continue; // skip doji as a directional bet
      const s = (patStats[p.name] = patStats[p.name] || { train: { n: 0, h1: 0, h5: 0, hw: 0 }, hold: { n: 0, h1: 0, h5: 0, hw: 0 } });
      const b = s[split];
      b.n++;
      if (d1 === p.dir) b.h1++;
      if (d5 === p.dir) b.h5++;
      if (dW === p.dir) b.hw++;
    }
  }
  console.log("pattern".padEnd(16), "split".padEnd(7), "n".padStart(7), "next 1m".padStart(10), "next 5m".padStart(10), "rest of 15m".padStart(14), "verdict (15m, holdout/fees)");
  for (const name of Object.keys(patStats)) {
    for (const sp of ["train", "hold"]) {
      const b = patStats[name][sp];
      if (!b || !b.n) continue;
      const p1 = acc(b.h1, b.n), p5 = acc(b.h5, b.n), pw = acc(b.hw, b.n);
      console.log(name.padEnd(16), sp.padEnd(7), String(b.n).padStart(7), fmtPct(p1).padStart(10), fmtPct(p5).padStart(10), fmtPct(pw).padStart(14), sp === "hold" ? "  " + verdict(pw, b.n) : "");
    }
  }

  // ---------- PRO READER AT 7:00 LEFT ----------
  console.log("\n========== PRO CHART READER  (locked at 7:00 left, completed 1m bars only) ==========");
  const kalshi = loadKalshi(findTickDirs());
  const kByClose = new Map();
  for (const w of kalshi) kByClose.set(w.closeTs, w); // closeTs is ms
  console.log("Kalshi tick windows loaded:", kalshi.length, "  with a mid near 7:00 left:", kalshi.filter((w) => w.at7).length);
  console.log("Caveat: Kalshi's price at 7:00 left exists only on days we recorded ticks (late Nov). The 12-week backtest uses window-open as a proxy strike and candle close as settle.");

  const pro = { train: { n: 0, hit: 0, unclear: 0 }, hold: { n: 0, hit: 0, unclear: 0 } };
  const buckets = { train: {}, hold: {} };
  const kalshi7 = { n: 0, hit: 0, beatMid: 0, edgeSum: 0, midSum: 0, costSum: 0 };
  const simple = { train: { n: 0, hit: 0 }, hold: { n: 0, hit: 0 } };
  const proEvents = [];

  // Need history before each window — use all bars up to i7
  for (const w of windows) {
    const i7 = idxAtOrBefore(w.we - 480);
    if (i7 < 50) continue;
    const now = w.we - 420;
    const hist = rows.slice(0, i7 + 1);
    const read = proChartRead({
      candles1m: hist,
      now,
      closeTs: w.we,
      strike: w.openPx,
      lockLeftSec: 420,
    });
    const split = tag(w.ws);
    const settleAbove = w.settleClose > w.openPx;
    const box = pro[split];
    if (!read.dir) { box.unclear++; continue; }
    box.n++;
    const hit = (read.dir > 0) === settleAbove;
    if (hit) box.hit++;
    const buck = String(Math.min(90, Math.floor(read.conf / 10) * 10));
    const bb = (buckets[split][buck] = buckets[split][buck] || { n: 0, hit: 0, conf: 0 });
    bb.n++; if (hit) bb.hit++; bb.conf += read.conf;
    if (read.simpleTrend) {
      simple[split].n++;
      if ((read.simpleTrend > 0) === settleAbove) simple[split].hit++;
    }
    // Kalshi if we have it (closeTs in ms)
    const kw = kByClose.get(w.we * 1000);
    if (kw && kw.at7 && kw.strike) {
      const readK = proChartRead({
        candles1m: hist,
        now,
        closeTs: w.we,
        strike: kw.strike,
        lockLeftSec: 420,
      });
      if (readK.dir) {
        const up = kw.settleUp;
        const hitK = (readK.dir > 0) === up;
        const mid = kw.at7.mid;
        const cost = readK.dir > 0 ? mid + FEE(mid) : (1 - mid) + FEE(1 - mid);
        kalshi7.n++;
        if (hitK) kalshi7.hit++;
        kalshi7.midSum += readK.dir > 0 ? mid : 1 - mid;
        kalshi7.costSum += cost;
        if (hitK) kalshi7.edgeSum += 1 - cost; else kalshi7.edgeSum -= cost;
        const implied = readK.dir > 0 ? mid : 1 - mid;
        if (hitK && 1 > implied) kalshi7.beatMid++; // not used much
      }
    }
    if (split === "hold") proEvents.push({ t: now, call: read.call, conf: read.conf, hit, alignment: read.alignment, pAbove: read.pAbove });
  }

  for (const sp of ["train", "hold"]) {
    const b = pro[sp];
    console.log(
      sp + ":",
      "called", b.n,
      "unclear", b.unclear,
      "hit", b.hit + "/" + b.n,
      fmtPct(acc(b.hit, b.n)),
      "  simple swing-line baseline",
      simple[sp].hit + "/" + simple[sp].n,
      fmtPct(acc(simple[sp].hit, simple[sp].n)),
      "  " + (sp === "hold" ? verdict(acc(b.hit, b.n), b.n) : "")
    );
  }
  console.log("Calibration (holdout) by confidence bucket:");
  console.log("bucket  n    hit    avg conf  (well calibrated if hit ≈ conf)");
  for (const k of Object.keys(buckets.hold).sort((a, b) => +a - +b)) {
    const b = buckets.hold[k];
    console.log((k + "s").padEnd(7), String(b.n).padStart(4), fmtPct(acc(b.hit, b.n)).padStart(7), fmtPct((b.conf / b.n) / 100).padStart(9));
  }
  if (kalshi7.n) {
    console.log("\nKalshi (recorded windows, 7:00-left mid vs actual settle, actual strike):");
    console.log("  n=" + kalshi7.n,
      "hit", fmtPct(acc(kalshi7.hit, kalshi7.n)),
      "avg implied of our side", fmtPct(kalshi7.midSum / kalshi7.n),
      "avg cost after fees", fmtPct(kalshi7.costSum / kalshi7.n),
      "avg edge after fees $", (kalshi7.edgeSum / kalshi7.n).toFixed(4),
      "  " + verdict(acc(kalshi7.hit, kalshi7.n), kalshi7.n, kalshi7.costSum / kalshi7.n));
  } else {
    console.log("\nNo Kalshi mid at 7:00 left could be paired with these candle windows (or ticks lack that moment).");
  }

  // Alignment as a feature
  console.log("\n========== HIGHER-TIMEFRAME ALIGNMENT at 7:00 left (holdout) ==========");
  const ali = { high: { n: 0, hit: 0 }, mid: { n: 0, hit: 0 }, low: { n: 0, hit: 0 } };
  for (const e of proEvents) {
    const b = e.alignment >= 0.7 ? ali.high : e.alignment >= 0.45 ? ali.mid : ali.low;
    b.n++; if (e.hit) b.hit++;
  }
  for (const [k, lab] of [["high", "alignment ≥70%"], ["mid", "alignment 45–70%"], ["low", "alignment <45%"]]) {
    console.log(lab + ":", ali[k].n, "hit", fmtPct(acc(ali[k].hit, ali[k].n)));
  }

  // Compact hist for the page
  const runHist = {};
  for (const tf of ["1m", "5m"]) {
    runHist[tf] = {};
    const src = runStats[tf].hold || runStats[tf].all || {};
    for (const [k, s] of Object.entries(src)) {
      runHist[tf][k] = { n: s.n, pTurn: acc(s.turn, s.n), pCont5: acc(s.cont5, s.c5n), pWin: acc(s.settle, s.sn) };
    }
  }
  const result = {
    generatedAt: new Date().toISOString(),
    zone: CHI,
    candles: { path: loaded.path, n: rows.length, days, from: t0, to: t1, cutT },
    be50: BE50,
    runStats,
    runHist,
    finishedRuns: {
      "1m": Object.fromEntries(["red", "green"].map((c) => {
        const a = finished["1m"][c]; const s = [...a].sort((x, y) => x - y);
        return [c, { n: a.length, mean: a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, median: s[Math.floor(s.length / 2)] || 0, p90: s[Math.floor(s.length * 0.9)] || 0, max: s[s.length - 1] || 0 }];
      })),
      "5m": Object.fromEntries(["red", "green"].map((c) => {
        const a = finished["5m"][c]; const s = [...a].sort((x, y) => x - y);
        return [c, { n: a.length, mean: a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, median: s[Math.floor(s.length / 2)] || 0, p90: s[Math.floor(s.length * 0.9)] || 0, max: s[s.length - 1] || 0 }];
      })),
    },
    trendLine: tlStats,
    patterns: patStats,
    pro: { train: pro.train, hold: pro.hold, buckets, simple, kalshi7, alignment: ali },
    caveats: [
      "12-week backtest uses Coinbase (USD) 1m when present, else Binance.US. Window-open is a proxy strike; Kalshi's actual strike and 7:00-left price exist only on recorded tick days.",
      "All targets use completed candles only (no lookahead).",
      "Fee breakeven assumes a 50¢ taker (1.75¢ fee). Vs Kalshi mid, breakeven is mid + 0.07*mid*(1-mid).",
    ],
  };
  const outPath = path.join(ROOT, "data", "pattern-report-results.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(result, null, 2) + "\n");
  console.log("\nWrote", outPath);
}

main();
