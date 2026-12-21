// The last-minute long-shot rule (owner, Dec 20 2026, 8:19-8:22 PM CT):
//   "Last min on Kalshi bets get up to times 999 ... if the box can spot a quick change last second showing it finishing
//    up or down with huge multiplier I want it to bet 5 on it. It can't make any other bets period."
//   "Anytime in the last min it says 100 times to 1000 and show that side flipping and winning bet"
//   "Use the box that does the math on the finishing average that's on the page"
//
// The box (NOVA's "Final-minute settlement tracker", radar-v47/nova-app.js settlementView/settlementMath):
//   projected 60 s average = (elapsed s × average so far + remaining s × price now) ÷ 60, rounded to the cent;
//   it finishes UP / YES when that is >= the strike, else DOWN / NO.
// Here the price is the bot's 5-exchange settlement-index approximation (src/index.mjs) plus the gap it has MEASURED to
// Kalshi's real index (official strike / settlement values vs ours), because Kalshi settles on that index, not on one
// exchange. A bet needs: last 60 s, every elapsed second covered, that side priced 0.1-1¢ (pays 100x-1000x), and the box
// showing THAT side finishing as the winner by at least `marginDollars`. Size: $5 including Kalshi's fee. One bet a round.
export const LM_DEFAULTS = {
  betDollars: 5,        // per bet, Kalshi's fee included
  minAskCents: 0.1,     // 1000x
  maxAskCents: 1,       // 100x
  marginDollars: 2,     // the projected average must be past the strike by this much (set 0 for the box's exact flip)
  lastSeconds: 60,      // only in the final minute
  minSecondsLeft: 1,    // an order needs time to reach Kalshi
  minGapSamples: 4,     // measure the gap to Kalshi's index first (2 samples per round: open + close)
  minFeeds: 3,          // exchanges feeding the index
  maxBookAgeMs: 2000,   // Kalshi prices no older than this
  maxTriesPerRound: 3,  // only if an order filled nothing
};

export const kalshiFeeDollars = (count, priceCents) => { const p = priceCents / 100; return Math.ceil(0.07 * count * p * (1 - p) * 10000 - 1e-6) / 10000; };

// The box's math. avgSoFar = average of the elapsed seconds of the final minute (null if not fully covered).
export function projectFinish({ left, avgSoFar, elapsed, price, strike, gapMean = 0 }) {
  if (!(left > 0 && left <= 60) || !(price > 0) || !(strike > 0)) return null;
  if (elapsed > 0 && avgSoFar == null) return null; // incomplete average: the box shows WAIT
  const remaining = 60 - elapsed;
  const avg = elapsed > 0 ? avgSoFar + gapMean : 0, px = price + gapMean;
  const projected = (elapsed * avg + remaining * px) / 60, rounded = Math.round((projected + 1e-9) * 100) / 100;
  const needed = remaining > 0 ? (strike * 60 - elapsed * avg) / remaining : null;
  return { projected, rounded, margin: rounded - strike, side: rounded >= strike ? "yes" : "no", needed, elapsed, remaining };
}

// Contracts for $bet including the fee, at priceCents.
export function sizeFor(betDollars, priceCents) {
  let n = Math.floor(betDollars / (priceCents / 100));
  while (n > 0 && n * priceCents / 100 + kalshiFeeDollars(n, priceCents) > betDollars + 1e-9) n--;
  return n;
}

// One decision. top = { yesAsk, noAsk } in cents (fractional allowed), ages in ms.
export function decide({ cfg = LM_DEFAULTS, left, top, bookAgeMs, nFeeds, gapSamples, proj, cash, alreadyBet, tries = 0, stop = false }) {
  const c = { ...LM_DEFAULTS, ...cfg };
  if (stop) return { act: "none", why: "STOP file" };
  if (alreadyBet) return { act: "none", why: "already bet this round" };
  if (!(left <= c.lastSeconds)) return { act: "none", why: "not the last minute" };
  if (left < c.minSecondsLeft) return { act: "none", why: "too late to send" };
  if (tries >= c.maxTriesPerRound) return { act: "none", why: "tried enough this round" };
  if (nFeeds < c.minFeeds) return { act: "none", why: `only ${nFeeds} exchanges live` };
  if (gapSamples < c.minGapSamples) return { act: "none", why: `measuring the gap to Kalshi's index (${gapSamples}/${c.minGapSamples})` };
  if (!proj) return { act: "none", why: "box: incomplete average" };
  if (!top || bookAgeMs > c.maxBookAgeMs) return { act: "none", why: "Kalshi prices too old" };
  const side = proj.side, ask = side === "yes" ? top.yesAsk : top.noAsk;
  if (ask == null) return { act: "none", why: `nobody selling ${side === "yes" ? "UP" : "DOWN"}` };
  if (ask > c.maxAskCents + 1e-9) return { act: "none", why: `box says ${side === "yes" ? "UP" : "DOWN"}, but it costs ${ask}¢ (not a long shot)` };
  if (ask < c.minAskCents - 1e-9) return { act: "none", why: `${side} ask ${ask}¢ below ${c.minAskCents}¢` };
  if (Math.abs(proj.margin) < c.marginDollars) return { act: "none", why: `box flips to ${side === "yes" ? "UP" : "DOWN"} at ${ask}¢ but only $${Math.abs(proj.margin).toFixed(2)} past the strike (needs $${c.marginDollars})` };
  const count = sizeFor(c.betDollars, ask);
  if (count < 1) return { act: "none", why: "size rounds to 0" };
  const cost = count * ask / 100 + kalshiFeeDollars(count, ask);
  if (cash != null && cash < cost) return { act: "none", why: `cash $${cash.toFixed(2)} under the $${cost.toFixed(2)} bet` };
  return { act: "buy", side, askCents: ask, count, cost, payout: count, multiplier: Math.round(100 / ask) };
}

// Kalshi V2 order body on the YES book. Buy UP at a = bid YES at a; buy DOWN at a = ask (sell) YES at 100 - a.
export function orderBody({ ticker, side, askCents, count, id }) {
  const yes = side === "yes" ? askCents : 100 - askCents;
  return { ticker, client_order_id: id, side: side === "yes" ? "bid" : "ask", count: String(count), price: (Math.round(yes * 100) / 10000).toFixed(4), time_in_force: "immediate_or_cancel", self_trade_prevention_type: "taker_at_cross" };
}
