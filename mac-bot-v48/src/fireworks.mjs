// FIREWORKS on the bot (owner, Dec 24 2026: "Plug it in on the real money bot and test it there with paper money"). Fake money only.
// The exact rules file the /chart page uses decides (radar-v47/fireworks-core.js): one paper YES and one paper NO ride along, the one that turns green
// by shooting up 15c within 10 s with 60%+ of the volume behind it is the call. Two accounts take the same calls: "fwSell" sells a green trade when volume
// turns (the page's start setting), "fwHold" keeps it to Kalshi's result. The orders are the bot's own: $50 at the real book, a quarter second late, real fees.
// Volume is Coinbase's, like the page, and no buy is made until the whole last minute of it is known (src/coinbase.mjs). Liquidations are OKX's (the page also has Bybit).
import FW from "../../radar-v47/fireworks-core.js";

export const ACCOUNTS = { fwSell: { wait: 0, max: 98, vol: 60, exit: "top" }, fwHold: { wait: 0, max: 98, vol: 60, exit: "hold" } };
const NAMES = Object.keys(ACCOUNTS);

export function createFireworks({ kalshi, index, brokers, st, saved, maxAge, maxSellSlip, buy, close, save, ev }) {
  const rides = {}, busy = {}; let doing = "starting";
  for (const n of NAMES) { const r = (rides[n] = new FW.Ride({ ...saved?.[n], set: ACCOUNTS[n] })), t = st.open[n]; if (!t || t.ticker !== r.round) r.own = null; }

  async function sell(n, bid, why) { // what finds no buyer is tried again a second later
    const t = st.open[n]; t.selling = why; const r = await brokers[n].sell({ ticker: t.ticker, side: t.side, count: t.count - (t.sold || 0), limitCents: Math.max(1, Math.floor(bid - maxSellSlip)) }); if (!r.filled) return;
    t.got = (t.got || 0) + (r.avg * r.filled) / 100; t.outFee = (t.outFee || 0) + r.feeDollars; t.sold = (t.sold || 0) + r.filled; if (t.sold >= t.count) close(n, why, t.got, t.outFee, (t.got * 100) / t.count); else save();
  }
  async function run(n, sec, m, q, left, vol) {
    const ride = rides[n], events = ride.step(sec, q, left, vol), t = st.open[n], bid = (side) => (side === "yes" ? q.yb : q.nb);
    if (t && (t.selling || events.some((e) => e.k === "sold"))) await sell(n, bid(t.side), t.selling || (events.some((e) => e.k === "own") ? "the other side turned" : "volume turned"));
    const own = events.find((e) => e.k === "own"); if (!own) return;
    const got = st.stopFile || st.open[n] ? null : await buy(n, { m, left, price: 0 }, own.side.toLowerCase(), own.paid, { saw: { volume: Math.round(vol.s60 * 100), left: Math.round(left) } });
    if (got) ride.own.paid = got.entry; else { ride.own = null; ride.done = false; ride.sat = ride.since; } // missed: that turn is let go, never chased
  }
  // one look a second, the way the recorded rounds were tested
  async function step(sec) {
    const m = kalshi.state.market; if (!m) return; const b = kalshi.book(m.ticker), now = Date.now(), left = (m.closeMs - now) / 1000;
    for (const n of NAMES) { const t = st.open[n]; if (t && t.ticker !== m.ticker) { st.open[`${n}|${t.ticker}`] = t; delete st.open[n]; } rides[n].start(m.ticker); rides[n].due = []; } // last round's trade waits for Kalshi's result on the side
    if (left <= 0) { doing = "no round open at Kalshi"; return; } if (now - b.updated > maxAge) { doing = "Kalshi's price is old"; return; }
    const t = b.top(), q = { yb: t.yesBid ?? 0, ya: t.yesAsk ?? 100, nb: t.noBid ?? 0, na: t.noAsk ?? 100 }, [longs, shorts] = index.liquidated(60000), v = index.coinbase.read(), vol = v && { ...v, liq: shorts - longs };
    await Promise.all(NAMES.map(async (n) => { if (busy[n]) return; busy[n] = true; try { await run(n, sec, m, q, left, vol); } catch (e) { ev({ event: "FIREWORKS_ERROR", account: n, error: e.message }); } finally { busy[n] = false; } }));
    const r = rides.fwSell, L = r.lead; doing = st.stopFile ? "stopped from the dashboard" : !L ? "both red, waiting for one to turn green" : !r.green ? `${L} turned green, then went red again` : r.hot !== r.since ? `${L} is green, but it hasn't shot up` : !vol ? `${L} shot up, waiting for all of Coinbase's volume` : FW.fought(vol, L) ? `${L} shot up, but heavy liquidations are against it` : !FW.backed(vol, L, r.set.vol) ? `${L} shot up, but volume isn't behind it` : `${L} shot up with volume behind it`;
  }
  return { step, state: () => ({ doing }), keep: () => Object.fromEntries(NAMES.map((n) => [n, rides[n].keep()])) };
}
