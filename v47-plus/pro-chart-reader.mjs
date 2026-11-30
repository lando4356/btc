// Pure pro chart reader + pattern helpers. No DOM, no fetch.
// Imported by tools/pattern-report.mjs; the bot also serves this file
// (exports stripped) so the page gets the same functions on window.ProChart.

const TF_LIST = [
  { key: "4h", sec: 14400, label: "4h" },
  { key: "1h", sec: 3600, label: "1h" },
  { key: "30m", sec: 1800, label: "30m" },
  { key: "15m", sec: 900, label: "15m" },
  { key: "5m", sec: 300, label: "5m" },
  { key: "1m", sec: 60, label: "1m" },
];

const FEE = (p) => 0.07 * p * (1 - p);
const BE50 = 0.5 + FEE(0.5); // 0.5175 at a 50c taker

function color(b) {
  if (!b || b.c == null || b.o == null) return 0;
  return b.c > b.o ? 1 : b.c < b.o ? -1 : 0;
}

function runLength(bars, i) {
  i = i == null ? bars.length - 1 : i;
  if (i < 0 || !bars[i]) return { n: 0, dir: 0 };
  const d = color(bars[i]);
  if (!d) return { n: 0, dir: 0 };
  let n = 1;
  for (let j = i - 1; j >= 0; j--) {
    const c = color(bars[j]);
    if (c === d) n++;
    else break; // doji or opposite ends the run
  }
  return { n, dir: d };
}

function swingTrendLine(bars, i0, i1) {
  const empty = { dir: 0, slope: 0, above: 0, line: null, tLow: 0, tHigh: 0, low: null, high: null, lastedMin: 0 };
  if (!bars || i1 == null) i1 = bars ? bars.length - 1 : -1;
  if (i0 == null) i0 = 0;
  if (!bars || i1 - i0 < 1) return empty;
  let iL = i0, iH = i0;
  for (let i = i0 + 1; i <= i1; i++) {
    if (bars[i].l < bars[iL].l) iL = i;
    if (bars[i].h > bars[iH].h) iH = i;
  }
  const low = bars[iL].l, high = bars[iH].h;
  const tLow = bars[iL].t, tHigh = bars[iH].t;
  if (iL === iH || tLow === tHigh) return { ...empty, low, high, tLow, tHigh };
  const dir = tLow < tHigh ? 1 : -1;
  const t0 = dir > 0 ? tLow : tHigh, p0 = dir > 0 ? low : high;
  const t1 = dir > 0 ? tHigh : tLow, p1 = dir > 0 ? high : low;
  const slope = (p1 - p0) / ((t1 - t0) / 60); // $ per minute, signed
  const last = bars[i1];
  const line = p0 + (p1 - p0) * ((last.t - t0) / (t1 - t0));
  const above = last.c > line + 1e-9 ? 1 : last.c < line - 1e-9 ? -1 : 0;
  return { dir, slope, above, line, tLow, tHigh, low, high, lastedMin: Math.abs(t1 - t0) / 60 };
}

function aggregate(bars, sec) {
  const out = [];
  if (!bars || !bars.length) return out;
  for (const b of bars) {
    const t = Math.floor(b.t / sec) * sec;
    const last = out[out.length - 1];
    if (!last || last.t !== t) out.push({ t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v || 0 });
    else {
      last.h = Math.max(last.h, b.h);
      last.l = Math.min(last.l, b.l);
      last.c = b.c;
      last.v += b.v || 0;
    }
  }
  return out;
}

function completedBars(bars, now, sec) {
  if (!bars) return [];
  const cut = now - (now % (sec || 1));
  return bars.filter((b) => b.t + (sec || 0) <= cut || (sec == null && b.t < now));
}

function linregSlope(ys) {
  const n = ys.length;
  if (n < 3) return 0;
  let sx = 0, sy = 0, sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) {
    sx += i; sy += ys[i]; sxy += i * ys[i]; sxx += i * i;
  }
  const d = n * sxx - sx * sx;
  return d ? (n * sxy - sx * sy) / d : 0;
}

function emaSeries(closes, n) {
  const out = new Array(closes.length).fill(null);
  if (closes.length < n) return out;
  const k = 2 / (n + 1);
  let e = 0;
  for (let i = 0; i < n; i++) e += closes[i];
  e /= n;
  out[n - 1] = e;
  for (let i = n; i < closes.length; i++) {
    e = closes[i] * k + e * (1 - k);
    out[i] = e;
  }
  return out;
}

function lastEma(closes, n) {
  const s = emaSeries(closes, n);
  return s[s.length - 1];
}

function rsiAt(closes, n = 14) {
  if (closes.length < n + 1) return null;
  let g = 0, l = 0;
  for (let i = closes.length - n; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) g += d; else l -= d;
  }
  if (l === 0) return 100;
  const rs = g / l;
  return 100 - 100 / (1 + rs);
}

function macdAt(closes) {
  if (closes.length < 28) return { macd: null, signal: null, hist: null };
  const e12 = emaSeries(closes, 12);
  const e26 = emaSeries(closes, 26);
  const line = [];
  for (let i = 0; i < closes.length; i++) {
    if (e12[i] == null || e26[i] == null) continue;
    line.push(e12[i] - e26[i]);
  }
  if (line.length < 9) return { macd: line[line.length - 1] || null, signal: null, hist: null };
  const sig = lastEma(line, 9);
  const macd = line[line.length - 1];
  return { macd, signal: sig, hist: sig == null || macd == null ? null : macd - sig };
}

function bollinger(closes, n = 20, k = 2) {
  if (closes.length < n) return { mid: null, upper: null, lower: null, width: null, pos: 0 };
  const slice = closes.slice(-n);
  const mid = slice.reduce((a, b) => a + b, 0) / n;
  let v = 0;
  for (const x of slice) v += (x - mid) * (x - mid);
  const sd = Math.sqrt(v / n);
  const upper = mid + k * sd, lower = mid - k * sd;
  const last = closes[closes.length - 1];
  const pos = last > upper ? 1 : last < lower ? -1 : 0;
  const width = mid ? (upper - lower) / mid : 0;
  return { mid, upper, lower, width, pos, sd };
}

function atrAt(bars, n = 14) {
  if (!bars || bars.length < n + 1) return null;
  let a = 0;
  const start = bars.length - n;
  for (let i = start; i < bars.length; i++) {
    const prev = bars[i - 1].c;
    const tr = Math.max(bars[i].h - bars[i].l, Math.abs(bars[i].h - prev), Math.abs(bars[i].l - prev));
    a += tr;
  }
  return a / n;
}

function vwapAt(bars, i0) {
  let pv = 0, vv = 0;
  for (let i = i0; i < bars.length; i++) {
    const tp = (bars[i].h + bars[i].l + bars[i].c) / 3;
    const v = bars[i].v || 1;
    pv += tp * v;
    vv += v;
  }
  return vv ? pv / vv : null;
}

function sessionStart(t) {
  return Math.floor(t / 86400) * 86400;
}

function phi(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.39894228 * Math.exp(-0.5 * z * z);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - p : p;
}

function pSettleAbove(price, strike, sigmaPerMin, leftMin) {
  if (!(price > 0) || strike == null || !(sigmaPerMin > 0) || !(leftMin > 0)) return null;
  const sd = sigmaPerMin * Math.sqrt(leftMin);
  if (sd < 1e-9) return price > strike ? 1 : price < strike ? 0 : 0.5;
  return 1 - phi((strike - price) / sd);
}

function swingsOf(bars, L = 2) {
  const sh = [], sl = [];
  for (let i = L; i < bars.length - L; i++) {
    let isH = true, isL = true;
    for (let k = 1; k <= L; k++) {
      if (!(bars[i].h > bars[i - k].h && bars[i].h >= bars[i + k].h)) isH = false;
      if (!(bars[i].l < bars[i - k].l && bars[i].l <= bars[i + k].l)) isL = false;
    }
    if (isH) sh.push({ i, t: bars[i].t, p: bars[i].h });
    if (isL) sl.push({ i, t: bars[i].t, p: bars[i].l });
  }
  return { sh, sl };
}

function hhhl(sw) {
  if (!sw || sw.sh.length < 2 || sw.sl.length < 2) return 0;
  const hh = sw.sh[sw.sh.length - 1].p > sw.sh[sw.sh.length - 2].p;
  const lh = sw.sh[sw.sh.length - 1].p < sw.sh[sw.sh.length - 2].p;
  const hl = sw.sl[sw.sl.length - 1].p > sw.sl[sw.sl.length - 2].p;
  const ll = sw.sl[sw.sl.length - 1].p < sw.sl[sw.sl.length - 2].p;
  if (hh && hl) return 1;
  if (lh && ll) return -1;
  return 0;
}

function nearSR(bars, look = 40) {
  if (bars.length < 8) return { side: 0, level: null };
  const sl = bars.slice(Math.max(0, bars.length - look), -1);
  const last = bars[bars.length - 1];
  const atr = atrAt(bars, 14) || (last.h - last.l) || 1;
  const highs = sl.map((b) => b.h).sort((a, b) => a - b);
  const lows = sl.map((b) => b.l).sort((a, b) => a - b);
  const res = highs[highs.length - 1];
  const sup = lows[0];
  if (Math.abs(last.c - res) <= 0.4 * atr) return { side: 1, level: res, kind: "resistance" };
  if (Math.abs(last.c - sup) <= 0.4 * atr) return { side: -1, level: sup, kind: "support" };
  return { side: 0, level: null };
}

function candlePatterns(bars, i) {
  i = i == null ? bars.length - 1 : i;
  const out = [];
  if (i < 1 || !bars[i] || !bars[i - 1]) return out;
  const a = bars[i - 1], b = bars[i];
  const body = (x) => Math.abs(x.c - x.o);
  const rng = (x) => Math.max(x.h - x.l, 1e-9);
  const upW = (x) => x.h - Math.max(x.c, x.o);
  const loW = (x) => Math.min(x.c, x.o) - x.l;
  if (color(b) === 1 && color(a) === -1 && b.c >= a.o && b.o <= a.c && body(b) > body(a) * 0.95) out.push({ name: "bullEngulf", dir: 1 });
  if (color(b) === -1 && color(a) === 1 && b.c <= a.o && b.o >= a.c && body(b) > body(a) * 0.95) out.push({ name: "bearEngulf", dir: -1 });
  if (loW(b) >= 2 * body(b) && upW(b) <= 0.4 * body(b) && body(b) / rng(b) < 0.4 && color(b) >= 0) out.push({ name: "hammer", dir: 1 });
  if (upW(b) >= 2 * body(b) && loW(b) <= 0.4 * body(b) && body(b) / rng(b) < 0.4 && color(b) <= 0) out.push({ name: "shootingStar", dir: -1 });
  if (body(b) / rng(b) <= 0.12) out.push({ name: "doji", dir: 0 });
  if (i >= 2) {
    if (color(bars[i]) === 1 && color(bars[i - 1]) === 1 && color(bars[i - 2]) === 1) out.push({ name: "threeGreen", dir: 1 });
    if (color(bars[i]) === -1 && color(bars[i - 1]) === -1 && color(bars[i - 2]) === -1) out.push({ name: "threeRed", dir: -1 });
  }
  if (i >= 3) {
    const hh = b.h > a.h && a.h > bars[i - 2].h;
    const hl = b.l > a.l && a.l > bars[i - 2].l;
    const lh = b.h < a.h && a.h < bars[i - 2].h;
    const ll = b.l < a.l && a.l < bars[i - 2].l;
    if (hh && hl) out.push({ name: "hhhlBreak", dir: 1 });
    if (lh && ll) out.push({ name: "lhllBreak", dir: -1 });
  }
  return out;
}

function emaStack(closes) {
  const e9 = lastEma(closes, 9), e21 = lastEma(closes, 21), e50 = lastEma(closes, Math.min(50, closes.length));
  if (e9 == null || e21 == null) return { stack: 0, e9, e21, e50, slope: 0 };
  let stack = 0;
  if (e50 != null && e9 > e21 && e21 > e50) stack = 1;
  else if (e50 != null && e9 < e21 && e21 < e50) stack = -1;
  else stack = e9 > e21 ? 1 : e9 < e21 ? -1 : 0;
  const e21s = emaSeries(closes, 21);
  let slope = 0;
  if (e21s.length >= 4 && e21s[e21s.length - 1] != null && e21s[e21s.length - 4] != null) {
    slope = e21s[e21s.length - 1] - e21s[e21s.length - 4];
  }
  return { stack, e9, e21, e50, slope };
}

function trendLastedBars(bars, dir) {
  if (!dir || bars.length < 6) return 1;
  const closes = bars.map((b) => b.c);
  const e21 = emaSeries(closes, Math.min(21, Math.max(5, Math.floor(bars.length / 3))));
  let n = 1;
  for (let i = bars.length - 2; i >= 3; i--) {
    const a = e21[i], b = e21[Math.max(0, i - 3)];
    if (a == null || b == null) break;
    const s = Math.sign(a - b);
    if (s && s !== dir) break;
    n++;
  }
  return n;
}

function readTimeframe(bars, i) {
  i = i == null ? bars.length - 1 : i;
  const empty = { dir: 0, strength: 0, strengthLab: "n/a", lastedMin: 0, slope: 0, swingDir: 0, swingSlope: 0, aboveLine: 0, emaStack: 0, rsi: null, macdHist: null, vsVwap: 0, vsBb: 0, sr: 0, run: 0, runDir: 0, ready: false };
  if (!bars || i < 5) return empty;
  const use = bars.slice(0, i + 1);
  const closes = use.map((b) => b.c);
  const sec = use.length >= 2 ? (use[use.length - 1].t - use[0].t) / (use.length - 1) : 60;
  const tl = swingTrendLine(use, Math.max(0, use.length - Math.min(use.length, 30)), use.length - 1);
  const stack = emaStack(closes);
  const slope = linregSlope(closes.slice(-Math.min(20, closes.length)));
  const structure = hhhl(swingsOf(use, 2));
  const run = runLength(use, use.length - 1);
  const rsi = rsiAt(closes, 14);
  const macd = macdAt(closes);
  const bb = bollinger(closes, 20, 2);
  const day0 = sessionStart(use[use.length - 1].t);
  let v0 = 0;
  for (let k = 0; k < use.length; k++) if (use[k].t >= day0) { v0 = k; break; }
  const vwap = vwapAt(use, v0);
  const last = use[use.length - 1];
  const vsVwap = vwap == null ? 0 : last.c > vwap ? 1 : last.c < vwap ? -1 : 0;
  const sr = nearSR(use);
  const atr = atrAt(use, 14) || 1;
  const slopeSign = Math.abs(slope) < 0.05 * atr ? 0 : Math.sign(slope);
  const emaSign = Math.abs(stack.slope) < 0.05 * atr ? 0 : Math.sign(stack.slope);
  const votes = [tl.dir, stack.stack, slopeSign, structure, emaSign].filter((x) => x);
  let agr = 0, n = 0;
  const ht = votes[0] || tl.dir || stack.stack || slopeSign;
  for (const v of votes) { n++; if (v === ht) agr++; }
  const dir = votes.length >= 2 ? (agr >= Math.ceil(votes.length * 0.6) ? ht : 0) : (tl.dir || stack.stack || 0);
  const lastedBars = trendLastedBars(use, dir || ht || 0);
  const lastedMin = lastedBars * (sec / 60);
  const agreeN = [tl.dir, stack.stack, slopeSign, structure, vsVwap].filter((v) => v && v === dir).length;
  let strength = 0;
  if (dir) {
    strength = Math.min(3, 1 + (agreeN >= 3 ? 1 : 0) + (Math.abs(tl.slope) > 0.25 * atr ? 1 : 0) + ((rsi != null && ((dir > 0 && rsi >= 55) || (dir < 0 && rsi <= 45))) ? 1 : 0));
    if (agreeN <= 1) strength = Math.min(strength, 1);
  }
  const strengthLab = !dir ? "sideways" : strength >= 3 ? "strong" : strength >= 2 ? "steady" : "weak";
  return {
    dir, strength, strengthLab, lastedMin, slope: slope / Math.max(sec / 60, 1e-6),
    swingDir: tl.dir, swingSlope: tl.slope, aboveLine: tl.above,
    emaStack: stack.stack, rsi, macdHist: macd.hist,
    vsVwap, vsBb: bb.pos, sr: sr.side, srKind: sr.kind || null,
    run: run.n, runDir: run.dir, ready: true, atr, vwap, bb,
    price: last.c, t: last.t, sec,
  };
}

function readAllTimeframes(bars1m, now) {
  const rows = [];
  const src = completedBars(bars1m, now, 60);
  for (const tf of TF_LIST) {
    const bars = tf.sec === 60 ? src : aggregate(src, tf.sec);
    const row = readTimeframe(bars);
    row.tf = tf.key;
    row.label = tf.label;
    rows.push(row);
  }
  return rows;
}

function traderSummary(rows, extras) {
  const by = Object.fromEntries((rows || []).map((r) => [r.tf, r]));
  const htf = by["4h"] || by["1h"];
  const h1 = by["1h"];
  const m30 = by["30m"];
  const m15 = by["15m"];
  const m5 = by["5m"];
  const m1 = by["1m"];
  const htfDir = (htf && htf.dir) || (h1 && h1.dir) || 0;
  const bits = [];
  const lab = (d) => (d > 0 ? "up" : d < 0 ? "down" : "sideways");
  if (by["4h"] && by["4h"].ready) bits.push("4h " + lab(by["4h"].dir) + (by["4h"].lastedMin >= 60 ? ` (${Math.round(by["4h"].lastedMin / 60)}h)` : ""));
  if (h1 && h1.ready) bits.push("1h " + lab(h1.dir));
  if (m15 && m15.ready) bits.push("15m " + lab(m15.dir));
  if (m5 && m5.ready) {
    const bounce = htfDir && m5.dir && m5.dir !== htfDir;
    bits.push("5m " + (bounce ? (m5.dir > 0 ? "bouncing" : "pulling back") : lab(m5.dir)));
  }
  if (m1 && m1.ready) bits.push("1m " + lab(m1.dir));
  const weights = { "4h": 3, "1h": 2, "30m": 2, "15m": 2, "5m": 1, "1m": 1 };
  let ali = 0, wtot = 0;
  for (const r of rows || []) {
    const w = weights[r.tf] || 1;
    if (!r.ready) continue;
    wtot += w;
    if (htfDir && r.dir === htfDir) ali += w;
    else if (!r.dir) ali += w * 0.3;
  }
  const alignment = wtot ? ali / wtot : 0;
  const lower = [m5, m1].filter((r) => r && r.dir && htfDir && r.dir !== htfDir);
  let takeaway = "";
  let favor = htfDir || (m15 && m15.dir) || 0;
  let unless = [];
  if (htfDir && lower.length) {
    takeaway = `counter-trend ${lower[0].dir > 0 ? "bounce" : "dip"}`;
    favor = htfDir;
    unless.push("the lower timeframe bounce becomes a higher-timeframe break");
  } else if (htfDir && m15 && m15.dir === htfDir) {
    takeaway = `aligned ${lab(htfDir)} trend`;
    favor = htfDir;
  } else if (htfDir && m15 && m15.dir && m15.dir !== htfDir) {
    takeaway = `15m is fading the higher-timeframe ${lab(htfDir)}`;
    favor = 0;
    unless.push("15m holds and the higher timeframe gives way");
  } else {
    takeaway = "mixed / no clear trend";
    favor = 0;
  }
  if (extras && extras.divergence && extras.divSide && favor && extras.divSide !== (favor > 0 ? "up" : "down") && extras.divStrength === "strong") {
    unless.push("strong futures-vs-momentum divergence the other way");
  }
  const favorLab = favor > 0 ? "ABOVE" : favor < 0 ? "BELOW" : "WAIT";
  const text = bits.join(", ") + (takeaway ? ` = ${takeaway}` : "") + `, favor ${favorLab}` + (unless.length ? " unless " + unless.join("; ") : "");
  return { text, alignment, favor, htfDir, unless, bits, takeaway };
}

function proChartRead(input) {
  const now = input.now;
  const closeTs = input.closeTs;
  const strike = input.strike;
  const extras = input.extras || {};
  const left = closeTs && now ? (closeTs - now) : (input.left != null ? input.left : null);
  const leftMin = left != null ? left / 60 : null;
  const lockSec = input.lockLeftSec != null ? input.lockLeftSec : 420;
  const at7 = !!(left != null && left <= lockSec + 15 && left >= lockSec - 60);
  let bars1m = input.candles1m || [];
  if (now) bars1m = completedBars(bars1m, now, 60);
  const rows = readAllTimeframes(bars1m, now || (bars1m.length ? bars1m[bars1m.length - 1].t + 60 : 0));
  const summary = traderSummary(rows, extras);
  const use1 = bars1m;
  const last = use1[use1.length - 1];
  const price = (input.price != null ? input.price : last && last.c) || null;
  const atr = last ? atrAt(use1, 14) : null;
  const sigma = atr != null ? atr * 0.8 : null;
  const pAbove = price != null && strike != null && sigma != null && leftMin > 0 ? pSettleAbove(price, strike, sigma, leftMin) : null;
  const winStart = closeTs ? closeTs - 900 : (last ? Math.floor(last.t / 900) * 900 : 0);
  const winBars = use1.filter((b) => b.t >= winStart);
  const winLine = winBars.length >= 2 ? swingTrendLine(winBars, 0, winBars.length - 1) : swingTrendLine(use1, Math.max(0, use1.length - 15), use1.length - 1);
  const run1 = runLength(use1);
  const bars5 = aggregate(use1, 300);
  const run5 = runLength(bars5);
  const pats = candlePatterns(use1);
  const by = Object.fromEntries(rows.map((r) => [r.tf, r]));
  const legs1 = swingLegTiming(use1, now, { lookHours: 24, recentN: 8 });
  const legs5 = swingLegTiming(aggregate(use1, 300), now, { lookHours: 24, recentN: 8, minBars: 1 });
  const legs15 = swingLegTiming(aggregate(use1, 900), now, { lookHours: 24, recentN: 8, minBars: 1 });
  const legs = { m1: legs1, m5: legs5, m15: legs15, primary: (legs5 && legs5.current) ? legs5 : legs1 };

  const reasons = [];
  const invalidators = [];
  let score = 0; // positive → ABOVE strike (or up if no strike)

  if (summary.htfDir) {
    score += 1.6 * summary.htfDir * (0.5 + summary.alignment);
    reasons.push(`higher-timeframe trend ${summary.htfDir > 0 ? "up" : "down"} (alignment ${(summary.alignment * 100).toFixed(0)}%)`);
  }
  if (by["15m"] && by["15m"].dir) {
    score += 1.1 * by["15m"].dir;
    reasons.push(`15m ${by["15m"].dir > 0 ? "up" : "down"} ${by["15m"].strengthLab}, lasted ${Math.round(by["15m"].lastedMin)}m`);
  }
  if (winLine && winLine.dir) {
    score += 1.2 * winLine.dir;
    reasons.push(`window swing line ${winLine.dir > 0 ? "up (low then high)" : "down (high then low)"}, slope ${winLine.slope >= 0 ? "+" : "−"}$${Math.abs(winLine.slope).toFixed(1)}/min, price ${winLine.above > 0 ? "above" : winLine.above < 0 ? "below" : "on"} the line`);
  }
  if (run1.n >= 3 && run1.dir) {
    score += 0.25 * run1.dir * Math.min(run1.n, 6) / 3;
    reasons.push(`${run1.n} ${run1.dir > 0 ? "green" : "red"} 1m candles in a row`);
  }
  if (run5.n >= 2 && run5.dir) {
    score += 0.35 * run5.dir;
    reasons.push(`${run5.n} ${run5.dir > 0 ? "green" : "red"} 5m candles in a row`);
  }
  for (const p of pats) {
    if (p.dir) { score += 0.25 * p.dir; reasons.push(p.name); }
  }
  if (by["1m"] && by["1m"].vsVwap) score += 0.2 * by["1m"].vsVwap;
  if (by["15m"] && by["15m"].emaStack) score += 0.4 * by["15m"].emaStack;
  if (by["1h"] && by["1h"].emaStack) score += 0.5 * by["1h"].emaStack;

  if (pAbove != null) {
    const tilt = (pAbove - 0.5) * 4;
    score += tilt;
    reasons.push(`ATR/time model P(finish above strike) ${(pAbove * 100).toFixed(0)}%` + (price != null && strike != null ? ` (price ${price.toFixed(0)}, strike ${(+strike).toFixed(0)}, ${leftMin != null ? leftMin.toFixed(1) + "m left" : ""})` : ""));
  } else if (price != null && strike != null) {
    const side = price > strike ? 1 : price < strike ? -1 : 0;
    score += 0.4 * side;
  }

  if (extras.flow5 != null) {
    if (extras.flow5 >= 60) { score += 0.4; reasons.push(`heavy 5s buy ${extras.flow5.toFixed(0)}%`); }
    else if (extras.flow5 <= 40) { score -= 0.4; reasons.push(`heavy 5s sell ${(100 - extras.flow5).toFixed(0)}%`); }
  }
  if (extras.lead != null && Math.abs(extras.lead) >= 10) {
    score += 0.35 * Math.sign(extras.lead);
    reasons.push(`futures lead ${extras.lead >= 0 ? "+" : "−"}$${Math.abs(extras.lead).toFixed(0)}`);
  }
  if (extras.divStrength === "strong" && extras.divSide) {
    const d = extras.divSide === "up" ? 1 : -1;
    score += 0.8 * d;
    reasons.push(`strong divergence + heavy flow points ${extras.divSide}`);
  }
  if (extras.shapeDir) score += 0.2 * extras.shapeDir;

  const L = legs && legs.primary;
  if (L && L.current && L.typ && L.typ.same && L.typ.same.dur) {
    if (L.pastP75) {
      reasons.push(`current ${L.dir > 0 ? "up" : "down"} leg is past p75 duration (${(L.elapsedMin || 0).toFixed(0)}m vs typical ${(L.typ.same.dur.med || 0).toFixed(0)}m, p75 ${(L.typ.same.dur.p75 || 0).toFixed(0)}m) — a turn is due`);
      score += -0.25 * L.dir; // advisory only: slight fade of a late leg, does not flip a clear ATR/line read
      invalidators.push("swing-leg clock is past p75 — this move may be late");
    } else if (L.justStarted && L.typ.same.dur.med) {
      reasons.push(`current ${L.dir > 0 ? "up" : "down"} leg just started (${(L.elapsedMin || 0).toFixed(0)}m, ${Math.round((L.pct || 0) * 100)}% of typical ${L.typ.same.dur.med.toFixed(0)}m) — early to fade it`);
    }
  }

  // "steadily trending low → finish under unless something else"
  const simpleTrend = (winLine && winLine.dir) || summary.favor || 0;
  let override = null;
  if (simpleTrend < 0 && pAbove != null && pAbove >= 0.7) {
    override = "simple trend is down, but ATR and time left make a finish ABOVE more likely (already far above the strike, or vol is too small to get back under)";
    reasons.push(override);
  }
  if (simpleTrend > 0 && pAbove != null && pAbove <= 0.3) {
    override = "simple trend is up, but ATR and time left make a finish BELOW more likely";
    reasons.push(override);
  }
  if (simpleTrend && extras.divStrength === "strong" && extras.divSide && (extras.divSide === "up" ? 1 : -1) !== simpleTrend) {
    override = `simple trend ${simpleTrend > 0 ? "up" : "down"} is being overridden by confirmed divergence the other way`;
  }
  if (summary.alignment < 0.45 && Math.abs(score) < 1.2) {
    invalidators.push("timeframes disagree — treat as a weak read");
  }
  if (by["1m"] && summary.htfDir && by["1m"].dir && by["1m"].dir !== summary.htfDir) {
    invalidators.push(`1m is ${by["1m"].dir > 0 ? "up" : "down"} against the higher-timeframe trend — watch for a real break vs just a bounce`);
  }

  // Primary call: ATR/time vs strike when it is decisive, else the window
  // swing line (low-to-high). Higher-timeframe alignment adjusts confidence
  // and the "unless" note; classic candle patterns and raw run-following
  // are shown but do not flip a clear ATR or window-line read (they were
  // noise or a slight fade out of sample).
  let dir = 0, confSrc = "";
  if (pAbove != null && Math.abs(pAbove - 0.5) >= 0.15) {
    dir = pAbove > 0.5 ? 1 : -1;
    confSrc = "atr";
  } else if (winLine && winLine.dir) {
    dir = winLine.dir;
    confSrc = "windowLine";
  } else if (summary.favor) {
    dir = summary.favor;
    confSrc = "htf";
  } else if (Math.abs(score) > 0.35) {
    dir = score > 0 ? 1 : -1;
    confSrc = "score";
  }
  if (simpleTrend && dir && simpleTrend !== dir && confSrc === "atr") {
    override = override || ("ATR/time to the strike disagrees with the simple " + (simpleTrend > 0 ? "up" : "down") + " swing line — following ATR unless a new impulse breaks it");
  }
  if (summary.htfDir && dir && summary.htfDir !== dir) {
    invalidators.push("higher-timeframe trend is the other way — this may be a bounce, not a new trend");
  }
  const call = dir > 0 ? "above" : dir < 0 ? "below" : "unclear";
  let confRaw;
  if (confSrc === "atr" && pAbove != null) confRaw = Math.max(pAbove, 1 - pAbove);
  else if (confSrc === "windowLine") confRaw = leftMin != null && leftMin <= 8 ? 0.74 : 0.62;
  else confRaw = 0.5 + Math.min(0.2, Math.abs(score) / 10);
  if (summary.alignment >= 0.7 && dir && summary.htfDir === dir) confRaw = Math.min(0.92, confRaw + 0.04);
  if (summary.alignment < 0.45) confRaw = Math.max(0.52, confRaw - 0.06);
  const conf = dir ? Math.round(confRaw * 100) : 50;
  if (!reasons.length) reasons.push("not enough candle history yet");

  const result = {
    call, dir, conf, score, reasons: reasons.slice(0, 8), invalidators,
    override, at7, left, leftMin, pAbove, alignment: summary.alignment, confSrc,
    summary: summary.text, favor: summary.favor, htfDir: summary.htfDir,
    tfs: rows, run1, run5, winLine, patterns: pats, price, strike, atr,
    simpleTrend, legs,
  };
  try { result.note = buildTraderNote(result, input); } catch (e) { result.note = null; }
  return result;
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
  else box.flat = (box.flat || 0) + 1;
  return box;
}

function expectancyOf(box) {
  const n = box && box.n ? box.n : 0;
  const w = box && box.w ? box.w : 0;
  const l = box && box.l ? box.l : 0;
  const winSum = box && box.winSum ? box.winSum : 0;
  const lossSum = box && box.lossSum ? box.lossSum : 0;
  const pnl = box && box.pnl != null ? box.pnl : (winSum - lossSum);
  const avgWin = w ? winSum / w : 0;
  const avgLoss = l ? lossSum / l : 0;
  const wr = n ? w / n : null;
  const exp = n ? pnl / n : null;
  const payoff = avgLoss > 0 ? avgWin / avgLoss : (avgWin > 0 ? Infinity : null);
  const pf = lossSum > 0 ? winSum / lossSum : (winSum > 0 ? Infinity : null);
  const losing = n >= 30 && exp != null && exp < 0;
  return { n, w, l, wr, avgWin, avgLoss, exp, payoff, pf, pnl, losing };
}

function fmtExpect(e, unit) {
  if (!e || !e.n) return "no trades yet";
  unit = unit || "$";
  const num = (x, d) => !Number.isFinite(x) ? "—" : (x === Infinity ? "∞" : x.toFixed(d));
  const signed = (x, d) => !Number.isFinite(x) ? "—" : ((x >= 0 ? "+" : "") + unit + Math.abs(x).toFixed(d));
  return `${e.w}/${e.n} won (${e.wr != null ? (e.wr * 100).toFixed(0) + "%" : "—"}) · avg win ${unit}${num(e.avgWin, 2)} · avg loss ${unit}${num(e.avgLoss, 2)} · expectancy ${signed(e.exp, 3)}/bet after fees · payoff ${num(e.payoff, 2)} · PF ${num(e.pf, 2)}` + (e.losing ? " · LOSING" : "");
}



function median(arr) {
  if (!arr || !arr.length) return null;
  const a = arr.slice().sort((x, y) => x - y);
  const h = a.length >> 1;
  return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2;
}

// Live BRTI-proxy: official BRTI if present, else Bybit minus a smoothed
// (Bybit - USD composite) basis, else the USD composite itself.
function settleProxyFrom({ bybit, usd, brti, basisMedian }) {
  if (brti > 0) return { px: brti, basis: bybit > 0 ? bybit - brti : null, src: "brti" };
  if (bybit > 0 && basisMedian != null && Number.isFinite(basisMedian)) {
    return { px: bybit - basisMedian, basis: basisMedian, src: "usd-basis" };
  }
  if (usd > 0) return { px: usd, basis: bybit > 0 ? bybit - usd : null, src: "usd" };
  if (bybit > 0) return { px: bybit, basis: 0, src: "bybit-raw" };
  if (usd > 0) return { px: usd, basis: null, src: "usd" };
  return { px: null, basis: null, src: "none" };
}

function rollingMedianBasis(samples, now, winMs) {
  winMs = Math.max(60000, Math.min(300000, winMs == null ? 180000 : winMs));
  const v = (samples || []).filter((s) => s && now - s.t <= winMs && Number.isFinite(s.b)).map((s) => s.b);
  return median(v);
}


function quantile(arr, q) {
  if (!arr || !arr.length) return null;
  const a = arr.slice().sort((x, y) => x - y);
  const i = (a.length - 1) * q;
  const lo = Math.floor(i), hi = Math.ceil(i);
  if (lo === hi) return a[lo];
  return a[lo] + (a[hi] - a[lo]) * (i - lo);
}

function legStats(legs) {
  const durs = (legs || []).map((l) => l.durMin).filter((x) => x > 0);
  const sizes = (legs || []).map((l) => l.size).filter((x) => x > 0);
  return {
    n: (legs || []).length,
    dur: { p25: quantile(durs, 0.25), med: quantile(durs, 0.5), p75: quantile(durs, 0.75) },
    size: { p25: quantile(sizes, 0.25), med: quantile(sizes, 0.5), p75: quantile(sizes, 0.75) },
  };
}

// ATR-scaled zigzag. Pivots are confirmed only after a minAmp retrace.
function zigzagSwings(bars, opts) {
  opts = opts || {};
  const empty = { pivots: [], legs: [], current: null, minAmp: null };
  if (!bars || bars.length < 6) return empty;
  const atrMult = opts.atrMult != null ? opts.atrMult : 0.75;
  const minBars = opts.minBars != null ? opts.minBars : 2;
  const floorAmp = opts.minAmp != null ? opts.minAmp : 15;
  const atr0 = atrAt(bars, 14) || floorAmp;
  let minAmp = Math.max(floorAmp, atr0 * atrMult);
  const pivots = [];
  let hi = bars[0].h, lo = bars[0].l, iH = 0, iL = 0, i = 1;
  for (; i < bars.length; i++) {
    if (bars[i].h > hi) { hi = bars[i].h; iH = i; }
    if (bars[i].l < lo) { lo = bars[i].l; iL = i; }
    if (hi - lo >= minAmp) break;
  }
  if (hi - lo < minAmp) return { ...empty, minAmp };
  let dir, extremeI, extremeP;
  if (iH > iL) {
    pivots.push({ i: iL, t: bars[iL].t, p: lo, kind: "low" });
    dir = 1; extremeI = iH; extremeP = hi;
  } else {
    pivots.push({ i: iH, t: bars[iH].t, p: hi, kind: "high" });
    dir = -1; extremeI = iL; extremeP = lo;
  }
  for (let j = i + 1; j < bars.length; j++) {
    if (j % 20 === 0 && j >= 16) {
      const a = atrAt(bars.slice(0, j + 1), 14);
      if (a) minAmp = Math.max(floorAmp, a * atrMult);
    }
    const b = bars[j];
    if (dir === 1) {
      if (b.h >= extremeP) { extremeP = b.h; extremeI = j; }
      if (extremeP - b.l >= minAmp && (j - extremeI) >= minBars) {
        pivots.push({ i: extremeI, t: bars[extremeI].t, p: extremeP, kind: "high" });
        dir = -1; extremeP = b.l; extremeI = j;
      }
    } else {
      if (b.l <= extremeP) { extremeP = b.l; extremeI = j; }
      if (b.h - extremeP >= minAmp && (j - extremeI) >= minBars) {
        pivots.push({ i: extremeI, t: bars[extremeI].t, p: extremeP, kind: "low" });
        dir = 1; extremeP = b.h; extremeI = j;
      }
    }
  }
  const legs = [];
  for (let k = 1; k < pivots.length; k++) {
    const a = pivots[k - 1], b = pivots[k];
    legs.push({ dir: b.kind === "high" ? 1 : -1, t0: a.t, p0: a.p, t1: b.t, p1: b.p, durMin: (b.t - a.t) / 60, size: Math.abs(b.p - a.p) });
  }
  const last = bars[bars.length - 1];
  const lastConf = pivots[pivots.length - 1];
  let current = null;
  if (lastConf) {
    const cdir = lastConf.kind === "low" ? 1 : -1;
    current = {
      dir: cdir,
      from: lastConf,
      extremeI, extremeP, extremeT: bars[extremeI] ? bars[extremeI].t : last.t,
      elapsedMin: (last.t - lastConf.t) / 60,
      size: Math.abs(extremeP - lastConf.p),
      confirmed: false,
    };
  }
  return { pivots, legs, current, minAmp, dir };
}

function swingLegTiming(bars, now, opts) {
  opts = opts || {};
  const lookH = opts.lookHours != null ? opts.lookHours : 24;
  const recentN = opts.recentN != null ? opts.recentN : 8;
  const tNow = now || (bars && bars.length ? bars[bars.length - 1].t : 0);
  const seed = tNow - (lookH + 8) * 3600;
  const cut = tNow - lookH * 3600;
  const used = (bars || []).filter((b) => b && b.t >= seed && b.t <= tNow);
  const zz = zigzagSwings(used, opts);
  const windowLegs = (zz.legs || []).filter((l) => l.t1 >= cut);
  const up = windowLegs.filter((l) => l.dir > 0);
  const down = windowLegs.filter((l) => l.dir < 0);
  const cur = zz.current;
  const same = cur && cur.dir > 0 ? up : down;
  const typ = {
    up: legStats(up), down: legStats(down), all: legStats(windowLegs),
    recent: legStats(windowLegs.slice(-recentN)),
    same: legStats(same), lookH, recentN,
  };
  let pct = null, etaMin = null, etaLo = null, etaHi = null;
  if (cur && typ.same && typ.same.dur && typ.same.dur.med != null) {
    pct = typ.same.dur.med > 0 ? cur.elapsedMin / typ.same.dur.med : null;
    etaMin = typ.same.dur.med - cur.elapsedMin;
    etaLo = typ.same.dur.p25 != null ? typ.same.dur.p25 - cur.elapsedMin : null;
    etaHi = typ.same.dur.p75 != null ? typ.same.dur.p75 - cur.elapsedMin : null;
  }
  const extreme = cur ? cur.extremeP : null;
  const size = cur ? cur.size : 0;
  const retrace = (f) => (extreme == null || !(size > 0) ? null : (cur.dir > 0 ? extreme - f * size : extreme + f * size));
  const priorLow = cur && cur.dir > 0 ? cur.from.p : null;
  const priorHigh = cur && cur.dir < 0 ? cur.from.p : null;
  const oppStats = cur && cur.dir > 0 ? typ.down : typ.up;
  const etaTarget = (etaMin != null && oppStats && oppStats.dur && oppStats.dur.med != null)
    ? Math.max(0, etaMin) + oppStats.dur.med : null;
  const pastP75 = !!(cur && typ.same && typ.same.dur && typ.same.dur.p75 != null && cur.elapsedMin >= typ.same.dur.p75);
  const justStarted = !!(pct != null && pct < 0.3);
  return {
    ...zz, typ, pct, etaMin, etaLo, etaHi, etaTarget, pastP75, justStarted,
    targets: { fib38: retrace(0.382), fib50: retrace(0.5), fib62: retrace(0.618), priorLow, priorHigh },
    dir: cur && cur.dir, elapsedMin: cur && cur.elapsedMin, size: cur && cur.size,
  };
}

function fmtSwingLeg(L, tf) {
  tf = tf || "5m";
  if (!L || !L.current) return tf + ": no swing yet";
  const typ = L.typ && L.typ.same;
  const fmtN = (x, d) => (x == null || !Number.isFinite(x) ? "—" : x.toFixed(d));
  let s = `${tf}: ${L.dir > 0 ? "UP" : "DOWN"} leg ${fmtN(L.elapsedMin, 0)}m so far, ${L.dir > 0 ? "+" : "−"}$${fmtN(Math.abs(L.size || 0), 0)}`;
  if (typ && typ.dur && typ.dur.med != null) {
    s += ` · last ${typ.n} ${L.dir > 0 ? "up" : "down"} legs: median ${fmtN(typ.dur.med, 0)}m (p25 ${fmtN(typ.dur.p25, 0)} / p75 ${fmtN(typ.dur.p75, 0)})`;
    if (typ.size && typ.size.med != null) s += `, size median $${fmtN(typ.size.med, 0)} (p25 $${fmtN(typ.size.p25, 0)} / p75 $${fmtN(typ.size.p75, 0)})`;
    if (L.pct != null) s += ` · ${Math.round(L.pct * 100)}% of typical time used`;
  }
  if (L.etaMin != null) {
    const eta = Math.max(0, L.etaMin), lo = Math.max(0, L.etaLo || 0), hi = Math.max(0, L.etaHi || 0);
    s += ` · ETA to turn ~${fmtN(eta, 0)}m (${fmtN(lo, 0)}–${fmtN(hi, 0)})`;
  }
  const tgt = L.targets;
  if (tgt && (tgt.fib50 || tgt.priorLow || tgt.priorHigh)) {
    const next = L.dir > 0 ? "lower low" : "higher high";
    const bits = [];
    if (tgt.fib38) bits.push(`38% $${fmtN(tgt.fib38, 0)}`);
    if (tgt.fib50) bits.push(`50% $${fmtN(tgt.fib50, 0)}`);
    if (tgt.fib62) bits.push(`62% $${fmtN(tgt.fib62, 0)}`);
    if (L.dir > 0 && tgt.priorLow) bits.push(`prior low $${fmtN(tgt.priorLow, 0)}`);
    if (L.dir < 0 && tgt.priorHigh) bits.push(`prior high $${fmtN(tgt.priorHigh, 0)}`);
    if (bits.length) s += ` · expected ${next}: ${bits.join(", ")}` + (L.etaTarget != null ? ` (ETA ~${fmtN(Math.max(0, L.etaTarget), 0)}m)` : "");
  }
  return s;
}


function sma(closes, n) {
  if (!closes || closes.length < n) return null;
  let s = 0;
  for (let i = closes.length - n; i < closes.length; i++) s += closes[i];
  return s / n;
}

function maBundle(bars) {
  const empty = { ma5: null, ma10: null, ma20: null, pos: 0, cross: 0, text: "MAs not ready" };
  if (!bars || bars.length < 5) return empty;
  const c = bars.map((b) => b.c);
  const ma5 = sma(c, 5), ma10 = sma(c, 10), ma20 = sma(c, Math.min(20, c.length));
  let pos = 0;
  if (ma5 != null && ma10 != null && ma20 != null) {
    if (ma5 > ma10 && ma10 > ma20) pos = 1;
    else if (ma5 < ma10 && ma10 < ma20) pos = -1;
  } else if (ma5 != null && ma10 != null) pos = ma5 > ma10 ? 1 : ma5 < ma10 ? -1 : 0;
  let cross = 0;
  if (c.length >= 11 && ma5 != null && ma10 != null) {
    const p5 = sma(c.slice(0, -1), 5), p10 = sma(c.slice(0, -1), 10);
    if (p5 != null && p10 != null) {
      if (p5 <= p10 && ma5 > ma10) cross = 1;
      else if (p5 >= p10 && ma5 < ma10) cross = -1;
    }
  }
  const fmt = (x) => (x == null ? "—" : x.toFixed(0));
  let text = `MA5/10/20 ${fmt(ma5)}/${fmt(ma10)}/${fmt(ma20)}`;
  if (pos > 0) text += ", stacked up";
  else if (pos < 0) text += ", stacked down";
  else text += ", mixed";
  if (cross > 0) text += ", MA5 crossed above MA10";
  if (cross < 0) text += ", MA5 crossed below MA10";
  return { ma5, ma10, ma20, pos, cross, text };
}

function checkpointOf(left) {
  if (left == null) return null;
  const cps = [[420, "CALL_7"], [240, "CALL_4"], [120, "CALL_2"]];
  for (const [sec, name] of cps) {
    if (left <= sec + 15 && left >= sec - 90) return name;
  }
  return null;
}

function oddsOf(pFav) {
  const fav = Math.max(0.5, Math.min(0.9, pFav));
  const a = Math.round(fav * 20) * 5; // nearest 5
  const b = 100 - a;
  return { fav: a, other: b, text: `${a}/${b}`, pFav: fav };
}

const PULLBACK_DEFAULTS = {
  maxFrac: 0.5,
  minP: 0.40,
  minLeftSec: 300,
  minDipFrac: 0.12,
};

// Dip-buy in an HTF trend (mirror for downtrend). Pure; no DOM.
// Trend = 15m + 1h (or 30m if 1h is not ready) alignment and EMA stack —
// the "trending line was up" even while the 15-min window itself is dipping.
// Structure = last zigzag swing low (higher-low) / swing high (lower-high),
// not the short Kalshi-window LL–HH line (that line often *is* the pullback).
function pullbackSetup(input) {
  const empty = { ok: false, side: null, dir: 0, why: "no data", broken: false, line: null, frac: null, pFinish: null };
  const barsIn = input && input.candles1m;
  if (!barsIn || barsIn.length < 40) return { ...empty, why: "not enough candles" };
  const now = input.now;
  const closeTs = input.closeTs;
  const strike = input.strike;
  const price = input.price != null ? input.price : (barsIn[barsIn.length - 1] && barsIn[barsIn.length - 1].c);
  const maxFrac = input.maxFrac != null ? input.maxFrac : PULLBACK_DEFAULTS.maxFrac;
  const minP = input.minP != null ? input.minP : PULLBACK_DEFAULTS.minP;
  const minLeftSec = input.minLeftSec != null ? input.minLeftSec : PULLBACK_DEFAULTS.minLeftSec;
  const minDipFrac = input.minDipFrac != null ? input.minDipFrac : PULLBACK_DEFAULTS.minDipFrac;
  const left = closeTs != null && now != null ? closeTs - now : (input.left != null ? input.left : null);
  if (left != null && left < minLeftSec) return { ...empty, why: `only ${Math.round(left)}s left (needs ${minLeftSec}s)` };

  const src = completedBars(barsIn.filter((b) => b && b.t <= now), now, 60);
  if (src.length < 40) return { ...empty, why: "not enough completed 1m bars" };
  const last = src[src.length - 1];
  const px = price > 0 ? price : last.c;

  const tfs = readAllTimeframes(src, now);
  const by = Object.fromEntries(tfs.map((r) => [r.tf, r]));
  const m15 = by["15m"] || {};
  const h1 = by["1h"] || {};
  const m30 = by["30m"] || {};
  const m5 = by["5m"] || {};
  const m1 = by["1m"] || {};
  const dir = m15.dir || m15.emaStack || 0;
  if (!dir) return { ...empty, why: "no 15m trend to buy a dip against" };
  const h1Ready = !!(h1.ready && (h1.dir || h1.emaStack));
  const align1h = (h1.dir === dir) || (h1.emaStack === dir);
  const align30 = (m30.dir === dir) || (m30.emaStack === dir);
  if (h1Ready && h1.dir && h1.dir !== dir && h1.emaStack !== dir) return { ...empty, why: `1h is not aligned with the ${dir > 0 ? "up" : "down"} 15m trend`, dir };
  if (!h1Ready && m30.ready && (m30.dir || m30.emaStack) && !align30) return { ...empty, why: `30m is not aligned with the ${dir > 0 ? "up" : "down"} 15m trend (1h not ready)`, dir };
  if (h1.emaStack === -dir) return { ...empty, why: `1h EMA stack is against the ${dir > 0 ? "up" : "down"} trend`, dir };
  if (!h1.emaStack && m15.emaStack === -dir && m30.emaStack === -dir) return { ...empty, why: `EMA stack is against the ${dir > 0 ? "up" : "down"} trend on 15m/30m`, dir };

  const m5bars = aggregate(src, 300);
  const atr = atrAt(src, 14) || 20;
  const zz = zigzagSwings(m5bars.length >= 8 ? m5bars : src, { atr, atrMult: 0.75, minAmp: 15, minBars: 1 });
  const legs = zz.legs || [];
  let prior = null;
  for (let k = legs.length - 1; k >= 0; k--) {
    if (legs[k].dir === dir) { prior = legs[k]; break; }
  }
  const cur = zz.current;
  if (!prior || !(prior.size > 1)) return { ...empty, why: "no prior trend leg to measure a pullback against", dir };

  const extreme = prior.p1;
  const retrace = dir > 0 ? (extreme - Math.min(px, last.l)) : (Math.max(px, last.h) - extreme);
  const frac = retrace / prior.size;
  const support = prior.p0;
  const broke = dir > 0 ? (last.c < support - 1e-9) : (last.c > support + 1e-9);
  const wickBreak = dir > 0 ? (last.l < support - 1e-9) : (last.h > support + 1e-9);
  if (broke) return { ...empty, why: dir > 0 ? "price closed below the last swing low (higher-low structure broke)" : "price closed above the last swing high (lower-high structure broke)", dir, broken: true, support, frac, leg: prior.size };

  if (frac < minDipFrac) return { ...empty, why: `dip is only ${(frac * 100).toFixed(0)}% of the prior leg (needs a real pullback, ≥${(minDipFrac * 100).toFixed(0)}%)`, dir, frac, leg: prior.size, support };
  if (frac > maxFrac) return { ...empty, why: `dip is ${(frac * 100).toFixed(0)}% of the prior leg (deeper than ${(maxFrac * 100).toFixed(0)}% — looks like a break)`, dir, frac, leg: prior.size, support, broken: frac > 0.8 };

  const shortAgainst = (m1.dir === -dir) || (m5.dir === -dir) || (m1.runDir === -dir && m1.run >= 2) || (m5.runDir === -dir);
  const look = src.slice(-8);
  const net8 = look.length >= 3 ? look[look.length - 1].c - look[0].o : 0;
  const netAgainst = dir > 0 ? net8 < 0 : net8 > 0;
  const curAgainst = !!(cur && cur.dir === -dir);
  if (!shortAgainst && !netAgainst && !curAgainst) return { ...empty, why: "no short-term 1m/5m dip against the trend", dir, frac, support };

  let pAbove = null, pFinish = null;
  const leftMin = left != null ? left / 60 : null;
  if (strike != null && px > 0 && atr > 0 && leftMin > 0) {
    pAbove = pSettleAbove(px, strike, atr, leftMin);
    pFinish = dir > 0 ? pAbove : (pAbove == null ? null : 1 - pAbove);
  }
  if (minP != null && pFinish != null && pFinish < minP) {
    return { ...empty, why: `ATR/time P(finish ${dir > 0 ? "above" : "below"} strike) ${(pFinish * 100).toFixed(0)}% is under the ${(minP * 100).toFixed(0)}% floor (dip may be too far from the strike)`, dir, frac, pFinish, pAbove, support };
  }

  const side = dir > 0 ? "up" : "down";
  const why = `${side} pullback: 15m/1h trend ${side}, 1m/5m dipping ${(frac * 100).toFixed(0)}% of the prior $${prior.size.toFixed(0)} leg, still ${dir > 0 ? "above" : "below"} the last swing ${dir > 0 ? "low" : "high"} $${support.toFixed(0)}` + (pFinish != null ? `, P(finish ${side}) ${(pFinish * 100).toFixed(0)}%` : "") + (wickBreak ? " (wick tagged support — watch it)" : "");
  const line = { dir, line: support, low: dir > 0 ? support : extreme, high: dir > 0 ? extreme : support, tLow: dir > 0 ? prior.t0 : prior.t1, tHigh: dir > 0 ? prior.t1 : prior.t0, slope: 0, above: dir > 0 ? (px > support ? 1 : -1) : (px < support ? 1 : -1) };
  return { ok: true, side, dir, why, broken: false, line, frac, leg: prior.size, pFinish, pAbove, support, wickBreak, price: px, align15: true, align1h: h1Ready ? align1h : true, prior };
}

function pullbackBroken(input) {
  const r = pullbackSetup({ ...input, minP: 0, minLeftSec: 0, minDipFrac: 0, maxFrac: 1 });
  if (r.broken) return r.why || "trend structure broke";
  if (input && input.dir && r.dir && r.dir !== input.dir && !r.ok) return "higher-timeframe trend flipped against the pullback";
  if (r.support != null && input) {
    const dir = input.dir || r.dir;
    const bars = (input.candles1m || []).filter((b) => b && b.t <= input.now);
    const last = bars[bars.length - 1];
    if (last && dir > 0 && last.c < r.support) return "trend structure broke (close below the last swing low)";
    if (last && dir < 0 && last.c > r.support) return "trend structure broke (close above the last swing high)";
  }
  return null;
}

// Landan-style short read: "Lean Down ~60/40" plus the seven elements.
function buildTraderNote(r, input) {
  input = input || {};
  const extras = input.extras || {};
  const price = (r && r.price) != null ? r.price : input.price;
  const strike = (r && r.strike) != null ? r.strike : input.strike;
  const atr = (r && r.atr) != null ? r.atr : null;
  const leftMin = (r && r.leftMin) != null ? r.leftMin : (input.left != null ? input.left / 60 : null);
  const left = (r && r.left) != null ? r.left : input.left;
  const pAbove = r && r.pAbove;
  const gap = (price != null && strike != null) ? price - strike : null;
  const atrRange = (atr != null && leftMin > 0) ? atr * Math.sqrt(leftMin) * 0.8 : null;

  const tfs = (r && r.tfs) || [];
  const by = Object.fromEntries(tfs.map((row) => [row.tf, row]));
  const bars1m = (input.candles1m || []).filter((b) => !input.now || b.t <= input.now);
  const src = input.now ? completedBars(bars1m, input.now, 60) : bars1m;
  const ma1 = maBundle(src);
  const ma5 = maBundle(aggregate(src, 300));
  const ma30 = maBundle(aggregate(src, 1800));

  const structBits = [];
  const win = r && r.winLine;
  if (win && win.dir) structBits.push(`window swing line ${win.dir > 0 ? "up (low then high)" : "down (high then low)"}`);
  const sw = src.length >= 8 ? swingsOf(src, 2) : { sl: [], sh: [] };
  const sl = sw.sl || [], sh = sw.sh || [];
  if (sh.length >= 2) {
    const a = sh[sh.length - 2], b = sh[sh.length - 1];
    if (b.p < a.p - 1e-9) structBits.push(`lower high under $${a.p.toFixed(0)}`);
    else if (b.p > a.p + 1e-9) structBits.push(`higher high over $${a.p.toFixed(0)}`);
  }
  if (sl.length >= 2) {
    const a = sl[sl.length - 2], b = sl[sl.length - 1];
    if (b.p > a.p + 1e-9) structBits.push(`higher low above $${a.p.toFixed(0)}`);
    else if (b.p < a.p - 1e-9) structBits.push(`lower low under $${a.p.toFixed(0)}`);
  }
  if (sh.length && src.length) {
    const lastH = sh[sh.length - 1];
    const last = src[src.length - 1];
    if (last.h > lastH.p && last.c < lastH.p) structBits.push(`failed break / rejection at $${lastH.p.toFixed(0)}`);
  }
  if (sl.length && src.length) {
    const lastL = sl[sl.length - 1];
    const last = src[src.length - 1];
    if (last.l < lastL.p && last.c > lastL.p) structBits.push(`failed breakdown / bounce at $${lastL.p.toFixed(0)}`);
  }
  const L = r && r.legs && (r.legs.primary || r.legs.m5);
  if (L && L.current) {
    structBits.push(`swing-leg ${L.dir > 0 ? "up" : "down"} ${ (L.elapsedMin || 0).toFixed(0)}m` + (L.pct != null ? ` (${Math.round(L.pct * 100)}% of typical)` : "") + (L.pastP75 ? ", past p75 — a turn is due" : (L.justStarted ? ", just started" : "")));
  }
  const struct = structBits.length ? structBits.join("; ") : "no clear structure yet";

  let flowTxt = "flow not in";
  let flowDir = 0;
  if (extras.flow5 != null) {
    if (extras.flow5 >= 60) { flowTxt = `heavy 5s buy ${extras.flow5.toFixed(0)}%`; flowDir = 1; }
    else if (extras.flow5 <= 40) { flowTxt = `heavy 5s sell ${(100 - extras.flow5).toFixed(0)}%`; flowDir = -1; }
    else flowTxt = `5s flow mixed (${extras.flow5.toFixed(0)}% buy)`;
  }
  if (extras.flow60 != null) {
    flowTxt += extras.flow60 >= 55 ? `, 60s buy ${extras.flow60.toFixed(0)}%` : (extras.flow60 <= 45 ? `, 60s sell ${(100 - extras.flow60).toFixed(0)}%` : `, 60s mixed`);
    if (extras.flow60 >= 60) flowDir = flowDir || 1;
    if (extras.flow60 <= 40) flowDir = flowDir || -1;
  }

  // Blend: ATR/time is the anchor; structure, MAs, HTF, flow, legs tilt it.
  let pUp = pAbove != null ? pAbove : 0.5;
  if (r && r.dir) pUp = pUp * 0.7 + (r.dir > 0 ? (r.conf || 60) / 100 : 1 - (r.conf || 60) / 100) * 0.3;
  if (ma1.pos) pUp += 0.03 * ma1.pos;
  if (ma5.pos) pUp += 0.04 * ma5.pos;
  if (ma30.pos) pUp += 0.03 * ma30.pos;
  if (flowDir) pUp += 0.03 * flowDir;
  if (win && win.dir) pUp += 0.03 * win.dir;
  if (L && L.pastP75 && L.dir) pUp += -0.03 * L.dir;
  pUp = Math.max(0.15, Math.min(0.85, pUp));
  const dir = pUp > 0.52 ? 1 : pUp < 0.48 ? -1 : 0;
  const pFav = dir > 0 ? pUp : dir < 0 ? (1 - pUp) : 0.5;
  const odds = oddsOf(pFav);
  const call = dir > 0 ? "up" : dir < 0 ? "down" : "wait";
  const lean = dir ? (`Lean ${dir > 0 ? "Up" : "Down"} ~${odds.text}`) : `No lean, ~50/50`;

  const res = dir > 0 ? (sh.length ? sh[sh.length - 1].p : (win && win.high)) : (sl.length ? sl[sl.length - 1].p : (win && win.low));
  const sup = dir > 0 ? (sl.length ? sl[sl.length - 1].p : (win && win.low)) : (sh.length ? sh[sh.length - 1].p : (win && win.high));
  let confirm, cancel;
  if (dir < 0) {
    confirm = res != null ? `lower highs under $${res.toFixed(0)} confirm` : "lower highs confirm";
    cancel = "a push back over the strike with volume cancels";
  } else if (dir > 0) {
    confirm = sup != null ? `higher lows above $${sup.toFixed(0)} confirm` : "higher lows confirm";
    cancel = "a break back under the strike with volume cancels";
  } else {
    confirm = "a clean break and hold of the strike with volume confirms a side";
    cancel = "chop around the strike cancels a lean";
  }

  const yesAsk = input.yesAsk, noAsk = input.noAsk;
  const ask = dir > 0 ? yesAsk : dir < 0 ? noAsk : null;
  const minPay = input.minPayoffRatio != null ? input.minPayoffRatio : 1;
  let payoff = null, payoffOk = null, payoffTxt = "Kalshi quote not in";
  if (ask != null && ask > 0 && ask < 100) {
    const p = ask / 100;
    const cost = p + FEE(p);
    const ratio = cost > 0 ? (1 - p) / cost : null; // net win / net cost? win is 1-p, cost is p+fee; ratio of payout to cost = (1)/cost - wait
    // Payoff ratio as used on the page: dollars back if win / dollars risked, after fees.
    const winNet = 1 - cost;
    const payoffRatio = cost > 0 ? 1 / cost : null; // $1 settlement / total cost
    payoff = payoffRatio;
    payoffOk = payoffRatio != null && payoffRatio >= minPay && winNet > 0;
    payoffTxt = `Kalshi ${dir > 0 ? "Up" : "Down"} ${ask}¢` + (payoffRatio != null ? `, payoff ${payoffRatio.toFixed(2)}x after fees` : "") + (payoffOk ? " — still worth it" : " — payoff gate fails");
  }

  const gapTxt = gap == null ? "price vs strike not in" : (`proxy is ${gap >= 0 ? "$" + gap.toFixed(0) + " above" : "$" + Math.abs(gap).toFixed(0) + " under"} the strike`);
  const timeTxt = leftMin != null ? `${leftMin.toFixed(1)}m left` : "time left unknown";
  const rangeTxt = atrRange != null ? `ATR range about $${atrRange.toFixed(0)}` : "ATR range n/a";
  const pTxt = pAbove != null ? `P(finish above) ${(pAbove * 100).toFixed(0)}%` : "";
  const maTxt = `1m ${ma1.text}; 5m ${ma5.text}; 30m ${ma30.text}`;

  const sentences = [
    lean + ".",
    gapTxt + (timeTxt ? ` with ${timeTxt}` : "") + (rangeTxt ? `; ${rangeTxt}` : "") + (pTxt ? ` so ${pTxt}` : "") + ".",
    "Structure: " + struct + ".",
    "MAs: " + maTxt + ".",
    "Flow: " + flowTxt + ".",
    confirm + "; " + cancel + ".",
    payoffTxt + ".",
  ];
  const text = sentences.join(" ");
  return {
    text, call, dir, conf: odds.fav, odds: odds.text, pUp, pDown: 1 - pUp,
    gap, leftMin, atrRange, pAbove, structure: struct, mas: { m1: ma1, m5: ma5, m30: ma30 },
    flow: flowTxt, confirm, cancel, payoff, payoffOk, payoffTxt, ask,
    checkpoint: checkpointOf(left), price, strike,
  };
}

function traderNote(input) {
  const r = (input && input.pro) ? input.pro : proChartRead(input || {});
  return r.note || buildTraderNote(r, input);
}

// Strong reverse-while-holding signal (paper). Any one of the listed triggers.
function oppSignal(input) {
  const empty = { ok: false, side: null, dir: 0, conf: 0, signals: [], why: "no opposite signal" };
  const held = input && input.heldSide;
  if (!held) return empty;
  const heldDir = (held === "up" || held === "yes") ? 1 : -1;
  const minConf = input.oppMinConf != null ? input.oppMinConf : 70;
  const pro = input.pro || null;
  const legs = input.legs || (pro && pro.legs && pro.legs.primary) || null;
  const extras = input.extras || {};
  const winLine = input.winLine || (pro && pro.winLine) || null;
  const last = input.last || null;
  const signals = [];
  let conf = 0;

  if (pro && pro.dir && pro.dir !== heldDir && (pro.conf || 0) >= minConf) {
    signals.push(`pro reader flipped to ${(pro.call || "").toUpperCase()} ${pro.conf}%`);
    conf = Math.max(conf, pro.conf);
  }
  const flowOk = extras.flowConfirm === true || extras.flowConfirm === "heavy" || extras.flowConfirm === "confirm" || (extras.flow5 != null && ((extras.divSide === "up" && extras.flow5 >= 60) || (extras.divSide === "down" && extras.flow5 <= 40)));
  if (extras.divStrength === "strong" && extras.divSide && ((extras.divSide === "up" ? 1 : -1) !== heldDir) && flowOk) {
    signals.push(`strong divergence + heavy flow ${extras.divSide}`);
    conf = Math.max(conf, 75);
  }
  if (legs && legs.pastP75 && legs.dir === heldDir) {
    const brk = !!(winLine && winLine.line != null && last && ((heldDir > 0 && last.c < winLine.line) || (heldDir < 0 && last.c > winLine.line)));
    const ll = heldDir > 0 && last && legs.targets && legs.targets.priorLow != null && last.l < legs.targets.priorLow;
    const hh = heldDir < 0 && last && legs.targets && legs.targets.priorHigh != null && last.h > legs.targets.priorHigh;
    if (brk || ll || hh) {
      signals.push(`swing-leg past p75 and ${brk ? "trend-line break" : (ll ? "lower low forming" : "higher high forming")}`);
      conf = Math.max(conf, 72);
    }
  }
  if (extras.turnOk && extras.turnSide && ((extras.turnSide === "up" ? 1 : -1) !== heldDir)) {
    signals.push(`turn detector ${extras.turnSide}`);
    conf = Math.max(conf, extras.turnConf || 70);
  }
  if (input.note && input.note.dir && input.note.dir !== heldDir && (input.note.conf || 0) >= minConf) {
    signals.push(`trader's note flipped to ${input.note.call} ~${input.note.odds}`);
    conf = Math.max(conf, input.note.conf);
  }
  if (!signals.length) return empty;
  const side = heldDir > 0 ? "down" : "up";
  return { ok: true, side, dir: -heldDir, signals, conf, why: "opposite: " + signals.join("; ") };
}

// Compare (a) sell the old side and buy the new vs (b) hold both, by net EV after fees.
function hedgeDecision(input) {
  const empty = { choice: null, evA: null, evB: null, why: "missing quotes" };
  if (!input) return empty;
  const oldCount = +input.oldCount || 0;
  const oldEntry = (+input.oldEntry || 0) / 100;
  const oldBid = (+input.oldBid || 0) / 100;
  const oldCost = input.oldCost != null ? +input.oldCost : (oldCount * oldEntry + oldCount * FEE(oldEntry));
  const newAsk = (+input.newAsk || 0) / 100;
  const pNew = input.pNew;
  const newCount = Math.max(0, +input.newCount || 0);
  if (!(oldCount > 0) || !(oldBid > 0) || !(newAsk > 0 && newAsk < 1) || !(newCount > 0) || pNew == null) return empty;

  const sellFee = (oldBid > 0 && oldBid < 1) ? oldCount * FEE(oldBid) : 0;
  const sellProceeds = oldCount * oldBid - sellFee;
  const oldPnlIfSell = sellProceeds - oldCost;
  const newEntryFee = newCount * FEE(newAsk);
  const newCost = newCount * newAsk + newEntryFee;
  const evNew = newCount * (pNew * (1 - newAsk) - (1 - pNew) * newAsk) - newEntryFee;
  const evA = oldPnlIfSell + evNew;

  const oldIsUp = input.oldSide === "up" || input.oldSide === "yes";
  const yesCount = oldIsUp ? oldCount : newCount;
  const noCount = oldIsUp ? newCount : oldCount;
  const yesCost = oldIsUp ? oldCost : newCost;
  const noCost = oldIsUp ? newCost : oldCost;
  const pnlUp = yesCount - yesCost - noCost;
  const pnlDown = noCount - yesCost - noCost;
  const pUp = oldIsUp ? (1 - pNew) : pNew;
  const evB = pUp * pnlUp + (1 - pUp) * pnlDown;
  const yesPx = oldIsUp ? oldEntry : newAsk;
  const noPx = oldIsUp ? newAsk : oldEntry;
  const pair = Math.min(yesCount, noCount);
  const locked = pair > 0 && (yesPx + noPx) < 1;
  const lockPer = locked ? (1 - yesPx - noPx) : 0;
  const choice = evA >= evB ? "sell-and-reverse" : "hold-both";
  const why = choice === "sell-and-reverse"
    ? `sell old and buy new (EV $${evA.toFixed(3)} vs hold-both $${evB.toFixed(3)})`
    : `hold both as a hedge (EV $${evB.toFixed(3)} vs sell-and-reverse $${evA.toFixed(3)})` + (locked ? `; yes+no cost < $1 locks ~$${ (lockPer * pair).toFixed(3)} on the paired contracts` : "");
  return {
    choice, evA, evB, pnlUp, pnlDown, worst: Math.min(pnlUp, pnlDown), best: Math.max(pnlUp, pnlDown),
    locked, lockPer, pair, yesCount, noCount, newCost, why,
  };
}



// ---------- late-window proxy-gap call (paper) ----------
// OOS hit rates at 3 min left (BRTI-proxy / Coinbase USD distance to strike):
//   <$20 57%, $20-40 82%, $40-80 87%, $80-150 97%, >$150 99%.
// Trend / MA / pattern / learner votes must not flip the displayed call against
// a gap of $20+ in the last 5 minutes (full weight at 3 min).
const LATE_GAP_BANDS = [
  { lo: 0, hi: 20, conf: 0.57, label: "<$20" },
  { lo: 20, hi: 40, conf: 0.82, label: "$20-40" },
  { lo: 40, hi: 80, conf: 0.87, label: "$40-80" },
  { lo: 80, hi: 150, conf: 0.97, label: "$80-150" },
  { lo: 150, hi: Infinity, conf: 0.99, label: ">$150" },
];
const LATE_GAP_FULL_SEC = 180;   // 3 min: full confidence weight
const LATE_GAP_START_SEC = 300;  // 5 min: direction lock starts, conf scales in
const LATE_GAP_LOCK = 20;        // dollars: votes cannot flip against the gap
const LATE_STAND_GAP = 20;

function lateBandConf(absGap) {
  const g = Math.abs(+absGap || 0);
  for (const b of LATE_GAP_BANDS) {
    if (g >= b.lo && g < b.hi) return b;
  }
  return LATE_GAP_BANDS[LATE_GAP_BANDS.length - 1];
}

/**
 * The old "strike chart N%" used min(1, 2 * P(settlement finishes on the other
 * side)) as a touch heuristic, then treated that number as confidence for
 * buying the opposite side. Doubling a 46% finish-Down probability produced
 * "strike chart 92%" / BUY DOWN while price was still above the strike.
 * Trade confidence is P(finish other side), never the doubled touch number.
 */
function strikeChartConf(pFinishOther) {
  const p = Math.max(0, Math.min(1, +pFinishOther || 0));
  return {
    pFinishOther: p,
    touchHeuristic: Math.min(1, 2 * p),
    tradeConf: p,
  };
}

function lateWeight(left) {
  const t = +left;
  if (!(t >= 0) || t > LATE_GAP_START_SEC) return 0;
  if (t <= LATE_GAP_FULL_SEC) return 1;
  return (LATE_GAP_START_SEC - t) / (LATE_GAP_START_SEC - LATE_GAP_FULL_SEC);
}

/**
 * Last completed (or still-forming) 1-minute bar is heavy vs the recent
 * median volume and its range crosses the strike (pass strike in the same
 * price space as the bars, e.g. strike + USDT-USD basis on a Bybit chart).
 */
function heavyBarCrossingStrike(bars, strike, nowSec) {
  if (!bars || bars.length < 6 || !(strike > 0)) return false;
  const toSec = (t) => (t > 1e12 ? t / 1000 : +t);
  const now = nowSec == null ? null : toSec(nowSec);
  const last = bars[bars.length - 1];
  const forming = now != null && (now - toSec(last.t) < 60);
  const vols = bars.slice(-21, -1).map((b) => +b.v || 0).filter((v) => v > 0);
  if (!vols.length) return false;
  const med = vols.slice().sort((a, b) => a - b)[Math.floor(vols.length / 2)];
  if (!(med > 0)) return false;
  const cands = forming && bars.length >= 2 ? [bars[bars.length - 1], bars[bars.length - 2]] : [last];
  for (const bar of cands) {
    const heavy = (+bar.v || 0) >= 1.5 * med;
    const lo = bar.l != null ? +bar.l : (bar.low != null ? +bar.low : null);
    const hi = bar.h != null ? +bar.h : (bar.high != null ? +bar.high : null);
    if (heavy && lo != null && hi != null && lo < strike && strike < hi) return true;
  }
  return false;
}

function fmtGapDollars(gap) {
  if (!(isFinite(gap))) return "—";
  const sign = gap >= 0 ? "+" : "−";
  return sign + "$" + Math.abs(gap).toFixed(0);
}

/**
 * Paper late-window call. Direction follows proxy-strike gap from 5 min left
 * whenever |gap| >= $20. Confidence scales from the 5-min mark to full
 * empirical-band weight at 3 min, lightly blended with Kalshi's mid.
 *
 * @param {{left:number, gap:number, midUp?:number|null, heavyCross?:boolean, paper?:boolean, modelP?:number|null}} args
 *   gap = proxy − strike (positive → Up)
 */
function lateWindowCall(args = {}) {
  const paper = args.paper !== false;
  const left = +args.left;
  const gap = args.gap == null || !isFinite(+args.gap) ? null : +args.gap;
  const midUp = args.midUp == null || !isFinite(+args.midUp) ? null : +args.midUp;
  const heavyCross = !!args.heavyCross;
  const modelP = args.modelP == null || !isFinite(+args.modelP) ? null : +args.modelP;
  const empty = { active: false, weight: 0, pUp: modelP, dir: 0, conf: null, band: null, gap, standDown: false, lockDir: 0, why: "" };
  if (!paper || gap == null || !(left >= 0) || left > LATE_GAP_START_SEC) return empty;

  const abs = Math.abs(gap);
  const gapDir = gap > 0 ? 1 : gap < 0 ? -1 : 0;
  const band = lateBandConf(abs);
  const w = lateWeight(left);
  const standDown = !!(heavyCross && abs < LATE_STAND_GAP);
  const lockDir = (!standDown && abs >= LATE_GAP_LOCK && gapDir) ? gapDir : 0;
  const pBand = gapDir > 0 ? band.conf : gapDir < 0 ? (1 - band.conf) : 0.5;

  let pMarket = pBand;
  let blendNote = "";
  if (midUp != null) {
    const wk = standDown ? 0.50 : (abs >= LATE_GAP_LOCK ? 0.25 : 0.45);
    pMarket = (1 - wk) * pBand + wk * midUp;
    if (Math.abs(pBand - midUp) >= 0.20) {
      blendNote = " Empirical band " + Math.round(pBand * 100) + "% vs Kalshi mid " + Math.round(midUp * 100) + "¢ — the market is much less sure; this is not a 90%+ strike-chart call.";
    }
  }

  let pUp = pMarket;
  if (standDown) {
    pUp = midUp != null ? (0.7 * 0.5 + 0.3 * midUp) : 0.5;
    pUp = Math.max(0.40, Math.min(0.60, pUp));
  }
  if (w < 1 && modelP != null) pUp = (1 - w) * modelP + w * pUp;
  if (lockDir > 0) pUp = Math.max(pUp, 0.51);
  if (lockDir < 0) pUp = Math.min(pUp, 0.49);

  const dir = pUp > 0.5 ? 1 : pUp < 0.5 ? -1 : 0;
  const conf = Math.max(pUp, 1 - pUp);
  const why = standDown
    ? ("Stand down: proxy gap " + fmtGapDollars(gap) + " is under $20 and a heavy 1-min bar is crossing the strike. No high-confidence call.")
    : ("Proxy gap " + fmtGapDollars(gap) + " vs strike · 3-min band " + band.label + " ≈ " + Math.round(band.conf * 100) + "% " + (gapDir > 0 ? "Up" : gapDir < 0 ? "Down" : "even") + blendNote);
  return { active: true, weight: w, pUp, dir, conf, band, gap, standDown, lockDir, why, pBand, midUp };
}

function mayCallAgainstGap(gap, side) {
  if (gap == null || !isFinite(gap) || Math.abs(gap) < LATE_GAP_LOCK) return true;
  const want = gap > 0 ? "up" : "down";
  return side === want;
}


// ---------- paper practice-bot: late-gap entries only ----------
// Empirical OOS hit rates at 3 min left (BRTI-proxy / Coinbase USD vs strike).
// $40-80 ≈ 86.9%, $80-150 ≈ 96.9%, >$150 ≈ 99.4%. No entry under $40.
const PRACTICE_GAP_BANDS = [
  { lo: 40, hi: 80, hit: 0.869, label: "$40-80" },
  { lo: 80, hi: 150, hit: 0.969, label: "$80-150" },
  { lo: 150, hi: Infinity, hit: 0.994, label: ">$150" },
];
const PRACTICE_GAP_MIN = 40;
const PRACTICE_LATE_SEC = 300;
const PRACTICE_FULL_SEC = 180;
const PRACTICE_MIN_EDGE_CENTS = 3;

function practiceFeeCents(askCents) {
  const p = (+askCents || 0) / 100;
  return Math.ceil(0.07 * p * (1 - p) * 100 - 1e-9);
}

function practiceGapBand(absGap) {
  const g = Math.abs(+absGap || 0);
  for (const b of PRACTICE_GAP_BANDS) {
    if (g >= b.lo && g < b.hi) return b;
  }
  return g >= 150 ? PRACTICE_GAP_BANDS[PRACTICE_GAP_BANDS.length - 1] : null;
}

/** Hit rate used as a price cap. Full empirical rate at <=3 min; haircut toward 50% between 5 and 3 min. */
function practiceGapHitRate(absGap, left) {
  const band = practiceGapBand(absGap);
  if (!band || !(+left <= PRACTICE_LATE_SEC) || +left < 0) return null;
  const hit = band.hit;
  if (+left <= PRACTICE_FULL_SEC) return hit;
  const w = (PRACTICE_LATE_SEC - +left) / (PRACTICE_LATE_SEC - PRACTICE_FULL_SEC);
  const scale = 0.70 + 0.30 * Math.max(0, Math.min(1, w));
  return 0.5 + (hit - 0.5) * scale;
}

/**
 * Paper practice-bot entry rule. Only fires in the last 5 minutes, |proxy gap| >= $40,
 * on the gap's side, when ask + taker fee is under the (time-scaled) hit rate by >= 3¢.
 */
function lateGapPracticeEntry(args = {}) {
  const paper = args.paper !== false;
  const left = +args.left;
  const gap = args.gap == null || !isFinite(+args.gap) ? null : +args.gap;
  const ask = args.ask == null || !isFinite(+args.ask) ? null : +args.ask;
  const quotesOk = args.quotesOk !== false && ask != null;
  const standDown = !!args.standDown;
  const already = !!args.alreadyEntered;
  const no = (why) => ({ ok: false, why, side: null, edge: null, hit: null, feeC: null, gap, left, ask, band: null });
  if (!paper) return no("paper only");
  if (args.entriesEnabled === false || (args.cfg && args.cfg.entriesEnabled === false) || (args.entriesEnabled == null && !(args.cfg && args.cfg.entriesEnabled != null) && !practiceEntriesEnabled())) return no("watch only: entries disabled");
  if (already) return no("already entered this window");
  if (standDown) return no("stand-down is active");
  // Recorder: entries in minutes 5–3 lost money. Default is the last 3 minutes only (full hit-rate).
  const leftMax = args.maxLeft != null ? +args.maxLeft : PRACTICE_FULL_SEC;
  if (!(left >= 0) || left > leftMax) return no("not in the last " + Math.round(leftMax / 60) + " minutes");
  if (gap == null || Math.abs(gap) < PRACTICE_GAP_MIN) return no("gap under $40");
  if (!quotesOk) return no("Kalshi prices missing or stale");
  if (!(ask > 0) || ask >= 100) return no("ask unusable");
  const side = gap > 0 ? "up" : "down";
  const band = practiceGapBand(Math.abs(gap));
  const hit = practiceGapHitRate(Math.abs(gap), left);
  if (hit == null || !band) return no("no hit-rate band");
  const feeC = practiceFeeCents(ask);
  const edge = hit * 100 - ask - feeC;
  if (!(edge >= PRACTICE_MIN_EDGE_CENTS)) {
    return Object.assign(no("edge " + edge.toFixed(1) + "¢ under " + PRACTICE_MIN_EDGE_CENTS + "¢ (hit " + (hit * 100).toFixed(1) + "% vs ask " + ask + "¢ + " + feeC + "¢ fee)"), { side, hit, feeC, edge, band });
  }
  const gapTxt = (gap >= 0 ? "+" : "−") + "$" + Math.abs(gap).toFixed(0);
  return {
    ok: true, side, ask, gap, left, hit, feeC, edge, band,
    why: "late gap " + gapTxt + " · " + band.label + " hit " + (hit * 100).toFixed(1) + "% vs ask " + ask + "¢ + " + feeC + "¢ fee · edge " + edge.toFixed(1) + "¢",
  };
}


// Master switch for live paper entries. Set false to watch/log signals without betting.
let PRACTICE_ENTRIES_ENABLED = false; // shipped watch-only after a losing live forward test
function setPracticeEntriesEnabled(on) { PRACTICE_ENTRIES_ENABLED = !!on; return PRACTICE_ENTRIES_ENABLED; }
function practiceEntriesEnabled() { return PRACTICE_ENTRIES_ENABLED !== false; }

const LAG_CATCH = {
  moveUsd: 30,
  winSec: 3,
  cvdMinUsd: 50000,
  midLagMax: 2,
  maxAsk: 85,
  minAsk: 8,
  minLeft: 90,
  minHoldSec: 0,
  revConfirmSec: 8,
  revUsd: 25,
  stopCents: 0,          // no price stop — hold through pullbacks / new lows
  htfMa: [30, 60, 120],  // 1s aggregated MAs: higher-timeframe trend
  htfConfirmSec: 20,     // stack must stay reversed this many seconds
  settleHoldSec: 30,
  cooldownSec: 10,
  holdToSettleOnly: false,
};

/**
 * Buy the move side when the aggregated 1s feed jumps hard and Kalshi has not repriced yet.
 * Paper only. Confirmed by a same-direction CVD burst. Hold while the chart keeps pushing; no quick take-profit.
 */
function lagCatchEntry(args = {}) {
  const cfg = Object.assign({}, LAG_CATCH, (args && args.cfg) || {});
  const no = (why) => ({ ok: false, why, side: null, ask: null, move: null, cvd: null, midWith: null, mode: "lagCatch" });
  if (args.paper !== true) return no("paper only");
  if (args.entriesEnabled === false || (args.cfg && args.cfg.entriesEnabled === false) || (args.entriesEnabled == null && args.cfg && args.cfg.entriesEnabled == null && !practiceEntriesEnabled())) return no("watch only: entries disabled");
  if (args.open) return no("already holding");
  if (args.cooldownLeft > 0) return no("lag catch-up cooldown");
  const left = args.left;
  if (left != null && isFinite(+left) && +left < cfg.minLeft) return no("not enough time left for a lag catch-up");
  const bars = args.barsAgg1s || args.bars1s || [];
  const win = cfg.winSec || 3;
  if (!bars.length || bars.length < win + 1) return no("not enough aggregated 1s bars");
  const cur = bars[bars.length - 1];
  const prev = bars[bars.length - 1 - win];
  if (!cur || !prev || !(cur.c > 0) || !(prev.c > 0)) return no("1s bars not ready");
  const move = cur.c - prev.c;
  if (!(Math.abs(move) >= cfg.moveUsd)) return no("no hard $" + cfg.moveUsd + "+ jump in " + win + "s");
  let cvd = 0;
  for (let i = bars.length - win; i < bars.length; i++) {
    const b = bars[i];
    if (!b) continue;
    cvd += (b.vBuy || 0) - (b.vSell || 0);
  }
  const dir = move > 0 ? 1 : -1;
  if (dir > 0 && cvd < cfg.cvdMinUsd) return no("jump not confirmed by a buy burst");
  if (dir < 0 && cvd > -cfg.cvdMinUsd) return no("jump not confirmed by a sell burst");
  const side = dir > 0 ? "up" : "down";
  const ask = side === "up" ? args.askUp : args.askDown;
  if (ask == null || !isFinite(+ask)) return no("Kalshi ask missing");
  if (ask < cfg.minAsk || ask > cfg.maxAsk) return no("ask " + ask + "c is outside " + cfg.minAsk + "–" + cfg.maxAsk + "c");
  const midNow = args.midNow, midPrev = args.midPrev;
  let midWith = null;
  if (midNow != null && midPrev != null && isFinite(+midNow) && isFinite(+midPrev)) {
    midWith = dir > 0 ? (+midNow - +midPrev) : (+midPrev - +midNow);
  }
  if (midWith != null && midWith > cfg.midLagMax) return no("Kalshi already caught up (" + midWith.toFixed(1) + "c)");
  return {
    ok: true, side, ask, move, cvd, midWith, feeC: practiceFeeCents(ask),
    mode: "lagCatch", source: "aggr",
    entryPx: cur.c,
    why: "lag catch-up: BTC " + (move >= 0 ? "+" : "−") + "$" + Math.abs(move).toFixed(0) + " in " + win + "s, Kalshi still lagging, " + side + " ask " + ask + "c — holding the push",
  };
}

function lagWindowFromBars(bars, n) {
  n = n > 0 ? n : 8;
  if (!bars || bars.length < n + 1) return null;
  const cur = bars[bars.length - 1];
  const prev = bars[bars.length - 1 - n];
  if (!cur || !prev || !(cur.c > 0) || !(prev.c > 0)) return null;
  let cvd = 0;
  for (let i = bars.length - n; i < bars.length; i++) {
    const b = bars[i];
    if (!b) continue;
    cvd += (b.vBuy || 0) - (b.vSell || 0);
  }
  return { move: cur.c - prev.c, cvd, px: cur.c };
}

function lagPushState(bars, side, entryPx, cfg) {
  cfg = cfg || LAG_CATCH;
  const n = cfg.revConfirmSec || 8;
  const need = cfg.revUsd || 25;
  const want = side === "up" ? 1 : -1;
  const st = lagWindowFromBars(bars, n);
  if (!st) return { ready: false, pushing: false, reversed: false };
  const fromEntry = entryPx > 0 ? st.px - entryPx : 0;
  const stillFromEntry = want > 0 ? fromEntry > -(need * 0.5) : fromEntry < (need * 0.5);
  const moveWith = want > 0 ? st.move > 0 : st.move < 0;
  const cvdWith = want > 0 ? st.cvd > 0 : st.cvd < 0;
  const againstAt = (slice) => {
    if (!slice) return false;
    const ma = want > 0 ? slice.move <= -need : slice.move >= need;
    const ca = want > 0 ? slice.cvd < 0 : slice.cvd > 0;
    return !!(ma && ca);
  };
  let sustained = againstAt(st);
  if (sustained && n > 1) {
    for (let i = 1; i < n; i++) {
      const sl = lagWindowFromBars(i === 0 ? bars : bars.slice(0, bars.length - i), n);
      if (!againstAt(sl)) { sustained = false; break; }
    }
  }
  const pushing = (moveWith && cvdWith) || (stillFromEntry && (moveWith || cvdWith));
  return { ready: true, pushing, reversed: sustained, move: st.move, cvd: st.cvd, px: st.px };
}

function lagHtfTrend(bars, side, cfg) {
  cfg = cfg || LAG_CATCH;
  const mas = (cfg.htfMa && cfg.htfMa.length >= 3) ? cfg.htfMa : [30, 60, 120];
  const a = mas[0], b = mas[1], c = mas[2];
  const confirm = cfg.htfConfirmSec != null ? +cfg.htfConfirmSec : 20;
  const want = (side === "up" || side === "yes") ? 1 : -1;
  const empty = { ready: false, reversed: false, stack: 0, withTrend: false, confirm, want };
  if (!bars || bars.length < c) return empty;
  const closes = [];
  for (const x of bars) { if (x && x.c > 0) closes.push(x.c); }
  if (closes.length < c) return empty;
  function stackAt(end) {
    if (end < c) return 0;
    const sl = closes.slice(0, end);
    const m1 = sma(sl, a), m2 = sma(sl, b), m3 = sma(sl, c);
    if (m1 == null || m2 == null || m3 == null) return 0;
    if (m1 > m2 && m2 > m3) return 1;
    if (m1 < m2 && m2 < m3) return -1;
    return 0;
  }
  const stack = stackAt(closes.length);
  let against = 0;
  const need = Math.max(1, confirm);
  if (closes.length >= c + need - 1) {
    against = need;
    for (let off = 0; off < need; off++) {
      if (stackAt(closes.length - off) !== -want) { against = 0; break; }
    }
  }
  return { ready: true, reversed: against >= need, stack, withTrend: stack === want, confirm: need, want };
}

function lagCatchExit(args = {}) {
  const cfg = Object.assign({}, LAG_CATCH, (args && args.cfg) || {});
  const P = args.pos;
  if (!P) return { exit: false };
  const now = args.now || Date.now();
  const held = P.t ? (now - P.t) / 1000 : 0;
  const bars = args.barsAgg1s || args.bars1s || [];
  const side = (P.side === "yes" || P.side === "up") ? "up" : "down";
  // No price stop. Pullbacks and new lows are not exits.
  if (cfg.holdToSettleOnly) {
    return { exit: false, holdToSettle: true, held, why: "holding to settlement (no early exit)" };
  }
  const htf = lagHtfTrend(bars, side, cfg);
  if (htf.reversed) {
    return { exit: true, ev: "EXIT", why: "lag catch-up: " + (cfg.htfMa || [30, 60, 120]).join("/") + "s aggregated trend reversed and stayed reversed for " + (htf.confirm || 20) + "s", htf };
  }
  return { exit: false, holdToSettle: true, held, htf, why: htf.withTrend
    ? "holding through pullbacks — higher-timeframe trend still intact, ride to settlement"
    : "holding to settlement (no sustained higher-timeframe reversal yet)" };
}

const CHART_DIV = {
  pushUsd: 20,
  pushSec: 30,
  confirmSec: 8,
  cvdMinUsd: 80000,
  needMa: true,
  maxAsk: 50,
  minAsk: 5,
  minLeft: 90,
  cooldownSec: 15,
  reachZ: 2,
  reachVolSec: 60,
  hardGap: 400,
  hardGapLeft: 180,
};

function stdevOf(arr) {
  if (!arr || arr.length < 2) return null;
  let s = 0, s2 = 0, n = 0;
  for (const x of arr) { s += x; s2 += x * x; n++; }
  const m = s / n;
  return Math.sqrt(Math.max(0, s2 / n - m * m));
}

function vol1sFromBars(bars, look) {
  look = look > 0 ? look : 60;
  if (!bars || bars.length < 3) return null;
  const diffs = [];
  const start = Math.max(1, bars.length - look);
  for (let i = start; i < bars.length; i++) {
    const a = bars[i - 1] && bars[i - 1].c, b = bars[i] && bars[i].c;
    if (a > 0 && b > 0) diffs.push(b - a);
  }
  return stdevOf(diffs);
}

/**
 * Can price plausibly finish on `side` of the strike in the time left?
 * Reach ≈ (push velocity × time left) + z × (1s vol) × sqrt(time left).
 * Always reject a $400+ adverse gap in the last 3 minutes.
 */
function strikeReachable(args = {}) {
  const cfg = Object.assign({}, CHART_DIV, (args && args.cfg) || {});
  const px = +args.px, strike = +args.strike, left = +args.left;
  const side = (args.side === "down" || args.side === "no") ? "down" : "up";
  const extra = { side, px, strike, left, needed: null, reach: null, vel: null, sigma: null };
  const no = (why, more) => Object.assign({ ok: false, why }, extra, more || {});
  if (!(px > 0) || !(strike > 0)) return no("price or strike missing");
  if (!(left >= 0) || !isFinite(left)) return no("time left missing");
  const needed = side === "up" ? (strike - px) : (px - strike);
  extra.needed = needed;
  if (!(needed > 0)) return Object.assign({ ok: true, why: "already on the winning side of the strike", reach: 0 }, extra, { needed });
  const hardGap = cfg.hardGap != null ? +cfg.hardGap : 400;
  const hardLeft = cfg.hardGapLeft != null ? +cfg.hardGapLeft : 180;
  if (needed >= hardGap && left <= hardLeft) {
    return no("gap $" + needed.toFixed(0) + " is too large to close with " + Math.round(left) + "s left — never fade a huge late gap", { needed, reach: 0 });
  }
  const vel = Math.max(0, +args.vel || 0);
  const sigma = Math.max(0, args.vol1s != null ? +args.vol1s : 0);
  const z = cfg.reachZ != null ? +cfg.reachZ : 2;
  const reach = vel * left + z * sigma * Math.sqrt(left);
  extra.vel = vel; extra.sigma = sigma; extra.reach = reach;
  if (needed > reach) {
    return no("need $" + needed.toFixed(0) + " in " + Math.round(left) + "s but the push/vol only reach ~$" + reach.toFixed(0), { needed, reach, vel, sigma });
  }
  return Object.assign({ ok: true, why: "gap $" + needed.toFixed(0) + " is within reach (~$" + reach.toFixed(0) + " in " + Math.round(left) + "s)" }, extra);
}

function chartDivPush(bars, cfg) {
  cfg = cfg || CHART_DIV;
  const pushSec = cfg.pushSec || 30;
  const need = cfg.pushUsd || 20;
  const confirm = cfg.confirmSec || 8;
  const cvdMin = cfg.cvdMinUsd != null ? +cfg.cvdMinUsd : 80000;
  function at(slice) {
    if (!slice || slice.length < pushSec + 1) return null;
    const cur = slice[slice.length - 1];
    const prev = slice[slice.length - 1 - pushSec];
    if (!cur || !prev || !(cur.c > 0) || !(prev.c > 0)) return null;
    let cvd = 0;
    for (let i = slice.length - pushSec; i < slice.length; i++) {
      const b = slice[i];
      if (b) cvd += (b.vBuy || 0) - (b.vSell || 0);
    }
    const move = cur.c - prev.c;
    if (Math.abs(move) < need) return null;
    const dir = move > 0 ? 1 : -1;
    if (dir > 0 && cvd < cvdMin) return null;
    if (dir < 0 && cvd > -cvdMin) return null;
    if (cfg.needMa !== false) {
      const r = tfMaRead(slice, 3, [5, 10, 20]);
      if (!r.ready || r.stack !== dir || r.slope !== dir || r.vsAll !== dir) return null;
    }
    return { dir, move, cvd, px: cur.c };
  }
  const nowP = at(bars);
  if (!nowP) return null;
  for (let i = 1; i < confirm; i++) {
    const p = at(bars.slice(0, bars.length - i));
    if (!p || p.dir !== nowP.dir) return null;
  }
  return nowP;
}

/**
 * Buy the cheap chart-side contract when Kalshi still favors the other side
 * but the aggregated 1s chart + CVD have a clear, sustained push — only if
 * price can plausibly cross the strike in the time left. Paper only. Same
 * long-hold exit as lag catch-up (sustained reversal or hold to settle).
 */
function chartDivEntry(args = {}) {
  const cfg = Object.assign({}, CHART_DIV, (args && args.cfg) || {});
  const no = (why) => ({ ok: false, why, side: null, ask: null, move: null, cvd: null, mode: "chartDiv" });
  if (args.paper !== true) return no("paper only");
  if (args.entriesEnabled === false || (cfg.entriesEnabled === false) || (args.entriesEnabled == null && cfg.entriesEnabled == null && !practiceEntriesEnabled())) return no("watch only: entries disabled");
  if (args.open) return no("already holding");
  if (args.cooldownLeft > 0) return no("chart-divergence cooldown");
  const left = args.left;
  if (left != null && isFinite(+left) && +left < (cfg.minLeft || 90)) return no("not enough time left");
  const bars = args.barsAgg1s || args.bars1s || [];
  const sig = chartDivPush(bars, cfg);
  if (!sig) return no("no clear sustained 1s chart+CVD push");
  const side = sig.dir > 0 ? "up" : "down";
  const ask = side === "up" ? args.askUp : args.askDown;
  if (ask == null || !isFinite(+ask)) return no("Kalshi ask missing");
  if (ask < cfg.minAsk || ask > cfg.maxAsk) return no("Kalshi is not cheap on the chart side (ask " + ask + "c, need ≤" + cfg.maxAsk + "c)");
  const px = args.px > 0 ? +args.px : sig.px;
  const strike = +args.strike;
  const vel = Math.abs(sig.move) / (cfg.pushSec || 30);
  const vol1s = vol1sFromBars(bars, cfg.reachVolSec || 60);
  const reach = strikeReachable({ px, strike, side, left, vel, vol1s, cfg });
  if (!reach.ok) return no(reach.why);
  return {
    ok: true, side, ask, move: sig.move, cvd: sig.cvd, entryPx: sig.px,
    needed: reach.needed, reach: reach.reach, feeC: practiceFeeCents(ask),
    mode: "chartDiv", source: "aggr",
    why: "chart divergence: 1s chart+CVD pushing " + side + " but Kalshi still cheap at " + ask + "c · " + reach.why,
  };
}

// ---------- display-only window / 1-min taker flow (CVD) ----------
// Not used for betting. Prefer a single Bybit spot stream; never sum "Bybit" and
// "Bybit spot" together (the page may subscribe twice). Fall back to USD books.
const FLOW_FRESH_MS = 8000;
const FLOW_USD = ["Coinbase", "Kraken", "Bitstamp", "Gemini"];
const FLOW_OTHER = ["OKX", "Binance", "Binance.US"];

function pickFlowSource(liveAt, now, freshMs) {
  const live = liveAt || {};
  const ms = freshMs == null ? FLOW_FRESH_MS : +freshMs;
  const fresh = (name) => live[name] && now - live[name] < ms;
  if (fresh("Bybit")) return { key: "Bybit", label: "Bybit spot", names: ["Bybit"] };
  if (fresh("Bybit spot")) return { key: "Bybit spot", label: "Bybit spot", names: ["Bybit spot"] };
  const usd = FLOW_USD.filter(fresh);
  if (usd.length) return { key: usd[0], label: usd.join("+") + " (Bybit unavailable)", names: usd };
  const others = FLOW_OTHER.filter(fresh);
  if (others.length) return { key: others[0], label: others[0] + " (Bybit unavailable)", names: [others[0]] };
  return { key: null, label: "no live trades yet", names: [] };
}

function sumFlow(trades, fromT, toT, names) {
  let buy = 0, sell = 0, n = 0;
  const allow = names && names.length ? new Set(names) : null;
  const list = trades || [];
  for (const tr of list) {
    const tt = +tr.t || 0;
    if (tt < fromT || tt > toT) continue;
    if (allow && !allow.has(tr.ex)) continue;
    const z = +tr.sz || 0;
    if (!(z > 0)) continue;
    if (tr.buy) buy += z; else sell += z;
    n++;
  }
  return { buy, sell, cvd: buy - sell, n, tot: buy + sell };
}

function flowPlainLabel({ cvd, priceChg, tot } = {}) {
  const net = +cvd || 0;
  const volume = +tot || 0;
  const px = priceChg == null || !isFinite(+priceChg) ? null : +priceChg;
  const thin = !(volume > 0) || Math.abs(net) < Math.max(0.5, 0.08 * volume);
  const pxMove = px != null && Math.abs(px) >= 15;
  if (pxMove && !thin && px < 0 && net > 0) return "Price down but buyers absorbing (divergence)";
  if (pxMove && !thin && px > 0 && net < 0) return "Price up but sellers absorbing (divergence)";
  if (thin) return "Balanced";
  if (net > 0) return "Buyers in control";
  if (net < 0) return "Sellers in control";
  return "Balanced";
}

function windowFlowSnapshot(args = {}) {
  const now = +args.now || 0;
  const winStart = +args.winStart || 0;
  const src = pickFlowSource(args.liveAt || {}, now, args.freshMs);
  const win = sumFlow(args.trades, winStart, now, src.names);
  const m1 = sumFlow(args.trades, now - 60000, now, src.names);
  const priceChg = (args.priceNow != null && args.priceStart != null && isFinite(+args.priceNow) && isFinite(+args.priceStart))
    ? +args.priceNow - +args.priceStart : null;
  const label = flowPlainLabel({ cvd: win.cvd, priceChg, tot: win.tot });
  const first = (args.trades || []).find((tr) => tr && src.names.includes(tr.ex) && tr.t >= winStart);
  const partial = !!(first && first.t > winStart + 2000);
  return { src, win, m1, priceChg, label, partial };
}

// Unique venues for aggregated CVD (aggr.trade kpzv layout, 16 markets).
// Each id is one book. Aliases map old page names onto at most one id so
// "Bybit" (spot) is never added on top of BYBIT:BTCUSDT (linear perp).
const AGGR_MARKETS = [
  { id: "BINANCE_FUTURES:btcusd_perp", label: "Binance COIN-M", venue: "Binance", kind: "perp", style: "inverse", contractUsd: 100, aliases: ["Binance coin-m"] },
  { id: "BINANCE_FUTURES:btcusdt", label: "Binance USDT-M", venue: "Binance", kind: "perp", style: "linear", aliases: ["Binance futures"] },
  { id: "BITFINEX:BTCUSD", label: "Bitfinex USD", venue: "Bitfinex", kind: "spot", style: "linear", aliases: ["Bitfinex"] },
  { id: "BITFINEX:BTCUST", label: "Bitfinex USDt", venue: "Bitfinex", kind: "spot", style: "linear" },
  { id: "BITFINEX:BTCF0:USTF0", label: "Bitfinex perp", venue: "Bitfinex", kind: "perp", style: "linear" },
  { id: "BITMEX:XBTUSD", label: "BitMEX XBTUSD", venue: "BitMEX", kind: "perp", style: "inverse", contractUsd: 1 },
  { id: "BITMEX:XBTUSDT", label: "BitMEX XBTUSDT", venue: "BitMEX", kind: "perp", style: "linear", btcMult: 0.000001 },
  { id: "BYBIT:BTCUSD", label: "Bybit inverse", venue: "Bybit", kind: "perp", style: "inverse", contractUsd: 1 },
  { id: "BYBIT:BTCUSDT", label: "Bybit linear", venue: "Bybit", kind: "perp", style: "linear", aliases: ["Bybit futures"] },
  { id: "COINBASE:BTC-USD", label: "Coinbase USD", venue: "Coinbase", kind: "spot", style: "linear", aliases: ["Coinbase"] },
  { id: "COINBASE:BTC-USDT", label: "Coinbase USDT", venue: "Coinbase", kind: "spot", style: "linear" },
  { id: "DERIBIT:BTC-PERPETUAL", label: "Deribit", venue: "Deribit", kind: "perp", style: "inverse", contractUsd: 1, aliases: ["Deribit"] },
  { id: "BINANCE:btcusdt", label: "Binance spot", venue: "Binance", kind: "spot", style: "linear", aliases: ["Binance"] },
  { id: "BITSTAMP:btcusd", label: "Bitstamp", venue: "Bitstamp", kind: "spot", style: "linear", aliases: ["Bitstamp"] },
  { id: "OKEX:BTC-USD-SWAP", label: "OKX USD-SWAP", venue: "OKX", kind: "perp", style: "inverse", contractUsd: 100 },
  { id: "OKEX:BTC-USDT-SWAP", label: "OKX USDT-SWAP", venue: "OKX", kind: "perp", style: "linear", btcMult: 0.01, aliases: ["OKX futures"] },
];
const AGGR_BY_ID = {};
const AGGR_BY_ALIAS = {};
for (const m of AGGR_MARKETS) {
  AGGR_BY_ID[m.id] = m;
  AGGR_BY_ALIAS[m.id] = m;
  AGGR_BY_ALIAS[m.label] = m;
  for (const a of (m.aliases || [])) AGGR_BY_ALIAS[a] = m;
}
// Keep the old group list as id+alias groups so pickAggFlowNames still de-dupes.
const AGG_FLOW_GROUPS = AGGR_MARKETS.map((m) => [m.id].concat(m.aliases || []));
const AGGR_SOCKET_MARKETS = {
  "BINANCE:btcusdt": ["BINANCE:btcusdt"],
  "BINANCE_FUTURES:btcusdt": ["BINANCE_FUTURES:btcusdt"],
  "BINANCE_FUTURES:btcusd_perp": ["BINANCE_FUTURES:btcusd_perp"],
  "BYBIT:BTCUSDT": ["BYBIT:BTCUSDT"],
  "BYBIT:BTCUSD": ["BYBIT:BTCUSD"],
  "OKEX swaps": ["OKEX:BTC-USD-SWAP", "OKEX:BTC-USDT-SWAP"],
  "Bitfinex": ["BITFINEX:BTCUSD", "BITFINEX:BTCUST", "BITFINEX:BTCF0:USTF0"],
  "BitMEX": ["BITMEX:XBTUSD", "BITMEX:XBTUSDT"],
  "Deribit perp": ["DERIBIT:BTC-PERPETUAL"],
  "COINBASE": ["COINBASE:BTC-USD", "COINBASE:BTC-USDT"],
  "BITSTAMP:btcusd": ["BITSTAMP:btcusd"],
};
function marketSocketStatus(mId, aggrConn, flowLive, now) {
  now = now || Date.now();
  const last = (flowLive && flowLive[mId]) || 0;
  const age = last ? now - last : Infinity;
  let sock = null;
  for (const name of Object.keys(AGGR_SOCKET_MARKETS)) {
    if (AGGR_SOCKET_MARKETS[name].indexOf(mId) >= 0) { sock = aggrConn && aggrConn[name]; break; }
  }
  const sockUp = !!(sock && sock.ok);
  const why = (sock && sock.why) || "";
  let state, note;
  if (age < 30000) { state = "live"; note = (why && why !== "live") ? why : ""; }
  else if (sockUp || age < 180000) { state = "quiet"; note = sockUp ? ((why && why !== "live") ? why : "socket up, no recent print") : "last print under 3m"; }
  else {
    state = "down";
    note = why || "no socket";
    if (String(mId).indexOf("BINANCE_FUTURES") === 0) note = (note ? note + " — " : "") + "binance.com futures are often geo-blocked in the US (no Binance.US futures feed)";
  }
  const up = state === "live" || state === "quiet";
  return { state, sockUp, age, why, note, up };
}

const BIG_PRINT_BTC = 1.5;
const BIG_PRINT_USD = 100000;
const BIG_PRINT_TIERS = [100000, 250000, 1000000];
const BIG_IMBALANCE_USD = 250000;
const LIQ_MIN_USD = 50000;
const LIQ_TIERS = [50000, 100000, 250000];

function marketOf(ex) {
  if (!ex) return null;
  return AGGR_BY_ID[ex] || AGGR_BY_ALIAS[ex] || null;
}

function tradeNotionalUsd(tr) {
  if (!tr) return 0;
  if (tr.usd > 0) return +tr.usd;
  const m = marketOf(tr.ex);
  const sz = +tr.sz || 0;
  if (!(sz > 0)) return 0;
  const px = +(tr.px != null ? tr.px : tr.p) || 0;
  if (m && m.style === "inverse") return sz * (m.contractUsd || 1);
  const btc = sz * ((m && m.btcMult) || 1);
  if (px > 0) return btc * px;
  return 0;
}

function tradeUnitValue(tr, preferUsd) {
  if (preferUsd !== false) {
    const usd = tradeNotionalUsd(tr);
    if (usd > 0) return { v: usd, unit: "usd" };
  }
  return { v: +((tr && tr.sz) || 0), unit: "btc" };
}

function pickAggFlowNames(liveAt, now, freshMs) {
  const ms = freshMs == null ? FLOW_FRESH_MS : +freshMs;
  const live = liveAt || {};
  const names = [];
  const labels = [];
  for (const m of AGGR_MARKETS) {
    const keys = [m.id].concat(m.aliases || []);
    const hit = keys.find((n) => live[n] && now - live[n] < ms);
    if (hit) { names.push(m.id); labels.push(m.label); }
  }
  return {
    names, n: names.length, total: AGGR_MARKETS.length,
    label: names.length ? ("agg " + labels.join("+")) : "no aggregated venues live",
  };
}

function splitSpotPerp(names) {
  const spot = [], perp = [];
  for (const n of names || []) {
    const m = marketOf(n);
    if (m && m.kind === "spot") spot.push(m.id);
    else if (m && m.kind === "perp") perp.push(m.id);
    else perp.push(n);
  }
  return { spot, perp };
}

function sumFlowUsd(trades, fromT, toT, names) {
  let buy = 0, sell = 0, n = 0;
  const allow = names && names.length ? new Set(names) : null;
  const allowIds = allow ? new Set([...allow].map((n) => (marketOf(n) && marketOf(n).id) || n)) : null;
  for (const tr of trades || []) {
    const tt = +tr.t || 0;
    if (tt < fromT || tt > toT) continue;
    if (allowIds) {
      const id = (marketOf(tr.ex) && marketOf(tr.ex).id) || tr.ex;
      if (!allow.has(tr.ex) && !allowIds.has(id)) continue;
    }
    const usd = tradeNotionalUsd(tr);
    if (!(usd > 0)) continue;
    if (tr.buy) buy += usd; else sell += usd;
    n++;
  }
  return { buy, sell, cvd: buy - sell, n, tot: buy + sell, unit: "usd" };
}

function aggFlowSnapshot(args = {}) {
  const now = +args.now || 0;
  const winStart = +args.winStart || 0;
  const src = pickAggFlowNames(args.liveAt || {}, now, args.freshMs);
  const names = src.names;
  const parts = splitSpotPerp(names);
  const win = sumFlowUsd(args.trades, winStart, now, names);
  const m1 = sumFlowUsd(args.trades, now - 60000, now, names);
  const spot = sumFlowUsd(args.trades, now - 60000, now, parts.spot);
  const perp = sumFlowUsd(args.trades, now - 60000, now, parts.perp);
  const slope5 = sumFlowUsd(args.trades, now - 5000, now, names);
  const slope30 = sumFlowUsd(args.trades, now - 30000, now, names);
  const first = (args.trades || []).find((tr) => {
    if (!tr) return false;
    const id = (marketOf(tr.ex) && marketOf(tr.ex).id) || tr.ex;
    return (names.includes(tr.ex) || names.includes(id)) && tr.t >= winStart;
  });
  const partial = !!(first && first.t > winStart + 2000);
  return { src, win, m1, spot, perp, combined: m1, slope5, slope30, partial, unit: "usd" };
}

function sumBigPrints(trades, fromT, toT, names, minSz) {
  const legacy = minSz != null && minSz > 0 && minSz < 100;
  minSz = minSz == null ? BIG_PRINT_USD : minSz;
  let buy = 0, sell = 0, nBuy = 0, nSell = 0, last = null;
  const allow = names && names.length ? new Set(names) : null;
  const allowIds = allow ? new Set([...allow].map((n) => (marketOf(n) && marketOf(n).id) || n)) : null;
  for (const tr of trades || []) {
    const tt = +tr.t || 0;
    if (tt < fromT || tt > toT) continue;
    if (allowIds) {
      const id = (marketOf(tr.ex) && marketOf(tr.ex).id) || tr.ex;
      if (!allow.has(tr.ex) && !allowIds.has(id)) continue;
    }
    const u = tradeUnitValue(tr, !legacy);
    if (legacy) {
      if (u.unit === "usd") continue;
      if (u.v < minSz) continue;
    } else {
      const usd = tradeNotionalUsd(tr);
      if (usd < minSz) continue;
      u.v = usd; u.unit = "usd";
    }
    if (tr.buy) { buy += u.v; nBuy++; } else { sell += u.v; nSell++; }
    last = tr;
  }
  const cvd = buy - sell;
  return { buy, sell, cvd, nBuy, nSell, n: nBuy + nSell, last, dir: cvd > 0 ? 1 : cvd < 0 ? -1 : 0, minSz, unit: legacy ? "btc" : "usd", imbalance: Math.abs(cvd) >= BIG_IMBALANCE_USD };
}

function sumLiqs(liqs, fromT, toT, minSz) {
  // liq.buy === true means the liquidation order was a buy (shorts squeezed) — bullish / Up push.
  const legacy = minSz != null && minSz > 0 && minSz < 100;
  minSz = minSz == null ? 0 : minSz;
  let buy = 0, sell = 0, nBuy = 0, nSell = 0, last = null;
  for (const L of liqs || []) {
    const tt = +L.t || 0;
    if (tt < fromT || tt > toT) continue;
    const u = tradeUnitValue(L, !legacy);
    const v = legacy ? (+L.sz || 0) : (tradeNotionalUsd(L) || u.v);
    if (!(v >= minSz) || !(v > 0)) continue;
    if (L.buy) { buy += v; nBuy++; } else { sell += v; nSell++; }
    last = L;
  }
  const cvd = buy - sell;
  return { buy, sell, cvd, nBuy, nSell, n: nBuy + nSell, last, dir: cvd > 0 ? 1 : cvd < 0 ? -1 : 0, unit: legacy ? "btc" : "usd", minSz };
}

function tapeTier(usd, tiers) {
  const v = +usd || 0;
  let t = 0;
  for (let i = 0; i < tiers.length; i++) if (v >= tiers[i]) t = i + 1;
  return t;
}

function opposeFlow(cvd, usdMin, btcMin) {
  const v = Math.abs(+cvd || 0);
  if (v >= usdMin) return true;
  if (btcMin && v >= btcMin && v < 10000) return true; // legacy BTC units in tests
  return false;
}

function pushSignal(args = {}) {
  const side = args.side;
  const want = side === "up" ? 1 : side === "down" ? -1 : 0;
  const mom = args.mom || { dir: 0, move: null };
  if (!want) return { ok: false, why: "no side" };
  const hasSlope = args.cvdSlope5 != null || args.cvdSlope30 != null;
  let flowOk, flowWhy, cvdWin = +args.cvdWin || 0, cvd1m = +args.cvd1m || 0;
  const slope5 = +args.cvdSlope5 || 0, slope30 = +args.cvdSlope30 || 0;
  if (hasSlope) {
    flowOk = want > 0 ? (slope5 > 0 && slope30 > 0) : (slope5 < 0 && slope30 < 0);
    flowWhy = "aggregated perp+spot CVD slope (5s and 30s) does not agree";
  } else {
    flowOk = want > 0 ? (cvdWin > 0 && cvd1m > 0) : (cvdWin < 0 && cvd1m < 0);
    flowWhy = "aggregated CVD (window and 1-min) does not agree";
  }
  if (!flowOk) return { ok: false, why: flowWhy };
  if (mom.dir !== want) return { ok: false, why: "1s momentum does not agree with the stack" };
  const big = args.big || { dir: 0, n: 0, cvd: 0 };
  const liq = args.liq || { dir: 0, n: 0, cvd: 0 };
  if (big.n && big.dir === -want && opposeFlow(big.cvd, BIG_IMBALANCE_USD, 1.5)) return { ok: false, why: "big-trade imbalance opposes the push" };
  if (liq.n && liq.dir === -want && opposeFlow(liq.cvd, LIQ_MIN_USD, 1)) return { ok: false, why: "liquidation spike opposes the push" };
  const boostBits = [];
  if (big.dir === want && big.n && opposeFlow(big.cvd, BIG_IMBALANCE_USD, 1.5)) boostBits.push("big-trade imbalance");
  else if (big.dir === want && big.n) boostBits.push((big.n) + " big print" + (big.n > 1 ? "s" : ""));
  if (liq.dir === want && liq.n) boostBits.push(want > 0 ? "shorts liquidated (Up push)" : "longs liquidated (Down push)");
  return { ok: true, boost: boostBits.length > 0, boostWhy: boostBits.join("+"), cvdWin, cvd1m, slope5, slope30, mom, big, liq };
}

function emptyAggBar(t, px, carry) {
  return { t, o: px, h: px, l: px, c: px, last: px, v: 0, vBuy: 0, vSell: 0, vwapNum: 0, vwapDen: 0, liqUsd: 0, liqBuy: 0, liqSell: 0, carry: carry ? 1 : 0 };
}

function applyAggTradeToBars(bars, trade, step, cap) {
  if (!bars) return bars;
  step = step > 0 ? step : 1;
  cap = cap > 0 ? cap : (step === 1 ? 1800 : 720);
  const px = +(trade && (trade.p != null ? trade.p : trade.px));
  const usd = tradeNotionalUsd(trade);
  const ms = tradeTimeMs(trade && trade.t);
  if (!(px > 0) || !ms) return bars;
  const t = Math.floor(ms / 1000 / step) * step;
  const buy = !!(trade && trade.buy);
  function paint(b, first) {
    if (first) {
      b.o = px; b.h = px; b.l = px; b.last = px;
      b.v = usd; b.vBuy = buy ? usd : 0; b.vSell = buy ? 0 : usd;
      b.vwapNum = usd > 0 ? px * usd : 0;
      b.vwapDen = usd > 0 ? usd : 0;
      b.c = usd > 0 ? px : px; // VWAP close; first print is the VWAP
      b.liqUsd = b.liqUsd || 0; b.liqBuy = b.liqBuy || 0; b.liqSell = b.liqSell || 0;
      b.carry = 0;
      return;
    }
    b.h = Math.max(b.h, px);
    b.l = Math.min(b.l, px);
    b.last = px;
    b.v = (b.v || 0) + usd;
    b.vBuy = (b.vBuy || 0) + (buy ? usd : 0);
    b.vSell = (b.vSell || 0) + (buy ? 0 : usd);
    if (usd > 0) {
      b.vwapNum = (b.vwapNum || 0) + px * usd;
      b.vwapDen = (b.vwapDen || 0) + usd;
      b.c = b.vwapDen > 0 ? b.vwapNum / b.vwapDen : px;
    }
    b.carry = 0;
  }
  if (!bars.length) {
    const b = emptyAggBar(t, px, 0);
    paint(b, true);
    bars.push(b);
    return bars;
  }
  const last = bars[bars.length - 1];
  if (t < last.t) {
    for (let i = bars.length - 1; i >= 0; i--) {
      if (bars[i].t === t) { paint(bars[i], false); return bars; }
      if (bars[i].t < t) break;
    }
    return bars;
  }
  if (t === last.t) { paint(last, last.carry === 1 && !(last.v > 0)); return bars; }
  const close = last.c;
  for (let s = last.t + step; s < t; s += step) bars.push(emptyAggBar(s, close, 1));
  const b = emptyAggBar(t, px, 0);
  paint(b, true);
  bars.push(b);
  while (bars.length > cap) bars.shift();
  return bars;
}

function applyAggTradeTo1s(bars, trade, cap) { return applyAggTradeToBars(bars, trade, 1, cap > 0 ? cap : 1800); }
function applyAggTradeTo5s(bars, trade, cap) { return applyAggTradeToBars(bars, trade, 5, cap > 0 ? cap : 720); }

function markLiqOnBars(bars, liq, step, cap) {
  if (!bars) return bars;
  step = step > 0 ? step : 1;
  cap = cap > 0 ? cap : (step === 1 ? 1800 : 720);
  const usd = tradeNotionalUsd(liq);
  const ms = tradeTimeMs(liq && liq.t);
  if (!(usd > 0) || !ms) return bars;
  const t = Math.floor(ms / 1000 / step) * step;
  let bar = null;
  for (let i = bars.length - 1; i >= 0; i--) { if (bars[i].t === t) { bar = bars[i]; break; } if (bars[i].t < t) break; }
  if (!bar) {
    const last = bars[bars.length - 1];
    const px = (liq && (liq.px || liq.p)) || (last && last.c) || 0;
    if (!(px > 0)) return bars;
    if (!last) {
      bars.push(emptyAggBar(t, px, 1));
      bar = bars[0];
    } else if (t > last.t) {
      const close = last.c;
      for (let s = last.t + step; s <= t; s += step) bars.push(emptyAggBar(s, close, 1));
      bar = bars[bars.length - 1];
    } else return bars;
  }
  bar.liqUsd = (bar.liqUsd || 0) + usd;
  if (liq.buy) bar.liqBuy = (bar.liqBuy || 0) + usd;
  else bar.liqSell = (bar.liqSell || 0) + usd;
  while (bars.length > cap) bars.shift();
  return bars;
}
function markLiqOn1s(bars, liq, cap) { return markLiqOnBars(bars, liq, 1, cap > 0 ? cap : 1800); }
function markLiqOn5s(bars, liq, cap) { return markLiqOnBars(bars, liq, 5, cap > 0 ? cap : 720); }

function carryForwardAgg(bars, nowSec, step, cap) {
  if (!bars || !bars.length) return bars;
  step = step > 0 ? step : 1;
  cap = cap > 0 ? cap : (step === 1 ? 1800 : 720);
  const last = bars[bars.length - 1];
  const tEnd = Math.floor(nowSec / step) * step;
  if (tEnd <= last.t) return bars;
  const close = last.c;
  for (let s = last.t + step; s <= tEnd; s += step) bars.push(emptyAggBar(s, close, 1));
  while (bars.length > cap) bars.shift();
  return bars;
}
function carryForward1s(bars, nowSec, cap) { return carryForwardAgg(bars, nowSec, 1, cap > 0 ? cap : 1800); }
function carryForward5s(bars, nowSec, cap) { return carryForwardAgg(bars, nowSec, 5, cap > 0 ? cap : 720); }

function cvdSlopeFromBars(bars, sec) {
  sec = sec > 0 ? sec : 5;
  if (!bars || !bars.length) return 0;
  const slice = bars.slice(-sec);
  let cvd = 0;
  for (const b of slice) cvd += (b.vBuy || 0) - (b.vSell || 0);
  return cvd;
}

function leadVenueMove(args) {
  args = args || {};
  const lead = args.lead || venueLead(args.lagMap, args.now, args.freshMs);
  const move = args.move != null ? +args.move : ((args.pxNow != null && args.pxThen != null) ? (+args.pxNow - +args.pxThen) : null);
  const minMove = args.minMove != null ? +args.minMove : 5;
  const dir = move == null || !isFinite(move) ? 0 : (move > minMove ? 1 : move < -minMove ? -1 : 0);
  return { ex: (lead && (lead.ex || lead.label)) || args.ex || null, lag: lead && lead.lag, move: move == null || !isFinite(move) ? null : move, dir, minMove };
}

function venueLead(lagMap, now, freshMs) {
  now = now || 0;
  freshMs = freshMs == null ? 5000 : freshMs;
  let best = null;
  for (const k in (lagMap || {})) {
    const e = lagMap[k];
    if (!e || (now && now - (e.t || 0) > freshMs)) continue;
    const lag = e.last;
    if (lag == null || !isFinite(lag)) continue;
    if (!best || lag < best.lag) best = { ex: k, lag, n: e.n || 0 };
  }
  return best;
}


function tradeTimeMs(t) {
  const n = +t;
  if (!(n > 0)) return 0;
  if (n > 1e12) return n; // unix ms (Bybit T, Date.now)
  if (n > 1e9) return n * 1000; // unix seconds
  return n; // small/test timestamps already in ms
}

function applyTradeToBars(bars, trade, step, cap) {
  if (!bars) return bars;
  step = step > 0 ? step : 1;
  cap = cap > 0 ? cap : 1800;
  const px = +(trade && trade.p);
  const sz = +((trade && (trade.v != null ? trade.v : trade.sz)) || 0);
  const ms = tradeTimeMs(trade && trade.t);
  if (!(px > 0) || !ms) return bars;
  const t = Math.floor(ms / 1000 / step) * step;
  function paint(b, first) {
    if (first) { b.o = px; b.h = px; b.l = px; b.c = px; b.v = sz; b.carry = 0; return; }
    b.h = Math.max(b.h, px);
    b.l = Math.min(b.l, px);
    b.c = px;
    b.v = (b.v || 0) + sz;
    b.carry = 0;
  }
  if (!bars.length) {
    bars.push({ t, o: px, h: px, l: px, c: px, v: sz, carry: 0 });
    return bars;
  }
  const last = bars[bars.length - 1];
  if (t < last.t) {
    const i = bars.findIndex((b) => b.t === t);
    if (i >= 0) paint(bars[i], !!(bars[i].carry && !(bars[i].v > 0)));
    return bars;
  }
  if (t > last.t) {
    let close = last.c;
    for (let ts = last.t + step; ts < t; ts += step) {
      bars.push({ t: ts, o: close, h: close, l: close, c: close, v: 0, carry: 1 });
    }
    bars.push({ t, o: px, h: px, l: px, c: px, v: sz, carry: 0 });
  } else {
    paint(last, !!(last.carry && !(last.v > 0)));
  }
  while (bars.length > cap) bars.shift();
  return bars;
}

function carryForwardTo(bars, nowSec, step, cap) {
  if (!bars || !bars.length) return bars;
  step = step > 0 ? step : 1;
  cap = cap > 0 ? cap : 1800;
  const end = Math.floor((+nowSec) / step) * step;
  const last = bars[bars.length - 1];
  if (!(end > last.t)) return bars;
  const close = last.c;
  for (let ts = last.t + step; ts <= end; ts += step) {
    bars.push({ t: ts, o: close, h: close, l: close, c: close, v: 0, carry: 1 });
  }
  while (bars.length > cap) bars.shift();
  return bars;
}

function build1sFromTrades(trades, nowMs, cap) {
  const bars = [];
  cap = cap > 0 ? cap : 1800;
  const list = (trades || []).filter((tr) => tr && +tr.p > 0).slice();
  list.sort((a, b) => tradeTimeMs(a.t) - tradeTimeMs(b.t));
  for (const tr of list) applyTradeToBars(bars, { t: tr.t, p: tr.p, v: tr.v != null ? tr.v : tr.sz }, 1, cap);
  if (nowMs != null) carryForwardTo(bars, nowMs / 1000, 1, cap);
  return bars;
}

function priceVsMa(price, ma) {
  if (!(price > 0) || ma == null || !isFinite(ma)) return { diff: null, text: "—" };
  const d = price - ma;
  const side = d > 0.01 ? "above" : d < -0.01 ? "below" : "on";
  const sign = d >= 0 ? "+" : "\u2212";
  return { diff: d, text: `${sign}$${Math.abs(d).toFixed(1)} ${side}` };
}

function bybitMaPanel(bars, nowSec, opts) {
  const o = opts || {};
  const step = o.periodSec > 0 ? o.periodSec : 1;
  const filled = (bars || []).map((b) => ({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v || 0, carry: b.carry || 0 }));
  if (nowSec != null) carryForwardTo(filled, nowSec, step, o.cap || 20000);
  const last = filled.length ? filled[filled.length - 1] : null;
  const closes = filled.map((b) => b.c);
  const ma5 = sma(closes, 5), ma10 = sma(closes, 10), ma20 = sma(closes, 20);
  const price = last ? last.c : null;
  let stack = 0;
  if (ma5 != null && ma10 != null && ma20 != null) {
    if (ma5 > ma10 && ma10 > ma20) stack = 1;
    else if (ma5 < ma10 && ma10 < ma20) stack = -1;
  }
  const forming = !!(last && nowSec != null && (nowSec - last.t) < step);
  const ready = ma20 != null;
  const need = ready ? 0 : Math.max(0, 20 - filled.length);
  const seedText = !ready ? (`seeding (need ${need} more bar${need === 1 ? "" : "s"} for MA20)`) : (stack > 0 ? "stacked up" : stack < 0 ? "stacked down" : "mixed");
  return {
    bars: filled, nBars: filled.length, bar: last, forming, ready, need,
    ma5, ma10, ma20, price,
    vs5: priceVsMa(price, ma5), vs10: priceVsMa(price, ma10), vs20: priceVsMa(price, ma20),
    stack, stackText: seedText, src: o.src || "", periodSec: step,
    dir: stack || (price != null && ma5 != null ? (price > ma5 ? 1 : price < ma5 ? -1 : 0) : 0),
  };
}

function pickCandles1m(args) {
  const a = args || {};
  const byb = Array.isArray(a.bybitKlines) ? a.bybitKlines : [];
  const proSrc = String(a.proSrc || "");
  const proBybit = Array.isArray(a.proBars) && /bybit/i.test(proSrc) ? a.proBars : [];
  const primary = byb.length >= proBybit.length ? byb : proBybit;
  if (primary.length >= 5) return { bars: primary, src: "bybit spot", fallback: false };
  if (Array.isArray(a.proBars) && a.proBars.length >= 5) {
    return { bars: a.proBars, src: proSrc || "pro", fallback: !/bybit/i.test(proSrc) };
  }
  if (Array.isArray(a.coinbase) && a.coinbase.length >= 5) {
    return { bars: a.coinbase, src: "coinbase spot", fallback: true };
  }
  if (Array.isArray(a.built) && a.built.length >= 5) {
    return { bars: a.built, src: "built from ticks", fallback: true };
  }
  const bars = primary.length ? primary : (a.proBars || a.coinbase || a.built || []);
  return { bars, src: primary.length ? "bybit spot" : (bars && bars.length ? (proSrc || "unknown") : "none"), fallback: !primary.length && !!(bars && bars.length) };
}


const CHART_ONLY = {
  maxAsk: 50,
  tpNetCents: 0,
  stopCents: 15,
  cooldownSec: 30,
  trailGiveCents: 10,
  trailArmCents: 4,
  settleHoldSec: 30,
  minHoldSec: 60,
  turnConfirmSec: 8,
  turnMinUsd: 0,
  entryMa: [5, 10, 20],
  exitMa: [5, 10, 20],
  slopeLookback1s: 3,
  slopeLookbackTrend: 15,
  chopMaSpread: 8,
  chopRangeBars: 20,
  chopRangeMin: 10,
  chopVolMin: 0.15,
  chopVolMinUsd: 20000,
  momSec: 8,
  momMin: 0.5,
  trendSec: 0,
  trendMinUsd: 0,
  leadMin: 5,
  source: "aggr",
  patternRun: 3,
  breakLook: 10,
  bigMin: 1.5,
  bigMinUsd: 100000,
  bigImbalanceUsd: 250000,
  bigLookSec: 30,
  liqMinUsd: 50000,
  liqLookSec: 30,
};

function tfMaRead(bars, lookback, periods) {
  lookback = lookback > 0 ? lookback : 3;
  const per = (periods && periods.length === 3) ? periods : [5, 10, 20];
  const empty = { ma5: null, ma10: null, ma20: null, sl5: null, sl10: null, sl20: null, stack: 0, slope: 0, vs: 0, vsAll: 0, price: null, n: 0, ready: false, periods: per };
  if (!bars || !bars.length) return empty;
  const closes = bars.map((b) => b.c);
  const last = bars[bars.length - 1];
  const ma5 = sma(closes, per[0]), ma10 = sma(closes, per[1]), ma20 = sma(closes, per[2]);
  let sl5 = null, sl10 = null, sl20 = null;
  if (closes.length >= per[0] + lookback) {
    const prev = closes.slice(0, -lookback);
    const p5 = sma(prev, per[0]), p10 = sma(prev, per[1]), p20 = sma(prev, per[2]);
    if (ma5 != null && p5 != null) sl5 = ma5 - p5;
    if (ma10 != null && p10 != null) sl10 = ma10 - p10;
    if (ma20 != null && p20 != null) sl20 = ma20 - p20;
  }
  let stack = 0;
  if (ma5 != null && ma10 != null && ma20 != null) {
    if (ma5 > ma10 && ma10 > ma20) stack = 1;
    else if (ma5 < ma10 && ma10 < ma20) stack = -1;
  }
  let slope = 0;
  if (sl5 != null && sl10 != null && sl20 != null) {
    if (sl5 > 0 && sl10 > 0 && sl20 > 0) slope = 1;
    else if (sl5 < 0 && sl10 < 0 && sl20 < 0) slope = -1;
  }
  const vs = (last && ma5 != null && ma10 != null)
    ? (last.c > ma5 && last.c > ma10 ? 1 : last.c < ma5 && last.c < ma10 ? -1 : 0) : 0;
  const vsAll = (last && ma5 != null && ma10 != null && ma20 != null)
    ? (last.c > ma5 && last.c > ma10 && last.c > ma20 ? 1 : last.c < ma5 && last.c < ma10 && last.c < ma20 ? -1 : 0) : 0;
  return { ma5, ma10, ma20, sl5, sl10, sl20, stack, slope, vs, vsAll, price: last ? last.c : null, n: bars.length, ready: ma10 != null };
}

function lineRideChop(bars1s, mas, cfg) {
  cfg = cfg || CHART_ONLY;
  if (!bars1s || bars1s.length < (cfg.chopRangeBars || 20)) return { chop: true, why: "not enough 1s bars" };
  const n = cfg.chopRangeBars || 20;
  const recent = bars1s.slice(-n);
  const hi = Math.max(...recent.map((b) => b.h));
  const lo = Math.min(...recent.map((b) => b.l));
  const rng = hi - lo;
  const vol = recent.reduce((s, b) => s + (b.v || 0), 0);
  if (mas && mas.ma5 != null && mas.ma10 != null && mas.ma20 != null) {
    const spread = Math.max(mas.ma5, mas.ma10, mas.ma20) - Math.min(mas.ma5, mas.ma10, mas.ma20);
    if (spread < (cfg.chopMaSpread || 8)) return { chop: true, why: `MAs tangled (spread $${spread.toFixed(1)})` };
  }
  if (rng < (cfg.chopRangeMin || 10)) return { chop: true, why: `aggregated 1s range only $${rng.toFixed(1)} over ${n}s` };
  if (vol > 50) {
    if (vol < (cfg.chopVolMinUsd || 20000)) return { chop: true, why: `low aggregated 1s volume ($${vol.toFixed(0)} in ${n}s)` };
  } else if (vol < (cfg.chopVolMin || 0.15)) {
    return { chop: true, why: `low 1s volume (${vol.toFixed(3)} BTC in ${n}s)` };
  }
  return { chop: false, range: rng, vol };
}

function momentum1s(bars, sec, minMove) {
  sec = sec > 0 ? sec : 8;
  minMove = minMove != null ? minMove : 0.5;
  if (!bars || bars.length < sec + 1) return { dir: 0, move: null };
  const a = bars[bars.length - 1 - sec].c, b = bars[bars.length - 1].c;
  const move = b - a;
  return { dir: move > minMove ? 1 : move < -minMove ? -1 : 0, move };
}

function recentBreak(bars, side, look) {
  look = look > 0 ? look : 10;
  if (!bars || bars.length < look + 1) return null;
  const last = bars[bars.length - 1];
  const prior = bars.slice(-look - 1, -1);
  const rh = Math.max(...prior.map((b) => b.h));
  const rl = Math.min(...prior.map((b) => b.l));
  if (side === "up" && last.c > rh) return { name: "breakHigh", dir: 1 };
  if (side === "down" && last.c < rl) return { name: "breakLow", dir: -1 };
  return null;
}

function chartPushPatterns(bars, side) {
  const want = side === "up" ? 1 : -1;
  const hits = [];
  if (!bars || bars.length < 4) return hits;
  const run = runLength(bars);
  if (run.dir === want && run.n >= (CHART_ONLY.patternRun || 3)) hits.push({ name: "run" + run.n, dir: want });
  const pats = candlePatterns(bars);
  for (const p of pats) {
    if (p.dir === want && (p.name === "bullEngulf" || p.name === "bearEngulf" || p.name === "hhhlBreak" || p.name === "lhllBreak" || p.name === "threeGreen" || p.name === "threeRed")) hits.push(p);
  }
  const br = recentBreak(bars, side, CHART_ONLY.breakLook);
  if (br) hits.push(br);
  return hits;
}

function lineRideTpBid(entry) {
  const need = (+entry) + practiceFeeCents(entry) + (CHART_ONLY.tpNetCents || 6);
  for (let bid = Math.ceil(+entry + 6); bid <= 99; bid++) {
    if (bid - practiceFeeCents(bid) >= need) return bid;
  }
  return Math.min(99, Math.ceil(+entry + 8));
}

function higherTfAgainst(reads, side) {
  const want = side === "up" ? 1 : -1;
  const ready = (reads || []).filter((r) => r && r.ready);
  if (!ready.length) return { against: false, n: 0, oppose: 0, align: 0 };
  let oppose = 0, align = 0;
  for (const r of ready) {
    const strongOpp = (r.stack === -want && r.slope === -want) || (r.vs === -want && r.stack === -want);
    const agrees = (r.stack === want || r.vs === want) && r.stack !== -want;
    if (strongOpp) oppose++;
    else if (agrees) align++;
  }
  return { against: oppose > align, n: ready.length, oppose, align };
}

function chartOnlyEntry(args) {
  const cfg = Object.assign({}, CHART_ONLY, (args && args.cfg) || {});
  if (!args || args.paper !== true) return { ok: false, why: "chart-only is paper-only" };
  if (args.open) return { ok: false, why: "already have a chart-only position" };
  if (args.cooldownLeft > 0) return { ok: false, why: `chart-only cooldown ${Math.ceil(args.cooldownLeft)}s` };
  // Signals come only from the 16-venue aggregated 1s tape (Bybit is one venue, not a separate gate).
  const bars = args.barsAgg1s || args.bars1s || [];
  const entryMa = cfg.entryMa && cfg.entryMa.length === 3 ? cfg.entryMa : [5, 10, 20];
  const look = entryMa[0] >= 30 ? (cfg.slopeLookbackTrend || 15) : (cfg.slopeLookback1s || 3);
  const r1s = tfMaRead(bars, look, entryMa);
  if (!r1s.ready || r1s.ma20 == null || r1s.slope === 0 || r1s.vsAll === 0 || r1s.stack === 0) {
    return { ok: false, why: "aggregated trend MAs not stacked, sloping, and with price on the right side" };
  }
  if (r1s.stack !== r1s.slope || r1s.stack !== r1s.vsAll) {
    return { ok: false, why: "aggregated trend stack, slope, and price do not agree" };
  }
  const side = r1s.stack > 0 ? "up" : "down";
  const chop = lineRideChop(bars, r1s, cfg);
  if (chop.chop) return { ok: false, why: chop.why, chop: true };
  const trendSec = cfg.trendSec != null ? +cfg.trendSec : 0;
  const trendMin = cfg.trendMinUsd != null ? +cfg.trendMinUsd : 0;
  if (trendSec > 0 && trendMin > 0) {
    const tr = momentum1s(bars, trendSec, trendMin);
    const want = side === "up" ? 1 : -1;
    if (tr.dir !== want) return { ok: false, why: `trend over ${trendSec}s is not strong enough (need $${trendMin}+ with the side)`, chop: true };
  }
  const mom = momentum1s(bars, cfg.momSec, cfg.momMin);
  let slope5 = args.cvdSlope5, slope30 = args.cvdSlope30;
  const hasBarCvd = bars && bars.slice(-30).some((b) => ((b.vBuy || 0) + (b.vSell || 0)) > 0);
  if ((slope5 == null || slope30 == null) && hasBarCvd) {
    if (slope5 == null) slope5 = cvdSlopeFromBars(bars, 5);
    if (slope30 == null) slope30 = cvdSlopeFromBars(bars, 30);
  }
  const push = pushSignal({
    side, cvdWin: args.cvdWin, cvd1m: args.cvd1m, mom,
    cvdSlope5: slope5, cvdSlope30: slope30,
    big: args.big, liq: args.liq,
  });
  if (!push.ok) return { ok: false, why: push.why };
  const lead = args.lead && args.lead.dir != null ? args.lead : leadVenueMove(args.lead || {});
  const want = side === "up" ? 1 : -1;
  if (lead && lead.dir && lead.dir === -want && Math.abs(+lead.move || 0) >= (cfg.leadMin || 5)) {
    return { ok: false, why: "lead venue is moving against the aggregated signal" };
  }
  const pats = chartPushPatterns(bars, side);
  if (!pats.length) return { ok: false, why: "no agreeing aggregated 1s pattern (run, engulfing, or break of a recent high/low)" };
  const ask = side === "up" ? args.askUp : args.askDown;
  if (ask == null || args.quotesOk === false) return { ok: false, why: "no Kalshi ask" };
  if (ask > cfg.maxAsk) return { ok: false, why: `ask ${ask}c is over ${cfg.maxAsk}c` };
  if (ask < 5) return { ok: false, why: `ask ${ask}c is too low` };
  const feeC = practiceFeeCents(ask);
  const leadBoost = lead && lead.dir === want && lead.dir;
  return {
    ok: true, side, ask, feeC, tpBid: lineRideTpBid(ask), stopBid: ask - cfg.stopCents,
    why: `chart only ${side}: aggr 1s MAs stacked and sloping, CVD 5s/30s agree, pattern ${pats[0].name}` + (push.boost ? `, ${push.boostWhy}` : "") + (leadBoost ? `, lead venue ${lead.ex || ""} agrees` : "") + " (source=aggr)",
    pats: pats.map((p) => p.name),
    push: { cvdWin: push.cvdWin, cvd1m: push.cvd1m, slope5, slope30, mom: mom.move, boost: push.boost || !!leadBoost, big: push.big, liq: push.liq, lead },
    r1s, lead, source: "aggr", mode: "chartOnly", entryPx: r1s.price,
  };
}

function chartRideState(bars, side, args, cfg) {
  cfg = cfg || CHART_ONLY;
  const exitMa = cfg.exitMa && cfg.exitMa.length === 3 ? cfg.exitMa : [5, 10, 20];
  const look = exitMa[0] >= 30 ? (cfg.slopeLookbackTrend || 15) : (cfg.slopeLookback1s || 3);
  // Always compute CVD from the bar slice so a sustained-turn check can look back second by second.
  const cvdFast = cvdSlopeFromBars(bars, exitMa[0] >= 30 ? 30 : 5);
  const cvdSlow = cvdSlopeFromBars(bars, exitMa[0] >= 30 ? 60 : 30);
  const r1s = tfMaRead(bars, look, exitMa);
  const want = side === "up" ? 1 : -1;
  const maOk = !!(r1s.ready && r1s.stack === want && r1s.slope === want && r1s.vsAll === want);
  const maFlipped = !!(r1s.ready && r1s.ma5 != null && r1s.ma10 != null && (side === "down" ? (r1s.ma5 >= r1s.ma10 || r1s.stack !== -1) : (r1s.ma5 <= r1s.ma10 || r1s.stack !== 1)));
  const cvdOk = want > 0 ? (cvdFast > 0 && cvdSlow > 0) : (cvdFast < 0 && cvdSlow < 0);
  const cvdFlipped = want > 0 ? (cvdFast < 0 && cvdSlow < 0) : (cvdFast > 0 && cvdSlow > 0);
  return { r1s, slope5: cvdFast, slope30: cvdSlow, maOk, maFlipped, cvdOk, cvdFlipped, pushing: !!(maOk && cvdOk), turned: !!(maFlipped && cvdFlipped) };
}

function chartTurnSustained(bars, side, cfg, n) {
  n = n > 0 ? n : 1;
  if (!bars || bars.length < n + 5) return false;
  for (let i = 0; i < n; i++) {
    const slice = i === 0 ? bars : bars.slice(0, bars.length - i);
    const st = chartRideState(slice, side, null, cfg);
    if (!st.turned) return false;
  }
  return true;
}

function heldSec(P, now) {
  const opened = P && P.t ? +P.t : 0;
  if (!opened) return null;
  return ((now || Date.now()) - opened) / 1000;
}

function chartOnlyExit(args) {
  const cfg = Object.assign({}, CHART_ONLY, (args && args.cfg) || {});
  const P = args && args.pos;
  if (!P) return { exit: false };
  const bid = args.bid;
  const side = (P.side === "yes" || P.side === "up") ? "up" : "down";
  const bars = args.barsAgg1s || args.bars1s || [];
  const ride = chartRideState(bars, side, args, cfg);
  const left = args.left;
  const now = args.now || Date.now();
  const held = heldSec(P, now);
  const minHold = cfg.minHoldSec != null ? +cfg.minHoldSec : 0;
  const settleHold = cfg.settleHoldSec != null ? +cfg.settleHoldSec : 30;
  // Hard disaster stop first — the only exit allowed before the minimum hold.
  if (bid != null && isFinite(+bid) && bid <= P.entry - (cfg.stopCents || 15)) {
    return { exit: true, ev: "STOP", why: `chart only: hard stop, bid ${bid}c is ${bid - P.entry}¢ from entry` };
  }
  if (minHold > 0 && (held == null || held < minHold)) {
    return { exit: false, held, why: `chart only: holding (min ${minHold}s, ${held == null ? "timer starting" : held.toFixed(0) + "s in"})` };
  }
  // Still strongly pushing near the end: ride to settlement instead of trailing out.
  if (left != null && isFinite(+left) && +left >= 0 && +left <= settleHold && ride.pushing) {
    return { exit: false, holdToSettle: true, why: "chart only: still pushing, holding to settlement" };
  }
  // Trail off peak bid once the ride is armed — only after the minimum hold.
  if (bid != null && isFinite(+bid)) {
    const peak = Math.max(+P.peak || 0, +bid, +P.entry || 0);
    const arm = cfg.trailArmCents != null ? +cfg.trailArmCents : 6;
    const give = cfg.trailGiveCents != null ? +cfg.trailGiveCents : 8;
    if (give > 0 && peak >= (P.entry || 0) + arm && bid <= peak - give) {
      return { exit: true, ev: "TRAIL", why: `chart only: trailed off peak ${peak}c, bid ${bid}c gave back ${ (peak-bid).toFixed(0) }¢ (trail ${give}¢)` };
    }
  }
  // Chart turn only when slower MAs + CVD have been against for turnConfirmSec, and the aggregated price has moved meaningfully against the entry.
  const confirm = cfg.turnConfirmSec != null ? +cfg.turnConfirmSec : 1;
  const needUsd = cfg.turnMinUsd != null ? +cfg.turnMinUsd : 0;
  const entryPx = P.entryPx != null ? +P.entryPx : (args.entryPx != null ? +args.entryPx : null);
  const px = ride.r1s && ride.r1s.price;
  const want = side === "up" ? 1 : -1;
  const movedAgainst = !(needUsd > 0) || (entryPx > 0 && px > 0 && ((want > 0 && px <= entryPx - needUsd) || (want < 0 && px >= entryPx + needUsd)));
  const sustained = confirm <= 1 ? ride.turned : chartTurnSustained(bars, side, cfg, confirm);
  if (sustained && movedAgainst) {
    return { exit: true, ev: "EXIT", why: `chart only: trend turned and held against for ${confirm}s` + (needUsd > 0 ? `, price moved $${needUsd}+ against entry` : "") };
  }
  return { exit: false, held };
}

// Back-compat aliases used by the page and tests
const lineRideEntry = chartOnlyEntry;
const lineRideExit = chartOnlyExit;

const ProChart = {
  TF_LIST, FEE, BE50, color, runLength, swingTrendLine, aggregate, completedBars,
  linregSlope, emaSeries, lastEma, rsiAt, macdAt, bollinger, atrAt, vwapAt,
  sessionStart, phi, pSettleAbove, swingsOf, hhhl, nearSR, candlePatterns,
  emaStack, readTimeframe, readAllTimeframes, traderSummary, proChartRead, exitReasonKey, bumpExpect, expectancyOf, fmtExpect,
  median, settleProxyFrom, rollingMedianBasis, PULLBACK_DEFAULTS, pullbackSetup, pullbackBroken,
  quantile, legStats, zigzagSwings, swingLegTiming, fmtSwingLeg,
  sma, maBundle, checkpointOf, oddsOf, buildTraderNote, traderNote, oppSignal, hedgeDecision,
  LATE_GAP_BANDS, LATE_GAP_FULL_SEC, LATE_GAP_START_SEC, LATE_GAP_LOCK, LATE_STAND_GAP,
  lateBandConf, strikeChartConf, lateWeight, heavyBarCrossingStrike, lateWindowCall, mayCallAgainstGap,
  PRACTICE_GAP_BANDS, PRACTICE_GAP_MIN, PRACTICE_LATE_SEC, PRACTICE_FULL_SEC, PRACTICE_MIN_EDGE_CENTS,
  practiceFeeCents, practiceGapBand, practiceGapHitRate, lateGapPracticeEntry,
  LAG_CATCH, lagCatchEntry, lagCatchExit, lagPushState, lagHtfTrend, PRACTICE_ENTRIES_ENABLED, practiceEntriesEnabled, setPracticeEntriesEnabled,
  CHART_DIV, chartDivEntry, chartDivPush, strikeReachable, vol1sFromBars,
  FLOW_FRESH_MS, pickFlowSource, sumFlow, flowPlainLabel, windowFlowSnapshot,
  applyTradeToBars, carryForwardTo, build1sFromTrades, priceVsMa, bybitMaPanel, pickCandles1m,
  AGGR_MARKETS, AGGR_SOCKET_MARKETS, marketSocketStatus, AGGR_BY_ID, AGG_FLOW_GROUPS, BIG_PRINT_BTC, BIG_PRINT_USD, BIG_PRINT_TIERS, BIG_IMBALANCE_USD, LIQ_MIN_USD, LIQ_TIERS, marketOf, tradeNotionalUsd, pickAggFlowNames, splitSpotPerp, sumFlowUsd, aggFlowSnapshot, sumBigPrints, sumLiqs, tapeTier, pushSignal, applyAggTradeToBars, applyAggTradeTo1s, applyAggTradeTo5s, markLiqOnBars, markLiqOn1s, markLiqOn5s, carryForwardAgg, carryForward1s, carryForward5s, cvdSlopeFromBars, venueLead, leadVenueMove,
  CHART_ONLY, tfMaRead, lineRideChop, momentum1s, recentBreak, chartPushPatterns, lineRideTpBid, higherTfAgainst, chartRideState, chartTurnSustained, chartOnlyEntry, chartOnlyExit, lineRideEntry, lineRideExit,
};

if (typeof globalThis !== "undefined") globalThis.ProChart = ProChart;

export {
  TF_LIST, FEE, BE50, color, runLength, swingTrendLine, aggregate, completedBars,
  linregSlope, emaSeries, lastEma, rsiAt, macdAt, bollinger, atrAt, vwapAt,
  sessionStart, phi, pSettleAbove, swingsOf, hhhl, nearSR, candlePatterns,
  emaStack, readTimeframe, readAllTimeframes, traderSummary, proChartRead, exitReasonKey, bumpExpect, expectancyOf, fmtExpect,
  median, settleProxyFrom, rollingMedianBasis, PULLBACK_DEFAULTS, pullbackSetup, pullbackBroken,
  quantile, legStats, zigzagSwings, swingLegTiming, fmtSwingLeg,
  sma, maBundle, checkpointOf, oddsOf, buildTraderNote, traderNote, oppSignal, hedgeDecision,
  LATE_GAP_BANDS, LATE_GAP_FULL_SEC, LATE_GAP_START_SEC, LATE_GAP_LOCK, LATE_STAND_GAP,
  lateBandConf, strikeChartConf, lateWeight, heavyBarCrossingStrike, lateWindowCall, mayCallAgainstGap,
  PRACTICE_GAP_BANDS, PRACTICE_GAP_MIN, PRACTICE_LATE_SEC, PRACTICE_FULL_SEC, PRACTICE_MIN_EDGE_CENTS,
  practiceFeeCents, practiceGapBand, practiceGapHitRate, lateGapPracticeEntry,
  LAG_CATCH, lagCatchEntry, lagCatchExit, lagPushState, lagHtfTrend, PRACTICE_ENTRIES_ENABLED, practiceEntriesEnabled, setPracticeEntriesEnabled,
  CHART_DIV, chartDivEntry, chartDivPush, strikeReachable, vol1sFromBars,
  FLOW_FRESH_MS, pickFlowSource, sumFlow, flowPlainLabel, windowFlowSnapshot,
  applyTradeToBars, carryForwardTo, build1sFromTrades, priceVsMa, bybitMaPanel, pickCandles1m,
  AGGR_MARKETS, AGGR_SOCKET_MARKETS, marketSocketStatus, AGGR_BY_ID, AGG_FLOW_GROUPS, BIG_PRINT_BTC, BIG_PRINT_USD, BIG_PRINT_TIERS, BIG_IMBALANCE_USD, LIQ_MIN_USD, LIQ_TIERS, marketOf, tradeNotionalUsd, pickAggFlowNames, splitSpotPerp, sumFlowUsd, aggFlowSnapshot, sumBigPrints, sumLiqs, tapeTier, pushSignal, applyAggTradeToBars, applyAggTradeTo1s, applyAggTradeTo5s, markLiqOnBars, markLiqOn1s, markLiqOn5s, carryForwardAgg, carryForward1s, carryForward5s, cvdSlopeFromBars, venueLead, leadVenueMove,
  CHART_ONLY, tfMaRead, lineRideChop, momentum1s, recentBreak, chartPushPatterns, lineRideTpBid, higherTfAgainst, chartRideState, chartTurnSustained, chartOnlyEntry, chartOnlyExit, lineRideEntry, lineRideExit,
};
export default ProChart;
