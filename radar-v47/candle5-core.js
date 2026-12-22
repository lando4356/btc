// CANDLE 5 (/candle5): the scan rule, shared by the page and bot/test/candle5.check.mjs. No network, no DOM.
// Chance(YES) = logistic on six numbers from CLOSED Coinbase candles + the live price vs Kalshi's target.
// Weights were fitted on Nov 26 - Dec 8 2026 rounds only; see PROGRESS.md ("CANDLE 5") for how it scored after that.
export const W = [0.8382720563, 0.8291355305, -0.0022881452, 0.0479242131, -0.1156565325, -0.0300062673];
export const SCANS = [840, 720, 600, 480, 360, 300, 240, 180, 120, 90, 60]; // seconds left when a scan happens (as tested)
export const EDGE = 0.08, MIN_PRICE = 0.55, MAX_PRICE = 0.93, CUSHION = 0.06, FILL_SECONDS = 30;
const clip = (x, a, b) => Math.max(a, Math.min(b, x));
export const fee = (p) => Math.ceil(+(7 * p * (1 - p)).toFixed(6)) / 100; // Kalshi taker fee on one contract, rounded up to the cent
export function ema(v, n) { const k = 2 / (n + 1); let e = v[0]; const o = [e]; for (let i = 1; i < v.length; i++) o.push(e += k * (v[i] - e)); return o; }
// c5 / c1: [startSec, open, high, low, close], oldest first. Only candles that had closed by `s` are used.
export function read(c5, c1, s, left, btc, strike) {
  const a = c5.filter((c) => c[0] + 300 <= s), m = c1.filter((c) => c[0] + 60 <= s).slice(-31);
  if (a.length < 60 || m.length < 31) return { ok: false, why: "loading candles" };
  if (a.at(-1)[0] !== (Math.floor(s / 300) - 1) * 300 || m.at(-1)[0] < (Math.floor(s / 60) - 2) * 60) return { ok: false, why: "candles are behind" };
  if (!(btc > 0) || !(strike > 0)) return { ok: false, why: "waiting for price" };
  const cl = a.map((c) => c[4]), n = cl.length, e9 = ema(cl, 9)[n - 1], e21 = ema(cl, 21)[n - 1];
  let up = null, dn = null;
  for (let i = 1; i < n; i++) { const d = cl[i] - cl[i - 1], u = Math.max(d, 0), w = Math.max(-d, 0); up = up == null ? u : up + (u - up) / 14; dn = dn == null ? w : dn + (w - dn) / 14; }
  const rsi = up + dn > 0 ? 100 * up / (up + dn) : 50;
  let atr = 0; for (let i = n - 14; i < n; i++) atr += (Math.max(a[i][2], cl[i - 1]) - Math.min(a[i][3], cl[i - 1])) / 14;
  const df = m.slice(1).map((c, i) => c[4] - m[i][4]), av = df.reduce((x, y) => x + y, 0) / 30;
  const sd = Math.sqrt(df.reduce((x, y) => x + (y - av) ** 2, 0) / 29) / Math.sqrt(60);
  if (!(atr > 0)) return { ok: false, why: "market not moving" };
  const T = Math.max(left - 40, 15), gap = btc - strike, m3 = cl[n - 1] - cl[n - 4], body = cl[n - 1] - a[n - 1][1]; // -40: Kalshi settles on the last minute's average
  const x = [gap / (Math.max(sd, 0.5) * Math.sqrt(T)), gap / (atr * 0.62 * Math.sqrt(T / 300)), (e9 - e21) / atr, (rsi - 50) / 20, m3 / atr, body / atr];
  const p = 1 / (1 + Math.exp(-x.reduce((t, v, i) => t + W[i] * clip(v, -5, 5), 0)));
  return { ok: true, p, sigT: Math.max(sd, 0.5) * Math.sqrt(T), gap, atr, e9, e21, rsi, m3 };
}
// yesAsk / noAsk in dollars. Returns the better side, its edge after the fee, and the most worth paying.
export function decide(p, yesAsk, noAsk) {
  const mk = (side, chance, ask) => ({ side, chance, ask, edge: ask > 0 && ask < 1 ? chance - ask - fee(ask) : -1, max: ask > 0 && ask < 1 ? Math.min(MAX_PRICE, Math.floor((chance - fee(ask) - CUSHION) * 100 + 1e-6) / 100) : 0 });
  const y = mk("YES", p, yesAsk), n = mk("NO", 1 - p, noAsk), b = y.edge >= n.edge ? y : n;
  b.buy = b.edge >= EDGE && b.ask >= MIN_PRICE && b.ask <= MAX_PRICE;
  b.why = b.buy ? "" : b.edge < EDGE ? "price is fair, nothing cheap" : b.ask < MIN_PRICE ? "long shot, skip" : "costs too much for what it pays";
  return b;
}
// Shape of the last closed 5-minute candles. Shown on the page only: patterns alone lost money in the test, so they never make a call.
export function pattern(c5, s) {
  const a = c5.filter((c) => c[0] + 300 <= s).slice(-2); if (a.length < 2) return null;
  const [p, c] = a, up = (k) => k[4] >= k[1], body = Math.abs(c[4] - c[1]), rng = c[2] - c[3] || 1e-9, top = c[2] - Math.max(c[1], c[4]), bot = Math.min(c[1], c[4]) - c[3], pb = Math.abs(p[4] - p[1]);
  const o = { candle: up(c) ? "Green" : "Red", up: up(c), name: "None", dir: null };
  if (up(c) !== up(p) && body > pb && (up(c) ? c[4] > p[1] && c[1] <= p[4] : c[4] < p[1] && c[1] >= p[4])) return { ...o, name: up(c) ? "Bullish engulfing" : "Bearish engulfing", dir: up(c) };
  if (body < rng * 0.1) return { ...o, name: "Doji" };
  if (bot > body * 2 && top < body) return { ...o, name: "Hammer", dir: true };
  if (top > body * 2 && bot < body) return { ...o, name: "Shooting star", dir: false };
  return o;
}
// Second opinions on a call: do 5 published signals lean the same way? In the past test buys with 4-5 agreeing made +9.7c (103 buys), 0-3 agreeing -0.5c (69).
// Found after looking, so it only labels a call strong or weak; it never blocks one. flow = (buys - sells) / total over the last minute on Coinbase, -1..1.
export function checks(c5, c1, s, btc, rsi, flow) {
  const a = c5.filter((c) => c[0] + 300 <= s).slice(-20).map((c) => c[4]), m = c1.filter((c) => c[0] + 60 <= s), at = (k) => m.at(-1 - k)?.[4] ?? btc, av = a.reduce((x, y) => x + y, 0) / a.length;
  return [["3-min move", Math.sign(btc - at(3))], ["Order flow", Math.sign(flow)], ["RSI side", Math.sign(rsi - 50)], ["Bollinger side", Math.sign(btc - av)], ["Last 15 min", Math.sign(btc - at(15))]];
}
