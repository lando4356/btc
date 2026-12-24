// The owner's TradingView scripts as /pro switches (Dec 24 2026: "will you had the 2 indicators on it that I gave you"). Same rules as the 4 CHARTS box
// (takeoff-combo.js; bot/test/pro-page.check.mjs holds the two equal). Closed candles only, so a mark never moves. Display only. NOT PROVEN.
// UT Bot Alerts: key value 1, ATR 10. FVG Order Blocks © BigBeluga, CC BY-NC-SA 4.0 (non-commercial); gap filter 0.05% here (the script's 0.5% almost
// never fires on short BTC candles). Order Block Intelligence © ReubenMiles, MPL 2.0: swing 5, lookback 20.
const tr = (bars, i) => { const b = bars[i], p = bars[i - 1]; return p ? Math.max(b.high - b.low, Math.abs(b.high - p.close), Math.abs(b.low - p.close)) : b.high - b.low; };
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;

export function utBot(bars, key = 1, n = 10) {
  const trail = Array(bars.length).fill(null), marks = [], trs = [];
  let atr = null, t = 0;
  for (let i = 0; i < bars.length; i++) {
    trs.push(tr(bars, i));
    if (i + 1 < n) continue;
    atr = atr == null ? mean(trs.slice(-n)) : (atr * (n - 1) + trs[i]) / n;
    const s = bars[i].close, ps = bars[i - 1].close, was = t, d = key * atr;
    t = s > was && ps > was ? Math.max(was, s - d) : s < was && ps < was ? Math.min(was, s + d) : s > was ? s - d : s + d;
    trail[i] = t;
    if (trail[i - 1] != null) {
      if (s > t && ps <= was) marks.push({ i, buy: true });
      else if (s < t && ps >= was) marks.push({ i, buy: false });
    }
  }
  return { trail, marks };
}

// boxes still standing at the last candle: { dir (1 up, -1 down), lo, hi, from: the candle index it was drawn from }
export function fvgBlocks(bars, pct = 0.05) {
  let z = [];
  const trs = [];
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    trs.push(tr(bars, i)); if (trs.length > 200) trs.shift();
    z = z.filter(q => (q.dir > 0 ? b.high >= q.lo : b.low <= q.hi));
    if (i < 2) continue;
    const x = bars[i - 2], y = bars[i - 1], atr = mean(trs);
    if (x.high < b.low && x.high < y.high && x.low < b.low && (100 * (b.low - x.high)) / b.low > pct) z.push({ lo: x.high - atr, hi: x.high, dir: 1, from: i - 2 });
    if (x.low > b.high && x.low > y.low && x.high > b.high && (100 * (x.low - b.high)) / x.low > pct) z.push({ lo: x.low, hi: x.low + atr, dir: -1, from: i - 2 });
    for (const d of [1, -1]) { const mine = z.filter(q => q.dir === d); if (mine.length > 5) z.splice(z.indexOf(mine[0]), 1); }
  }
  return z;
}

export function orderBlocks(bars, swing = 5, back = 20) {
  let z = [], sh = null, sl = null;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i], prev = bars[i - 1];
    z = z.filter(q => (q.dir > 0 ? b.close >= q.lo : b.close <= q.hi));
    if (i >= swing * 2) {
      const w = bars.slice(i - swing * 2, i + 1), p = w[swing], rest = w.filter((_, k) => k !== swing);
      if (rest.every(x => x.high < p.high)) sh = p.high;
      if (rest.every(x => x.low > p.low)) sl = p.low;
    }
    const block = dir => { for (let k = 1; k <= back && i - k >= 0; k++) { const x = bars[i - k]; if (dir > 0 ? x.close < x.open : x.close > x.open) { z.push({ lo: x.low, hi: x.high, dir, from: i - k }); return; } } };
    if (sh != null && b.close > sh && prev.close <= sh) { sh = null; block(1); }
    if (sl != null && b.close < sl && prev.close >= sl) { sl = null; block(-1); }
    for (const d of [1, -1]) { const mine = z.filter(q => q.dir === d); if (mine.length > 3) z.splice(z.indexOf(mine[0]), 1); }
  }
  return z;
}
