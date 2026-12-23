// FIREWORKS, the sky. Draws what fireworks-core.js decides, and decides nothing.
// Cyan = the TWAP (60-second average, what Kalshi pays on), thin white = Bitcoin. The tip stays put; the last 3 minutes slide off to the left, and the fireworks go with them.
// Two lights ride the tip, the YES above and the NO below, and each one's dollars count from the spot it was bought. Red = losing, amber = close, green = could be sold right now for a
// profit after fees. The thick stretch of line is the run since the green one was bought; the small dots are the losing one being bought again. YES fireworks go up into the sky, NO ones
// down into the water: a small one for every $25 more, a bigger one when a side turns green, a gold one for a call.
(function (root) {
  "use strict";
  const { usd } = root.FW, BACK = 180, STAY = 26, TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), FONT = `"Saira Condensed",system-ui,sans-serif`, KIND = { ring: [2.1, 22, 2.1], peony: [2, 27, 2.5], willow: [1.4, 52, 4] }; // drag, fall, seconds
  const GREEN = ["61,242,164", "150,245,96", "72,232,214"], RED = "255,107,133", GOLD = "255,204,92", HOT = "255,250,238", HAZE = "150,185,255", CYAN = "92,214,255";
  const heat = (a) => { const s = [[0, 255, 66, 92], [0.55, 255, 176, 72], [1, 61, 242, 164]], x = clamp(a, 0, 1), i = x < 0.55 ? 0 : 1, f = (x - s[i][0]) / (s[i + 1][0] - s[i][0]); return [1, 2, 3].map((k) => Math.round(s[i][k] + (s[i + 1][k] - s[i][k]) * f)).join(","); }, HEAT = Array.from({ length: 11 }, (_, i) => heat(i / 10));
  const rand = (s) => () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const made = {}, sprite = (rgb) => { if (made[rgb]) return made[rgb]; const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [at, a] of [[0, 1], [0.16, 0.42], [0.5, 0.09], [1, 0]]) r.addColorStop(at, `rgba(${rgb},${a})`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return (made[rgb] = c); };
  const money = (v) => (v < 0 ? "−$" : "+$") + Math.round(Math.abs(v)).toLocaleString("en-US"), cents = (v) => +v.toFixed(1) + "¢";

  class Sky {
    constructor(cv, still) { Object.assign(this, { cv, c: cv.getContext("2d"), still, q: 1, lag: 0, n: 0, top: 84, track: [], at: {}, len: { YES: 24, NO: 24 } }); this.clear(); this.size(); }
    clear() { Object.assign(this, { dots: [], flags: [], bells: [], rise: [], bursts: [], smoke: [], fizz: [] }); }
    size() {
      const D = Math.min(2, root.devicePixelRatio || 1), W = this.cv.clientWidth, H = this.cv.clientHeight; if (W < 60 || H < 60) return false; const mid = Math.round(clamp(this.top + (H - this.top) * 0.5, 30, H - 26)); if (this.W === W && this.H === H && this.D === D && this.mid === mid) return true;
      Object.assign(this, { W, H, D, mid, hx: Math.round(W < 700 ? W - 122 : W * 0.74), band: clamp((H - this.top) * 0.12, 12, 70), unit: Math.min(W * 1.02, H * 0.95) }); this.pps = this.hx / BACK; this.cv.width = Math.round(W * D); this.cv.height = Math.round(H * D);
      const b = (this.back = document.createElement("canvas")), g = b.getContext("2d"), r = rand(11); b.width = this.cv.width; b.height = this.cv.height; g.scale(D, D);
      const s = g.createLinearGradient(0, 0, 0, H), at = Math.min(0.98, mid / H); for (const [a, c] of [[0, "#03050c"], [at * 0.6, "#070e20"], [at, "#1a2a55"], [Math.min(1, at + 0.001), "#0d1836"], [at + (1 - at) * 0.4, "#060c1c"], [1, "#03050c"]]) s.addColorStop(a, c); g.fillStyle = s; g.fillRect(0, 0, W, H);
      for (let i = 0; i < (W * mid) / 3600; i++) { g.fillStyle = `rgba(214,226,255,${0.12 + r() * 0.42})`; g.beginPath(); g.arc(r() * W, r() * mid * 0.86, 0.4 + r() * 0.6, 0, TAU); g.fill(); }
      for (let i = 0; i < 46; i++) { const y = mid + 8 + Math.pow(r(), 1.5) * (H - mid - 10), w = 14 + r() * 70 * (0.4 + (y - mid) / (H - mid)); g.fillStyle = `rgba(150,185,255,${0.025 + r() * 0.045})`; g.fillRect(r() * W - w / 2, y, w, 1); }
      return true;
    }
    X(t) { return this.hx - (this.t - t) * this.pps; }
    Y(p) { return this.mid - clamp((p - this.eye) * this.zoom, -this.band - 12, this.band + 12); }
    price(t, twap, px) { const h = this.track, l = h[h.length - 1]; if (l && t - l[0] < 0.4) { l[1] = twap; l[2] = px; } else h.push([t, twap, px]); while (h.length && t - h[0][0] > BACK + 20) h.shift(); }
    when(t) { const h = this.track; let i = h.length - 1; while (i > 0 && h[i][0] > t) i--; return h[i] ? h[i][1] : 0; } // where the TWAP was

    note(e, t) { // something just happened
      if (e.k === "buy") return void this.dots.push([t, this.when(t), e.side]); if (e.k === "own" || e.k === "sold") return void this.flags.push({ t, p: this.when(t), d: e.side === "YES" ? -1 : 1, rgb: e.k === "own" ? HOT : e.usd >= 0 ? GREEN[0] : RED, say: e.k === "own" ? `bought ${e.side} ${cents(e.paid)}` : `sold ${money(e.usd)}` });
      const from = this.at[e.side]; if (!from) return; const q = rand(++this.n * 7919), d = e.side === "YES" ? -1 : 1, call = e.k === "call", turn = e.k === "turn", room = Math.max(16, d < 0 ? from[1] - this.top : this.H - from[1] - 8);
      this.rise.push({ t, d, x0: from[0], y0: from[1], x: from[0] + (call ? -0.16 * this.hx : (q() - 0.74) * 0.42 * this.hx), y1: from[1] + d * room * (call ? 0.52 : 0.2 + q() * 0.62), dur: 0.22 + q() * 0.26, R: this.unit * (call ? 0.36 : turn ? 0.21 : e.usd % 100 === 0 ? 0.18 : 0.115 + q() * 0.04), kind: call ? "willow" : !turn && q() < 0.35 ? "ring" : "peony", rgb: call ? GOLD : GREEN[Math.floor(q() * 3)], call, say: call ? (d < 0 ? "UP" : "DOWN") : turn ? e.side : "+$" + e.usd, seed: this.n });
    }
    open(r, t) {
      const { R, kind, rgb } = r, q = rand(r.seed * 104729 + 7), [k, , L] = KIND[kind], n = Math.round((r.call ? 170 : 110) * this.q * clamp(R / 80, 0.6, 1.5)), vx = new Float32Array(n), vy = new Float32Array(n), tilt = q() * Math.PI, flat = 0.32 + q() * 0.68;
      for (let i = 0; i < n; i++) {
        const core = i % 5 === 0; let u, v;
        if (kind === "ring" && !core) { const a = (i / n) * TAU + q() * 0.05, cx = Math.cos(a), cy = Math.sin(a) * flat; u = cx * Math.cos(tilt) - cy * Math.sin(tilt); v = cx * Math.sin(tilt) + cy * Math.cos(tilt); } else { const z = q() * 2 - 1, a = q() * TAU, m = Math.sqrt(1 - z * z); u = m * Math.cos(a); v = m * Math.sin(a); }
        const sp = R * k * (core ? 0.42 : 0.94 + q() * 0.12); vx[i] = u * sp; vy[i] = v * sp;
      }
      const B = { ...r, x0: r.x, y: r.y1, t, n, vx, vy, L }; this.bursts.push(B); this.smoke.push({ x: r.x, y: r.y1, t: t + 0.3, r: R * 1.1, k: 0.07 }); if (this.onopen) this.onopen(B, clamp(r.x / this.W, 0, 1));
    }

    light(rgb, x, y, r, a, flat = 1) { if (a <= 0.004) return; const c = this.c; c.globalAlpha = Math.min(1, a); c.drawImage(sprite(rgb), x - r, y - r * flat, r * 2, r * 2 * flat); }
    sparks(b, t) {
      const c = this.c, T = t - b.t, [k, fall] = KIND[b.kind], g = ((fall * b.R) / 70) * (b.d < 0 ? 1 : 0.35), at = (i, s) => { const e = (1 - Math.exp(-k * s)) / k; return [b.x + b.vx[i] * e, b.y + b.vy[i] * e + (g * (s - e)) / k]; }, dim = Math.pow(1 - T / b.L, 2);
      this.light(b.rgb, b.x, b.y, b.R * 2.6, 0.3 * dim); if (b.d < 0) this.light(b.rgb, b.x, 2 * this.mid - b.y, b.R * 1.9, 0.2 * dim, 0.45); if (T < 0.2) this.light(HOT, b.x, b.y, b.R * 0.95, 1 - T / 0.2); // the sky's bursts shine on the water
      if (this.still) { c.globalAlpha = clamp(1 - T / b.L, 0, 1); c.strokeStyle = `rgb(${b.rgb})`; c.lineWidth = 2; c.beginPath(); c.arc(b.x, b.y, b.R * 0.8, 0, TAU); c.stroke(); return; }
      for (let j = 0; j < 3; j++) { // three batches that burn out one after another
        const f = T / (b.L * (0.74 + 0.13 * j)); if (f >= 1) continue; const a = f < 0.45 ? 1 : Math.pow(1 - (f - 0.45) / 0.55, 1.4), tick = Math.floor(t * 22) * 7, path = (d) => { c.beginPath(); for (let i = j; i < b.n; i += 3) { if (f > 0.5 && (i * 13 + tick) % 5 < 2) continue; const p = at(i, Math.max(0, T - d)), q = at(i, T); c.moveTo(p[0], p[1]); c.lineTo(q[0] + 0.01, q[1]); } };
        path(b.kind === "willow" ? 0.45 : 0.14); c.strokeStyle = `rgb(${T < 0.1 ? HOT : b.rgb})`; c.globalAlpha = a * 0.3; c.lineWidth = 3.4; c.stroke(); path(b.kind === "willow" ? 0.1 : 0.05 + 0.05 * f); c.globalAlpha = a; c.lineWidth = 1.9 - 0.8 * f; c.stroke();
        c.strokeStyle = `rgb(${HOT})`; c.globalAlpha = a * Math.pow(1 - f, 2) * 0.75; c.lineWidth = 0.9; c.stroke();
      }
    }
    glitter(b, t) { // what is left of a burst: it twinkles, then hangs there as a few faint stars until it slides off
      const c = this.c, T = t - b.t, k = KIND[b.kind][0], on = clamp((T - b.L * 0.45) / (b.L * 0.5), 0, 1), a = on * (0.24 + 0.74 * Math.pow(Math.max(0, 1 - T / STAY), 1.2)), sink = Math.min(T, 14) * 0.7 * (b.d < 0 ? 1 : 0.4), step = T < STAY * 0.6 ? 2 : 5; if (a <= 0.01) return; if (T < STAY) this.light(b.rgb, b.x, b.y + sink, b.R * 1.6, a * 0.13);
      if (this.still) return; c.fillStyle = `rgb(${b.rgb})`; for (let j = 0; j < 3; j++) { c.globalAlpha = a * (0.55 + 0.45 * Math.sin(t * 2.6 + j * 2.1 + b.seed)); c.beginPath(); for (let i = j * step; i < b.n; i += 3 * step) { const s = 0.7 + ((i * 7) % 5) * 0.17; c.rect(b.x + b.vx[i] / k - s, b.y + b.vy[i] / k + sink + ((i * 11) % 9) * 0.6 - s, s * 2, s * 2); } c.fill(); }
    }
    path(k, from = 0) { const c = this.c, h = this.track; let on = false; c.beginPath(); for (const p of h) { if (p[0] < from) continue; const x = this.X(p[0]), y = this.Y(p[k]); on ? c.lineTo(x, y) : c.moveTo(x, y); on = true; } if (h.length) c.lineTo(this.hx, this.Y(h[h.length - 1][k])); }
    stroke(rgb, w, a) { const c = this.c; c.strokeStyle = `rgb(${rgb})`; c.lineWidth = w; c.globalAlpha = a; c.stroke(); }
    chart(t, dt, show, target) {
      const h = this.track, c = this.c; let lo = 1e9, hi = 0; for (const p of h) if (p[0] > t - BACK) { lo = Math.min(lo, p[1], p[2]); hi = Math.max(hi, p[1], p[2]); } const z = (2 * this.band) / Math.max(hi - lo, 24), e = (hi + lo) / 2, f = this.zoom ? 1 - Math.exp(-dt * 2.5) : 1; this.zoom = (this.zoom || 0) + (z - (this.zoom || 0)) * f; this.eye = (this.eye || 0) + (e - (this.eye || 0)) * f;
      this.goal = target && Math.abs((target - this.eye) * this.zoom) < this.band + 11 ? this.Y(target) : null; if (this.goal != null) { c.setLineDash([2, 6]); c.beginPath(); c.moveTo(0, this.Y(target)); c.lineTo(this.hx, this.Y(target)); this.stroke(GOLD, 1.2, 0.6); c.setLineDash([]); }
      this.bells = this.bells.filter((b) => this.X(b) > -40); for (const b of this.bells) { c.beginPath(); c.moveTo(this.X(b), this.mid - this.band - 26); c.lineTo(this.X(b), this.mid + this.band + 26); this.stroke(HAZE, 1, 0.5); }
      this.path(2); this.stroke("235,241,255", 1, 0.42); this.path(1); this.stroke(CYAN, 7, 0.13); this.path(1); this.stroke(CYAN, 2.2, 0.95);
      this.dots = this.dots.filter((d) => this.X(d[0]) > 0); c.fillStyle = `rgb(${RED})`; c.globalAlpha = 0.62; for (const [s, p, side] of this.dots) { c.beginPath(); c.arc(this.X(s), this.Y(p) + (side === "YES" ? -8 : 8), 1.5, 0, TAU); c.fill(); }
      const b = show.lead && show.pair && show.pair[show.lead]; if (b) { const rgb = b.net >= 0 ? GREEN[0] : RED, x = this.X(b.t), y = this.Y(this.when(b.t)); this.path(1, b.t); this.stroke(rgb, 9, 0.2); this.path(1, b.t); this.stroke(rgb, 3.4, 0.95); if (x > 0) { c.beginPath(); c.arc(x, y, 5, 0, TAU); this.stroke(HOT, 1.8, 1); } }
    }
    rider(b, t, dt) { // a light on the tip, and what it is worth from the spot it was bought
      const c = this.c, d = b.side === "YES" ? -1 : 1, v = usd(b.net), win = b.net >= 0, x = this.hx, y0 = this.Y(this.track[this.track.length - 1][1]); this.len[b.side] += ((win ? 34 + 40 * clamp(v / 500, 0, 1) : 24) - this.len[b.side]) * (1 - Math.exp(-dt * 6));
      const y = clamp(y0 + d * this.len[b.side], this.top + 14, this.H - 26), up = clamp(b.up, 0, 1), rgb = win ? GREEN[0] : HEAT[Math.round(up * 5.4)]; this.at[b.side] = [x, y]; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y); this.stroke(rgb, 1.8, 0.8); this.light(rgb, x, y, 16 + 10 * up, 1); this.light(HOT, x, y, 5 + 3 * up, 1);
      if (win && !this.still && this.fizz.length < 170) for (let i = (18 + 46 * clamp(v / 700, 0, 1)) * dt * this.q; i > 0; i--) if (Math.random() < i) { const a = d * (Math.PI / 2) + (Math.random() - 0.5) * 2.1, s = 34 + Math.random() * 74; this.fizz.push([x, y, Math.cos(a) * s - this.pps, Math.sin(a) * s, t, 0.45 + Math.random() * 0.6, Math.random() < 0.3 ? HOT : Math.random() < 0.3 ? GOLD : rgb]); }
      return { b, x, y, d, v, rgb };
    }
    draw(t, show, target) {
      if (!this.size()) return; const c = this.c, dt = clamp(t - (this.t || t), 0, 0.1); this.t = t; if (dt > 0.03) this.lag++; else if (this.lag > 0) this.lag -= 0.5; if (this.lag > 50 && this.q > 0.55) { this.q = 0.55; this.lag = 0; } // a slow device gets fewer sparks
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.drawImage(this.back, 0, 0); c.setTransform(this.D, 0, 0, this.D, 0, 0); if (!this.track.length) return; c.globalCompositeOperation = "lighter"; c.lineCap = c.lineJoin = "round";
      this.smoke = this.smoke.filter((s) => t - s.t < 4.5); for (const s of this.smoke) { const a = t - s.t; if (a > 0) this.light(HAZE, s.x - a * this.pps, s.y - a * 5, s.r * (1 + a * 0.35), s.k * (1 - a / 4.5)); }
      for (const b of this.bursts) { b.x = b.x0 - (t - b.t) * this.pps; this.glitter(b, t); } this.chart(t, dt, show, target); const tags = show.pair && show.pair.YES ? [show.pair.YES, show.pair.NO].map((b) => this.rider(b, t, dt)) : [];
      this.fizz = this.fizz.filter((p) => t - p[4] < p[5]); for (const [x, y, u, v, s, L, rgb] of this.fizz) { const T = t - s, X = x + u * T, Y = y + v * T + 40 * T * T; c.beginPath(); c.moveTo(X, Y); c.lineTo(X - u * 0.045, Y - (v + 80 * T) * 0.045); this.stroke(rgb, 1.3, 1 - T / L); }
      this.rise = this.rise.filter((r) => { const f = (t - r.t) / r.dur; if (f >= 1) { this.open(r, r.t + r.dur); return false; } const e = 1 - (1 - f) * (1 - f), at = (g) => [r.x0 + (r.x - r.x0) * g, r.y0 + (r.y1 - r.y0) * g], p = at(e), q = at(Math.max(0, e - 0.35)); c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(p[0], p[1]); this.stroke(HOT, 2, 0.9); this.light(HOT, p[0], p[1], 12, 1); return true; });
      for (const b of this.bursts) { b.x = b.x0 - (t - b.t) * this.pps; if (t - b.t < b.L) this.sparks(b, t); } this.bursts = this.bursts.filter((b) => b.x > -b.R); this.words(t, tags);
    }
    words(t, tags) {
      const c = this.c, put = [], free = (x, y, w, h) => { if (put.some((q) => x < q[0] + q[2] && x + w > q[0] && y < q[1] + q[3] && y + h > q[1])) return false; put.push([x, y, w, h]); return true; }; c.globalCompositeOperation = "source-over"; c.shadowColor = "#03050c"; c.shadowBlur = 5; c.textAlign = "left";
      c.font = `500 14px ${FONT}`; c.globalAlpha = 0.8; c.fillStyle = "#93a1bb"; for (const b of this.bells) c.fillText("New window", this.X(b) + 5, this.mid - this.band - 17); if (this.goal != null) { c.fillStyle = `rgb(${GOLD})`; c.fillText("Target", 6, this.goal - 5); }
      for (const { b, x, y, d, v, rgb } of tags) { const s = `${b.side} ${money(v)}`; c.globalAlpha = 1; c.font = `700 21px ${FONT}`; put.push([x + 14, y - 16, c.measureText(s).width + 4, 38]); c.fillStyle = `rgb(${rgb})`; c.fillText(s, x + 15, y + (d < 0 ? 1 : 9)); c.font = `600 15px ${FONT}`; c.fillStyle = "#b9c5dc"; c.fillText(`from ${cents(b.paid)}`, x + 15, y + (d < 0 ? 17 : 25)); }
      c.textAlign = "center"; const lead = tags.find((g) => g.v >= 0); if (lead) { const x = this.X(lead.b.t), y = this.Y(this.when(lead.b.t)); if (x > 16 && x < this.hx - 14) { c.font = `600 15px ${FONT}`; c.fillStyle = "#fffaee"; c.globalAlpha = 1; c.fillText(cents(lead.b.paid), x, y - lead.d * 11 + (lead.d < 0 ? 10 : 0)); put.push([x - 16, y - 24, 32, 48]); } }
      for (const b of [...this.bursts].reverse()) { const T = t - b.t, a = clamp((T - 0.08) / 0.1, 0, 1) * (T < 2.4 ? 1 : b.call ? 0.9 : 0.6 * clamp((STAY - T) / 6, 0, 1)); if (a <= 0) continue; const s = T < 2.4 ? (b.call ? 34 : b.R > 60 ? 23 : 18) : b.call ? 21 : 14; c.font = `700 ${s}px ${FONT}`; const w = c.measureText(b.say).width, x = b.x, y = b.y + 6 + b.d * Math.min(T, 1.6) * 5; if (x < w / 2 || (!free(x - w / 2 - 2, y - s, w + 4, s + 4) && T > 0.6 && !b.call)) continue; c.globalAlpha = a; c.fillStyle = `rgb(${b.rgb})`; c.fillText(b.say, x, y); }
      this.flags = this.flags.filter((f) => this.X(f.t) > -50); c.font = `600 15px ${FONT}`; for (const f of [...this.flags].reverse()) { const x = this.X(f.t), y = this.Y(f.p) + (f.d < 0 ? -20 : 32), w = c.measureText(f.say).width; c.globalAlpha = 0.95; c.fillStyle = `rgb(${f.rgb})`; c.beginPath(); c.arc(x, this.Y(f.p), 3, 0, TAU); c.fill(); if (x > w / 2 && free(x - w / 2 - 2, y - 13, w + 4, 17)) c.fillText(f.say, x, y); }
      c.shadowBlur = 0; c.globalAlpha = 1; c.textAlign = "left";
    }
  }
  root.Sky = Sky;
})(self);
