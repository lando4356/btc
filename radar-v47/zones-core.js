// ZONES chart logic, the phone version of one-desktop/zones_finplot.py (same levels and rules; bot/test/zones-page.check.mjs
// runs both on the same candles and compares). Candles are [t, open, high, low, close], oldest first.
export const P = 300, SWING = 3, EQ_TOL = 0.0004;
// [low, high, name, kind]  low == high -> one line
export const LEVELS = [
  [85000, 87000, 'Major swing resistance / supply', 'sell'],
  [80000, 81000, 'Major breakdown level', 'sell'],
  [72973.85, 72973.85, 'Major sell entry', 'sell'],
  [65291.27, 65291.27, 'Immediate resistance', 'sell'],
  [60000, 62000, 'Minor supply', 'sell'],
  [51186.05, 51186.05, 'Critical support', 'support'],
  [40379, 40379, 'Downside target 1', 'target'],
  [35606, 35606, 'Downside target 2', 'target'],
  [30544, 30544, 'Downside target 3', 'target'],
];
export const SELL_REGION = [50000, 65000];

export function structure(c) {
  const out = { trend: null, breaks: [], equals: [], zones: [], sells: [], buys: [], trendline: null };
  const highs = [], lows = [], zones = out.zones; // swings [index, price]; zones [from, low, high, brokenAt|null]
  let liveHi = null, liveLo = null;
  for (let i = 0; i < c.length; i++) {
    const [, o, h, l, cl] = c[i], j = i - SWING;
    if (j >= SWING) {
      const win = c.slice(j - SWING, i + 1), hi = highs[highs.length - 1], lo = lows[lows.length - 1];
      if (c[j][2] === Math.max(...win.map(x => x[2])) && !(hi && hi[0] >= j - SWING && hi[1] === c[j][2])) {
        if (hi && Math.abs(c[j][2] - hi[1]) <= EQ_TOL * c[j][2]) out.equals.push([hi[0], j, c[j][2], 'EQH']);
        liveHi = [j, c[j][2]]; highs.push(liveHi);
      }
      if (c[j][3] === Math.min(...win.map(x => x[3])) && !(lo && lo[0] >= j - SWING && lo[1] === c[j][3])) {
        if (lo && Math.abs(c[j][3] - lo[1]) <= EQ_TOL * c[j][3]) out.equals.push([lo[0], j, c[j][3], 'EQL']);
        liveLo = [j, c[j][3]]; lows.push(liveLo);
      }
    }
    for (const z of zones) if (z[3] === null && cl > z[2]) z[3] = i;
    if (liveHi && cl > liveHi[1]) {
      const kind = out.trend === 'bear' ? 'CHoCH' : 'BOS';
      out.breaks.push([liveHi[0], i, liveHi[1], kind, 'up']);
      if (kind === 'CHoCH') out.buys.push([i, l]);
      out.trend = 'bull'; liveHi = null;
    } else if (liveLo && cl < liveLo[1]) {
      out.breaks.push([liveLo[0], i, liveLo[1], out.trend === 'bull' ? 'CHoCH' : 'BOS', 'down']);
      for (let k = i - 1; k > Math.max(liveLo[0] - 1, -1); k--) {
        if (c[k][4] > c[k][1]) {
          if (cl < c[k][3] && !zones.some(z => z[0] === k)) zones.push([k, c[k][3], c[k][2], null]);
          break;
        }
      }
      out.trend = 'bear'; liveLo = null;
    } else if (out.trend === 'bear' && cl < o) {
      if (zones.some(z => z[3] === null && z[0] < i - 1 && h >= z[1] && cl < z[1])) out.sells.push([i, h]);
    }
  }
  if (highs.length >= 2) {
    const b = highs[highs.length - 1];
    for (let n = highs.length - 2; n >= 0; n--) if (highs[n][1] > b[1]) { out.trendline = [highs[n], b]; break; }
  }
  return out;
}

export function nearest(price) {
  const above = LEVELS.filter(v => v[0] > price).sort((a, b) => a[0] - b[0])[0];
  const below = LEVELS.filter(v => v[1] < price).sort((a, b) => b[1] - a[1])[0];
  return [above ? [above[0], above[2]] : null, below ? [below[1], below[2]] : null];
}

// the site's /k answer -> the round open right now, or null (an old or next round's strike is never shown)
export function kalshiRound(k, now) {
  const start = Date.parse(k?.open_time) / 1000, end = Date.parse(k?.close_time) / 1000, strike = Number(k?.floor_strike);
  if (!(start <= now && now < end) || !(strike > 0)) return null;
  const cents = n => { const v = Math.round(Number(k[n + '_dollars']) * 1000) / 10; return v > 0 && v < 100 ? v : null; };
  return { start, end, strike, yes_bid: cents('yes_bid'), yes_ask: cents('yes_ask'), no_bid: cents('no_bid'), no_ask: cents('no_ask') };
}

export function bucket(bars, t, v) {
  const b = Math.floor(t / P) * P, x = bars.get(b);
  if (x) { x[1] = Math.max(x[1], v); x[2] = Math.min(x[2], v); x[3] = v; }
  else bars.set(b, [v, v, v, v]);
}

// DEMAND / SUPPLY zones, BUY / SELL through them, TP / SL: the owner's Takeoff chart rules (radar-v47/takeoff.html
// zonesTake / levels / zoneCalls, his Sweaty Hands settings), here on CLOSED 5-minute candles. ATR 14, swings 2 / 2; demand =
// the last red candle (within 4) before a big green candle (body 60%+, range 1.2+ ATR) that closes over the last swing high
// (supply = the mirror), gone once a candle closes through it. BUY = a close over a supply zone's top (coming from under it),
// SELL = under a demand zone's bottom, once per zone. Stop 0.2 ATR past the last swing, kept 0.3-3 ATR away; target 1.5x the
// stop; TP and SL both in one candle = SL.
export function zoneCalls(c) {
  const n = c.length, A = [], SH = [], SL = [], zones = [], calls = [];
  let s = 0, lastSH = NaN, lastSL = NaN;
  for (let i = 0; i < n; i++) {
    const [t, o, h, l, cl] = c[i];
    const tr = i ? Math.max(h - l, Math.abs(h - c[i - 1][4]), Math.abs(l - c[i - 1][4])) : h - l;
    if (i < 14) { s += tr; A[i] = NaN; if (i === 13) { s /= 14; A[i] = s; } } else { s = (s * 13 + tr) / 14; A[i] = s; }
    const p = i - 2;
    if (p - 2 >= 0) {
      let isH = true, isL = true;
      for (let k = p - 2; k <= i; k++) {
        if (k === p) continue;
        if (k < p ? !(c[k][2] < c[p][2]) : !(c[k][2] <= c[p][2])) isH = false;
        if (k < p ? !(c[k][3] > c[p][3]) : !(c[k][3] >= c[p][3])) isL = false;
      }
      if (isH) lastSH = c[p][2];
      if (isL) lastSL = c[p][3];
    }
    SH[i] = lastSH; SL[i] = lastSL;
    for (const z of zones) if (z.end === null && (z.dir > 0 ? cl < z.bot : cl > z.top)) z.end = t;
    if (i > 0 && A[i] > 0) {
      const rng = h - l, big = rng > 0 && Math.abs(cl - o) / rng >= 0.6 && rng >= 1.2 * A[i];
      const up = big && cl > o && cl > SH[i] && c[i - 1][4] <= SH[i], dn = big && cl < o && cl < SL[i] && c[i - 1][4] >= SL[i];
      if (up || dn) {
        const d = up ? 1 : -1;
        let k0 = i - 1;
        for (let k = i - 1; k >= Math.max(0, i - 4); k--) if (d > 0 ? c[k][4] < c[k][1] : c[k][4] > c[k][1]) { k0 = k; break; }
        const [qt, qo, qh, ql, qc] = c[k0];
        zones.push(d > 0 ? { dir: 1, from: k0, t: qt, top: Math.max(qo, qc), bot: ql, born: i + 1, end: null }
          : { dir: -1, from: k0, t: qt, top: qh, bot: Math.min(qo, qc), born: i + 1, end: null });
      }
    }
  }
  const called = new Set();
  for (let i = 1; i < n; i++) {
    const [t, , h, l, cl] = c[i], prev = c[i - 1][4];
    for (const call of calls) if (call.res === 'open') {
      const d = call.d, hs = d > 0 ? l <= call.sl : h >= call.sl, ht = d > 0 ? h >= call.tp : l <= call.tp;
      if (hs || ht) { call.res = hs ? 'sl' : 'tp'; call.done = i; }
    }
    for (const z of zones) {
      if (called.has(z) || i < z.born || (z.end !== null && t > z.end)) continue;
      if (z.dir < 0 ? prev <= z.top && cl > z.top : prev >= z.bot && cl < z.bot) {
        called.add(z);
        if (!(A[i] > 0)) continue;
        const d = -z.dir, a = A[i], sw = d > 0 ? SL[i] : SH[i];
        const base = !isNaN(sw) && (sw - cl) * d < 0 ? sw : d > 0 ? Math.min(l, cl) : Math.max(h, cl);
        const risk = Math.min(Math.max((cl - (base - d * 0.2 * a)) * d, 0.3 * a), 3 * a);
        calls.push({ i, d, entry: cl, sl: cl - d * risk, tp: cl + d * 1.5 * risk, res: 'open', done: null });
      }
    }
  }
  return { zones, calls };
}

// RCI Ribbon (tradingview.com/support/solutions/43000765571): for each of the last n closes, rank by price (ties share the
// average rank) and correlate the ranks with the bar order, x100. +100 = only rose, -100 = only fell. null until n bars exist.
export const RCI = [[10, '#2962ff'], [30, '#ff5252'], [50, '#00c853']]; // short, middle, long
export function rci(closes, n) {
  return closes.map((_, i) => {
    if (i < n - 1) return null;
    const win = closes.slice(i - n + 1, i + 1), sorted = [...win].sort((a, b) => a - b), mid = (n - 1) / 2;
    let xy = 0, xx = 0, yy = 0;
    for (let k = 0; k < n; k++) {
      const x = k - mid, y = (sorted.indexOf(win[k]) + sorted.lastIndexOf(win[k])) / 2 - mid;
      xy += x * y; xx += x * x; yy += y * y;
    }
    return yy ? 100 * xy / Math.sqrt(xx * yy) : 0;
  });
}
