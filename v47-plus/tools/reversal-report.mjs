#!/usr/bin/env node
// Per-signal false-agree / early-warn at reversals, green rate on sustained trends,
// and Kalshi reaction lag vs the chart (Bybit when recorded, else btc).
// Usage: node tools/reversal-report.mjs [tick-dir]
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dir = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dir, "..");
const CHI = "America/Chicago";

const OPT = {
  revMove: 15,      // $ against in 10s
  priorTrend: 20,   // |60s move| to count as a prior trend
  minGap: 20000,
  follow: 30000,
  trendNet: 25,     // $ net over 60-180s
  trendMinSec: 60,
  trendMaxSec: 180,
  trendMae: 12,     // max counter-move $
  flowMin: 55,
  momMin: 1,
  kMidMin: 1,       // cents of yes-mid change to count as a direction
};

function findDirs(argv) {
  const out = [];
  if (argv[0] && fs.existsSync(argv[0])) out.push(path.resolve(argv[0]));
  for (const d of [
    path.join(ROOT, "data"),
    path.join(ROOT, "..", "bot", "live"),
    path.join(ROOT, "..", "bot", "archive", "run2-orderbook-key"),
    path.join(ROOT, "..", "bot", "archive", "run1-stale-quotes"),
    process.cwd(),
  ]) if (fs.existsSync(d) && !out.includes(path.resolve(d))) out.push(path.resolve(d));
  return out;
}
function listTicks(dirs) {
  const files = [];
  for (const d of dirs) {
    let names = [];
    try { names = fs.readdirSync(d); } catch { continue; }
    for (const n of names) {
      if (/^ticks-.*\.csv$/i.test(n)) files.push(path.join(d, n));
    }
  }
  return files.sort();
}
function parseCsv(file) {
  const raw = fs.readFileSync(file, "utf8").trim().split(/\r?\n/);
  if (raw.length < 3) return { file, cols: [], rows: [] };
  const cols = raw[0].split(",").map((s) => s.trim());
  const idx = Object.fromEntries(cols.map((c, i) => [c, i]));
  const rows = [];
  for (let i = 1; i < raw.length; i++) {
    const p = raw[i].split(",");
    const g = (c) => { const v = p[idx[c]]; return v == null || v === "" ? null : v; };
    const n = (c) => { const v = g(c); if (v == null) return null; const x = +v; return Number.isFinite(x) ? x : null; };
    const t = n("t"); const btc = n("bybitChart") ?? n("bybitPerp") ?? n("btc");
    if (!(t > 0) || !(btc > 0)) continue;
    const yb = n("yesBid"), ya = n("yesAsk");
    rows.push({
      t, btc,
      bybit: n("bybitChart") ?? n("bybitPerp") ?? n("bybit"),
      bybitPerp: n("bybitPerp"),
      bybitSpot: n("bybitSpot"),
      chart: n("bybitChart") ?? n("bybitPerp") ?? n("btc"),
      strike: n("strike"),
      yesMid: yb != null && ya != null ? (yb + ya) / 2 : (ya ?? yb),
      imb5: n("imb5"), imb60: n("imb60"),
      buyPct5: n("buyPct5"), buyPct60: n("buyPct60"),
      lead: n("lead"), futHeld: n("futHeld"),
      mom60: n("mom60"),
      divergence: n("divergence"), divState: g("divState"), flowConfirm: n("flowConfirm"),
      boxSide: g("boxSide"), boxConf: n("boxConf"),
      shDir: n("shDir"), chartDir: n("chartDir"),
      chartSrc: g("chartSrc"),
    });
  }
  return { file, cols, rows };
}

function atOrBefore(rows, t, iHint) {
  let i = iHint;
  if (i == null || i >= rows.length) i = rows.length - 1;
  while (i > 0 && rows[i].t > t) i--;
  while (i + 1 < rows.length && rows[i + 1].t <= t) i++;
  return i;
}
function valAt(rows, t, field, iHint) {
  const i = atOrBefore(rows, t, iHint);
  if (i < 0) return { i: 0, v: null, row: null };
  return { i, v: rows[i][field], row: rows[i] };
}

function buyPct(row, which) {
  if (which === 5) {
    if (row.buyPct5 != null) return row.buyPct5;
    if (row.imb5 != null) return (1 + row.imb5) / 2 * 100;
  } else {
    if (row.buyPct60 != null) return row.buyPct60;
    if (row.imb60 != null) return (1 + row.imb60) / 2 * 100;
  }
  return null;
}
function flowDir(pct) {
  if (pct == null) return 0;
  if (pct >= OPT.flowMin) return 1;
  if (pct <= 100 - OPT.flowMin) return -1;
  return 0;
}
function signed(v, min) {
  if (v == null || !Number.isFinite(v)) return 0;
  if (v > min) return 1;
  if (v < -min) return -1;
  return 0;
}

// dir: +1 up / -1 down / 0 unknown. 1 agree, -1 disagree, 0 neutral
function signalsAt(rows, j, want) {
  const r = rows[j];
  const t = r.t;
  const p60 = valAt(rows, t - 60000, "chart", j).v;
  const p10 = valAt(rows, t - 10000, "chart", j).v;
  const p3 = valAt(rows, t - 180000, "chart", j).v;
  const mom60 = r.mom60 != null ? r.mom60 : (p60 != null ? r.chart - p60 : null);
  const mom10 = p10 != null ? r.chart - p10 : null;
  const net3 = p3 != null ? r.chart - p3 : null;
  let lo = r.chart, hi = r.chart;
  // cheap 3-min range from endpoints + current (not a full scan every tick)
  const a3 = valAt(rows, t - 180000, "chart", j);
  if (a3.row) {
    lo = Math.min(lo, a3.row.chart); hi = Math.max(hi, a3.row.chart);
    const mid = valAt(rows, t - 90000, "chart", j);
    if (mid.row) { lo = Math.min(lo, mid.row.chart); hi = Math.max(hi, mid.row.chart); }
  }
  const range3 = hi - lo;
  const y60 = valAt(rows, t - 60000, "yesMid", j).v;
  const y10 = valAt(rows, t - 10000, "yesMid", j).v;
  const k60 = r.yesMid != null && y60 != null ? r.yesMid - y60 : null;
  const k10 = r.yesMid != null && y10 != null ? r.yesMid - y10 : null;
  const boxDir = r.boxSide === "up" ? 1 : r.boxSide === "down" ? -1 : 0;
  const out = {
    mom60: signed(mom60, OPT.momMin),
    mom10: signed(mom10, OPT.momMin),
    flow5: flowDir(buyPct(r, 5)),
    flow60: flowDir(buyPct(r, 60)),
    kalshiMid60: signed(k60, OPT.kMidMin),
    kalshiMid10: signed(k10, OPT.kMidMin),
    kalshiSide: r.yesMid == null ? 0 : (r.yesMid >= 52 ? 1 : r.yesMid <= 48 ? -1 : 0),
    vsStrike: r.strike > 0 ? signed(r.chart - r.strike, 1) : 0,
    path3m: net3 == null ? 0 : (range3 > 0 && Math.abs(net3) / range3 >= 0.25 ? signed(net3, OPT.momMin) : 0),
  };
  if (r.lead != null) out.futures = signed(r.lead, 10);
  if (r.shDir != null) out.chartShape = signed(r.shDir, 0.5);
  if (boxDir) out.strikeBox = boxDir;
  if (r.bybit != null && r.btc != null) {
    // Bybit 10s/60s if we have bybit series — filled by caller if field present as chart
  }
  const votes = {};
  for (const [k, d] of Object.entries(out)) {
    votes[k] = !want ? (d === 0 ? "neutral" : d > 0 ? "up" : "down")
      : (d === 0 ? "neutral" : d === want ? "agree" : "disagree");
  }
  return { dirs: out, votes, mom60, mom10 };
}

function detectEvents(rows) {
  const revs = [], trends = [];
  if (rows.length < 80) return { revs, trends };
  let i10 = 0, i60 = 0, i180 = 0;
  let lastRev = -1e15, lastTrend = -1e15, trendOpen = null;
  const pathHi = [], pathLo = []; // not used
  for (let i = 0; i < rows.length; i++) {
    const t = rows[i].t, p = rows[i].chart;
    while (i10 < i && rows[i10].t < t - 10000) i10++;
    while (i60 < i && rows[i60].t < t - 60000) i60++;
    while (i180 < i && rows[i180].t < t - 180000) i180++;
    if (i60 === i || rows[i].t - rows[i60].t < 50000) continue;
    const p60 = rows[i60].chart, p10 = rows[i10].chart;
    const mom60 = p - p60, mom10 = p - p10;

    // reversal: 10s move against a real 60s trend
    if (Math.abs(mom60) >= OPT.priorTrend && Math.abs(mom10) >= OPT.revMove && Math.sign(mom10) !== Math.sign(mom60) && t - lastRev >= OPT.minGap) {
      const want = Math.sign(mom60); // old direction
      // mom60 at t-10s (trend before this burst)
      const pre = valAt(rows, t - 10000, "chart", i);
      const pre60 = valAt(rows, t - 70000, "chart", i);
      const preMom = pre.v != null && pre60.v != null ? pre.v - pre60.v : mom60;
      const old = Math.sign(preMom) || want;
      if (old && Math.sign(mom10) !== old) {
        revs.push({ t, i, old, mv10: mom10, mom60: preMom, p });
        lastRev = t;
        trendOpen = null;
      }
    }

    // sustained trend: look at 60s and 180s windows
    if (t - lastTrend < 30000 && trendOpen) {
      // still in a trend; end if retrace too big
    }
    const starts = [i60];
    if (rows[i].t - rows[i180].t >= OPT.trendMinSec * 1000) starts.push(i180);
    for (const s of starts) {
      const dur = (t - rows[s].t) / 1000;
      if (dur < OPT.trendMinSec - 1 || dur > OPT.trendMaxSec + 5) continue;
      const net = p - rows[s].chart;
      if (Math.abs(net) < OPT.trendNet) continue;
      const dir = Math.sign(net);
      // max retrace against dir in the window (sample every ~5s)
      let ext = rows[s].chart, mae = 0;
      for (let k = s; k <= i; k += 5) {
        const x = rows[k].chart;
        if (dir > 0) { if (x > ext) ext = x; mae = Math.max(mae, ext - x); }
        else { if (x < ext) ext = x; mae = Math.max(mae, x - ext); }
      }
      // include last tick
      if (dir > 0) mae = Math.max(mae, ext - p); else mae = Math.max(mae, p - ext);
      if (mae > OPT.trendMae) continue;
      if (trendOpen && trendOpen.dir === dir && t - trendOpen.t0 < 180000) continue;
      if (t - lastTrend < 30000) continue;
      trendOpen = { t0: rows[s].t, i0: s, t, i, dir, net, mae, dur };
      trends.push(trendOpen);
      lastTrend = t;
      break;
    }
  }
  return { revs, trends };
}

function flipLag(rows, ev, name, want, t0) {
  // seconds after t0 until signal disagrees with want (for reversals: want=old dir)
  const end = t0 + OPT.follow;
  let j = ev.i;
  for (; j < rows.length && rows[j].t <= end; j++) {
    const s = signalsAt(rows, j, want);
    const d = s.dirs[name];
    if (d === undefined) return { lag: null, never: true, missing: true };
    if (d && d !== want) return { lag: (rows[j].t - t0) / 1000, never: false };
  }
  return { lag: null, never: true };
}
function timeToGreen(rows, ev, name, want) {
  const end = ev.t;
  let j = ev.i0;
  if (j == null) j = ev.i;
  for (; j < rows.length && rows[j].t <= end + 5000; j++) {
    if (rows[j].t < ev.t0) continue;
    const s = signalsAt(rows, j, want);
    const d = s.dirs[name];
    if (d === undefined) return { lag: null, missing: true };
    if (d === want) return { lag: Math.max(0, (rows[j].t - ev.t0) / 1000) };
  }
  return { lag: null, never: true };
}

function summarize(rows, evs, kind) {
  if (!rows.length || !evs.length) return { n: 0 };
  const namesSet = new Set();
  const first = signalsAt(rows, evs[0].i, evs[0].old || evs[0].dir);
  Object.keys(first.dirs).forEach((k) => namesSet.add(k));
  const names = [...namesSet];
  const acc = {};
  for (const n of names) acc[n] = { n: 0, green: 0, falseAgree: 0, early: 0, lags: [], greenLags: [], never: 0 };
  for (const ev of evs) {
    const want = kind === "rev" ? ev.old : ev.dir;
    const at = signalsAt(rows, ev.i, want);
    for (const n of names) {
      if (at.dirs[n] === undefined) continue;
      const a = acc[n]; a.n++;
      const d = at.dirs[n];
      if (d === want) a.green++;
      if (kind === "rev") {
        if (d === want) a.falseAgree++;
        if (d && d !== want) a.early++;
        const fl = flipLag(rows, ev, n, want, ev.t);
        if (fl.missing) continue;
        if (fl.never) a.never++; else a.lags.push(fl.lag);
      } else {
        const tg = timeToGreen(rows, ev, n, want);
        if (tg.never) a.never++; else if (tg.lag != null) a.greenLags.push(tg.lag);
      }
    }
  }
  const out = {};
  for (const n of names) {
    const a = acc[n];
    const med = (arr) => { if (!arr.length) return null; const s = arr.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
    out[n] = {
      n: a.n,
      pGreen: a.n ? a.green / a.n : null,
      pFalseAgree: a.n ? a.falseAgree / a.n : null,
      pEarly: a.n ? a.early / a.n : null,
      medLagSec: med(a.lags),
      medGreenSec: med(a.greenLags),
      pNeverFlip: a.n ? a.never / a.n : null,
    };
  }
  return { n: evs.length, signals: out };
}

function kalshiLag(rows, priceField) {
  // 1s grid of price and yes mid; correlate dP[t] with dYes[t+L]
  if (rows.length < 200) return { ok: false, why: "not enough ticks" };
  const t0 = rows[0].t, t1 = rows[rows.length - 1].t;
  const n = Math.min(20000, Math.floor((t1 - t0) / 1000));
  if (n < 200) return { ok: false, why: "span too short" };
  const P = new Array(n).fill(null), Y = new Array(n).fill(null);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const t = t0 + i * 1000;
    while (j + 1 < rows.length && rows[j + 1].t <= t) j++;
    if (rows[j][priceField] > 0) P[i] = rows[j][priceField];
    if (rows[j].yesMid != null) Y[i] = rows[j].yesMid;
  }
  const dP = [], dY = [];
  for (let i = 1; i < n; i++) {
    dP.push(P[i] != null && P[i - 1] != null ? P[i] - P[i - 1] : 0);
    dY.push(Y[i] != null && Y[i - 1] != null ? Y[i] - Y[i - 1] : 0);
  }
  const maxL = 20;
  let best = { L: 0, c: -2 };
  const all = [];
  for (let L = 0; L <= maxL; L++) {
    let sxy = 0, sxx = 0, syy = 0, m = 0;
    for (let i = 0; i + L < dP.length; i++) {
      const x = dP[i], y = dY[i + L];
      if (!x && !y) continue;
      sxy += x * y; sxx += x * x; syy += y * y; m++;
    }
    const c = sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
    all.push({ lagSec: L, corr: +c.toFixed(4), n: m });
    if (c > best.c) best = { L, c };
  }
  // seconds to reprice after a $15/10s chart burst
  const delays = [];
  for (let i = 10; i < rows.length; i++) {
    const a = valAt(rows, rows[i].t - 10000, priceField, i);
    if (a.v == null) continue;
    const mv = rows[i][priceField] - a.v;
    if (Math.abs(mv) < 15) continue;
    const dir = Math.sign(mv);
    const y0 = rows[i].yesMid;
    if (y0 == null) continue;
    let found = null;
    for (let k = i; k < rows.length && rows[k].t - rows[i].t <= 30000; k++) {
      if (rows[k].yesMid != null && (rows[k].yesMid - y0) * dir >= 2) { found = (rows[k].t - rows[i].t) / 1000; break; }
    }
    delays.push(found);
    i += 15; // skip ahead ~15s
  }
  const known = delays.filter((x) => x != null).sort((a, b) => a - b);
  const med = known.length ? known[Math.floor(known.length / 2)] : null;
  return {
    ok: true,
    priceField,
    bestLagSec: best.L,
    bestCorr: +best.c.toFixed(4),
    corrByLag: all,
    repriceN: delays.length,
    repriceKnown: known.length,
    repriceMedSec: med,
    repriceNeverPct: delays.length ? +(100 * (delays.length - known.length) / delays.length).toFixed(1) : null,
  };
}

function fmtPct(x) { return x == null ? "—" : (100 * x).toFixed(0) + "%"; }
function fmtSec(x) { return x == null ? "—" : x.toFixed(1) + "s"; }


function buyPctOf(row, which) {
  if (which === 5) {
    if (row.buyPct5 != null) return row.buyPct5;
    if (row.imb5 != null) return (1 + row.imb5) / 2 * 100;
  } else {
    if (row.buyPct60 != null) return row.buyPct60;
    if (row.imb60 != null) return (1 + row.imb60) / 2 * 100;
  }
  return null;
}
function measureDivergence(rows, opts = {}) {
  const needF = opts.divFuturesMin ?? 15, maxM = opts.divMomMax ?? 5, heavy = opts.flowHeavyPct ?? 60, hitMove = opts.divHitMove ?? 8;
  const hasLead = rows.some((r) => r.lead != null && r.mom60 != null);
  if (!hasLead) return { ok: false, why: "no futures lead and 1-min momentum columns in this file" };
  const evs = [];
  let last = -1e15;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i], lead = r.lead, mom = r.mom60;
    if (lead == null || mom == null || !Number.isFinite(lead) || !Number.isFinite(mom)) continue;
    const futDir = Math.abs(lead) >= needF ? Math.sign(lead) : 0;
    if (!futDir) continue;
    const momSmall = Math.abs(mom) < maxM;
    const opposite = !!mom && Math.sign(mom) !== Math.sign(lead);
    if (!(momSmall || opposite)) continue;
    if (r.t - last < 15000) continue;
    const side = futDir > 0 ? "up" : "down";
    const bp = buyPctOf(r, 5);
    const share = bp == null ? null : (side === "up" ? bp : 100 - bp);
    const flowConfirm = share != null && share >= heavy;
    const flowOppose = share != null && (100 - share) >= heavy;
    if (flowOppose) continue; // veto, not a prediction we would bet
    last = r.t;
    const hit = {};
    for (const w of [15, 30, 60]) {
      const end = r.t + w * 1000;
      let ok = false;
      for (let k = i; k < rows.length && rows[k].t <= end; k++) {
        const m = rows[k].mom60;
        if (m != null && Math.sign(m) === futDir && Math.abs(m) >= 1) { ok = true; break; }
        if ((rows[k].chart - r.chart) * futDir >= hitMove) { ok = true; break; }
      }
      hit[w] = ok;
    }
    evs.push({ t: r.t, side, lead, mom, val: lead - mom, flowConfirm, hit15: hit[15], hit30: hit[30], hit60: hit[60] });
  }
  const sum = (xs, key) => xs.filter((e) => e[key]).length;
  const split = (pred) => {
    const xs = evs.filter(pred);
    return { n: xs.length, hit15: sum(xs, "hit15"), hit30: sum(xs, "hit30"), hit60: sum(xs, "hit60") };
  };
  return { ok: true, n: evs.length, all: split(() => true), confirmed: split((e) => e.flowConfirm), weak: split((e) => !e.flowConfirm) };
}


function exitReasonKey(ev, how) {
  const e = String(ev || "").toUpperCase();
  if (e === "SCALE_OUT" || e === "TP80" || e === "TRAIL_EXIT") return e;
  const w = String(how || ev || "");
  if (/90c|sold at 90/i.test(w)) return "CASH90";
  if (/stop|cut the loss|gave back|give-back|2x\+|cashed out at 2x/i.test(w)) return "STOP";
  if (e && e !== "EXIT") return e;
  return "EXIT";
}
function bumpExpect(box, pnl) {
  box.n = (box.n || 0) + 1;
  const x = +pnl || 0;
  box.pnl = (box.pnl || 0) + x;
  if (x > 0) { box.w = (box.w || 0) + 1; box.winSum = (box.winSum || 0) + x; }
  else if (x < 0) { box.l = (box.l || 0) + 1; box.lossSum = (box.lossSum || 0) + Math.abs(x); }
  return box;
}
function expectancyOf(box) {
  const n = box && box.n ? box.n : 0, w = box && box.w ? box.w : 0, l = box && box.l ? box.l : 0;
  const winSum = box && box.winSum ? box.winSum : 0, lossSum = box && box.lossSum ? box.lossSum : 0;
  const pnl = box && box.pnl != null ? box.pnl : (winSum - lossSum);
  const avgWin = w ? winSum / w : 0, avgLoss = l ? lossSum / l : 0;
  const exp = n ? pnl / n : null, payoff = avgLoss > 0 ? avgWin / avgLoss : (avgWin > 0 ? Infinity : null);
  const pf = lossSum > 0 ? winSum / lossSum : (winSum > 0 ? Infinity : null);
  return { n, w, l, wr: n ? w / n : null, avgWin, avgLoss, exp, payoff, pf, pnl, losing: n >= 30 && exp != null && exp < 0 };
}
function fmtExpectLine(label, e) {
  if (!e || !e.n) return null;
  const num = (x, d) => !Number.isFinite(x) ? "—" : (x === Infinity ? "inf" : x.toFixed(d));
  const signed = (x) => !Number.isFinite(x) ? "—" : ((x >= 0 ? "+" : "") + "$" + Math.abs(x).toFixed(3));
  const flags = (e.losing ? "  LOSING" : "") + (e.payoff != null && e.n >= 30 && e.payoff < 1 ? "  payoff < 1" : "");
  return label.padEnd(22) + ` n=${e.n}  win ${e.w}/${e.n} (${fmtPct(e.wr)})  avg win $${num(e.avgWin, 2)}  avg loss $${num(e.avgLoss, 2)}  expectancy ${signed(e.exp)}/bet  payoff ${num(e.payoff, 2)}  PF ${num(e.pf, 2)}` + flags;
}
function findTradesLogs() {
  const roots = [path.join(ROOT, "..", "bot", "live"), path.join(ROOT, "..", "bot"), path.join(ROOT, "data"), ROOT, process.cwd()];
  const files = [];
  const walk = (d, depth) => {
    if (depth > 3 || !fs.existsSync(d)) return;
    let names; try { names = fs.readdirSync(d); } catch (e) { return; }
    for (const name of names) {
      const pth = path.join(d, name);
      let st; try { st = fs.statSync(pth); } catch (e) { continue; }
      if (st.isDirectory() && !name.startsWith(".") && name !== "node_modules" && name !== "mac-bot-v48") walk(pth, depth + 1);
      else if (name === "trades.log" || /^trades-.*\.log$/.test(name)) files.push(pth);
    }
  };
  roots.forEach((r) => walk(r, 0));
  return [...new Set(files)];
}
function measureExpectancyFromLogs(files) {
  const byType = {}, byClass = {}, byExit = {};
  let n = 0, skipped = 0;
  for (const f of files) {
    const lines = fs.readFileSync(f, "utf8").trim().split("\n");
    for (const line of lines) {
      if (!line) continue;
      let row; try { row = JSON.parse(line); } catch (e) { continue; }
      const ev = row.event || row.ev;
      if (!["EXIT", "SCALE_OUT", "TP80", "TRAIL_EXIT", "CASH90", "STOP"].includes(ev) && row.pnl == null) continue;
      if (row.pnl == null || !Number.isFinite(+row.pnl)) { skipped++; continue; }
      const setup = row.setup || row.kind || row.type || "other";
      const reason = exitReasonKey(ev, row.why || row.how);
      bumpExpect(byType[setup] || (byType[setup] = {}), +row.pnl);
      if (row.turnClass) bumpExpect(byClass[row.turnClass] || (byClass[row.turnClass] = {}), +row.pnl);
      bumpExpect(byExit[reason] || (byExit[reason] = {}), +row.pnl);
      n++;
    }
  }
  return { n, skipped, files, byType, byClass, byExit };
}

function main() {
  const dirs = findDirs(process.argv.slice(2));
  const files = listTicks(dirs);
  if (!files.length) {
    console.log("No ticks-*.csv found. Pass a folder (on the Mac, usually data/ next to the bot).");
    process.exit(2);
  }
  const loaded = [];
  const seen = new Set();
  const allCols = new Set();
  for (const f of files) {
    const { cols, rows } = parseCsv(f);
    cols.forEach((c) => allCols.add(c));
    if (rows.length < 50) { console.log("skip (short):", f); continue; }
    // de-dup overlapping files by first/last t
    const key = rows[0].t + "-" + rows[rows.length - 1].t + "-" + rows.length;
    if (seen.has(key)) { console.log("skip (dup):", f); continue; }
    seen.add(key);
    loaded.push({ f, cols, rows });
    console.log("loaded", path.basename(f), "n=" + rows.length, "cols=" + cols.join(","));
  }
  const hasPlus = [...allCols].some((c) => ["lead", "mom60", "shDir", "bybitPerp", "bybitChart", "buyPct60"].includes(c));
  const hasBybit = [...allCols].some((c) => ["bybitChart", "bybitPerp", "bybit"].includes(c) && loaded.some((L) => L.rows.some((r) => r.bybitPerp || (r.bybit && c !== "btc"))));

  const allRows = [];
  for (const L of loaded) allRows.push(L.rows);

  let revN = 0, trendN = 0;
  const mergeSig = (into, part, kind) => {
    if (!part || !part.signals) return;
    into.n = (into.n || 0) + part.n;
    into.signals = into.signals || {};
    for (const [k, s] of Object.entries(part.signals)) {
      const a = into.signals[k] || { n: 0, green: 0, falseAgree: 0, early: 0, lags: [], greenLags: [], never: 0 };
      a.n += s.n;
      a.green += (s.pGreen || 0) * s.n;
      a.falseAgree += (s.pFalseAgree || 0) * s.n;
      a.early += (s.pEarly || 0) * s.n;
      a.never += (s.pNeverFlip || 0) * s.n;
      if (s.medLagSec != null) a.lags.push(s.medLagSec);
      if (s.medGreenSec != null) a.greenLags.push(s.medGreenSec);
      into.signals[k] = a;
    }
  };
  const revM = { n: 0, signals: {} }, trM = { n: 0, signals: {} };
  const lagReports = [];
  for (const L of loaded) {
    const ev = detectEvents(L.rows);
    revN += ev.revs.length; trendN += ev.trends.length;
    mergeSig(revM, summarize(L.rows, ev.revs, "rev"), "rev");
    mergeSig(trM, summarize(L.rows, ev.trends, "trend"), "trend");
    const field = L.rows.some((r) => r.bybitPerp > 0 || (r.bybit > 0 && L.cols.includes("bybitChart"))) ? (L.cols.includes("bybitChart") ? "bybit" : "bybitPerp") : "chart";
    // use 'chart' which is bybitChart/bybitPerp/btc
    lagReports.push({ file: path.basename(L.f), ...kalshiLag(L.rows, "chart") });
  }
  const finish = (M) => {
    const out = { n: M.n, signals: {} };
    for (const [k, a] of Object.entries(M.signals)) {
      const med = (arr) => { if (!arr.length) return null; const s = arr.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
      out.signals[k] = {
        n: a.n,
        pGreen: a.n ? a.green / a.n : null,
        pFalseAgree: a.n ? a.falseAgree / a.n : null,
        pEarly: a.n ? a.early / a.n : null,
        medLagSec: med(a.lags),
        medGreenSec: med(a.greenLags),
        pNeverFlip: a.n ? a.never / a.n : null,
      };
    }
    return out;
  };
  const rev = finish(revM), tr = finish(trM);

  console.log("\n========== WHAT CAN AND CANNOT BE MEASURED ==========");
  console.log("Tick files used:", loaded.length, "  reversal events:", rev.n, "  sustained-trend events:", tr.n);
  console.log("Columns present:", [...allCols].join(", ") || "(none)");
  if (!hasPlus) {
    console.log("These are the old Coinbase-only ticks (~1.1s). Measurable: 60s/10s BTC momentum, 5s/60s trade-flow (imb → buy%),");
    console.log("Kalshi yes-mid direction and 10s/60s change, price vs strike, and a simple 3-min path (net vs range).");
    console.log("NOT in this history: futures lead/hold, strike-box confidence, flip learner, live chart-shape (VWAP/swings),");
    console.log("Bybit perp/spot, or official 1m/5m Bybit candles. 10s momentum is partly circular for reversals (the event is a $15/10s turn).");
  } else {
    console.log("Plus/Bybit fields are present on at least some files; futures, box, shape, and Bybit are included when recorded.");
  }
  if (!hasBybit) console.log("No Bybit price column in these files, so Kalshi lag is measured vs the recorded chart (btc). Measure Bybit lag after the new recorder has written ticks.");

  const names = [...new Set([...Object.keys(rev.signals || {}), ...Object.keys(tr.signals || {})])];
  const order = ["mom60", "mom10", "flow5", "flow60", "kalshiMid60", "kalshiMid10", "kalshiSide", "vsStrike", "path3m", "futures", "strikeBox", "chartShape"];
  const show = [...order.filter((n) => names.includes(n)), ...names.filter((n) => !order.includes(n))];

  console.log("\n========== REVERSALS ($" + OPT.revMove + " against in 10s, after a $" + OPT.priorTrend + "+ 60s trend) n=" + rev.n + " ==========");
  console.log("signal".padEnd(14), "P(still agree / false agree)", "P(already flipped / early warn)", "median lag to flip", "never flipped in 30s");
  for (const n of show) {
    const s = rev.signals[n]; if (!s) continue;
    console.log(n.padEnd(14), fmtPct(s.pFalseAgree).padEnd(28), fmtPct(s.pEarly).padEnd(32), fmtSec(s.medLagSec).padEnd(20), fmtPct(s.pNeverFlip), "  (n=" + s.n + ")");
  }

  console.log("\n========== SUSTAINED TRENDS ($" + OPT.trendNet + "+ net over " + OPT.trendMinSec + "–" + OPT.trendMaxSec + "s, retrace ≤ $" + OPT.trendMae + ") n=" + tr.n + " ==========");
  console.log("signal".padEnd(14), "P(green at confirm)", "median sec after start until green", "never green");
  for (const n of show) {
    const s = tr.signals[n]; if (!s) continue;
    console.log(n.padEnd(14), fmtPct(s.pGreen).padEnd(22), fmtSec(s.medGreenSec).padEnd(34), fmtPct(s.pNeverFlip), "  (n=" + s.n + ")");
  }

  console.log("\n========== DISCRIMINATION  P(green | real trend) vs P(green | reversal)  ==========");
  console.log("A good signal is green in real trends and not still green at the turn (high delta). mom10 is partly circular.");
  console.log("signal".padEnd(14), "P(green|trend)", "P(green|reversal)", "delta", "role");
  const roles = [];
  for (const n of show) {
    const a = tr.signals[n], b = rev.signals[n];
    if (!a || !b || !a.n || !b.n) continue;
    const d = (a.pGreen ?? 0) - (b.pFalseAgree ?? 0);
    let role = "noise / weak";
    if (d >= 0.25 && (a.pGreen ?? 0) >= 0.6) role = "discriminates (trend-green, flips at turns)";
    else if ((b.pEarly ?? 0) >= 0.5 && d >= 0.15) role = "early warner at reversals";
    else if ((b.pFalseAgree ?? 0) >= 0.6 && (a.pGreen ?? 0) >= 0.6) role = "sticky — stays green in both (false agreer at turns)";
    else if ((a.pGreen ?? 0) < 0.45 && (b.pFalseAgree ?? 0) < 0.45) role = "often neutral / lagging";
    console.log(n.padEnd(14), fmtPct(a.pGreen).padEnd(16), fmtPct(b.pFalseAgree).padEnd(18), (d >= 0 ? "+" : "") + fmtPct(d), "  " + role);
    roles.push({ name: n, delta: d, role, pTrend: a.pGreen, pRev: b.pFalseAgree, pEarly: b.pEarly, nTrend: a.n, nRev: b.n });
  }

  console.log("\n========== KALSHI REACTION LAG vs THE RECORDED CHART ==========");
  for (const L of lagReports) {
    if (!L.ok) { console.log(L.file + ":", L.why); continue; }
    console.log(`${L.file}: best cross-corr at ${L.bestLagSec}s (r=${L.bestCorr}) using ${L.priceField}. After a $15/10s chart burst, Kalshi yes-mid moved ≥2¢ the same way in median ${L.repriceMedSec == null ? "—" : L.repriceMedSec + "s"} (${L.repriceKnown}/${L.repriceN} bursts; ${L.repriceNeverPct}% no 2¢ move in 30s).`);
  }

  console.log("\n========== DIVERGENCE (futures lead vs 1-min momentum, optional heavy-flow confirm) ==========");
  const divReports = [];
  let anyLead = false;
  for (const L of loaded) {
    const r = measureDivergence(L.rows);
    divReports.push({ file: path.basename(L.f), ...r });
    if (r.ok) anyLead = true;
    if (!r.ok) console.log(path.basename(L.f) + ":", r.why);
    else {
      const fmt = (s) => !s.n ? "n=0" : `n=${s.n}  15s ${s.hit15}/${s.n} (${(100*s.hit15/s.n).toFixed(0)}%)  30s ${s.hit30}/${s.n} (${(100*s.hit30/s.n).toFixed(0)}%)  60s ${s.hit60}/${s.n} (${(100*s.hit60/s.n).toFixed(0)}%)`;
      console.log(path.basename(L.f) + ": all " + fmt(r.all) + "  |  with flow confirm " + fmt(r.confirmed) + "  |  without " + fmt(r.weak));
    }
  }
  if (!anyLead) console.log("No tick file on this machine has futures lead + 1-min momentum together, so divergence hit rate cannot be measured yet. Re-run this report on the Mac after plus ticks (with lead, mom60, and buyPct5/flowConfirm) have been recorded.");

  console.log("\n========== EXPECTANCY (from trades.log, $ after fees) ==========");
  const tradeLogs = findTradesLogs();
  const expRep = measureExpectancyFromLogs(tradeLogs);
  if (!tradeLogs.length || !expRep.n) {
    console.log("No closed trades with a pnl field were found in trades.log on this machine, so per-type expectancy cannot be scored yet. After paper trades are logged (EXIT / SCALE_OUT / TP80 / TRAIL_EXIT), re-run this report.");
  } else {
    console.log("Trade events used:", expRep.n, "  files:", expRep.files.map((f) => path.basename(path.dirname(f)) + "/" + path.basename(f)).join(", "));
    console.log("Formula: expectancy = win% × avg win − loss% × avg loss  (equals total pnl / n). Payoff = avg win / avg loss. Profit factor = gross wins / gross losses.");
    for (const [k, box] of Object.entries(expRep.byType)) {
      const line = fmtExpectLine("type " + k, expectancyOf(box)); if (line) console.log(line);
    }
    for (const [k, box] of Object.entries(expRep.byClass)) {
      const line = fmtExpectLine("class " + k, expectancyOf(box)); if (line) console.log(line);
    }
    for (const [k, box] of Object.entries(expRep.byExit)) {
      const line = fmtExpectLine("exit " + k, expectancyOf(box)); if (line) console.log(line);
    }
  }

  const result = {
    generatedAt: new Date().toISOString(),
    zone: CHI,
    opts: OPT,
    files: loaded.map((L) => ({ file: L.f, n: L.rows.length, cols: L.cols })),
    hasPlus, hasBybit,
    reversals: rev,
    trends: tr,
    discrimination: roles,
    kalshiLag: lagReports,
    divergence: divReports,
    expectancy: expRep,
    caveats: [
      "Old Coinbase-only ticks cannot measure futures lead, strike box, flip learner, chart-shape, Bybit, or divergence (needs lead + mom60).",
      "Expectancy needs trades.log lines with a pnl field (paper EXIT / SCALE_OUT / TP80 / TRAIL_EXIT). An 80% win-rate system can still lose if average losses dwarf average wins.",
      "mom10 is partly circular with the $15-in-10s reversal definition.",
      "Sustained-trend and reversal counts are event-level; a few days of ~1s ticks is a modest sample.",
    ],
  };
  const outPath = path.join(ROOT, "data", "reversal-report-results.json");
  try {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(result, null, 2) + "\n");
    console.log("\nWrote", outPath);
  } catch (e) {
    console.log("Could not write results json:", e.message);
  }
}

main();
