// THE ENGINES: eight engines read TAKEOFF's live feeds, each leans -1 (down) .. +1 (up). An engine earns its vote: every 5 s its last lean is checked
// against where the fast lead really went, and its trust is (hits above a coin flip). Grading on the all-exchange average would flatter them: slow venues catch up late. The core moves BTC's price by what the trusted engines expect,
// then works out the real chance there (CANDLE 5's rule). Buy = that chance is 3c+ over Kalshi's price and fee.
export const H = 5, PRIOR = 40, fee = (a) => 0.07 * a * (1 - a), clamp = (x, a = -1, b = 1) => Math.max(a, Math.min(b, x));
export const trust = (e) => clamp((2 * (e.h + PRIOR / 2)) / (e.n + PRIOR) - 1, 0, 0.6);
export function grade(e, lean, move) { if (lean == null || Math.abs(lean) < 0.2 || Math.abs(move) < 2) return; e.n++; if (Math.sign(lean) === Math.sign(move)) e.h++; if (e.n > 600) { e.n *= 0.5; e.h *= 0.5; } } // older results fade
export const shift = (leans, st, sig) => clamp(leans.reduce((s, l, i) => s + (l ?? 0) * trust(st[i]), 0), -1.5, 1.5) * sig * Math.sqrt(H);
export function pick(p, up, dn) { const m = (side, c, q) => ({ side, chance: c, ask: q.ask, edge: q.ask > 0 && q.ask < 1 ? c - q.ask - fee(q.ask) : -1 }), a = m("UP", p, up), b = m("DOWN", 1 - p, dn), x = a.edge >= b.edge ? a : b; x.buy = x.edge >= 0.03 && x.ask >= 0.05 && x.ask <= 0.9; return x; }
// the owner's exit (Dec 22): hold while the chart keeps moving your way, sell when it stops ($8 back from its best), or at 95c, or 20 s before the end
export function exit(t, px, bid, left) { const s = t.side === "UP" ? 1 : -1; t.best = Math.max(t.best ?? -1e9, px * s); if (left < 20) return "round is ending"; if (bid >= 0.95) return "almost full price"; if (t.best - px * s >= 8) return "it stopped moving"; return null; }
export const profit = (entry, out) => out - fee(out) - entry - fee(entry);
// head start: seconds from our chart making half of a jump to Kalshi's price making half of what that jump is worth (minus = Kalshi was first)
export function crossed(hist, from, dir, amt, t0, t1) { for (const [t, v] of hist) if (t >= t0 && t <= t1 && (v - from) * dir >= amt) return t; return null; }
export const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : null; };
