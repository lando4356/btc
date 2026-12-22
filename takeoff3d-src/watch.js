// The two things TAKEOFF was missing. Both only read; his engine's calls and feeds are untouched.
// 1. SKIP or BUY: a call is a BUY only when its price (plus Kalshi's fee) is 3c+ under the side's real chance (CANDLE 5's estimate: target, time left, speed).
// 2. CASH OUT: up 10c+, 10-second momentum $1.20/s+ against the bet, and the bid no longer cheap (at or above the real chance, less 2c); or the bid is 95c+.
// Tested on 1,832 recorded Kalshi rounds with TAKEOFF-like calls (no whale data): see PROGRESS.md.
export const MIN_EDGE = 0.03, UP_BY = 0.1, TURN = 1.2, TOP = 0.95;
const fee = (a) => 0.07 * a * (1 - a);
export const edgeOf = (chance, ask) => chance - ask - fee(ask);
export function cashOut({ entry, bid, chance, mom }) { // mom = $/s toward the bet's side
  if (!(bid > 0) || !(entry > 0)) return null;
  if (bid >= TOP && bid > entry) return "almost full price";
  if (bid >= entry + UP_BY && mom <= -TURN && bid - fee(bid) >= chance - 0.02) return "price is turning on you";
  return null;
}
export const net = (entry, out) => out - fee(out) - entry - fee(entry);
