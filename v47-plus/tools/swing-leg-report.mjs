#!/usr/bin/env node
// Honest OOS test: does elapsed time vs typical swing-leg duration
// predict the next turn better than chance? Also ETA error.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { zigzagSwings, swingLegTiming, quantile } from "../pro-chart-reader.mjs";

const __dir = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dir, "..");
const CACHE = process.env.CANDLE_CACHE || "/workspace/candle-cache";
const HOLDOUT = Date.parse("2026-11-13T00:00:00Z") / 1000;
const XS = [3, 5, 10]; // "turn within next X minutes"

function loadCandles() {
  const candidates = [
    process.argv[2],
    path.join(CACHE, "btc-1m-coinbase.json"),
    path.join(CACHE, "btc-1m-binanceus.json"),
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return { path: p, rows: JSON.parse(fs.readFileSync(p, "utf8")) };
  }
  throw new Error("No 1m candle JSON found");
}

function sum(a) { return a.reduce((x, y) => x + y, 0); }
function mean(a) { return a.length ? sum(a) / a.length : null; }
function mae(a) { return a.length ? mean(a.map(Math.abs)) : null; }

function statsOf(arr) {
  if (!arr.length) return { n: 0 };
  const s = arr.slice().sort((x, y) => x - y);
  return { n: arr.length, mean: mean(s), mae: mae(s), med: quantile(s, 0.5), p25: quantile(s, 0.25), p75: quantile(s, 0.75) };
}

function rate(hits, n) { return n ? hits / n : null; }

function runForBars(rows, label) {
  const zz = zigzagSwings(rows, { atrMult: 0.75, minAmp: 15, minBars: 2 });
  const legs = zz.legs || [];
  const out = { label, nLegs: legs.length, signals: {}, eta: {}, base: {} };

  // Pre-index legs by direction
  const byDir = { 1: [], [-1]: [] };
  for (const L of legs) byDir[L.dir].push(L);

  function priorSame(leg, tSignal) {
    const pool = byDir[leg.dir] || [];
    const lo = tSignal - 24 * 3600;
    return pool.filter((x) => x.t1 < tSignal && x.t1 >= lo && x !== leg);
  }

  for (const X of XS) {
    let n = 0, hit = 0, nTrain = 0, hitTrain = 0, nOos = 0, hitOos = 0;
    const remainders = { all: [], oos: [] };
    for (const L of legs) {
      const tMid = L.t0 + (L.t1 - L.t0) / 2;
      // can't know p75 until we have history; evaluate at t = t0 + something, using only prior legs
      // We'll compute p75 at t0 (open of this leg)
      const prior = priorSame(L, L.t0 + 60);
      if (prior.length < 8) continue;
      const durs = prior.map((x) => x.durMin);
      const p75 = quantile(durs, 0.75);
      const med = quantile(durs, 0.5);
      if (!(p75 > 0)) continue;
      const tSig = L.t0 + p75 * 60;
      if (tSig >= L.t1) continue; // leg ended before it reached p75 — no "past p75" signal
      const remainMin = (L.t1 - tSig) / 60;
      const isHit = remainMin <= X && remainMin >= 0;
      n++; if (isHit) hit++;
      remainders.all.push(remainMin);
      const oos = L.t1 >= HOLDOUT;
      if (oos) { nOos++; if (isHit) hitOos++; remainders.oos.push(remainMin); }
      else { nTrain++; if (isHit) hitTrain++; }
    }
    out.signals["p75_within_" + X] = {
      all: { n, hit, rate: rate(hit, n) },
      train: { n: nTrain, hit: hitTrain, rate: rate(hitTrain, nTrain) },
      oos: { n: nOos, hit: hitOos, rate: rate(hitOos, nOos) },
    };
  }

  // Base rate: at a random minute of a random completed leg, P(extreme within X min)
  // Sample every 1m along each leg after warmup.
  for (const X of XS) {
    let n = 0, hit = 0, nOos = 0, hitOos = 0;
    for (const L of legs) {
      for (let t = L.t0 + 60; t < L.t1; t += 60) {
        const remainMin = (L.t1 - t) / 60;
        n++; if (remainMin <= X) hit++;
        if (L.t1 >= HOLDOUT) { nOos++; if (remainMin <= X) hitOos++; }
      }
    }
    out.base["within_" + X] = {
      all: { n, hit, rate: rate(hit, n) },
      oos: { n: nOos, hit: hitOos, rate: rate(hitOos, nOos) },
    };
  }

  // ETA error: at every minute of a leg, pred = max(0, priorMedian - elapsed) vs actual remaining
  const errAll = [], errOos = [], signedOos = [];
  const errAtP75 = [], errAtP75Oos = [];
  for (const L of legs) {
    const prior = priorSame(L, L.t0 + 60);
    if (prior.length < 8) continue;
    const med = quantile(prior.map((x) => x.durMin), 0.5);
    const p75 = quantile(prior.map((x) => x.durMin), 0.75);
    if (!(med > 0)) continue;
    for (let t = L.t0 + 60; t < L.t1; t += 60) {
      const elapsed = (t - L.t0) / 60;
      const pred = Math.max(0, med - elapsed);
      const actual = (L.t1 - t) / 60;
      const e = pred - actual;
      errAll.push(Math.abs(e));
      if (L.t1 >= HOLDOUT) { errOos.push(Math.abs(e)); signedOos.push(e); }
    }
    if (p75 > 0) {
      const tSig = L.t0 + p75 * 60;
      if (tSig < L.t1) {
        const pred = Math.max(0, med - p75);
        const actual = (L.t1 - tSig) / 60;
        const e = pred - actual;
        errAtP75.push(Math.abs(e));
        if (L.t1 >= HOLDOUT) errAtP75Oos.push(Math.abs(e));
      }
    }
  }
  out.eta = {
    everyMinute: { all: statsOf(errAll.map((x) => x)), oos: statsOf(errOos) },
    atP75Signal: { all: statsOf(errAtP75), oos: statsOf(errAtP75Oos) },
    signedOos: { mean: mean(signedOos), med: quantile(signedOos, 0.5) },
  };

  // Duration distribution
  const durs = legs.map((l) => l.durMin);
  const sizes = legs.map((l) => l.size);
  out.dist = {
    all: { n: legs.length, dur: { med: quantile(durs, 0.5), p25: quantile(durs, 0.25), p75: quantile(durs, 0.75) }, size: { med: quantile(sizes, 0.5), p25: quantile(sizes, 0.25), p75: quantile(sizes, 0.75) } },
    oos: (() => {
      const o = legs.filter((l) => l.t1 >= HOLDOUT);
      const d = o.map((l) => l.durMin), s = o.map((l) => l.size);
      return { n: o.length, dur: { med: quantile(d, 0.5), p25: quantile(d, 0.25), p75: quantile(d, 0.75) }, size: { med: quantile(s, 0.5), p25: quantile(s, 0.25), p75: quantile(s, 0.75) } };
    })(),
  };
  return out;
}

const { path: src, rows } = loadCandles();
console.log("candles", src, "n", rows.length, "from", new Date(rows[0].t * 1000).toISOString(), "to", new Date(rows[rows.length - 1].t * 1000).toISOString());

const bars1 = rows;
const bars5 = [];
for (const b of rows) {
  const t = Math.floor(b.t / 300) * 300;
  const last = bars5[bars5.length - 1];
  if (!last || last.t !== t) bars5.push({ t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v || 0 });
  else { last.h = Math.max(last.h, b.h); last.l = Math.min(last.l, b.l); last.c = b.c; last.v += b.v || 0; }
}

const r1 = runForBars(bars1, "1m");
const r5 = runForBars(bars5, "5m");
const out = { src, holdout: "2026-11-13", generatedAt: new Date().toISOString(), m1: r1, m5: r5 };

function show(r) {
  console.log("\n== " + r.label + "  legs", r.nLegs, " ==");
  console.log("duration (all)", r.dist.all.dur, "size", r.dist.all.size);
  console.log("duration (OOS)", r.dist.oos.dur, "size", r.dist.oos.size);
  for (const X of XS) {
    const s = r.signals["p75_within_" + X], b = r.base["within_" + X];
    const oos = s.oos, base = b.oos;
    const lift = oos.rate != null && base.rate != null ? oos.rate - base.rate : null;
    console.log(`  p75 signal, turn within ${X}m: OOS ${oos.hit}/${oos.n} (${(oos.rate * 100).toFixed(1)}%) vs base rate ${(base.rate * 100).toFixed(1)}%  lift ${lift >= 0 ? "+" : ""}${(lift * 100).toFixed(1)} pts  (train ${(s.train.rate * 100).toFixed(1)}%)`);
  }
  console.log("  ETA |error| every minute OOS: MAE", r.eta.everyMinute.oos.mae?.toFixed(2), "median", r.eta.everyMinute.oos.med?.toFixed(2), "min  (signed mean", r.eta.signedOos.mean?.toFixed(2), "median", r.eta.signedOos.med?.toFixed(2), ")");
  console.log("  ETA |error| at p75 signal OOS: MAE", r.eta.atP75Signal.oos.mae?.toFixed(2), "median", r.eta.atP75Signal.oos.med?.toFixed(2), "min");
}
show(r1); show(r5);

const dest = path.join(ROOT, "data", "swing-leg-report-results.json");
fs.writeFileSync(dest, JSON.stringify(out, null, 2));
console.log("\nwrote", dest);
