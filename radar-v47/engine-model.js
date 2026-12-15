// Calls engine math (shared by the Worker and the backtest). Pure functions, no I/O.
// Fair chance of "Up" for a Polymarket BTC 15-min window = P(BTC at close >= price to beat),
// from: distance to the price to beat, time left, how jumpy BTC is now, and the gap between
// the exchange price we see and the settlement feed (Chainlink).

export const FEE_RATE = 0.05; // Polymarket docs: BTC 5m/15m taker fee = shares * 0.05 * p * (1-p)
export const fee = (p) => FEE_RATE * p * (1 - p); // $ per share, taker only

// Abramowitz-Stegun normal CDF
export function normCdf(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804014327 * Math.exp(-x * x / 2);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - p : p;
}

// Per-second variance of log price from 1-minute closes (oldest first), EWMA with half-life in minutes.
export function varPerSec(closes, halfLifeMin = 30) {
  if (!closes || closes.length < 3) return null;
  const lam = Math.pow(0.5, 1 / halfLifeMin);
  let v = null;
  for (let i = 1; i < closes.length; i++) {
    const r = Math.log(closes[i] / closes[i - 1]);
    v = v == null ? r * r : lam * v + (1 - lam) * r * r;
  }
  return v / 60;
}

// P(Up). volScale stretches the volatility (fat tails / underestimate), basisUsd is the
// typical $ gap between our price and the settlement feed at the close.
export function fairUp({ price, beat, secsLeft, vps, volScale = 1, basisUsd = 0 }) {
  if (!(price > 0 && beat > 0) || vps == null) return null;
  const tl = Math.max(0, secsLeft);
  const varLog = vps * volScale * volScale * tl + Math.pow(basisUsd / price, 2);
  if (varLog <= 0) return price >= beat ? 1 : 0;
  const z = Math.log(price / beat) / Math.sqrt(varLog);
  return Math.min(0.999, Math.max(0.001, normCdf(z)));
}

// Entry rule: buy a side when its ask is below its fair chance by more than fee + margin.
export function entrySignal({ fairUpP, upAsk, downAsk, margin = 0.05, minPrice = 0.05, maxPrice = 0.95 }) {
  if (fairUpP == null) return null;
  const cands = [];
  if (upAsk != null && upAsk >= minPrice && upAsk <= maxPrice) cands.push({ side: "Up", ask: upAsk, fair: fairUpP, edge: fairUpP - upAsk - fee(upAsk) });
  if (downAsk != null && downAsk >= minPrice && downAsk <= maxPrice) cands.push({ side: "Down", ask: downAsk, fair: 1 - fairUpP, edge: 1 - fairUpP - downAsk - fee(downAsk) });
  const best = cands.sort((a, b) => b.edge - a.edge)[0];
  return best && best.edge >= margin ? best : null;
}

// Exit rule while holding `side` bought at `entry`: sell when the bid has caught up with the
// fair chance (nothing left to gain by holding), or when fair value falls below what we paid
// by `stop` (the reason for the bet is gone). Otherwise hold.
export function exitSignal({ fairSide, bid, entry, stop = 0.1, take = 0 }) {
  if (fairSide == null || bid == null) return null;
  if (fairSide < entry - stop) return "stop";
  if (bid - fee(bid) >= fairSide + take) return "take";
  return null;
}

// ---------------------------------------------------------------------------------------------
// Settlement-aware pricing (Polymarket rule since 2026-08-07, from venue metadata + research):
//   Up  iff  mean(Chainlink BTC over the last 60 s before close) >= mean(over the 60 s before open)
// The price to beat is that opening average. Inside the last 60 s part of the closing average is
// already printed ("locked"), so the remaining uncertainty shrinks like rem^1.5, not rem^0.5.
//   before the settle window:  M = spot - beat,                    sd = sig * sqrt(s + W/3)  (s = secs until it opens)
//   inside it:                 M = locked + rem*spot - W*beat,      sd = sig * sqrt(rem^3 / 3)  (price-seconds)
// sig is $ per sqrt(second). basisUsd = typical gap between our exchange price and Chainlink.
export const SETTLE_W = 60;
export function settleZ({ spot, beat, secsLeft, sigUsd, lockedSum = 0, lockedN = 0, basisUsd = 0, W = SETTLE_W }) {
  if (!(spot > 0 && beat > 0 && sigUsd > 0)) return null;
  if (secsLeft > W) {
    const s = secsLeft - W;
    const sd = Math.sqrt(sigUsd * sigUsd * (s + W / 3) + basisUsd * basisUsd);
    return (spot - beat) / sd;
  }
  const rem = Math.max(0, secsLeft);
  const lockedSecs = W - rem;
  const locked = lockedN > 0 ? (lockedSum / lockedN) * lockedSecs : spot * lockedSecs; // fill gaps with the mean seen
  const M = locked + rem * spot - W * beat;
  const sd = Math.sqrt(sigUsd * sigUsd * Math.pow(rem, 3) / 3 + Math.pow(basisUsd * W, 2));
  return M / sd;
}
export const fairFromZ = (z) => (z == null ? null : Math.min(0.999, Math.max(0.001, normCdf(z))));
