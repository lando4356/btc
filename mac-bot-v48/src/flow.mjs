// MONEY FLOW indicator (owner Dec 22: "read everything coming in and out, come up with an indicator"). Reads who is crossing the spread on Binance spot:
// dollars bought minus dollars sold over the last 10 finished minutes, scaled by how busy the last 30 were. When that is extremely one-sided the push is usually
// spent and Kalshi overpays for more of it, so the bet is AGAINST it, held to the end of the round. One bet a round. Fake money only.
// Found on Nov 26 - Dec 17 (522 bets, +3% each), then with the rule locked, on Dec 18-21 it had never seen (112 bets, +8% each; every possible bet -4%). Not proven.
export const F = { hard: 1.874, veryHard: 2.19, minAsk: 8, maxAsk: 80, minLeft: 55, maxLeft: 840 };
const URL = "https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1m&limit=32";

// rows = Binance 1-minute candles [openMs, .., closeMs(6), dollars traded(7), trades(8), .., dollars bought by takers(10)]; minute = start of the current minute
export function score(rows, minute) {
  const done = rows.filter((r) => +r[0] < minute && +r[0] >= minute - 30 * 60000); if (done.length < 30) return null;
  const all = done.reduce((s, r) => s + +r[7], 0) / 1800 + 1, net = done.slice(-10).reduce((s, r) => s + 2 * +r[10] - +r[7], 0);
  return { value: Math.asinh(net / (all * Math.sqrt(600)) / 3), net, minute };
}
export function createFlow({ get = fetch, log = () => {} } = {}) {
  const st = { last: null, error: null, busy: false };
  async function tick(now = Date.now()) { // call every second; reads once a minute, a few tries if the newest candle is not in yet
    const minute = Math.floor(now / 60000) * 60000, into = (now - minute) / 1000; if (st.busy || st.last?.minute === minute || into < 1 || into > 20 || Math.floor(into) % 3 !== 1) return; st.busy = true;
    try { const r = await get(URL, { signal: AbortSignal.timeout(4000) }); if (!r.ok) throw new Error("HTTP " + r.status); const s = score(await r.json(), minute); if (s) { st.last = s; st.error = null; } else st.error = "not enough candles"; } catch (e) { if (st.error !== e.message) log({ event: "FLOW_ERROR", error: e.message }); st.error = e.message; } finally { st.busy = false; }
  }
  return { st, tick };
}
// the call: which side to buy, or why not
export function call(s, top, left, now) {
  if (!s || now - s.minute > 30000) return { why: "waiting for the next minute" }; const v = s.value, side = v > 0 ? "no" : "yes", ask = !top ? null : side === "yes" ? top.yesAsk : top.noAsk;
  if (Math.abs(v) < F.hard) return { why: "money is balanced" }; if (left < F.minLeft || left > F.maxLeft) return { why: "wrong time in the round" }; if (ask == null || ask < F.minAsk || ask > F.maxAsk) return { why: "one-sided, but the price is out of range" };
  return { buy: true, side, ask, very: Math.abs(v) >= F.veryHard, why: "buy" };
}
