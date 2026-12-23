// BLEND: the Kalshi Cockpit's bot, on Cloudflare (owner, Dec 23 2026: "Set it up on the real money bot in cloudflair", "can only bet 10 a bet"). Fake money.
// Our chance = how far BTC is past the target against how far it normally moves in the time left, mixed half and half with Kalshi's own price.
// One bet a round, $10 at most with the fee: a 55-93c side at least 2c under that chance after the fee, from 2 minutes in until the last minute.
// Held to Kalshi's result, like the Cockpit (owner: "Just run it how it is").
// 1,894 recorded rounds, held to the end: 1,748 bets, 70% won, -$0.09 +-0.30 a bet. NOT proven.
import { clamp } from "./stats.mjs";
import { takerFeeDollars } from "./fees.mjs";
import { round } from "./util.mjs";
export const B = { dollars: 10, start: 100, edge: 2, min: 55, max: 93, minLeft: 60, maxLeft: 780, slip: 1 };
const fee = (c) => Math.ceil(+(7 * (c / 100) * (1 - c / 100)).toFixed(9)); // cents a contract, rounded up like the Cockpit does
const cdf = (z) => { const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x), e = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return z >= 0 ? 0.5 + e / 2 : 0.5 - e / 2; };
const logit = (q) => { q = clamp(q, 0.005, 0.995); return Math.log(q / (1 - q)); };

// dollars per square-root second, from 5-second moves: the last minute, never below 60% of the last ten minutes
export function wiggle(at, sec) {
  const rms = (n) => { let s = 0, k = 0; for (let t = sec - n + 1; t <= sec; t++) { const a = at(t), b = at(t - 5); if (a != null && b != null) { s += (a - b) ** 2; k++; } } return k >= 45 ? Math.sqrt(s / k / 5) : null; }, a = rms(60), px = at(sec);
  return a == null || px == null ? null : Math.max(a, 0.6 * (rms(600) || 0), px * 2e-6);
}
export function chance({ price, strike, left, sig, flow = 0, mid }) { // the chance of Up
  if (!(price > 0 && strike > 0 && sig > 0) || mid == null) return null;
  return 1 / (1 + Math.exp(-(logit(cdf((price - strike) / (sig * Math.sqrt(Math.max(left - 40, 1))) + 0.0525 * flow)) + logit(mid)) / 2));
}
export function pick(p, top) { // the better side, if it is good enough to buy
  if (p == null || !top) return null; let best = null;
  for (const side of ["yes", "no"]) { const ask = side === "yes" ? top.yesAsk : top.noAsk, c = side === "yes" ? p : 1 - p; if (ask == null) continue; const ev = c * 100 - ask - fee(ask); if (!best || ev > best.ev) best = { side, ask, chance: c, ev }; }
  return best && best.ask >= B.min && best.ask <= B.max && best.ev >= B.edge ? best : null;
}
export const contracts = (ask) => Math.floor((B.dollars * 100) / (ask + B.slip + fee(ask))); // even at the worst allowed price, never over $10

export function createBlend({ index, gap, st, buy, save, maxBookAgeMs = 2000, saved = null }) {
  const me = { bet: saved?.bet || null, doing: "starting", p: null };
  async function step(ctx) { return (me.doing = await think(ctx)); }
  async function think(ctx) {
    const { m, top, left, price, now } = ctx, t = st.open.blend; me.p = null; if (t) return hold(t, ctx); if (!m || !top) return ctx.why || "reading";
    if (me.bet === m.ticker) return "done for this round"; if (price == null || !m.strike) return "BTC price or target missing"; if (left > B.maxLeft) return "letting the round settle in"; if (left < B.minLeft) return "round is ending";
    if (st.stopFile) return "stopped from the dashboard"; if (ctx.nFeeds < 2) return "too few BTC feeds"; if (ctx.bookAgeMs > maxBookAgeMs) return "Kalshi's price is old"; if (ctx.pK == null) return "Kalshi has no price";
    const sig = wiggle(index.at, Math.floor(now / 1000)); if (sig == null) return "learning how fast BTC is moving";
    me.p = chance({ price: price + gap.mean, strike: m.strike, left, sig, flow: index.flow(60000, now), mid: ctx.pK }); const c = pick(me.p, top); if (!c) return "looking for a good price";
    const b = await buy(ctx, c.side, c.ask, contracts(c.ask), { saw: { chance: round(c.chance, 3), edge: round(c.ev, 1), left: Math.round(left) } }); if (!b) return "missed: price ran";
    me.bet = m.ticker; save(); return "bought, holding to the end";
  }
  function hold(t, { m, top }) { // nothing to decide: only what it would be worth right now, for the page
    if (!m || t.ticker !== m.ticker) return "waiting for Kalshi's result"; const bid = !top ? null : t.side === "yes" ? top.yesBid : top.noBid; if (bid != null) t.now = { bid, gain: round((t.count * (bid - t.entry)) / 100 - t.entryFee - takerFeeDollars(bid, t.count), 2) }; return "holding to the end";
  }
  return { step, state: () => ({ doing: me.doing, chance: round(me.p, 3), dollars: B.dollars, now: st.open.blend?.now || null }), toJSON: () => ({ bet: me.bet }) };
}
