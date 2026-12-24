// The BUY / SELL chart (owner, Dec 24 2026: "Make me a chart that has this engine with buy sell and I'll test it also"): the same page, the same rules
// (fireworks-core.js) and the same score as Fireworks, drawn as 5-second candles with the fake money's buys and sells on them. Drawing only.
(function (root) {
  "use strict";
  const SEC = 5, KEEP = 400, STEP = 6, AXIS = 58, FONT = '"Saira Condensed",system-ui,sans-serif';
  const UP = "#26a69a", DOWN = "#ef5350", TWAP = "#5cd6ff", AIM = "#ffcc5c", INK = "#f1f4fb", HAZE = "#93a1bb", GRID = "#1e2a45", NIGHT = "#03050c";
  const money = (v) => "$" + Math.round(v).toLocaleString("en-US");

  class Candles {
    constructor(canvas) {
      Object.assign(this, { cv: canvas, c: canvas.getContext("2d"), candles: [], marks: [], bells: [], range: [], top: 0, mid: 0, hover: null, act: null });
      canvas.style.touchAction = "none";
      const at = (e) => { const r = canvas.getBoundingClientRect(); this.hover = { x: e.clientX - r.left, y: e.clientY - r.top }; }, off = () => { this.hover = null; };
      canvas.addEventListener("pointerdown", at); canvas.addEventListener("pointermove", at); for (const k of ["pointerup", "pointerleave", "pointercancel"]) canvas.addEventListener(k, off);
    }
    bar(t) { // the candle this moment belongs to
      const at = Math.floor(t / SEC) * SEC, a = this.candles; let i = a.length - 1; while (i >= 0 && a[i].t > at) i--;
      if (i >= 0 && a[i].t === at) return a[i];
      const b = { t: at, live: false, o: 0, h: 0, l: 0, c: 0, twap: 0, buy: 0, sell: 0 }; a.splice(i + 1, 0, b); if (a.length > KEEP) a.shift(); return b;
    }
    put(t, px) { const b = this.bar(t); if (!b.o) b.o = b.h = b.l = px; b.h = Math.max(b.h, px); b.l = Math.min(b.l, px); b.c = px; return b; }
    price(t, twap, px) { const b = this.put(t, px); b.twap = twap; b.live = true; }
    trade(t, px, size, buy) { const b = px ? this.put(t, px) : this.bar(t); if (px) b.live = true; buy ? (b.buy += size) : (b.sell += size); } // no px: the line is BRTI, Coinbase only gives the volume
    fill(points) { for (const [t, twap, px] of points) if (!this.bar(t).live) this.put(t, px).twap = twap; } // minutes the page missed: never over a candle it saw itself
    note(e, t) {
      if (e.k !== "own" && e.k !== "sold" && e.k !== "end") return;
      const last = this.candles[this.candles.length - 1], m = { t, k: { own: "buy", sold: "sell", end: "end" }[e.k], side: e.side, c: e.k === "own" ? e.paid : e.now, usd: e.usd, px: last ? last.c : 0 };
      if (m.k === "buy" && this.act && this.act.k === "sell" && t - this.act.t < 1.5) m.after = this.act; // sold one side and bought the other in the same look
      this.marks.push(m); if (this.marks.length > 40) this.marks.shift(); this.act = m;
    }

    size() {
      const D = Math.min(3, root.devicePixelRatio || 1), W = this.cv.clientWidth, H = this.cv.clientHeight; if (W < 60 || H < 60) return false;
      if (this.W !== W || this.H !== H || this.D !== D) { Object.assign(this, { W, H, D }); this.cv.width = Math.round(W * D); this.cv.height = Math.round(H * D); }
      return true;
    }
    line(x0, y0, x1, y1, color, width = 1, dash) { const c = this.c; c.beginPath(); c.setLineDash(dash || []); c.moveTo(x0, y0); c.lineTo(x1, y1); c.strokeStyle = color; c.lineWidth = width; c.stroke(); c.setLineDash([]); }
    text(s, x, y, color = HAZE, size = 13, align = "left") { const c = this.c; c.font = `600 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = "middle"; c.lineWidth = 3; c.strokeStyle = NIGHT; c.strokeText(s, x, y); c.fillStyle = color; c.fillText(s, x, y); c.textAlign = "left"; }
    tag(s, y, color) { const c = this.c, x = this.W - AXIS; c.fillStyle = color; c.fillRect(x, y - 9, AXIS, 18); c.font = `700 14px ${FONT}`; c.textBaseline = "middle"; c.fillStyle = NIGHT; c.fillText(s, x + 4, y + 1); }

    draw(t, show, target) {
      if (!this.size()) return; const c = this.c, { W, H, D } = this;
      c.setTransform(D, 0, 0, D, 0, 0); c.fillStyle = NIGHT; c.fillRect(0, 0, W, H);
      const right = W - AXIS, shown = Math.max(12, Math.floor((right - 8) / STEP)), end = Math.floor(t / SEC) * SEC, bars = this.candles.filter((b) => b.c && b.t > end - shown * SEC && b.t <= end); if (!bars.length) return;
      const top = Math.min(this.top + 8, H * 0.45), vol = Math.round((H - top) * 0.16), bottom = H - vol - 20, last = bars[bars.length - 1];
      let lo = 1e12, hi = 0; for (const b of bars) { lo = Math.min(lo, b.l, b.twap || b.l); hi = Math.max(hi, b.h, b.twap || b.h); }
      const span = Math.max(hi - lo, 30); if (target && target > lo - span && target < hi + span) { lo = Math.min(lo, target); hi = Math.max(hi, target); }
      const pad = Math.max(30 - (hi - lo), 0) / 2 + (hi - lo) * 0.08 + 2; lo -= pad; hi += pad; this.range = [lo, hi];
      const Y = (p) => bottom - ((p - lo) / (hi - lo)) * (bottom - top), X = (at) => right - 8 - ((end - at) / SEC) * STEP - STEP / 2;
      const step = [5, 10, 25, 50, 100, 250, 500, 1000].find((s) => (hi - lo) / s <= 5) || 2000;
      for (let p = Math.ceil(lo / step) * step; p < hi; p += step) { this.line(0, Y(p), right, Y(p), GRID); this.text(money(p), right + 4, Y(p)); }
      for (let m = Math.ceil((end - shown * SEC) / 60) * 60; m <= end; m += 60) if (X(m) > 18) this.text(new Date(m * 1000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/ ?[AP]M/, ""), X(m), H - 10, HAZE, 12, "center");
      for (const b of this.bells) if (X(b) > 0) { this.line(X(b), top, X(b), H - 20, HAZE, 1, [2, 5]); this.text("New round", X(b) + 4, top + 8, HAZE, 12); }
      const most = Math.max(1e-9, ...bars.map((b) => b.buy + b.sell));
      for (const b of bars) {
        const x = X(b.t), up = b.c >= b.o, color = up ? UP : DOWN, y0 = Y(Math.max(b.o, b.c)), y1 = Y(Math.min(b.o, b.c)), w = STEP - 2;
        this.line(x, Y(b.h), x, y0, color); this.line(x, y1, x, Y(b.l), color);
        if (up) { c.strokeStyle = color; c.lineWidth = 1; c.strokeRect(x - w / 2 + 0.5, y0, w - 1, Math.max(1, y1 - y0)); } else { c.fillStyle = color; c.fillRect(x - w / 2, y0, w, Math.max(1, y1 - y0)); } // hollow up, solid down, like his finplot
        const all = b.buy + b.sell; if (all) { const h = (all / most) * vol, hb = h * (b.buy / all), base = H - 20; c.globalAlpha = 0.75; c.fillStyle = DOWN; c.fillRect(x - w / 2, base - h, w, h - hb); c.fillStyle = UP; c.fillRect(x - w / 2, base - hb, w, hb); c.globalAlpha = 1; }
      }
      c.beginPath(); let on = false; for (const b of bars) if (b.twap) { on ? c.lineTo(X(b.t), Y(b.twap)) : c.moveTo(X(b.t), Y(b.twap)); on = true; } c.strokeStyle = TWAP; c.lineWidth = 2; c.stroke();
      if (target) { const inside = target >= lo && target <= hi, y = inside ? Y(target) : target > hi ? top : bottom; if (inside) this.line(0, y, right, y, AIM, 1.5, [7, 5]); this.text(`Target ${money(target)}${inside ? "" : target > hi ? " ↑" : " ↓"}`, 6, y - 9, AIM, 14); }
      // what the fake money did: ▲ bought UP, ▼ bought DOWN, ● sold
      const seen = this.marks.filter((m) => X(Math.floor(m.t / SEC) * SEC) > 6);
      seen.forEach((m, i) => {
        const at = Math.floor(m.t / SEC) * SEC, b = bars.find((x) => x.t === at), x = X(at), up = m.side === "YES", price = m.px || (b && b.c); if (!price) return;
        const y = m.k !== "buy" ? Y(price) : up ? Math.min(bottom - 6, Y(b ? b.l : price) + 13) : Math.max(top + 6, Y(b ? b.h : price) - 13);
        c.beginPath();
        if (m.k !== "buy") c.arc(x, y, 5.5, 0, 7); else { const d = up ? -1 : 1; c.moveTo(x, y + 7 * d); c.lineTo(x - 7, y - 6 * d); c.lineTo(x + 7, y - 6 * d); c.closePath(); }
        c.fillStyle = m.k !== "buy" ? INK : up ? UP : DOWN; c.strokeStyle = NIGHT; c.lineWidth = 2; c.stroke(); c.fill();
        if (i >= seen.length - 6) { const s = m.k !== "buy" ? `${m.k === "end" ? (m.c ? "WON" : "LOST") : `SELL ${Math.round(m.c)}¢`} ${m.usd >= 0 ? "+" : "−"}${money(Math.abs(m.usd))}` : `BUY ${up ? "UP" : "DOWN"} ${Math.round(m.c)}¢`; this.text(s, Math.min(right - 4, Math.max(46, x)), y + (m.k !== "buy" ? -15 : up ? 17 : -17), INK, 14, x > right - 60 ? "right" : "center"); }
      });
      const now = last.c; this.line(0, Y(now), right, Y(now), HAZE, 1, [1, 3]); this.tag(money(now), Y(now), last.c >= last.o ? UP : DOWN);
      const h = this.hover; // press and slide to read a candle
      if (h && h.x < right) { const b = bars.reduce((p, q) => (Math.abs(X(q.t) - h.x) < Math.abs(X(p.t) - h.x) ? q : p)), x = X(b.t); this.line(x, top, x, H - 20, HAZE, 1, [3, 3]); this.line(0, h.y, right, h.y, HAZE, 1, [3, 3]); const all = b.buy + b.sell;
        this.text(`${new Date(b.t * 1000).toLocaleTimeString("en-US")}  O ${money(b.o)}  H ${money(b.h)}  L ${money(b.l)}  C ${money(b.c)}${all ? `  ${Math.round((100 * b.buy) / all)}% buying` : ""}`, 6, bottom + 2, INK, 13); }
    }
  }
  root.Candles = Candles;
})(typeof self !== "undefined" ? self : globalThis);
