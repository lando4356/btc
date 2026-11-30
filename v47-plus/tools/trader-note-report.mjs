#!/usr/bin/env node
// Honest OOS: lock trader's notes at 7:00 / 4:00 / 2:00 left on each 15-min window
// and score them against the last-60s settle (and Kalshi mid when tick CSVs exist).
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { traderNote, proChartRead, FEE } from "../pro-chart-reader.mjs";

const __dir = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dir, "..");
const CACHE = process.env.CANDLE_CACHE || "/workspace/candle-cache";
const HOLDOUT = Date.parse("2026-11-13T00:00:00Z") / 1000;
const CPS = [[420, "CALL_7"], [240, "CALL_4"], [120, "CALL_2"]];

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
      const mid = Number.isFinite(yb) && Number.isFinite(ya) ? (yb + ya) / 2 : null;
      const left = closeSec - (t > 1e12 ? t / 1000 : t);
      const key = Math.round(closeSec);
      const row = wins.get(key) || { closeTs: closeSec, strike, quotes: [] };
      row.strike = strike;
      if (mid != null && left >= 60 && left <= 900) row.quotes.push({ left, mid, ya, yb });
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

function bump(box, hit, pnl, midPnl) {
  box.n++;
  if (hit) box.hit++;
  box.pnl += pnl;
  if (hit) { box.w++; box.winSum += pnl; }
  else if (pnl < 0) { box.l++; box.lossSum += Math.abs(pnl); }
  if (midPnl != null) { box.kn++; box.kEdge += midPnl; if (hit) box.kHit++; }
}

function empty() { return { n: 0, hit: 0, w: 0, l: 0, winSum: 0, lossSum: 0, pnl: 0, kn: 0, kEdge: 0, kHit: 0, calib: {} }; }

const { path: src, rows } = loadCandles();
console.log("candles", src, "n", rows.length);
const byT = new Map(rows.map((r, i) => [r.t, i]));
const kalshi = loadKalshi(findTickFiles());
console.log("kalshi windows with quotes", kalshi.size);

const splits = { train: empty(), oos: empty(), all: empty() };
for (const [, name] of CPS) {
  splits.train[name] = empty();
  splits.oos[name] = empty();
  splits.all[name] = empty();
}

const tStart = Math.ceil(rows[0].t / 900) * 900;
const tEnd = Math.floor(rows[rows.length - 1].t / 900) * 900;

for (let closeTs = tStart + 900; closeTs <= tEnd; closeTs += 900) {
  const k = kalshi.get(closeTs) || kalshi.get(Math.round(closeTs));
  const open = windowOpenAvg(rows, closeTs - 900);
  const settle = windowSettleAvg(rows, closeTs);
  const strike = (k && k.strike) || open;
  if (settle == null || strike == null) continue;
  const up = settle > strike;
  const splitName = closeTs >= HOLDOUT ? "oos" : "train";
  for (const [sec, name] of CPS) {
    const now = closeTs - sec;
    const i = byT.get(now);
    if (i == null || i < 80) continue;
    const slice = rows.slice(Math.max(0, i - 400), i + 1);
    let q = null;
    if (k && k.quotes && k.quotes.length) {
      q = k.quotes.reduce((best, x) => !best || Math.abs(x.left - sec) < Math.abs(best.left - sec) ? x : best, null);
    }
    const note = traderNote({
      candles1m: slice, now, closeTs, strike, price: rows[i].c,
      yesAsk: q && q.ya, noAsk: q && q.ya != null ? 100 - q.ya : null,
      minPayoffRatio: 1,
    });
    if (!note || !note.dir) continue;
    const hit = (note.dir > 0) === up;
    const mid = q && q.mid != null ? q.mid / 100 : null;
    const p = mid != null ? (note.dir > 0 ? mid : 1 - mid) : (note.conf || 50) / 100;
    const cost = p + FEE(p);
    const pnl = hit ? (1 - cost) : -cost;
    const midPnl = mid != null ? pnl : null;
    for (const box of [splits[splitName], splits.all, splits[splitName][name], splits.all[name]]) {
      bump(box, hit, pnl, midPnl);
      const buck = String(Math.min(90, Math.floor((note.conf || 50) / 5) * 5));
      const c = box.calib[buck] || (box.calib[buck] = { n: 0, hit: 0 });
      c.n++; if (hit) c.hit++;
    }
  }
}

function line(lab, b) {
  if (!b || !b.n) return `${lab}: n=0`;
  const wr = (100 * b.hit / b.n).toFixed(1);
  const exp = (b.pnl / b.n).toFixed(3);
  const mid = b.kn ? ` · vs Kalshi mid ${b.kHit}/${b.kn} hit, avg edge $${(b.kEdge / b.kn).toFixed(3)}` : " · no Kalshi mid at lock";
  return `${lab}: n=${b.n}  hit ${b.hit}/${b.n} (${wr}%)  exp $${exp}/call${mid}`;
}

for (const split of ["train", "oos", "all"]) {
  console.log("\n== " + split + " ==");
  console.log(line("all checkpoints", splits[split]));
  for (const [, name] of CPS) console.log(line(name, splits[split][name]));
  const calib = Object.keys(splits[split].calib).sort((a, b) => +a - +b)
    .map((k) => { const c = splits[split].calib[k]; return `${k}% → ${(100 * c.hit / c.n).toFixed(0)}% (n=${c.n})`; })
    .join("  ");
  if (calib) console.log("  calibration:", calib);
}

const out = { src, holdout: "2026-11-13", splits };
const dest = path.join(ROOT, "data", "trader-note-report-results.json");
fs.writeFileSync(dest, JSON.stringify(out, null, 2));
console.log("\nwrote", dest);
