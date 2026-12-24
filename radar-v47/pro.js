// /pro: TradingView-style BTC chart: aggr.trade's 33 exchange feeds over Coinbase candle history, Kalshi 15m strike and prices, drawing tools, indicators and a Pine
// Script box. Display only, no bets.
import { createChart, createSeriesMarkers, CandlestickSeries, LineSeries, AreaSeries, HistogramSeries, CrosshairMode, LineStyle } from 'lightweight-charts';
import { DrawingManager } from '/vendor/drawing-tools.js';
import { heikin, ema, bollinger, vwap, rsi, macd, pineOutput, addSecond, flow, globalPrice } from '/pro-core.js';
import { startAggr, VENUES } from '/aggr-feed.js';
import { LEVELS, zoneCalls, kalshiRound, RCI, rci } from '/zones-core.js';
import { utBot, fvgBlocks, orderBlocks } from '/pro-mine.js';

const $ = id => document.getElementById(id);
const CB = 'https://api.exchange.coinbase.com/products/BTC-USD';
const TFS = [['1s', 1], ['5s', 5], ['1m', 60], ['5m', 300], ['15m', 900], ['1h', 3600], ['6h', 21600], ['1D', 86400]];
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };
const get = async url => { const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const money = v => v === null || v === undefined ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const IND = [['aggvol', 'aggr: buy / sell volume', true], ['cvd', 'aggr: CVD (buys minus sells)', true], ['liq', 'aggr: liquidations', true], ['whales', 'aggr: whale orders', true], ['vol', 'Coinbase volume', false], ['kalshi', 'Kalshi strike', true], ['zones', 'Supply / demand zones + TP / SL', true], ['utbot', 'My UT Bot Alerts', true], ['fvg', 'My FVG Order Blocks', true], ['obi', 'My Order Block Intelligence', false], ['levels', 'Daily sell / target levels', false],
  ['ema9', 'EMA 9', true], ['ema21', 'EMA 21', true], ['ema50', 'EMA 50', false], ['ema200', 'EMA 200', false], ['vwap', 'VWAP', false], ['bb', 'Bollinger Bands', false],
  ['rsi', 'RSI 14', false], ['macd', 'MACD', false], ['rci', 'RCI Ribbon', false]];
const on = Object.assign(Object.fromEntries(IND.map(([k, , d]) => [k, d])), load('pro-ind', {}));
let tf = load('pro-tf', 300), type = load('pro-type', 'candles');
let bars = [], kalshi = null, kalshiAt = 0, err = '';
let pine = null, pineCode = null, built = '';

// ---- chart ----
const pad = n => String(n).padStart(2, '0');
const clock = (t, day) => { const d = new Date(t * 1000); return (day ? `${d.getMonth() + 1}/${d.getDate()} ` : '') + `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const chart = createChart($('chart'), {
  autoSize: true,
  layout: { background: { color: '#000000' }, textColor: '#9598a1', panes: { separatorColor: '#23262f' }, attributionLogo: true },
  grid: { vertLines: { color: '#14161d' }, horzLines: { color: '#14161d' } },
  crosshair: { mode: CrosshairMode.Normal },
  rightPriceScale: { borderColor: '#23262f' },
  timeScale: { borderColor: '#23262f', timeVisible: true, rightOffset: 12, tickMarkFormatter: (t, kind) => kind < 3 ? new Date(t * 1000).toLocaleDateString([], { month: 'short', day: 'numeric' }) : clock(t) },
  localization: { timeFormatter: t => clock(t, true) },
});

let main = null, markers = null, drawings = null, extras = [], priceLines = [], legendLines = [];
const overlay = { zones: [], blocks: [], pine: null };

// Everything that is not a series (zones, script boxes / lines / labels / fills, script trades) is painted by this.
const painter = {
  attached({ requestUpdate }) { this.redraw = requestUpdate; },
  updateAllViews() {},
  paneViews() { return [{ zOrder: () => 'bottom', renderer: () => ({ draw: () => {}, drawBackground: target => paint(target) }) }]; },
};
const X = t => chart.timeScale().timeToCoordinate(t);
const XI = i => chart.timeScale().logicalToCoordinate(i);
function paint(target) {
  target.useMediaCoordinateSpace(({ context: g, mediaSize }) => {
    const Y = p => main.priceToCoordinate(p), W = mediaSize.width;
    const box = (x0, y0, x1, y1, fill, stroke, dash = []) => {
      if ([x0, y0, x1, y1].some(v => v === null)) return;
      if (fill) { g.fillStyle = fill; g.fillRect(x0, Math.min(y0, y1), x1 - x0, Math.abs(y1 - y0)); }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.setLineDash(dash); g.strokeRect(x0, Math.min(y0, y1), x1 - x0, Math.abs(y1 - y0)); g.setLineDash([]); }
    };
    const text = (t, x, y, color, align = 'left') => { if (x === null || y === null) return; g.font = '600 11px -apple-system,system-ui,sans-serif'; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); };
    const seg = (x0, y0, x1, y1, color, width = 1, dash = []) => { if ([x0, y0, x1, y1].some(v => v === null)) return; g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]); };
    const taken = [];
    if (overlay.call) {
      const c = overlay.call, x0 = XI(c.i), x1 = c.res === 'open' ? W : XI(c.done);
      box(x0, Y(c.entry), x1, Y(c.tp), 'rgba(31,209,160,.18)', '#1fd1a0'); box(x0, Y(c.entry), x1, Y(c.sl), 'rgba(255,77,94,.18)', '#ff4d5e');
      for (const [t, v, color] of [['TP ', c.tp, '#1fd1a0'], ['SL ', c.sl, '#ff4d5e']]) { const y = Y(v); if (y !== null) { text(t + money(v), W - 4, y, color, 'right'); taken.push(y); } } // at the right edge, off the candles
    }
    const named = [...taken];
    for (const z of overlay.blocks) { // his order-block scripts: faint, behind the candles, named at the right edge so no words sit on the chart
      const x0 = X(z.t) ?? XI(z.from), c = z.kind === 'FVG' ? (z.dir > 0 ? '41,182,246' : '255,152,0') : (z.dir > 0 ? '126,87,194' : '253,216,53');
      box(x0, Y(z.hi), W, Y(z.lo), `rgba(${c},.07)`, `rgba(${c},.35)`);
      const y = Y((z.lo + z.hi) / 2);
      if (y !== null && !named.some(v => Math.abs(v - y) < 13)) { named.push(y); text(z.kind, W - 4, y, `rgb(${c})`, 'right'); }
    }
    for (const z of overlay.zones) {
      const x0 = X(z.t) ?? XI(z.from), c = z.dir > 0 ? '31,209,160' : '255,77,94';
      box(x0, Y(z.top), W, Y(z.bot), `rgba(${c},.16)`, `rgba(${c},.7)`, [4, 3]);
      const y = Y((z.top + z.bot) / 2);
      if (y !== null && !named.some(v => Math.abs(v - y) < 13)) { named.push(y); text(z.dir > 0 ? 'DEMAND' : 'SUPPLY', W - 4, y, `rgb(${c})`, 'right'); }
    }
    const p = overlay.pine;
    if (!p) return;
    const bx = b => (v, xloc) => xloc === 'bt' ? X(v / 1000) : XI(v);
    for (const f of p.fills.filter(f => f.overlay)) {
      g.fillStyle = f.color;
      for (let i = 1; i < f.a.length; i++) {
        const a0 = f.a[i - 1], a1 = f.a[i], b0 = f.b[i - 1], b1 = f.b[i];
        if (![a0, a1, b0, b1].every(v => v && 'value' in v)) continue;
        const pts = [[X(a0.time), Y(a0.value)], [X(a1.time), Y(a1.value)], [X(b1.time), Y(b1.value)], [X(b0.time), Y(b0.value)]];
        if (pts.some(([x, y]) => x === null || y === null)) continue;
        g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
      }
    }
    if (!p.overlay) return;
    const px = bx();
    for (const b of p.boxes) {
      const x0 = px(b.left, b.xloc), x1 = /right|both/.test(b.extend) ? W : px(b.right, b.xloc);
      box(x0, Y(b.top), x1, Y(b.bottom), b.bgcolor || null, b.border_color || null);
      if (b.text && x0 !== null && x1 !== null) text(b.text, (x0 + x1) / 2, (Y(b.top) + Y(b.bottom)) / 2, b.text_color || '#d1d4dc', 'center');
    }
    for (const l of p.segments) {
      let x0 = px(l.x1, l.xloc), y0 = Y(l.y1), x1 = px(l.x2, l.xloc), y1 = Y(l.y2);
      if ([x0, y0, x1, y1].some(v => v === null)) continue;
      if (/right|both/.test(l.extend) && x1 !== x0) { const m = (y1 - y0) / (x1 - x0); y1 += m * (W - x1); x1 = W; }
      if (/left|both/.test(l.extend) && x1 !== x0) { const m = (y1 - y0) / (x1 - x0); y0 -= m * x0; x0 = 0; }
      seg(x0, y0, x1, y1, l.color || '#2962ff', l.width || 1, /dash/.test(l.style) ? [6, 4] : /dot/.test(l.style) ? [2, 3] : []);
    }
    for (const l of p.labels) {
      const x = px(l.x, l.xloc), y = Y(l.y);
      if (x === null || y === null || !l.text) continue;
      const rows = String(l.text).split('\n'), dy = /label_down/.test(l.style) ? -14 - (rows.length - 1) * 13 : /label_up/.test(l.style) ? 14 : 0;
      g.font = '600 11px -apple-system,system-ui,sans-serif';
      const w = Math.max(...rows.map(r => g.measureText(r).width)) + 8;
      if (l.color) { g.fillStyle = l.color; g.fillRect(x - w / 2, y + dy - 8, w, rows.length * 13 + 3); }
      rows.forEach((r, i) => text(r, x, y + dy + i * 13, l.textcolor || '#d1d4dc', 'center'));
    }
    for (const t of p.trades.slice(-60)) {
      if (t.exit === null) continue;
      seg(X(t.entryTime), Y(t.entry), X(t.exitTime), Y(t.exit), t.profit >= 0 ? '#26a69a' : '#ef5350', 1.5, [5, 3]);
    }
  });
}

const data = (values, src = bars) => values.map((v, i) => v === null || v === undefined ? { time: src[i].time } : { time: src[i].time, value: v });
const quiet = { priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false };
const usd = v => { const a = Math.abs(v), sign = v < 0 ? '-' : ''; return sign + (a >= 1e6 ? '$' + (a / 1e6).toFixed(2) + 'M' : a >= 1e3 ? '$' + Math.round(a / 1e3) + 'k' : '$' + Math.round(a)); };

function shown() { return type === 'heikin' ? heikin(bars) : bars; }

// ---- series ----
// build() makes the series (only when the set of them changes: timeframe, chart type, indicators, script); refresh() feeds
// them new data. Ticks and reloads never rebuild, so a half-placed drawing survives them.
let feeds = [], lives = [], cvdBefore = 0, flows = new Map(); // flows: the aggr.trade buckets for the chart's timeframe
const closes = () => bars.map(b => b.close);
const shape = () => !pine ? '' : JSON.stringify([pine.title, pine.overlay, pine.lines.map(l => [l.title, l.kind, l.color, l.overlay]), pine.candles.length,
  pine.hlines.map(h => [h.price, h.overlay]), !!pine.bg.length]);

function build() {
  const saved = drawings?.exportJSON();
  drawings?.destroy(); drawings = null;
  for (const s of extras) chart.removeSeries(s);
  if (main) chart.removeSeries(main);
  extras = []; feeds = []; lives = []; legendLines = []; overlay.zones = []; overlay.blocks = []; overlay.call = null; overlay.pine = pine; main = null; built = shape();
  if (!bars.length) { $('legend').innerHTML = ''; return; }
  const add = (kind, opts, paneIndex = 0, feed, live) => { const s = chart.addSeries(kind, opts, paneIndex); extras.push(s); if (feed) feeds.push([s, feed]); if (live) lives.push([s, live]); return s; };
  const label = (name, color, s, pane, fmt = money) => legendLines.push([name, color, s, pane, fmt]);

  if (on.vol) {
    const vol = b => ({ time: b.time, value: b.volume, color: b.close >= b.open ? 'rgba(38,166,154,.45)' : 'rgba(239,83,80,.45)' });
    const v = add(HistogramSeries, { ...quiet, priceScaleId: 'vol', priceFormat: { type: 'volume' } }, 0, () => bars.map(vol), () => vol(bars[bars.length - 1]));
    v.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
  }
  if (pine?.bg.length) {
    const s = add(HistogramSeries, { ...quiet, priceScaleId: 'bg', base: 0 }, 0, () => (pine?.bg || []).map(d => ({ time: d.time, value: 1, color: d.color })));
    s.priceScale().applyOptions({ scaleMargins: { top: 0, bottom: 0 } });
  }

  const line = type === 'line' || type === 'area';
  main = chart.addSeries(type === 'line' ? LineSeries : type === 'area' ? AreaSeries : CandlestickSeries,
    line ? { color: '#2962ff', lineColor: '#2962ff', topColor: 'rgba(41,98,255,.4)', bottomColor: 'rgba(41,98,255,0)', lineWidth: 2 }
      : { upColor: type === 'hollow' ? '#000000' : '#26a69a', downColor: '#ef5350', borderVisible: true, borderUpColor: '#26a69a', borderDownColor: '#ef5350', wickUpColor: '#26a69a', wickDownColor: '#ef5350' });
  main.attachPrimitive(painter);

  const plot = (values, color, title, paneIndex = 0, opts = {}) => {
    const s = add(LineSeries, { ...quiet, color, lineWidth: 1, ...opts }, paneIndex, () => data(values()));
    if (title) label(title, color, s, paneIndex); return s;
  };
  for (const [k, n, color] of [['ema9', 9, '#ffb300'], ['ema21', 21, '#2962ff'], ['ema50', 50, '#ab47bc'], ['ema200', 200, '#e0e0e0']])
    if (on[k]) plot(() => ema(closes(), n), color, 'EMA ' + n);
  if (on.utbot) plot(() => utBot(bars.slice(0, -1)).trail, 'rgba(141,153,174,.55)', 'UT Bot stop'); // closed candles only
  if (on.vwap) plot(() => vwap(bars), '#ff7043', 'VWAP', 0, { lineWidth: 2 });
  if (on.bb) [0, 1, 2].forEach(i => plot(() => bollinger(closes()).map(x => x && x[i]), i === 1 ? '#ff9800' : '#5b8def', i === 1 ? 'BB 20' : ''));

  let paneNo = 1;
  // aggr.trade panes: only from when the page opened (the exchanges' feeds have no history)
  const flowPoint = (fn, b) => { const f = flows.get(b.time); return f ? { time: b.time, ...fn(f) } : { time: b.time }; };
  const flowAdd = (name, color, p, fn, fmt) => label(name, color, add(HistogramSeries, { ...quiet, ...bigNumbers }, p, () => bars.map(b => flowPoint(fn, b)), () => flowPoint(fn, bars[bars.length - 1])), p, fmt);
  const bigNumbers = { priceFormat: { type: 'custom', formatter: usd, minMove: 1 } };
  if (on.aggvol) {
    const p = paneNo++;
    flowAdd('BUY', '#26a69a', p, f => ({ value: f.buy, color: '#26a69a' }), usd);
    flowAdd('SELL', '#ef5350', p, f => ({ value: -f.sell, color: '#ef5350' }), v => usd(-v));
  }
  if (on.cvd) {
    const p = paneNo++;
    const point = (b, value) => flows.has(b.time) ? { time: b.time, value } : { time: b.time };
    label('CVD', '#29b6f6', add(LineSeries, { ...quiet, ...bigNumbers, color: '#29b6f6', lineWidth: 2 }, p, () => {
      let sum = 0;
      cvdBefore = 0;
      return bars.map((b, i) => { const f = flows.get(b.time); if (i === bars.length - 1) cvdBefore = sum; if (f) sum += f.buy - f.sell; return point(b, sum); });
    }, () => { const b = bars[bars.length - 1], f = flows.get(b.time); return point(b, cvdBefore + (f ? f.buy - f.sell : 0)); }), p, usd);
  }
  if (on.liq) {
    const p = paneNo++;
    flowAdd('Shorts liquidated', '#00e676', p, f => ({ value: f.liqShort, color: '#00e676' }), usd);
    flowAdd('Longs liquidated', '#ff1744', p, f => ({ value: -f.liqLong, color: '#ff1744' }), v => usd(-v));
  }
  if (on.rsi) {
    const s = plot(() => rsi(closes()), '#7e57c2', 'RSI 14', paneNo++);
    for (const v of [70, 30]) s.createPriceLine({ price: v, color: '#555', lineStyle: LineStyle.Dashed, axisLabelVisible: false });
  }
  if (on.macd) {
    const p = paneNo++;
    add(HistogramSeries, quiet, p, () => data(macd(closes()).hist).map(d => 'value' in d ? { ...d, color: d.value >= 0 ? 'rgba(38,166,154,.7)' : 'rgba(239,83,80,.7)' } : d));
    plot(() => macd(closes()).line, '#2962ff', 'MACD', p); plot(() => macd(closes()).signal, '#ff6d00', 'Signal', p);
  }
  if (on.rci) {
    const p = paneNo++;
    let first = null;
    for (const [n, color] of RCI) { const s = plot(() => rci(closes(), n), color, 'RCI ' + n, p); first ??= s; }
    for (const v of [80, 0, -80]) first.createPriceLine({ price: v, color: v ? '#555' : '#333', lineStyle: LineStyle.Dashed, axisLabelVisible: false });
  }
  if (on.levels) for (const [a, b, name, kind] of LEVELS)
    main.createPriceLine({ price: b, color: kind === 'sell' ? '#ff5252' : kind === 'support' ? '#4dabff' : '#00e6a8', lineStyle: LineStyle.Dashed, lineWidth: 1, title: a === b ? name : name + ' top', axisLabelVisible: false });
  if (pine) buildPine(add, label, () => paneNo++);
  markers = createSeriesMarkers(main, []);
  chart.panes().forEach((p, i) => p.setStretchFactor(i ? 1 : 3));

  drawings = new DrawingManager(chart, main, { magnet: magnet ? 'weak' : 'off', touchHitTolerance: 18, dragToPlace: true, bars: () => bars });
  const stored = saved ?? load('pro-draw', null);
  refresh();
  if (stored) try { drawings.importJSON(stored); } catch (e) { console.warn('drawings', e); }
  drawings.on('change', () => keep('pro-draw', drawings.exportJSON()));
  drawings.on('tool', k => paintTools(k));
  drawings.on('textEdit', e => {
    const d = e && (drawings.get(e.id) || e.drawing); if (!d) return;
    const t = prompt('Text', d.text || '');
    if (t !== null) { drawings.update({ ...d, text: t }); keep('pro-draw', drawings.exportJSON()); }
  });
  kalshiLine = null; paintKalshi();
  requestAnimationFrame(legend); // pane heights are known after the next frame
}

// where the chart looks: the newest candles, when a timeframe is first drawn
const home = () => chart.timeScale().setVisibleLogicalRange({ from: bars.length - (innerWidth < 700 ? 70 : 160), to: bars.length + 12 });

function buildPine(add, label, newPane) {
  let own = null;
  const paneOf = over => over ? 0 : (own ??= newPane());
  pine.lines.forEach((l, i) => {
    const p = paneOf(l.overlay), points = () => pine?.lines[i]?.points || [];
    const s = l.kind === 'histogram' ? add(HistogramSeries, { ...quiet, color: l.color }, p, points)
      : l.kind === 'area' ? add(AreaSeries, { ...quiet, lineColor: l.color, topColor: l.color + (l.color.length === 7 ? '55' : ''), bottomColor: 'rgba(0,0,0,0)', lineWidth: l.width }, p, points)
        : add(LineSeries, { ...quiet, color: l.color, lineWidth: Math.min(4, l.width), ...(l.kind === 'step' ? { lineType: 1 } : {}), ...(l.kind === 'dots' ? { lineVisible: false, pointMarkersVisible: true } : {}) }, p, points);
    label(l.title || pine.title, l.color, s, p);
  });
  pine.candles.forEach((c, i) => add(CandlestickSeries, quiet, paneOf(c.overlay), () => pine?.candles[i]?.data || []));
  for (const h of pine.hlines) {
    let s = main;
    if (!h.overlay) s = add(LineSeries, { ...quiet, lineVisible: false }, paneOf(false), () => bars.map(b => ({ time: b.time, value: h.price })));
    s.createPriceLine({ price: h.price, color: h.color, lineStyle: LineStyle.Dashed, lineWidth: 1, title: h.title.startsWith('#') ? '' : h.title, axisLabelVisible: false });
  }
}

// calls, whale orders and script marks on the candles
function marks() {
  const out = [];
  overlay.zones = []; overlay.blocks = []; overlay.call = null;
  if (bars.length > 1) { // his own scripts, closed candles only
    const closed = bars.slice(0, -1), at = (list, kind) => list.map(z => ({ ...z, kind, t: closed[z.from].time }));
    if (on.fvg) overlay.blocks.push(...at(fvgBlocks(closed), 'FVG'));
    if (on.obi) overlay.blocks.push(...at(orderBlocks(closed), 'OB'));
    if (on.utbot) for (const m of utBot(closed).marks.slice(-5)) out.push({ time: closed[m.i].time, position: m.buy ? 'belowBar' : 'aboveBar', color: m.buy ? '#00c853' : '#ff1744', shape: m.buy ? 'arrowUp' : 'arrowDown', size: 0.6 }); // no words: they covered the candles
  }
  if (on.zones && bars.length > 1) {
    const Z = zoneCalls(bars.slice(0, -1).map(b => [b.time, b.open, b.high, b.low, b.close])); // closed candles only
    const last = bars[bars.length - 1].close;
    for (const d of [-1, 1]) overlay.zones.push(...Z.zones.filter(z => z.dir === d && z.end === null).sort((a, b) => Math.abs((a.top + a.bot) / 2 - last) - Math.abs((b.top + b.bot) / 2 - last)).slice(0, 2));
    overlay.call = Z.calls[Z.calls.length - 1] || null;
    for (const c of Z.calls.slice(-20)) out.push({ time: bars[c.i].time, position: c.d > 0 ? 'belowBar' : 'aboveBar', color: c.d > 0 ? '#1fd1a0' : '#ff4d5e', shape: c.d > 0 ? 'arrowUp' : 'arrowDown', text: c.d > 0 ? 'BUY' : 'SELL' });
  }
  if (on.whales) { // one mark per candle and side: the biggest order in it
    const best = new Map();
    for (const w of whales) {
      if (w.usd < whaleMin) continue;
      const time = Math.floor(w.t / 1000 / tf) * tf, key = time + (w.buy ? 'b' : 's');
      if (!(best.get(key)?.usd >= w.usd)) best.set(key, { ...w, time });
    }
    const have = new Set(bars.map(b => b.time));
    for (const w of best.values()) if (have.has(w.time)) out.push({ time: w.time, position: w.buy ? 'belowBar' : 'aboveBar', color: w.buy ? '#00e5ff' : '#e040fb', shape: 'circle', text: '🐋' + usd(w.usd) });
  }
  if (pine) {
    out.push(...pine.markers);
    for (const t of pine.trades.slice(-60)) {
      out.push({ time: t.entryTime, position: t.long ? 'belowBar' : 'aboveBar', color: t.long ? '#2962ff' : '#e040fb', shape: t.long ? 'arrowUp' : 'arrowDown', text: t.long ? 'Long' : 'Short' });
      if (t.exitTime !== null) out.push({ time: t.exitTime, position: t.long ? 'aboveBar' : 'belowBar', color: '#9598a1', shape: 'circle', text: 'Exit' });
    }
  }
  return out.sort((a, b) => a.time - b.time);
}

function setMain() {
  const view = shown(), colors = new Map((pine?.barColors || []).map(c => [c.time, c.color]));
  if (type === 'line' || type === 'area') main.setData(view.map(b => ({ time: b.time, value: b.close })));
  else main.setData(view.map(b => colors.has(b.time) ? { ...b, color: colors.get(b.time), borderColor: colors.get(b.time), wickColor: colors.get(b.time) } : b));
}

function refresh() {
  if (!main) return;
  flows = flow(secs, tf, Date.now() / 1000);
  setMain();
  for (const [s, feed] of feeds) s.setData(feed());
  markers.setMarkers(marks());
  overlay.pine = pine;
  painter.redraw?.();
  legend();
}

// a tick: move the newest candle and the newest volume / flow bars without recomputing the indicators
function tick() {
  if (!main) return;
  const i = bars.length - 1, raw = bars[i];
  const b = type === 'heikin' ? heikin(bars.slice(Math.max(0, i - 40)))[Math.min(40, i)] : raw;
  main.update(type === 'line' || type === 'area' ? { time: b.time, value: b.close } : b);
  for (const [s, live] of lives) s.update(live());
  legend();
}

// ---- Kalshi ----
let kalshiLine = null;
const liveKalshi = () => kalshi && Date.now() - kalshiAt < 10000 && Date.now() / 1000 < kalshi.end ? kalshi : null;
function paintKalshi() {
  if (!main) return;
  const k = on.kalshi ? liveKalshi() : null;
  if (!k) { if (kalshiLine) { main.removePriceLine(kalshiLine); kalshiLine = null; } return; }
  const opts = { price: k.strike, color: '#ffd166', lineStyle: LineStyle.LargeDashed, lineWidth: 2, title: 'KALSHI', axisLabelVisible: true };
  if (kalshiLine) kalshiLine.applyOptions(opts); else kalshiLine = main.createPriceLine(opts);
}

function header() {
  const last = bars[bars.length - 1];
  if (!last) { $('ticker').innerHTML = err ? `<span class="dn">${esc(err)}</span>` : tf < 60 ? 'Waiting for the exchange feeds…' : 'Loading…'; flowLine(); return; }
  const day = bars.find(b => b.time >= last.time - 86400) || bars[0], chg = (last.close / day.open - 1) * 100;
  let h = `<b>BTC-USD</b><b class="px ${last.close >= last.open ? 'up' : 'dn'}">${money(last.close)}</b><span class="${chg >= 0 ? 'up' : 'dn'}">${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%</span>`;
  const left = tf - Math.floor(Date.now() / 1000) % tf;
  h += `<span class="dim">bar ${left >= 3600 ? Math.floor(left / 3600) + 'h ' : ''}${pad(Math.floor(left / 60) % 60)}:${pad(left % 60)}</span>`;
  const k = liveKalshi();
  if (k) {
    const s = Math.max(0, Math.floor(k.end - Date.now() / 1000)), d = last.close - k.strike, c = v => v === null ? '—' : v + '¢';
    h += `<span class="gold">STRIKE ${money(k.strike)} ⏱ ${pad(Math.floor(s / 60))}:${pad(s % 60)}</span><span class="${d >= 0 ? 'up' : 'dn'}">$${Math.round(Math.abs(d))} ${d >= 0 ? 'ABOVE' : 'BELOW'}</span><span>YES ${c(k.yes_ask)} · NO ${c(k.no_ask)}</span>`;
  } else h += '<span class="dim">no live Kalshi round</span>';
  if (err) h += `<span class="dn">${esc(err)}</span>`;
  $('ticker').innerHTML = h;
  flowLine();
}

function flowLine() {
  const live = Object.values(seen).filter(t => Date.now() - t < 30000).length, a = lastSeconds(15), b = lastSeconds(60), pct = a.buy + a.sell ? Math.round(100 * a.buy / (a.buy + a.sell)) : null;
  const d = b.buy - b.sell;
  $('flow').innerHTML = `<b class="${live ? 'gold' : 'dn'}">AGGR ${live}/${Object.keys(VENUES).length}</b><span class="dim">${fps} fps</span>`
    + (pct === null ? '<span class="dim">waiting for trades…</span>' : `<span class="${pct >= 50 ? 'up' : 'dn'}">Buy ${pct}% (15s)</span><span class="${d >= 0 ? 'up' : 'dn'}">CVD ${d >= 0 ? '+' : ''}${usd(d)} (1m)</span><span>Liq 1m: <span class="dn">longs ${usd(b.liqLong)}</span> · <span class="up">shorts ${usd(b.liqShort)}</span></span>`);
}

// the big orders, newest first
function paintTape() {
  if (!$('tapeSheet').classList.contains('open')) return;
  const rows = whales.filter(w => w.usd >= whaleMin).slice(-60).reverse();
  $('tape').innerHTML = rows.length ? rows.map(w => `<div class="tr ${w.buy ? 'up' : 'dn'}"><span>${new Date(w.t).toLocaleTimeString()}</span><span>${w.buy ? 'BUY' : 'SELL'}</span><b>${usd(w.usd)}</b><span class="dim">${esc(w.src)}</span></div>`).join('')
    : '<p class="dim">No orders this big yet.</p>';
}

let hover = null;
function legend() {
  const i = hover ?? bars.length - 1, b = shown()[i];
  if (!b) { $('legend').innerHTML = ''; return; }
  const c = b.close >= b.open ? 'up' : 'dn';
  let h = `<span class="dim">O</span><span class="${c}">${money(b.open)}</span> <span class="dim">H</span><span class="${c}">${money(b.high)}</span> <span class="dim">L</span><span class="${c}">${money(b.low)}</span> <span class="dim">C</span><span class="${c}">${money(b.close)}</span> <span class="dim">Vol ${bars[i]?.volume.toFixed(1)}</span><br>`;
  const item = ([name, color, s, , fmt]) => {
    const p = s.dataByIndex(i);
    return `<span style="color:${esc(color)}">${esc(name)} ${p && 'value' in p ? fmt(p.value) : ''}</span>`;
  };
  h += legendLines.filter(l => !l[3]).map(item).join(' &nbsp;');
  if (pine?.trades.length) {
    const done = pine.trades.filter(t => t.exit !== null), won = done.filter(t => t.profit > 0).length;
    h += `<br><span class="dim">Strategy: ${done.length} closed, ${won} won, ${money(done.reduce((a, t) => a + t.profit, 0))} P&amp;L on the chart's candles (no fees, not Kalshi)</span>`;
  }
  let top = 0; // each lower pane gets its own labels in its own corner
  const lower = chart.panes().map((pane, n) => {
    const at = top; top += pane.getHeight() + 1;
    const list = n ? legendLines.filter(l => l[3] === n) : [];
    return list.length ? `<div style="position:absolute;left:0;top:${at - 4}px;white-space:nowrap">${list.map(item).join(' &nbsp;')}</div>` : '';
  }).join('');
  $('legend').innerHTML = `<div>${h}</div>${lower}`;
}
chart.subscribeCrosshairMove(p => { hover = p.logical !== undefined && p.logical >= 0 && p.logical < bars.length ? Math.round(p.logical) : null; legend(); });

function tables() {
  $('pineTables').innerHTML = (pine?.tables || []).map(t => '<table>' + (t.cells || []).map(row => '<tr>' + (row || []).map(c =>
    c ? `<td style="color:${esc(c.text_color || '#d1d4dc')};background:${esc(c.bgcolor || 'transparent')}">${esc(c.text ?? '')}</td>` : '<td></td>').join('') + '</tr>').join('') + '</table>').join('');
}

// ---- aggr.trade: every market's trades into one-second records ----
const secs = new Map(), lastPx = {}, seen = {}, whales = [], pend = {};
let usdt = 1, dirty = false, gpx = null;
let whaleMin = load('pro-whale', 500000);
function trade(name, price, amount, buy, when, isUsd) {
  const v = VENUES[name];
  if (!v || !(price > 0) || !(amount > 0) || !isFinite(amount)) return;
  const rate = v[1] === 'USDT' ? usdt : 1, p = price * rate, size = isUsd ? amount : amount * rate, t = Date.now();
  seen[name] = t; dirty = true;
  const x = addSecond(secs, Math.floor(t / 1000));
  x[buy ? 'buy' : 'sell'] += size;
  const bucket = flows.get(Math.floor(t / 1000 / tf) * tf);
  if (bucket) bucket[buy ? 'buy' : 'sell'] += size;
  if (v[0] === 'spot') {
    lastPx[name] = { p, at: t };
    gpx = globalPrice(lastPx, t);
    if (x.c === null) x.o = x.h = x.l = gpx;
    x.h = Math.max(x.h, gpx); x.l = Math.min(x.l, gpx); x.c = gpx;
  }
  // one order = its fills on one exchange within 150 ms
  const key = name + (buy ? '+' : '-'), q = pend[key];
  if (q && t - q.t < 150) q.usd += size;
  else { if (q) whale(q); pend[key] = { t, usd: size, buy, src: name }; }
}
function liquidation(name, price, amount, long) {
  const v = VENUES[name];
  if (!v || !(price > 0) || !(amount > 0)) return;
  dirty = true;
  const sec = Math.floor(Date.now() / 1000), key = long ? 'liqLong' : 'liqShort', size = amount * (v[1] === 'USDT' ? usdt : 1);
  addSecond(secs, sec)[key] += size;
  const bucket = flows.get(Math.floor(sec / tf) * tf);
  if (bucket) bucket[key] += size;
}
function whale(q) { if (q.usd >= 100000) { whales.push(q); if (whales.length > 600) whales.shift(); } }
setInterval(() => { const t = Date.now(); for (const k in pend) if (t - pend[k].t >= 150) { whale(pend[k]); delete pend[k]; } }, 200);
const rateNow = async () => { try { const r = Number((await get('https://api.exchange.coinbase.com/products/USDT-USD/ticker')).price); if (r > 0.97 && r < 1.03) usdt = r; } catch { /* keeps the last rate */ } };
rateNow(); setInterval(rateNow, 30000);
startAggr(trade, liquidation);

function lastSeconds(n) {
  const from = Math.floor(Date.now() / 1000) - n, sum = { buy: 0, sell: 0, liqLong: 0, liqShort: 0 };
  for (const [sec, x] of secs) if (sec > from) for (const k in sum) sum[k] += x[k];
  return sum;
}

// put the aggregated price into the candles: all of them on 1s / 5s, and on longer ones every candle the page watched from
// its start (and the newest one, whose price is live)
function mergeFlow() {
  if (!secs.size) return false;
  const now = Date.now() / 1000, f = flow(secs, tf, now);
  let added = false;
  for (const b of f.values()) {
    if (b.close === null) continue;
    const last = bars[bars.length - 1];
    if (tf < 60) {
      const bar = { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close, volume: (b.buy + b.sell) / b.close };
      if (!last || b.time > last.time) { bars.push(bar); added = true; }
      else if (b.time === last.time) bars[bars.length - 1] = bar;
      continue;
    }
    if (!last) continue;
    if (b.time > last.time && b.time + tf > now) { bars.push({ time: b.time, open: b.full ? b.open : last.close, high: b.high, low: b.low, close: b.close, volume: 0 }); added = true; continue; }
    const i = bars.findLastIndex(x => x.time === b.time);
    if (i < 0) continue;
    const x = bars[i];
    if (b.full) Object.assign(x, { open: b.open, high: b.high, low: b.low, close: b.close });
    else if (b.time + tf > now) Object.assign(x, { high: Math.max(x.high, b.high), low: Math.min(x.low, b.low), close: b.close });
  }
  if (tf < 60 && bars.length > 3600) bars.splice(0, bars.length - 3600);
  for (const sec of secs.keys()) { if (sec > now - 21600) break; secs.delete(sec); }
  return added;
}

// ---- data ----
async function candles(span, end) {
  // the newest page gets a different address every time: Coinbase serves a repeated one from a cache up to 5 minutes old
  const q = end ? `&start=${new Date((end - 300 * span) * 1000).toISOString()}&end=${new Date((end - span) * 1000).toISOString()}` : `&_=${Date.now()}`;
  return (await get(`${CB}/candles?granularity=${span}${q}`)).map(([time, low, high, open, close, volume]) => ({ time, open, high, low, close, volume }));
}
const merge = list => { const m = new Map(bars.map(b => [b.time, b])); for (const b of list) m.set(b.time, b); bars = [...m.values()].sort((a, b) => a.time - b.time); };

let gen = 0;
async function setTf(next) {
  const mine = ++gen;
  tf = next; keep('pro-tf', tf); bars = []; hover = null; paintTfs();
  try {
    if (tf < 60) { mergeFlow(); build(); if (main) home(); header(); runPine(); return; }
    const first = await candles(tf);
    if (mine !== gen) return;
    merge(first); mergeFlow(); err = ''; build(); home(); header(); runPine();
    for (let page = 0; page < 3 && bars.length; page++) { // older candles, a page at a time
      const older = await candles(tf, bars[0].time);
      if (mine !== gen) return;
      if (!older.length) break;
      merge(older); refresh();
    }
    runPine();
  } catch (e) { if (mine === gen) { err = 'Coinbase: ' + e.message; header(); setTimeout(() => mine === gen && setTf(tf), 5000); } }
}

// each loop waits for its own request before asking again, and rests while the page is hidden
function every(ms, fn) { const go = async () => { if (!document.hidden) { try { await fn(); } catch (e) { err = e.message; } } setTimeout(go, ms); }; setTimeout(go, ms); }

// The chart is redrawn at 40 frames a second whenever trades have arrived (the owner: "make the chart 40fps"). Each frame
// moves the newest candle and bars; indicator lines are recomputed once a second, and at once on a new candle.
const FPS = 40;
let calc = 0, nextFrame = 0, frames = 0, fps = 0, fpsAt = 0;
function draw() {
  if (!dirty) return;
  dirty = false;
  err = '';
  const last = bars[bars.length - 1], due = !main || !last || Math.floor(Date.now() / 1000 / tf) * tf > last.time || Date.now() - calc >= 1000;
  if (due) {
    calc = Date.now();
    const empty = !main, added = mergeFlow();
    if (!bars.length) return;
    if (empty) { build(); home(); } else refresh();
    if (empty || added) runPine();
  } else {
    if (gpx !== null) { last.close = gpx; last.high = Math.max(last.high, gpx); last.low = Math.min(last.low, gpx); }
    tick();
  }
}
function frame(at) {
  requestAnimationFrame(frame);
  if (at < nextFrame - 4) return; // screens run at 60 or 120; draw on 40 of those a second
  nextFrame = at - nextFrame > 100 ? at + 1000 / FPS : nextFrame + 1000 / FPS;
  frames++;
  if (at - fpsAt >= 1000) { fps = Math.round(frames * 1000 / (at - fpsAt)); frames = 0; fpsAt = at; }
  draw();
}
requestAnimationFrame(frame);
// Coinbase's own ticker, only while no exchange feed has a price (blocked or still connecting)
every(1000, async () => {
  if (tf < 60 || !bars.length || (gpx !== null && Object.values(lastPx).some(v => Date.now() - v.at < 10000))) return;
  const v = Number((await get(CB + '/ticker')).price), mine = gen;
  if (!(v > 0) || mine !== gen) return;
  const t = Math.floor(Date.now() / 1000 / tf) * tf, last = bars[bars.length - 1];
  err = '';
  if (t > last.time) { bars.push({ time: t, open: v, high: v, low: v, close: v, volume: 0 }); refresh(); runPine(); }
  else { last.close = v; last.high = Math.max(last.high, v); last.low = Math.min(last.low, v); tick(); }
  legend();
});
every(10000, async () => {
  if (tf < 60 || !bars.length) return;
  const mine = gen, list = await candles(tf);
  if (mine !== gen) return;
  merge(list.slice(0, 5)); mergeFlow(); refresh(); runPine();
});
every(5000, () => { if (tf < 60) runPine(); });
every(2000, async () => {
  const r = kalshiRound(await get('/k'), Date.now() / 1000);
  if (r) { kalshi = r; kalshiAt = Date.now(); }
});
setInterval(() => { paintKalshi(); header(); paintTape(); }, 500);

// the chart paper bot (model/chart_bot.mjs, fake money): one short line, off the candles
async function paintBot() {
  const x = await get('/model/latest?name=chart'), c = x.latest?.chartBot;
  if (!c || !c.accounts?.length || x.now - x.latest.postedAt > 120000) { $('bot').innerHTML = '<span class="dim">🤖 BOT (fake money): not running</span>'; return; }
  $('bot').innerHTML = '<b>🤖 BOT (fake)</b>' + c.accounts.map(a => {
    const open = (a.open || []).map(t => `<span class="${t.side === 'YES' ? 'up' : 'dn'}">${t.side === 'YES' ? '▲ UP' : '▼ DOWN'} ${Number(t.price)}¢${t.bid ? '→' + Number(t.bid) + '¢' : ''}</span>`).join(' ');
    // coloured by finished bets only: money in an open bet is not a loss yet
    return `<span>${{ ut: 'UT 1m', atr: 'UT ATR', hollow: 'Hollow' }[a.key] || 'TP/SL'} <b class="${a.pnl < 0 ? 'dn' : 'up'}">$${Number(a.balance).toFixed(2)}</b> <span class="dim">${Number(a.won)}/${Number(a.bets)} won</span> ${open}</span>`;
  }).join('');
}
paintBot().catch(() => {});
every(10000, paintBot);

// ---- Pine: runs in a sandboxed frame (no access to this site's storage, so pasted code can't read saved keys) ----
let runner = null, ready = null, runId = 0, running = false, ranAt = 0;
function makeRunner() {
  runner?.remove();
  runner = document.createElement('iframe');
  runner.setAttribute('sandbox', 'allow-scripts');
  runner.style.display = 'none';
  ready = new Promise(res => { runner.onload = res; });
  runner.srcdoc = `<script src="${location.origin}/vendor/pinets.js"><\/script><script>
    onmessage = async e => {
      if (e.source !== parent) return;
      const { id, code, candles, tf } = e.data;
      try {
        const r = await new PineTSLib.PineTS(candles, 'BTCUSD', tf).run(code);
        const out = { indicator: r.indicator || (r.strategy && r.strategy.config), plots: r.plots, strategy: r.strategy && { closedtrades: r.strategy.closedtrades, opentrades: r.strategy.opentrades } };
        parent.postMessage({ id, out: JSON.parse(JSON.stringify(out)) }, '*');
      } catch (err) { parent.postMessage({ id, error: String(err && err.message || err) }, '*'); }
    };
  <\/script>`;
  document.body.appendChild(runner);
}
const waiting = new Map();
addEventListener('message', e => { if (runner && e.source === runner.contentWindow) waiting.get(e.data?.id)?.(e.data); });
const say = (text, bad) => { $('out').textContent = text; $('out').className = bad ? 'bad' : ''; };

async function runPine() {
  if (!pineCode || !bars.length || running || (tf < 60 && Date.now() - ranAt < 4000 && pine)) return;
  ranAt = Date.now();
  running = true;
  const code = pineCode, mine = gen, id = ++runId, span = tf;
  if (!runner) makeRunner();
  try {
    await ready;
    const reply = await new Promise((res, rej) => {
      waiting.set(id, res);
      setTimeout(() => rej(new Error('The script took over 20 seconds and was stopped.')), 20000);
      runner.contentWindow.postMessage({ id, code, tf: span === 86400 ? 'D' : String(span / 60), candles: bars.map(b => ({ openTime: b.time * 1000, closeTime: (b.time + span) * 1000 - 1, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume })) }, '*');
    });
    if (mine !== gen || code !== pineCode) return;
    if (reply.error) throw new Error(reply.error);
    pine = pineOutput(reply.out);
    const n = pine.lines.length + pine.markers.length + pine.boxes.length + pine.segments.length + pine.labels.length + pine.hlines.length + pine.tables.length + pine.trades.length + pine.bg.length + pine.barColors.length + pine.candles.length;
    say(n ? `Running: ${pine.title}` : `Ran "${pine.title}" but it drew nothing on these candles.`, !n);
    if (shape() !== built) build(); else refresh();
    tables();
  } catch (e) {
    if (mine === gen && code === pineCode) { say(e.message, true); pineCode = null; keep('pro-live', null); makeRunner(); }
  } finally { waiting.delete(id); running = false; if (pineCode && (pineCode !== code || mine !== gen)) runPine(); }
}

const EXAMPLES = {
  'Example: EMA cross': `//@version=6
indicator("EMA cross", overlay=true)
fast = ta.ema(close, input.int(9, "Fast"))
slow = ta.ema(close, input.int(21, "Slow"))
p1 = plot(fast, "Fast", color=color.teal, linewidth=2)
p2 = plot(slow, "Slow", color=color.orange, linewidth=2)
fill(p1, p2, color=fast > slow ? color.new(color.teal, 85) : color.new(color.red, 85))
plotshape(ta.crossover(fast, slow), "Up", shape.triangleup, location.belowbar, color.green, text="UP")
plotshape(ta.crossunder(fast, slow), "Down", shape.triangledown, location.abovebar, color.red, text="DOWN")
`,
  'Example: RSI pane': `//@version=6
indicator("RSI", overlay=false)
r = ta.rsi(close, 14)
plot(r, "RSI", color=color.purple, linewidth=2)
hline(70, "Over", color=color.gray)
hline(30, "Under", color=color.gray)
`,
  'Example: strategy': `//@version=6
strategy("Breakout", overlay=true)
hi = ta.highest(high, 20)[1]
lo = ta.lowest(low, 10)[1]
plot(hi, "20 high", color=color.blue)
if close > hi
    strategy.entry("Long", strategy.long)
if close < lo
    strategy.close("Long")
`,
};
const scripts = () => load('pro-scripts', {});
function paintScripts(pick) {
  const names = [...Object.keys(scripts()), ...Object.keys(EXAMPLES)];
  $('scripts').innerHTML = '<option value="">My scripts / examples…</option>' + names.map(n => `<option${n === pick ? ' selected' : ''}>${esc(n)}</option>`).join('');
}
$('scripts').onchange = e => { const c = scripts()[e.target.value] ?? EXAMPLES[e.target.value]; if (c) { $('code').value = c; keep('pro-code', c); } };
$('code').oninput = e => keep('pro-code', e.target.value);
$('save').onclick = () => {
  const name = prompt('Name this script', /(?:indicator|strategy)\(\s*"([^"]+)"/.exec($('code').value)?.[1] || 'My script');
  if (!name) return;
  keep('pro-scripts', { ...scripts(), [name]: $('code').value }); paintScripts(name); say('Saved on this device.');
};
$('del').onclick = () => {
  const n = $('scripts').value, all = scripts();
  if (!(n in all) || !confirm(`Delete "${n}"?`)) return;
  delete all[n]; keep('pro-scripts', all); paintScripts();
};
$('run').onclick = () => {
  const c = $('code').value.trim();
  if (!/\/\/\s*@version\s*=\s*[56]/.test(c)) { say('Put //@version=5 or //@version=6 on the first line.', true); return; }
  pineCode = c; keep('pro-live', c); say('Running…'); runPine();
};
$('stop').onclick = () => { pineCode = null; pine = null; keep('pro-live', null); say('Removed.'); build(); tables(); };

// ---- toolbar ----
let magnet = load('pro-magnet', false);
const TOOLS = [[null, '↖', 'Cursor'], ['trend-line', '╱', 'Trend line'], ['ray', '↗', 'Ray'], ['horizontal-line', '―', 'Horizontal line'], ['horizontal-ray', '⟶', 'Horizontal ray'],
  ['vertical-line', '│', 'Vertical line'], ['rectangle', '▭', 'Zone / rectangle'], ['parallel-channel', '⫽', 'Channel'], ['fib-retracement', '≡', 'Fib retracement'],
  ['long-position', '🟩', 'Long with TP / SL'], ['short-position', '🟥', 'Short with TP / SL'], ['date-and-price-range', '📏', 'Measure'], ['brush', '✎', 'Brush'], ['text', 'T', 'Text'], ['arrow', '➚', 'Arrow']];
function paintTools(active = null) { for (const b of $('tools').children) if ('tool' in b.dataset) b.classList.toggle('on', b.dataset.tool === (active || '')); }
for (const [kind, icon, name] of TOOLS) {
  const b = document.createElement('button');
  b.textContent = icon; b.title = name; b.setAttribute('aria-label', name); b.dataset.tool = kind || '';
  b.onclick = () => { drawings?.setTool(kind); paintTools(kind); };
  $('tools').appendChild(b);
}
for (const [icon, name, fn] of [
  ['🧲', 'Magnet', b => { magnet = !magnet; keep('pro-magnet', magnet); drawings?.setMagnet(magnet ? 'weak' : 'off'); b.classList.toggle('on', magnet); }],
  ['👁', 'Hide drawings', b => { const v = !drawings.drawingsVisible(); drawings.setDrawingsVisible(v); b.classList.toggle('on', !v); }],
  ['⌫', 'Delete selected', () => { for (const id of [...drawings.selection()]) drawings.remove(id); keep('pro-draw', drawings.exportJSON()); }],
  ['🗑', 'Delete all drawings', () => { if (confirm('Delete every drawing?')) { drawings.clear(); keep('pro-draw', drawings.exportJSON()); } }],
]) {
  const b = document.createElement('button');
  b.textContent = icon; b.title = name; b.setAttribute('aria-label', name); b.onclick = () => drawings && fn(b);
  if (name === 'Magnet') b.classList.toggle('on', magnet);
  $('tools').appendChild(b);
}
paintTools();

function paintTfs() {
  $('tfs').replaceChildren(...TFS.map(([name, s]) => { const b = document.createElement('button'); b.textContent = name; b.className = s === tf ? 'on' : ''; b.onclick = () => setTf(s); return b; }));
}
$('type').value = type;
$('type').onchange = e => { type = e.target.value; keep('pro-type', type); build(); };
$('indList').replaceChildren(...IND.map(([k, name]) => {
  const l = document.createElement('label'), box = document.createElement('input');
  box.type = 'checkbox'; box.checked = !!on[k]; box.onchange = () => { on[k] = box.checked; keep('pro-ind', on); build(); };
  l.append(name, box); return l;
}));
const sheet = id => { for (const s of document.querySelectorAll('.sheet')) s.classList.toggle('open', s.id === id && !s.classList.contains('open')); };
$('indBtn').onclick = () => sheet('indSheet');
$('tapeBtn').onclick = () => { sheet('tapeSheet'); paintTape(); };
$('whaleMin').value = String(whaleMin);
$('whaleMin').onchange = e => { whaleMin = Number(e.target.value); keep('pro-whale', whaleMin); paintTape(); refresh(); };
$('codeBtn').onclick = () => sheet('codeSheet');
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => sheet(null);
$('goLive').onclick = () => chart.timeScale().scrollToRealTime();

$('code').value = load('pro-code', EXAMPLES['Example: EMA cross']);
pineCode = load('pro-live', null);
paintScripts();
setTf(TFS.some(([, s]) => s === tf) ? tf : 300);
window.PRO = { chart, secs, whales, get fps() { return fps; }, get seen() { return seen; }, get bars() { return bars; }, get pine() { return pine; }, get drawings() { return drawings; } }; // for the check
