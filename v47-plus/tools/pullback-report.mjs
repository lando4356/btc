#!/usr/bin/env node
// Honest OOS: how often a pullback setup (uptrend line + short dip, or the down mirror)
// finishes on the trend side of the window-open / strike, vs 50/50 and vs Kalshi mid when available.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pullbackSetup, FEE, BE50 } from "../pro-chart-reader.mjs";

const __dir = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dir, "..");
const CACHE = process.env.CANDLE_CACHE || "/workspace/candle-cache";
const HOLDOUT = Date.parse("2026-11-13T00:00:00Z") / 1000;

function loadCandles() {
  const candidates = [
    process.argv[2],
    path.join(CACHE, "btc-1m-coinbase.json"),
    path.join(CACHE, "btc-1m-binanceus.json"),
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p) && !p.endsWith(".csv")) {
      try { if (fs.statSync(p).isDirectory()) continue; } catch { continue; }
      return { path: p, rows: JSON.parse(fs.readFileSync(p, "utf8")) };
    }
  }
  throw new Error("No 1m candle JSON found");
}

function findTickFiles() {
  const roots = [path.join(ROOT, "..", "bot", "live"), path.join(ROOT, "..", "bot", "archive")].filter((d) => fs.existsSync(d));
  const files = [];
  const walk = (d) => {
    for (const name of fs.readdirSync(d)) {
      const p = path.join(d, name);
      const st = fs.statSync(p);
      if (st.isDirectory() && !name.startsWith(".")) walk(p);
      else if (/ticks-.*\.csv$/.test(name)) files.push(p);
    }
  };
  for (const r of roots) walk(r);
  return files;
}

function loadKalshi(files) {
  const wins = new Map();
  for (const f of files) {
    const lines = fs.readFileSync(f, "utf8").trim().split("\n");
    if (lines.length < 2) continue;
    const head = lines[0].split(",");
    const idx = Object.fromEntries(head.map((h, i) => [h.trim(), i]));
    if (idx.t == null || idx.closeTs == null || idx.strike == null) continue;
    for (let i = 1; i < lines.length; i++) {
      const c = lines[i].split(",");
      const t = +c[idx.t], closeTs = +c[idx.closeTs], strike = +c[idx.strike];
      if (!t || !closeTs || !strike) continue;
      const closeSec = closeTs > 1e12 ? closeTs / 1000 : closeTs;
      const yb = idx.yesBid != null ? +c[idx.yesBid] : NaN;
      const ya = idx.yesAsk != null ? +c[idx.yesAsk] : NaN;
      const mid = Number.isFinite(yb) && Number.isFinite(ya) ? (yb + ya) / 2 / 100 : null;
      const left = closeSec - (t > 1e12 ? t / 1000 : t);
      if (left < 240 || left > 780) continue; // around 5–13 min left
      const key = Math.round(closeSec);
      const row = wins.get(key) || { closeTs: closeSec, strike, mids: [] };
      row.strike = strike;
      if (mid != null) row.mids.push({ left, mid });
      wins.set(key, row);
    }
  }
  return wins;
}

function windowOpenAvg(rows, t0) {
  const a = rows.filter((r) => r.t >= t0 && r.t < t0 + 60);
  if (a.length) return a.reduce((s, r) => s + r.c, 0) / a.length;
  const b = rows.find((r) => r.t >= t0);
  return b ? b.o : null;
}
function windowSettleAvg(rows, closeTs) {
  const a = rows.filter((r) => r.t >= closeTs - 60 && r.t < closeTs);
  if (a.length) return a.reduce((s, r) => s + r.c, 0) / a.length;
  const b = [...rows].reverse().find((r) => r.t < closeTs);
  return b ? b.c : null;
}

const { path: src, rows } = loadCandles();
const byT = new Map(rows.map((r, i) => [r.t, i]));
console.log("candles", src, "n", rows.length);

const kalshi = loadKalshi(findTickFiles());
console.log("kalshi windows with mids", kalshi.size);

function evalSplit(fromT, toT, name) {
  let n = 0, hitOpen = 0, hitStrike = 0, nK = 0, hitK = 0, edgeSum = 0, skipEarly = 0;
  const bySide = { up: { n: 0, hit: 0 }, down: { n: 0, hit: 0 } };
  // 15-min windows
  const tStart = Math.ceil((fromT || rows[0].t) / 900) * 900;
  const tEnd = Math.floor((toT || rows[rows.length - 1].t) / 900) * 900;
  for (let closeTs = tStart + 900; closeTs <= tEnd; closeTs += 900) {
    const winOpen = closeTs - 900;
    const openPx = windowOpenAvg(rows, winOpen);
    const settlePx = windowSettleAvg(rows, closeTs);
    if (!(openPx > 0) || !(settlePx > 0)) continue;
    const k = kalshi.get(closeTs);
    const strike = (k && k.strike) || openPx;
    // scan 1m bars from 12:00 left down to 5:00 left, first setup only
    let found = null;
    for (let left = 12 * 60; left >= 5 * 60; left -= 60) {
      const now = closeTs - left;
      const i = byT.has(now) ? byT.get(now) : null;
      if (i == null || i < 80) continue;
      const slice = rows.slice(Math.max(0, i - 400), i + 1); // ~6-7h lookback for 1h alignment
      const r = pullbackSetup({
        candles1m: slice, now, closeTs, strike, price: rows[i].c,
        minLeftSec: 300, minP: 0.40, maxFrac: 0.5, minDipFrac: 0.12,
      });
      if (r.ok) { found = { r, now, left, price: rows[i].c }; break; }
    }
    if (!found) continue;
    n++;
    const dir = found.r.dir;
    const side = dir > 0 ? "up" : "down";
    const wonOpen = dir > 0 ? settlePx >= openPx : settlePx < openPx;
    const wonStrike = dir > 0 ? settlePx >= strike : settlePx < strike;
    if (wonOpen) hitOpen++;
    if (wonStrike) hitStrike++;
    bySide[side].n++; if (wonStrike) bySide[side].hit++;
    if (k && k.mids && k.mids.length) {
      // mid nearest the signal's time-left
      const want = found.left;
      let mid = null, best = 1e9;
      for (const m of k.mids) { const d = Math.abs(m.left - want); if (d < best) { best = d; mid = m.mid; } }
      if (mid != null) {
        const p = dir > 0 ? mid : 1 - mid;
        const cost = p + FEE(p);
        const pnl = wonStrike ? (1 - cost) : -cost;
        nK++; if (wonStrike) hitK++;
        edgeSum += pnl;
      }
    }
  }
  return {
    name, n, hitOpen, hitStrike,
    rateOpen: n ? hitOpen / n : null, rateStrike: n ? hitStrike / n : null,
    bySide,
    kalshi: nK ? { n: nK, hit: hitK, rate: hitK / nK, avgEdge: edgeSum / nK, implied: null } : { n: 0 },
  };
}

const lastT = rows[rows.length - 1].t;
const firstT = rows[0].t;
const train = evalSplit(firstT, HOLDOUT, "train");
const oos = evalSplit(HOLDOUT, lastT, "oos");
const all = evalSplit(firstT, lastT, "all");

function show(s) {
  console.log(`\n${s.name}: n=${s.n}  finish vs window-open ${(s.rateOpen * 100).toFixed(1)}%  vs strike/open ${(s.rateStrike * 100).toFixed(1)}%  (50/50 would be 50%)`);
  console.log(`  up ${s.bySide.up.hit}/${s.bySide.up.n}  down ${s.bySide.down.hit}/${s.bySide.down.n}`);
  if (s.kalshi.n) console.log(`  vs Kalshi mid (n=${s.kalshi.n}): hit ${(s.kalshi.rate * 100).toFixed(1)}%  avg edge after fees $${s.kalshi.avgEdge.toFixed(3)}/bet`);
  else console.log("  no Kalshi mid in this split for the signal times");
}
show(train); show(oos); show(all);

const dest = path.join(ROOT, "data", "pullback-report-results.json");
fs.writeFileSync(dest, JSON.stringify({ src, holdout: "2026-11-13", generatedAt: new Date().toISOString(), train, oos, all }, null, 2));
console.log("\nwrote", dest);
