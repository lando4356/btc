// BLEND: the Kalshi Cockpit's bot, on Cloudflare (owner, Dec 23 2026: "Set it up on the real money bot in cloudflair", "can only bet 10 a bet"). Fake money.
// Our chance = how far BTC is past the target against how far it normally moves in the time left, mixed half and half with Kalshi's own price.
// One bet a round, $10 at most with the fee: a 55-93c side at least 2c under that chance after the fee, from 2 minutes in until the last minute.
// watcher.mjs then watches it: a bet moving its way is left alone, and when the move really turns a real AI says hold or sell. No sale: held to Kalshi's result.
// 1,894 recorded rounds, held to the end: 1,748 bets, 70% won, -$0.09 +-0.30 a bet. NOT proven. Every sold bet also keeps what holding would have made.
import { clamp } from "./stats.mjs";
import { takerFeeDollars } from "./fees.mjs";
import { round } from "./util.mjs";
import { createWatcher, turned, WHY } from "./watcher.mjs";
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

export function createBlend({ index, gap, kalshi, st, buy, sell, save, ai = null, log = () => {}, maxBookAgeMs = 2000, saved = null }) {
  const me = { bet: saved?.bet || null, doing: "starting", p: null, asking: {} }, eye = createWatcher({ ai, log, saved: saved?.eye });
  const net = (t, bid) => (t.count * (bid - t.entry)) / 100 - t.entryFee - takerFeeDollars(bid, t.count); // dollars if sold at this price
  async function step(ctx) { results(ctx.now); return (me.doing = await think(ctx)); }
  async function think(ctx) {
    const { m, top, left, price, now } = ctx, t = st.open.blend; if (t) return watch(t, ctx); if (!m || !top) return ctx.why || "reading"; me.p = null;
    if (me.bet === m.ticker) return "done for this round"; if (price == null || !m.strike) return "BTC price or target missing"; if (left > B.maxLeft) return "letting the round settle in"; if (left < B.minLeft) return "round is ending";
    if (st.stopFile) return "stopped from the dashboard"; if (ctx.nFeeds < 2) return "too few BTC feeds"; if (ctx.bookAgeMs > maxBookAgeMs) return "Kalshi's price is old"; if (ctx.pK == null) return "Kalshi has no price";
    const sig = wiggle(index.at, Math.floor(now / 1000)); if (sig == null) return "learning how fast BTC is moving";
    me.p = chance({ price: price + gap.mean, strike: m.strike, left, sig, flow: index.flow(60000, now), mid: ctx.pK }); const c = pick(me.p, top); if (!c) return "looking for a good price";
    const d0 = (price + gap.mean - m.strike) * (c.side === "yes" ? 1 : -1);
    const b = await buy(ctx, c.side, c.ask, contracts(c.ask), { strike: m.strike, path: [[now, round(c.ask, 1)]], top: { gain: 0, at: now }, start: d0, far: { d: d0, at: now }, saw: { chance: round(c.chance, 3), edge: round(c.ev, 1), left: Math.round(left) } }); if (!b) return "missed: price ran";
    me.bet = m.ticker; save(); return "bought";
  }
  // an open bet: keep its history, let it run, and ask the AI once it is in profit and the move has turned
  async function watch(t, ctx) {
    const { m, top, now, left, price } = ctx; if (!m || t.ticker !== m.ticker) return "waiting for Kalshi's result"; const sign = t.side === "yes" ? 1 : -1, bid = !top ? null : t.side === "yes" ? top.yesBid : top.noBid; if (bid == null || price == null) return "holding, no price";
    const gain = net(t, bid), px = price + gap.mean, dist = (px - t.strike) * sign, cost = (t.entry * t.count) / 100 + t.entryFee; t.now = { bid, gain: round(gain, 2) };
    if (now - t.path[t.path.length - 1][0] >= 15000) { t.path.push([now, bid]); if (t.path.length > 60) t.path.shift(); } if (gain > t.top.gain) t.top = { gain, at: now }; if (dist > t.far.d) t.far = { d: dist, at: now };
    const up = `${gain >= 0 ? "up" : "down"} $${Math.abs(gain).toFixed(2)}`; if (gain <= 0) return `holding, ${up}`; if (left < 3 || ctx.bookAgeMs > maxBookAgeMs) return `holding, ${up}`;
    const sec = Math.floor(now / 1000), normal = (wiggle(index.at, sec) || 1) * Math.sqrt(30), back = (s) => { const o = index.at(sec - s); return o == null ? null : (price - o) * sign; };
    t.turn = turned({ start: t.start, far: t.far.d, dist, m10: back(10), m30: back(30), normal }); if (!t.turn) return `letting it run, ${up}`; if (!eye.due(t.ai, dist, normal, now)) return `the AI said hold, ${up}`;
    t.ai = await eye.look({ side: t.side, entry: t.entry, left, bid, gain: gain / cost, win: (t.count - cost) / cost, best: t.top.gain / cost, bestAgo: (now - t.top.at) / 1000, dist, far: t.far.d, farAgo: (now - t.far.at) / 1000, moves: [10, 30, 60, 180].map((s) => [s, back(s)]).filter((x) => x[1] != null), normal, flow: index.flow(60000, now) * sign, path: t.path.slice(-20).map((x) => x[1]) });
    if (!t.ai.sell) return `the AI said hold, ${up}`;
    const live = kalshi.book(t.ticker).top(), b = t.side === "yes" ? live.yesBid : live.noBid; if (b == null || net(t, b) <= 0) return "AI said sell, but the price was gone"; // only ever sells in profit
    const rec = await sell(t, b, `AI sold: ${WHY[t.ai.why] || "its call"}`); if (!rec) return "selling"; Object.assign(rec, { closeMs: t.closeMs, inFee: t.entryFee, held: null, sure: t.ai.sure }); save(); return `AI sold: ${WHY[t.ai.why] || "its call"}`;
  }
  // what holding would have made on the bets the AI sold, once Kalshi's official result is in
  function results(now) {
    for (const x of st.closed.blend.slice(-6)) { if (x.held !== null || now < x.closeMs + 4000 || now - (me.asking[x.ticker] || 0) < 5000) continue; me.asking[x.ticker] = now;
      kalshi.marketResult(x.ticker).then((r) => { if (r.result !== "yes" && r.result !== "no") return; x.held = round(x.count * (r.result === x.side ? 1 : 0) - (x.in * x.count) / 100 - x.inFee, 4); delete me.asking[x.ticker]; save(); }).catch(() => {}); }
  }
  function state() {
    const done = st.closed.blend.filter((x) => x.held !== null), sold = done.filter((x) => x.held !== undefined), sum = (a, f) => round(a.reduce((s, x) => s + f(x), 0), 2), t = st.open.blend;
    return { doing: me.doing, chance: round(me.p, 3), dollars: B.dollars, watcher: eye.state(), now: t?.now || null, says: t?.ai ? { sell: t.ai.sell, sure: t.ai.sure, why: WHY[t.ai.why] || null, ago: Math.round((Date.now() - t.ai.at) / 1000) } : null, versus: { bets: done.length, sold: sold.length, ai: sum(done, (x) => x.pnl), hold: sum(done, (x) => x.held ?? x.pnl) } };
  }
  return { step, state, watcher: eye, toJSON: () => ({ bet: me.bet, eye }) };
}
