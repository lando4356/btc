// PRO chart math (/pro), no drawing and no network, so bot/test/pro-page.check.mjs can run it in Node.
// Bars are {time (s), open, high, low, close, volume}, oldest first.
export function heikin(bars) {
  let po = null, pc = null;
  return bars.map(b => {
    const close = (b.open + b.high + b.low + b.close) / 4, open = po === null ? (b.open + b.close) / 2 : (po + pc) / 2;
    po = open; pc = close;
    return { time: b.time, open, close, high: Math.max(b.high, open, close), low: Math.min(b.low, open, close), volume: b.volume };
  });
}
export function sma(v, n) {
  let s = 0;
  return v.map((x, i) => { s += x; if (i >= n) s -= v[i - n]; return i >= n - 1 ? s / n : null; });
}
export function ema(v, n) { // seeded with the first n values' mean, as TradingView does
  let e = null, s = 0;
  const k = 2 / (n + 1);
  return v.map((x, i) => {
    if (i < n - 1) { s += x; return null; }
    e = e === null ? (s + x) / n : x * k + e * (1 - k);
    return e;
  });
}
export function bollinger(v, n = 20, m = 2) {
  const mid = sma(v, n);
  return v.map((_, i) => {
    if (mid[i] === null) return null;
    let d = 0;
    for (let k = i - n + 1; k <= i; k++) d += (v[k] - mid[i]) ** 2;
    const sd = Math.sqrt(d / n);
    return [mid[i] + m * sd, mid[i], mid[i] - m * sd];
  });
}
export function vwap(bars) { // restarts at 00:00 UTC
  let day = null, pv = 0, vol = 0;
  return bars.map(b => {
    const d = Math.floor(b.time / 86400);
    if (d !== day) { day = d; pv = 0; vol = 0; }
    pv += (b.high + b.low + b.close) / 3 * b.volume; vol += b.volume;
    return vol ? pv / vol : null;
  });
}
export function rsi(v, n = 14) {
  let up = 0, dn = 0;
  return v.map((x, i) => {
    if (!i) return null;
    const d = x - v[i - 1], u = Math.max(d, 0), w = Math.max(-d, 0);
    if (i <= n) { up += u / n; dn += w / n; if (i < n) return null; }
    else { up = (up * (n - 1) + u) / n; dn = (dn * (n - 1) + w) / n; }
    return dn ? 100 - 100 / (1 + up / dn) : up ? 100 : 50;
  });
}
export function macd(v, f = 12, s = 26, sig = 9) {
  const a = ema(v, f), b = ema(v, s), line = v.map((_, i) => a[i] === null || b[i] === null ? null : a[i] - b[i]);
  const from = line.findIndex(x => x !== null), signal = v.map(() => null);
  if (from >= 0) ema(line.slice(from), sig).forEach((x, i) => { signal[from + i] = x; });
  return { line, signal, hist: line.map((x, i) => x === null || signal[i] === null ? null : x - signal[i]) };
}

// What the Pine runtime returns -> what the chart draws. Times come back in ms; the chart wants seconds.
export function pineOutput(r) {
  const out = { overlay: !!r.indicator?.overlay, title: String(r.indicator?.title || 'Script'), lines: [], markers: [], hlines: [],
    bg: [], barColors: [], candles: [], fills: [], boxes: [], segments: [], labels: [], tables: [], trades: [] };
  const byKey = {};
  for (const [key, p] of Object.entries(r.plots || {})) {
    const style = String(p.options?.style || ''), data = p.data || [];
    const over = p.options?.overlay ?? out.overlay, color = p.options?.color;
    if (/^__(boxes|lines|labels)__$/.test(key)) {
      const all = (data[0]?.value || []).filter(x => !x._deleted);
      out[key === '__boxes__' ? 'boxes' : key === '__lines__' ? 'segments' : 'labels'].push(...all);
    } else if (key === '__tables__') {
      out.tables.push(...(data[0]?.value || []).filter(x => !x._deleted));
    } else if (/^__/.test(key)) {
      continue;
    } else if (style === 'fill') {
      out.fills.push({ a: p.options.plot1, b: p.options.plot2, color: color || 'rgba(41,98,255,.2)' });
    } else if (style === 'background') {
      for (const d of data) if (d.options?.color) out.bg.push({ time: d.time / 1000, color: d.options.color });
    } else if (style === 'barcolor') {
      for (const d of data) if (d.options?.color) out.barColors.push({ time: d.time / 1000, color: d.options.color });
    } else if (style === 'candle' || style === 'bar') {
      out.candles.push({ title: key, overlay: over, data: data.filter(d => Array.isArray(d.value) && d.value.every(Number.isFinite))
        .map(d => ({ time: d.time / 1000, open: d.value[0], high: d.value[1], low: d.value[2], close: d.value[3], ...(d.options?.color ? { color: d.options.color, borderColor: d.options.color, wickColor: d.options.color } : {}) })) });
    } else if (style === 'shape' || style === 'char' || style === 'arrow') {
      for (const d of data) {
        if (!d.value) continue;
        const o = { ...p.options, ...d.options }, down = /below/i.test(o.location || '') === false;
        const shape = String(o.shape || ''), text = o.text || (style === 'char' ? o.char : '') || '';
        out.markers.push({ time: d.time / 1000, position: down ? 'aboveBar' : 'belowBar', color: o.color || '#2962ff', text,
          shape: /arrow_?up|triangle_?up/.test(shape) ? 'arrowUp' : /arrow_?down|triangle_?down/.test(shape) ? 'arrowDown' : /square|diamond/.test(shape) ? 'square' : 'circle' });
      }
    } else if (style === 'hline') {
      const d = data.find(x => Number.isFinite(x.value));
      if (d) out.hlines.push({ price: d.value, color: color || '#787b86', title: key, overlay: over });
    } else {
      const points = data.map(d => Number.isFinite(d.value) ? { time: d.time / 1000, value: d.value, ...(d.options?.color ? { color: d.options.color } : {}) } : { time: d.time / 1000 });
      if (!points.some(x => 'value' in x)) continue;
      const line = { key, title: key.startsWith('#') ? '' : key, overlay: over, color: color || '#2962ff', width: Number(p.options?.linewidth) || 1,
        kind: /histogram|columns/.test(style) ? 'histogram' : /area/.test(style) ? 'area' : /circles|cross/.test(style) ? 'dots' : /stepline/.test(style) ? 'step' : 'line', points };
      out.lines.push(line); byKey[key] = line;
    }
  }
  out.fills = out.fills.filter(f => byKey[f.a] && byKey[f.b]).map(f => ({ color: f.color, overlay: byKey[f.a].overlay, a: byKey[f.a].points, b: byKey[f.b].points }));
  out.markers.sort((a, b) => a.time - b.time);
  const s = r.strategy;
  if (s) out.trades = [...(s.closedtrades || []), ...(s.opentrades || [])].map(t => ({
    long: t.size > 0, entry: t.entry_price, entryTime: t.entry_time / 1000,
    exit: t.status === 'open' ? null : t.exit_price, exitTime: t.status === 'open' ? null : t.exit_time / 1000, profit: t.status === 'open' ? null : t.profit }));
  return out;
}

// ---- aggr.trade flow ----
// One record per second: o h l c = the global spot price (null until a spot trade), buy / sell = $ traded, liqLong /
// liqShort = $ liquidated. flow() rolls them into the chart's buckets; full = the page watched that whole bucket (no hole
// longer than 30 s), so its price can stand in for the exchange candle.
export function addSecond(secs, sec) {
  let x = secs.get(sec);
  if (!x) secs.set(sec, x = { o: null, h: null, l: null, c: null, buy: 0, sell: 0, liqLong: 0, liqShort: 0 });
  return x;
}
export function flow(secs, span, now) {
  const out = new Map();
  let prev = null;
  for (const sec of [...secs.keys()].sort((a, b) => a - b)) {
    const x = secs.get(sec), t = Math.floor(sec / span) * span;
    let b = out.get(t);
    if (!b) out.set(t, b = { time: t, open: null, high: null, low: null, close: null, buy: 0, sell: 0, liqLong: 0, liqShort: 0, full: prev !== null && prev < t && sec - prev <= 30, last: sec });
    else if (sec - b.last > 30) b.full = false;
    b.last = prev = sec;
    b.buy += x.buy; b.sell += x.sell; b.liqLong += x.liqLong; b.liqShort += x.liqShort;
    if (x.c !== null) {
      if (b.open === null) { b.open = x.o; b.high = x.h; b.low = x.l; }
      b.high = Math.max(b.high, x.h); b.low = Math.min(b.low, x.l); b.close = x.c;
    }
  }
  for (const b of out.values()) if (Math.min(b.time + span, now) - b.last > 30) b.full = false;
  return out;
}
// global price: the mean of the venues that traded in the last 10 s, ones 0.3% away from the middle left out
export function globalPrice(last, now) {
  const xs = [];
  for (const v of Object.values(last)) if (now - v.at < 10000) xs.push(v.p);
  if (!xs.length) return null;
  xs.sort((a, b) => a - b);
  const med = xs[xs.length >> 1], ok = xs.filter(x => Math.abs(x / med - 1) < 0.003);
  return ok.reduce((a, b) => a + b, 0) / ok.length;
}
