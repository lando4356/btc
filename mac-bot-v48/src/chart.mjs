// CHART READER (owner Dec 22: "you have all tool indicators ... and don't use any of it"). Reads the live chart the way he trades it: a real burst on the
// fast feed that Kalshi has not caught up with, confirmed by the other tools, bought cheap, ridden, and cashed once the move stops. Fake money only.
// Why these: on 1,895 recorded rounds, tested only on unseen days, reading the whole chart cut the loss per bet from about -10% to about -3%. Not proven to win.
import { clamp } from "./stats.mjs";
export const C = { burst: 1.8, minMove: 10, lag: 3, need: 4, minAsk: 10, maxAsk: 65, minLeft: 45, good: 0.35, keep: 0.65 };
export const TOOLS = ["Trend", "Breakout", "Volume", "Futures", "Order book", "Kalshi's book"];
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

// the slow part, once a second: trend and range from the last 5 minutes (the newest 10 s are left out of the range, so a burst can break it)
export function backdrop(at, sec) {
  const p = []; for (let k = 300; k >= 1; k--) { const v = at(sec - k); if (v != null) p.push(v); } if (p.length < 90) return null;
  const old = p.slice(0, -10); return { fast: mean(p.slice(-30)), slow: mean(p.slice(-180)), hi: Math.max(...old), lo: Math.min(...old) };
}
// the fast part, every look. sig = dollars BTC normally moves in one second
export function read({ price, p5, p10, p30, sig, bg, leans, worth, moved, top }) {
  if (price == null || !bg || !(sig > 0) || p10 == null || p30 == null || !top) return null;
  const a = (price - p10) / (sig * Math.sqrt(10)), b = (price - p30) / (sig * Math.sqrt(30)), m = Math.abs(a) >= Math.abs(b) ? a : b, dir = Math.sign(m), move = Math.abs(m === a ? price - p10 : price - p30);
  if (!dir) return null; const L = (i) => (leans?.[i] ?? 0) * dir;
  const ok = [(bg.fast - bg.slow) * dir > 0, dir > 0 ? price > bg.hi : price < bg.lo, L(0) > 0.2 && L(1) > -0.2, L(2) > 0.1, L(4) > 0.1, L(5) > 0.1], yes = ok.filter(Boolean).length;
  const side = dir > 0 ? "yes" : "no", ask = side === "yes" ? top.yesAsk : top.noAsk, lag = worth == null || moved == null ? null : (worth - moved) * dir, still = p5 == null || (price - p5) * dir > 0;
  const no = Math.abs(m) < C.burst || move < C.minMove ? "no big move" : !still ? "the move already stopped" : yes < C.need ? `big move, but only ${yes} of ${TOOLS.length} tools agree` : lag == null || lag < C.lag ? "big move, but Kalshi already caught up" : ask == null || ask < C.minAsk || ask > C.maxAsk ? "big move, but the price is out of range" : null;
  return { side, dir, burst: Math.abs(m), move, ok, yes, lag, ask, buy: !no, why: no || "buy" };
}
// when to cash. gain = % made right now after both fees (0.35 = 35%); t remembers the best gain and where BTC was before the burst
export function cash(t, { price, bid, gain, sig, left }) {
  const s = t.side === "yes" ? 1 : -1; t.bestGain = Math.max(t.bestGain ?? -1, gain); t.bestPx = Math.max(t.bestPx ?? -1e12, price * s);
  const back = t.bestPx - price * s, turn = clamp(3 * sig, 8, 40);
  if (left < 20) return "round is ending"; if (bid >= 95) return "almost full price";
  if (left < 60 && gain >= C.good) return "last minute, took the win";
  if (t.bestGain >= C.good && gain > 0 && (back >= turn || gain <= t.bestGain * C.keep)) return "big win, the move stopped";
  if ((price - t.from) * s <= 0) return "the whole move came back"; // the reason for the trade is gone
  return null;
}
