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

  return {
    call, dir, conf, score, reasons: reasons.slice(0, 8), invalidators,
    override, at7, left, leftMin, pAbove, alignment: summary.alignment, confSrc,
    summary: summary.text, favor: summary.favor, htfDir: summary.htfDir,
    tfs: rows, run1, run5, winLine, patterns: pats, price, strike, atr,
    simpleTrend,
  };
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


const ProChart = {
  TF_LIST, FEE, BE50, color, runLength, swingTrendLine, aggregate, completedBars,
  linregSlope, emaSeries, lastEma, rsiAt, macdAt, bollinger, atrAt, vwapAt,
  sessionStart, phi, pSettleAbove, swingsOf, hhhl, nearSR, candlePatterns,
  emaStack, readTimeframe, readAllTimeframes, traderSummary, proChartRead, exitReasonKey, bumpExpect, expectancyOf, fmtExpect,
};

if (typeof globalThis !== "undefined") globalThis.ProChart = ProChart;

export {
  TF_LIST, FEE, BE50, color, runLength, swingTrendLine, aggregate, completedBars,
  linregSlope, emaSeries, lastEma, rsiAt, macdAt, bollinger, atrAt, vwapAt,
  sessionStart, phi, pSettleAbove, swingsOf, hhhl, nearSR, candlePatterns,
  emaStack, readTimeframe, readAllTimeframes, traderSummary, proChartRead, exitReasonKey, bumpExpect, expectancyOf, fmtExpect,
};
export default ProChart;
