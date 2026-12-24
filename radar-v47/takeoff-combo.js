// "4 CHARTS" box on /takeoff (owner: combine his TradingView charts into one answer, "put it on this").
// OrderFlow Pressure V1.6 + UT Bot Alerts + one shared support/resistance vote (FVG Order Blocks [BigBeluga, CC BY-NC-SA 4.0,
// non-commercial] + Order Block Intelligence). Fibonacci left out at his ask. 1-minute candles, Coinbase only, its own feed:
// TAKEOFF's engine, calls and chart are not read or changed. Display only, no bets. NOT PROVEN.
const COMBO = (() => {
  const ROW = 1, FVG_PCT = 0.05, NEED = 40;   // NEED = the script's "Directional score threshold"
  const clamp = (x) => Math.max(-1, Math.min(1, x));
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

  function footprint(b) { // POC and diagonal imbalances from a candle's buy/sell volume per $1 row
    let lo = Infinity, hi = -Infinity;
    for (const k of b.rows.keys()) { lo = Math.min(lo, k); hi = Math.max(hi, k); }
    const cells = []; for (let k = lo; k <= hi; k++) cells.push(b.rows.get(k) || [0, 0]);
    let poc = 0, best = -1, bi = 0, si = 0;
    cells.forEach(([bv, sv], i) => {
      if (bv + sv > best) { best = bv + sv; poc = (lo + i + 0.5) * ROW; }
      if (i > 0 && bv > 0 && bv >= cells[i - 1][1] * 3) bi++;
      if (i < cells.length - 1 && sv > 0 && sv >= cells[i + 1][0] * 3) si++;
    });
    return { poc, bi, si };
  }

  class Engine {
    constructor() { this.B = []; this.fast = this.slow = null; this.a14 = this.a10 = null; this.trs = []; this.trail = 0; this.cvd = 0; this.day = null; this.seg = 0;
      this.ob = []; this.fvg = []; this.sh = null; this.sl = null; this.brk = null; this.pl = null; this.ph = null; this.warn = []; this.out = null; }
    // b = {t, o, h, l, c} plus, for candles built from trades, buy, sell and rows
    close(b) {
      const B = this.B, i = B.length, prev = B[i - 1];
      B.push(b);
      const tr = prev ? Math.max(b.h - b.l, Math.abs(b.h - prev.c), Math.abs(b.l - prev.c)) : b.h - b.l;
      this.trs.push(tr); if (this.trs.length > 200) this.trs.shift();
      const rma = (a, n) => (i + 1 < n ? null : a == null ? mean(this.trs.slice(-n)) : (a * (n - 1) + tr) / n);
      this.a14 = rma(this.a14, 14); this.a10 = rma(this.a10, 10);
      const ema = (v, n) => (v == null ? b.c : v + (2 / (n + 1)) * (b.c - v));
      this.fast = ema(this.fast, 9); this.slow = ema(this.slow, 21);

      // UT Bot: key value 1, ATR 10
      if (this.a10 != null) {
        const s = b.c, ps = prev.c, t = this.trail, n = this.a10;
        this.trail = s > t && ps > t ? Math.max(t, s - n) : s < t && ps < t ? Math.min(t, s + n) : s > t ? s - n : s + n;
      }

      // Order Block Intelligence: swing 5, lookback 20. Broken blocks are removed.
      this.ob = this.ob.filter((z) => (z.dir > 0 ? b.c >= z.lo : b.c <= z.hi));
      if (i >= 10) {
        const w = B.slice(i - 10), p = w[5], rest = w.filter((_, k) => k !== 5);
        if (rest.every((x) => x.h < p.h)) this.sh = p.h;
        if (rest.every((x) => x.l > p.l)) this.sl = p.l;
      }
      const block = (dir) => { for (let k = 1; k <= 20 && i - k >= 0; k++) { const x = B[i - k]; if (dir > 0 ? x.c < x.o : x.c > x.o) { this.ob.push({ lo: x.l, hi: x.h, dir }); return; } } };
      if (this.sh != null && b.c > this.sh && prev.c <= this.sh) { this.sh = null; this.brk = { dir: 1, i }; block(1); }
      if (this.sl != null && b.c < this.sl && prev.c >= this.sl) { this.sl = null; this.brk = { dir: -1, i }; block(-1); }
      for (const d of [1, -1]) { const mine = this.ob.filter((z) => z.dir === d); if (mine.length > 3) this.ob.splice(this.ob.indexOf(mine[0]), 1); }

      // FVG Order Blocks: gap filter 0.05% (the script's 0.5% almost never fires on 1-minute BTC)
      this.fvg = this.fvg.filter((z) => (z.dir > 0 ? b.h >= z.lo : b.l <= z.hi));
      if (i >= 2) {
        const x = B[i - 2], y = prev, atr = mean(this.trs);
        if (x.h < b.l && x.h < y.h && x.l < b.l && (100 * (b.l - x.h)) / b.l > FVG_PCT) this.fvg.push({ lo: x.h - atr, hi: x.h, dir: 1 });
        if (x.l > b.h && x.l > y.l && x.h > b.h && (100 * (x.l - b.h)) / x.l > FVG_PCT) this.fvg.push({ lo: x.l, hi: x.l + atr, dir: -1 });
        for (const d of [1, -1]) { const mine = this.fvg.filter((z) => z.dir === d); if (mine.length > 5) this.fvg.splice(this.fvg.indexOf(mine[0]), 1); }
      }

      const score = b.rows ? this.flow(b, i, prev) : null;
      this.out = this.answer(b, i, score);
      return this.out;
    }

    // OrderFlow Pressure: the -100..+100 score, plus absorption and CVD divergence as warnings
    flow(b, i, prev) {
      const B = this.B, total = b.buy + b.sell, delta = b.buy - b.sell, pct = (100 * delta) / total, day = Math.floor(b.t / 86400);
      if (day !== this.day || !prev?.rows) { this.seg++; this.cvd = 0; this.day = day; }
      this.cvd += delta;
      const f = footprint(b);
      Object.assign(b, { total, pct, cvd: this.cvd, seg: this.seg, poc: f.poc });
      const older = (n) => (B[i - n]?.seg === this.seg ? B[i - n] : null);
      const c10 = older(10), p3 = B[i - 3]?.rows ? B[i - 3] : null;
      const parts = [[clamp(pct / 20), 25],
        [c10 ? clamp((100 * (this.cvd - c10.cvd)) / B.slice(i - 9, i + 1).reduce((s, x) => s + x.total, 0) / 20) : null, 25],
        [f.bi + f.si ? (f.bi - f.si) / (f.bi + f.si) : 0, 20],
        [p3 && this.a14 != null ? clamp((f.poc - p3.poc) / Math.max(this.a14, 0.01)) : null, 15],
        [this.a14 != null ? clamp((this.fast - this.slow) / Math.max(this.a14, 0.01)) : null, 15]].filter(([v]) => v != null);
      const score = (100 * parts.reduce((s, [v, w]) => s + v * w, 0)) / parts.reduce((s, [, w]) => s + w, 0);

      const prior = B.slice(Math.max(0, i - 20), i).filter((x) => x.rows), rng = Math.max(b.h - b.l, 0.01);
      if (prior.length === 20 && total >= mean(prior.map((x) => x.total)) * 1.5) {
        if (pct <= -15 && (Math.min(b.o, b.c) - b.l) / rng >= 0.35 && b.c >= b.l + rng * 0.5) this.warn.push({ dir: 1, i, what: "sellers absorbed" });
        if (pct >= 15 && (b.h - Math.max(b.o, b.c)) / rng >= 0.35 && b.c <= b.h - rng * 0.5) this.warn.push({ dir: -1, i, what: "buyers absorbed" });
      }
      if (i >= 10 && B[i - 10].rows) { // swing 5 bars back, confirmed now
        const p = B[i - 5], L = B.slice(i - 10, i - 5), R = B.slice(i - 4, i + 1);
        if (p.l < Math.min(...L.map((x) => x.l)) && p.l <= Math.min(...R.map((x) => x.l))) {
          const q = this.pl; if (q && q.seg === p.seg && p.seg === this.seg && p.l < q.l && p.cvd > q.cvd) this.warn.push({ dir: 1, i, what: "bullish CVD divergence" }); this.pl = p;
        }
        if (p.h > Math.max(...L.map((x) => x.h)) && p.h >= Math.max(...R.map((x) => x.h))) {
          const q = this.ph; if (q && q.seg === p.seg && p.seg === this.seg && p.h > q.h && p.cvd < q.cvd) this.warn.push({ dir: -1, i, what: "bearish CVD divergence" }); this.ph = p;
        }
      }
      return score;
    }

    answer(b, i, score) {
      const reach = 0.5 * (this.a14 ?? 0), at = (d) => [...this.ob, ...this.fvg].some((z) => z.dir === d && b.c >= z.lo - reach && b.c <= z.hi + reach);
      const sup = at(1), res = at(-1);
      const flow = score == null ? 0 : score >= NEED ? 1 : score <= -NEED ? -1 : 0;
      const ut = this.a10 == null ? 0 : b.c > this.trail ? 1 : -1;
      const zones = sup && res ? 0 : sup ? 1 : res ? -1 : this.brk && i - this.brk.i < 5 ? this.brk.dir : 0;
      const votes = [flow, ut, zones], up = votes.filter((v) => v > 0).length, dn = votes.filter((v) => v < 0).length;
      let call = up >= 2 && !dn ? 1 : dn >= 2 && !up ? -1 : 0, why = call ? "" : up && dn ? "the charts disagree" : "fewer than 2 charts point the same way";
      this.warn = this.warn.filter((w) => i - w.i < 3);
      const against = call ? this.warn.find((w) => w.dir === -call) : null;
      if (against) { call = 0; why = against.what; }
      if (score == null || this.ready() === false) { call = 0; why = "still loading"; }
      return { call, why, score, flow, ut, zones, at: b.t };
    }
    ready() { return this.B.length >= 40 && this.B.filter((x) => x.rows).length >= 11; }
  }

  // trades (oldest first) -> 1-minute candles -> engine
  class Feed {
    constructor(engine) { this.e = engine; this.bar = null; this.last = 0; }
    trade(id, t, price, size, isBuy) {
      if (id <= this.last) return;
      this.last = id;
      const start = Math.floor(t / 60) * 60;
      if (this.bar && start > this.bar.t) this.flush();
      const b = (this.bar ||= { t: start, o: price, h: price, l: price, c: price, buy: 0, sell: 0, rows: new Map() });
      b.h = Math.max(b.h, price); b.l = Math.min(b.l, price); b.c = price;
      const k = Math.floor(price / ROW), row = b.rows.get(k) || [0, 0];
      row[isBuy ? 0 : 1] += size; b.rows.set(k, row);
      b[isBuy ? "buy" : "sell"] += size;
    }
    flush() { if (this.bar) { this.e.close(this.bar); this.bar = null; } }
  }
  return { Engine, Feed };
})();

// ---------- the box on the page ----------
if (typeof document !== "undefined") (() => {
  const API = "https://api.exchange.coinbase.com/products/BTC-USD", MIN = 15;
  // Coinbase's "side" is the resting order's side: "sell" means the taker BOUGHT
  const args = (m) => [+m.trade_id, Date.parse(m.time) / 1000, +m.price, +m.size, m.side === "sell"];
  const get = async (u) => { const r = await fetch(u, { cache: "no-store", signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
  const s = document.createElement("style");
  s.textContent = "#cmb{background:#0e1420;border:2px solid var(--line);border-radius:12px;padding:8px 10px;margin:8px 0}#cmb b.a{display:block;font:800 30px -apple-system,sans-serif;margin:2px 0}#cmb p{margin:0;font-size:13.5px}#cmb small{display:block;margin-top:5px;font-size:11px;color:var(--mut)}#cmb.up{border-color:var(--up)}#cmb.up b.a{color:var(--up)}#cmb.dn{border-color:var(--dn)}#cmb.dn b.a{color:var(--dn)}";
  document.head.append(s);
  const d = document.createElement("div"); d.id = "cmb";
  d.innerHTML = '<span class="lbl">4 CHARTS · ONE ANSWER</span><b class="a" id="cmbA">LOADING…</b><p id="cmbW"></p><small>1-minute candles. Where price is headed from here, not whether it beats the target. Not proven.</small>';
  (document.getElementById("cb") || document.getElementById("fair")).before(d);
  const $id = (x) => document.getElementById(x), mark = (v) => (v > 0 ? "▲" : v < 0 ? "▼" : "—");
  let feed = null, ws = null, heard = 0, gen = 0;
  function show() {
    const o = feed?.e.out, stale = Date.now() - heard > 15000;
    d.className = !o || stale || !o.call ? "" : o.call > 0 ? "up" : "dn";
    $id("cmbA").textContent = stale || !o ? "LOADING…" : o.call > 0 ? "UP" : o.call < 0 ? "DOWN" : "NO BET";
    $id("cmbW").textContent = !o || stale ? "" : `Order flow ${mark(o.flow)}${o.score == null ? "" : " " + (o.score > 0 ? "+" : "") + Math.round(o.score)} · UT Bot ${mark(o.ut)} · Blocks ${mark(o.zones)}${o.why ? " · " + o.why : ""}`;
  }
  async function load(my, held) {
    const cut = Math.floor(Date.now() / 60000) * 60 - MIN * 60, pages = [];
    const candles = (await get(API + "/candles?granularity=60")).filter((k) => k[0] < cut).sort((a, b) => a[0] - b[0]);
    for (let after = null, n = 0; n < 80; n++) {
      const page = await get(API + "/trades?limit=1000" + (after ? "&after=" + after : ""));
      if (my !== gen) return;
      if (!page.length) break;
      pages.push(...page.map(args));
      after = Math.min(...page.map((m) => +m.trade_id));
      if (Date.parse(page[page.length - 1].time) / 1000 < cut) break;
    }
    const f = new COMBO.Feed(new COMBO.Engine());
    for (const [t, l, h, o, c] of candles) f.e.close({ t, o, h, l, c });
    for (const p of pages.filter((p) => p[1] >= cut).sort((a, b) => a[0] - b[0])) f.trade(...p);
    for (const p of held) f.trade(...p);
    if (my !== gen) return;
    held.length = 0; feed = f; show();
  }
  function connect() {
    const my = ++gen, held = []; feed = null;
    ws = new WebSocket("wss://ws-feed.exchange.coinbase.com");
    ws.onopen = () => { ws.send(JSON.stringify({ type: "subscribe", product_ids: ["BTC-USD"], channels: ["matches", "heartbeat"] })); load(my, held).catch(() => ws.close()); };
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (my !== gen) return; heard = Date.now(); if (m.type !== "match") return; if (feed) feed.trade(...args(m)); else held.push(args(m)); };
    ws.onclose = () => { if (my === gen) setTimeout(connect, 3000); }; // a hole in the trades: start over
  }
  heard = Date.now(); connect();
  setInterval(() => {
    if (feed?.bar && Date.now() / 1000 >= feed.bar.t + 61) feed.flush();
    if (Date.now() - heard > 20000) { heard = Date.now(); ws.close(); }
    show();
  }, 1000);
})();
