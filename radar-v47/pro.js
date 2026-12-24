// /pro: TradingView-style BTC chart: Coinbase candles, Kalshi 15m strike and prices, drawing tools, indicators and a Pine
// Script box. Display only, no bets.
import { createChart, createSeriesMarkers, CandlestickSeries, LineSeries, AreaSeries, HistogramSeries, CrosshairMode, LineStyle } from 'lightweight-charts';
import { DrawingManager } from '/vendor/drawing-tools.js';
import { heikin, ema, bollinger, vwap, rsi, macd, pineOutput } from '/pro-core.js';
import { LEVELS, zoneCalls, kalshiRound, RCI, rci } from '/zones-core.js';

const $ = id => document.getElementById(id);
const CB = 'https://api.exchange.coinbase.com/products/BTC-USD';
const TFS = [['1m', 60], ['5m', 300], ['15m', 900], ['1h', 3600], ['6h', 21600], ['1D', 86400]];
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };
const get = async url => { const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const money = v => v === null || v === undefined ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const IND = [['vol', 'Volume', true], ['kalshi', 'Kalshi strike', true], ['zones', 'Supply / demand zones + TP / SL', true], ['levels', 'Daily sell / target levels', false],
  ['ema9', 'EMA 9', true], ['ema21', 'EMA 21', true], ['ema50', 'EMA 50', false], ['ema200', 'EMA 200', false], ['vwap', 'VWAP', false], ['bb', 'Bollinger Bands', false],
  ['rsi', 'RSI 14', false], ['macd', 'MACD', false], ['rci', 'RCI Ribbon', false]];
const on = Object.assign(Object.fromEntries(IND.map(([k, , d]) => [k, d])), load('pro-ind', {}));
let tf = load('pro-tf', 300), type = load('pro-type', 'candles');
let bars = [], barsTf = 0, built = { first: 0, count: 0 }, kalshi = null, kalshiAt = 0, err = '';
let pine = null, pineCode = null;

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
const overlay = { zones: [], pine: null };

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
    const named = [];
    for (const z of overlay.zones) {
      const x0 = X(z.t) ?? XI(z.from), c = z.dir > 0 ? '31,209,160' : '255,77,94';
      box(x0, Y(z.top), W, Y(z.bot), `rgba(${c},.16)`, `rgba(${c},.7)`, [4, 3]);
      const y = Y((z.top + z.bot) / 2);
      if (y !== null && !named.some(v => Math.abs(v - y) < 13)) { named.push(y); text(z.dir > 0 ? 'DEMAND' : 'SUPPLY', W - 4, y, `rgb(${c})`, 'right'); }
    }
    if (overlay.call) {
      const c = overlay.call, x0 = XI(c.i), x1 = c.res === 'open' ? W : XI(c.done);
      box(x0, Y(c.entry), x1, Y(c.tp), 'rgba(31,209,160,.18)', '#1fd1a0'); box(x0, Y(c.entry), x1, Y(c.sl), 'rgba(255,77,94,.18)', '#ff4d5e');
      text('TP ' + money(c.tp), x0 === null ? null : x0 + 3, Y(c.tp), '#1fd1a0'); text('SL ' + money(c.sl), x0 === null ? null : x0 + 3, Y(c.sl), '#ff4d5e');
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

function shown() { return type === 'heikin' ? heikin(bars) : bars; }

// Build every series from scratch (timeframe, type or indicator changed); ticks only update what is there.
function build() {
  const saved = drawings?.exportJSON();
  drawings?.destroy(); drawings = null;
  let range = main && barsTf === tf ? chart.timeScale().getVisibleLogicalRange() : null;
  if (range) { // the chart counts bars from the left: keep the same candles in view when older or newer ones arrive
    const following = range.to >= built.count - 1, older = Math.max(0, bars.findIndex(b => b.time === built.first));
    const shift = older + (following ? Math.max(0, bars.length - built.count - older) : 0);
    range = { from: range.from + shift, to: range.to + shift };
  }
  for (const s of extras) chart.removeSeries(s);
  if (main) chart.removeSeries(main);
  extras = []; priceLines = []; legendLines = []; overlay.zones = []; overlay.call = null; overlay.pine = pine;
  if (!bars.length) { main = null; return; }
  const add = (kind, opts, paneIndex = 0) => { const s = chart.addSeries(kind, opts, paneIndex); extras.push(s); return s; };

  if (on.vol) {
    const v = add(HistogramSeries, { ...quiet, priceScaleId: 'vol', priceFormat: { type: 'volume' } });
    v.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    v.setData(bars.map(b => ({ time: b.time, value: b.volume, color: b.close >= b.open ? 'rgba(38,166,154,.45)' : 'rgba(239,83,80,.45)' })));
    painter.vol = v;
  } else painter.vol = null;
  if (pine?.bg.length) {
    const s = add(HistogramSeries, { ...quiet, priceScaleId: 'bg', base: 0 });
    s.priceScale().applyOptions({ scaleMargins: { top: 0, bottom: 0 } });
    s.setData(pine.bg.map(d => ({ time: d.time, value: 1, color: d.color })));
  }

  const line = type === 'line' || type === 'area';
  main = chart.addSeries(type === 'line' ? LineSeries : type === 'area' ? AreaSeries : CandlestickSeries,
    line ? { color: '#2962ff', lineColor: '#2962ff', topColor: 'rgba(41,98,255,.4)', bottomColor: 'rgba(41,98,255,0)', lineWidth: 2 }
      : { upColor: type === 'hollow' ? '#000000' : '#26a69a', downColor: '#ef5350', borderVisible: true, borderUpColor: '#26a69a', borderDownColor: '#ef5350', wickUpColor: '#26a69a', wickDownColor: '#ef5350' });
  setMain();
  main.attachPrimitive(painter);

  const closes = bars.map(b => b.close);
  const plot = (values, color, title, paneIndex = 0, opts = {}) => {
    const s = add(LineSeries, { ...quiet, color, lineWidth: 1, ...opts }, paneIndex);
    s.setData(data(values)); if (title) legendLines.push([title, color, s, paneIndex]); return s;
  };
  for (const [k, n, color] of [['ema9', 9, '#ffb300'], ['ema21', 21, '#2962ff'], ['ema50', 50, '#ab47bc'], ['ema200', 200, '#e0e0e0']])
    if (on[k]) plot(ema(closes, n), color, 'EMA ' + n);
  if (on.vwap) plot(vwap(bars), '#ff7043', 'VWAP', 0, { lineWidth: 2 });
  if (on.bb) { const b = bollinger(closes); [0, 1, 2].forEach(i => plot(b.map(x => x && x[i]), i === 1 ? '#ff9800' : '#5b8def', i === 1 ? 'BB 20' : '')); }

  let paneNo = 1;
  if (on.rsi) {
    const s = plot(rsi(closes), '#7e57c2', 'RSI 14', paneNo++);
    for (const v of [70, 30]) s.createPriceLine({ price: v, color: '#555', lineStyle: LineStyle.Dashed, axisLabelVisible: false });
  }
  if (on.macd) {
    const m = macd(closes), p = paneNo++;
    const h = add(HistogramSeries, quiet, p);
    h.setData(data(m.hist).map(d => 'value' in d ? { ...d, color: d.value >= 0 ? 'rgba(38,166,154,.7)' : 'rgba(239,83,80,.7)' } : d));
    plot(m.line, '#2962ff', 'MACD', p); plot(m.signal, '#ff6d00', 'Signal', p);
  }
  if (on.rci) {
    const p = paneNo++;
    let first = null;
    for (const [n, color] of RCI) { const s = plot(rci(closes, n), color, 'RCI ' + n, p); first ??= s; }
    for (const v of [80, 0, -80]) first.createPriceLine({ price: v, color: v ? '#555' : '#333', lineStyle: LineStyle.Dashed, axisLabelVisible: false });
  }

  const marks = [];
  if (on.zones) {
    const Z = zoneCalls(bars.slice(0, -1).map(b => [b.time, b.open, b.high, b.low, b.close])); // closed candles only
    const last = closes[closes.length - 1];
    for (const d of [-1, 1]) overlay.zones.push(...Z.zones.filter(z => z.dir === d && z.end === null).sort((a, b) => Math.abs((a.top + a.bot) / 2 - last) - Math.abs((b.top + b.bot) / 2 - last)).slice(0, 2));
    overlay.call = Z.calls[Z.calls.length - 1] || null;
    for (const c of Z.calls.slice(-20)) marks.push({ time: bars[c.i].time, position: c.d > 0 ? 'belowBar' : 'aboveBar', color: c.d > 0 ? '#1fd1a0' : '#ff4d5e', shape: c.d > 0 ? 'arrowUp' : 'arrowDown', text: c.d > 0 ? 'BUY' : 'SELL' });
  }
  if (on.levels) for (const [a, b, name, kind] of LEVELS)
    main.createPriceLine({ price: b, color: kind === 'sell' ? '#ff5252' : kind === 'support' ? '#4dabff' : '#00e6a8', lineStyle: LineStyle.Dashed, lineWidth: 1, title: a === b ? name : name + ' top', axisLabelVisible: false });

  if (pine) buildPine(add, plot, () => paneNo++, marks);
  marks.sort((a, b) => a.time - b.time);
  markers = createSeriesMarkers(main, marks);
  chart.panes().forEach((p, i) => p.setStretchFactor(i ? 1 : 3));
  requestAnimationFrame(legend); // pane heights are known after the next frame

  drawings = new DrawingManager(chart, main, { magnet: magnet ? 'weak' : 'off', touchHitTolerance: 18, dragToPlace: true,
    bars: () => bars });
  const stored = saved ?? load('pro-draw', null);
  if (stored) try { drawings.importJSON(stored); } catch (e) { console.warn('drawings', e); }
  drawings.on('change', () => keep('pro-draw', drawings.exportJSON()));
  drawings.on('tool', k => paintTools(k));
  drawings.on('textEdit', e => {
    const d = e && (drawings.get(e.id) || e.drawing); if (!d) return;
    const t = prompt('Text', d.text || '');
    if (t !== null) { drawings.update({ ...d, text: t }); keep('pro-draw', drawings.exportJSON()); }
  });
  kalshiLine = null; paintKalshi();
  if (range) chart.timeScale().setVisibleLogicalRange(range);
  else chart.timeScale().setVisibleLogicalRange({ from: bars.length - (innerWidth < 700 ? 70 : 160), to: bars.length + 12 });
  barsTf = tf; built = { first: bars[0].time, count: bars.length };
  legend();
}

function buildPine(add, plot, newPane, marks) {
  let own = null;
  const paneOf = over => over ? 0 : (own ??= newPane());
  for (const l of pine.lines) {
    const p = paneOf(l.overlay), title = l.title || pine.title;
    if (l.kind === 'histogram') { const s = add(HistogramSeries, { ...quiet, color: l.color }, p); s.setData(l.points); legendLines.push([title, l.color, s, p]); continue; }
    if (l.kind === 'area') { const s = add(AreaSeries, { ...quiet, lineColor: l.color, topColor: l.color + (l.color.length === 7 ? '55' : ''), bottomColor: 'rgba(0,0,0,0)', lineWidth: l.width }, p); s.setData(l.points); legendLines.push([title, l.color, s, p]); continue; }
    const s = plot([], l.color, '', p, { lineWidth: Math.min(4, l.width), ...(l.kind === 'step' ? { lineType: 1 } : {}), ...(l.kind === 'dots' ? { lineVisible: false, pointMarkersVisible: true } : {}) });
    s.setData(l.points); legendLines.push([title, l.color, s, p]);
  }
  for (const c of pine.candles) add(CandlestickSeries, quiet, paneOf(c.overlay)).setData(c.data);
  for (const h of pine.hlines) {
    let s = main;
    if (!h.overlay) { s = add(LineSeries, quiet, paneOf(false)); s.setData(bars.map(b => ({ time: b.time, value: h.price }))); s.applyOptions({ lineVisible: false }); }
    s.createPriceLine({ price: h.price, color: h.color, lineStyle: LineStyle.Dashed, lineWidth: 1, title: h.title.startsWith('#') ? '' : h.title, axisLabelVisible: false });
  }
  if (pine.overlay || pine.markers.length) marks.push(...pine.markers);
  for (const t of pine.trades.slice(-60)) {
    marks.push({ time: t.entryTime, position: t.long ? 'belowBar' : 'aboveBar', color: t.long ? '#2962ff' : '#e040fb', shape: t.long ? 'arrowUp' : 'arrowDown', text: t.long ? 'Long' : 'Short' });
    if (t.exitTime !== null) marks.push({ time: t.exitTime, position: t.long ? 'aboveBar' : 'belowBar', color: '#9598a1', shape: 'circle', text: 'Exit' });
  }
}

function setMain() {
  const view = shown(), colors = new Map((pine?.barColors || []).map(c => [c.time, c.color]));
  if (type === 'line' || type === 'area') main.setData(view.map(b => ({ time: b.time, value: b.close })));
  else main.setData(view.map(b => colors.has(b.time) ? { ...b, color: colors.get(b.time), borderColor: colors.get(b.time), wickColor: colors.get(b.time) } : b));
}

// a tick: move the newest candle without rebuilding (indicators catch up every few seconds)
function tick() {
  if (!main) return;
  const b = shown()[bars.length - 1];
  main.update(type === 'line' || type === 'area' ? { time: b.time, value: b.close } : b);
  const raw = bars[bars.length - 1];
  painter.vol?.update({ time: raw.time, value: raw.volume, color: raw.close >= raw.open ? 'rgba(38,166,154,.45)' : 'rgba(239,83,80,.45)' });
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
  if (!last) { $('ticker').innerHTML = err ? `<span class="dn">${esc(err)}</span>` : 'Loading…'; return; }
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
}

let hover = null;
function legend() {
  const i = hover ?? bars.length - 1, b = shown()[i];
  if (!b) { $('legend').innerHTML = ''; return; }
  const c = b.close >= b.open ? 'up' : 'dn';
  let h = `<span class="dim">O</span><span class="${c}">${money(b.open)}</span> <span class="dim">H</span><span class="${c}">${money(b.high)}</span> <span class="dim">L</span><span class="${c}">${money(b.low)}</span> <span class="dim">C</span><span class="${c}">${money(b.close)}</span> <span class="dim">Vol ${bars[i].volume.toFixed(1)}</span><br>`;
  const item = ([name, color, s]) => {
    const p = s.dataByIndex(i);
    return `<span style="color:${esc(color)}">${esc(name)} ${p && 'value' in p ? money(p.value) : ''}</span>`;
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

// ---- data ----
async function candles(span, end) {
  const q = end ? `&start=${new Date((end - 300 * span) * 1000).toISOString()}&end=${new Date((end - span) * 1000).toISOString()}` : '';
  return (await get(`${CB}/candles?granularity=${span}${q}`)).map(([time, low, high, open, close, volume]) => ({ time, open, high, low, close, volume }));
}
const merge = list => { const m = new Map(bars.map(b => [b.time, b])); for (const b of list) m.set(b.time, b); bars = [...m.values()].sort((a, b) => a.time - b.time); };

let gen = 0;
async function setTf(next) {
  const mine = ++gen;
  tf = next; keep('pro-tf', tf); bars = []; hover = null; paintTfs();
  try {
    const first = await candles(tf);
    if (mine !== gen) return;
    merge(first); err = ''; build(); header(); runPine();
    for (let page = 0; page < 3 && bars.length; page++) { // older candles, a page at a time
      const older = await candles(tf, bars[0].time);
      if (mine !== gen) return;
      if (!older.length) break;
      merge(older); build();
    }
    runPine();
  } catch (e) { if (mine === gen) { err = 'Coinbase: ' + e.message; header(); setTimeout(() => mine === gen && setTf(tf), 5000); } }
}

// each loop waits for its own request before asking again, and rests while the page is hidden
function every(ms, fn) { const go = async () => { if (!document.hidden) { try { await fn(); } catch (e) { err = e.message; } } setTimeout(go, ms); }; setTimeout(go, ms); }
every(1000, async () => {
  if (!bars.length) return;
  const v = Number((await get(CB + '/ticker')).price), mine = gen;
  if (!(v > 0) || mine !== gen) return;
  const t = Math.floor(Date.now() / 1000 / tf) * tf, last = bars[bars.length - 1];
  err = '';
  if (t > last.time) { bars.push({ time: t, open: v, high: v, low: v, close: v, volume: 0 }); build(); runPine(); }
  else { last.close = v; last.high = Math.max(last.high, v); last.low = Math.min(last.low, v); tick(); }
  legend();
});
every(10000, async () => {
  if (!bars.length) return;
  const mine = gen, list = await candles(tf);
  if (mine !== gen) return;
  merge(list.slice(0, 5)); build(); runPine();
});
every(2000, async () => {
  const r = kalshiRound(await get('/k'), Date.now() / 1000);
  if (r) { kalshi = r; kalshiAt = Date.now(); }
});
setInterval(() => { paintKalshi(); header(); }, 500);

// ---- Pine: runs in a sandboxed frame (no access to this site's storage, so pasted code can't read saved keys) ----
let runner = null, ready = null, runId = 0, running = false;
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
  if (!pineCode || !bars.length || running) return;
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
    build(); tables();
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
$('codeBtn').onclick = () => sheet('codeSheet');
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => sheet(null);
$('goLive').onclick = () => chart.timeScale().scrollToRealTime();
$('shot').onclick = () => chart.takeScreenshot(true).toBlob(async blob => {
  const file = new File([blob], 'btc-chart.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* closed */ } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
});

$('code').value = load('pro-code', EXAMPLES['Example: EMA cross']);
pineCode = load('pro-live', null);
paintScripts();
setTf(TFS.some(([, s]) => s === tf) ? tf : 300);
window.PRO = { chart, get bars() { return bars; }, get pine() { return pine; }, get drawings() { return drawings; } }; // for the check
