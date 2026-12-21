// The last-minute long-shot rule: NOVA's finishing-average math, the 0.1-1¢ window, $5 sizing, one bet a round.
import test from "node:test";
import assert from "node:assert/strict";
import { projectFinish, decide, sizeFor, orderBody, kalshiFeeDollars, LM_DEFAULTS } from "../src/lastminute-rule.mjs";

const ok = { left: 20, bookAgeMs: 200, nFeeds: 5, gapSamples: 6, cash: 50, alreadyBet: false, tries: 0 };

test("box math = NOVA's: (elapsed x average so far + remaining x price now) / 60, rounded to the cent", () => {
  // 40 s elapsed at an average of 46,000; price now 46,060; 20 s left -> (40*46000 + 20*46060)/60 = 46,020
  const p = projectFinish({ left: 20, avgSoFar: 46000, elapsed: 40, price: 46060, strike: 46010 });
  assert.equal(p.rounded, 46020); assert.equal(p.side, "yes"); assert.equal(p.margin, 10);
  assert.equal(p.needed, (46010 * 60 - 40 * 46000) / 20); // 46,030 average needed over the last 20 s
  assert.equal(projectFinish({ left: 20, avgSoFar: null, elapsed: 40, price: 46060, strike: 46010 }), null, "incomplete average = WAIT");
  assert.equal(projectFinish({ left: 90, avgSoFar: null, elapsed: 0, price: 46060, strike: 46010 }), null, "only in the last minute");
  const g = projectFinish({ left: 20, avgSoFar: 46000, elapsed: 40, price: 46060, strike: 46025, gapMean: 4 });
  assert.equal(g.rounded, 46024); assert.equal(g.side, "no", "the measured gap to Kalshi's index is added");
});

test("buys the cheap side ONLY when the box shows that side winning", () => {
  const proj = projectFinish({ left: 20, avgSoFar: 46000, elapsed: 40, price: 46060, strike: 46010 }); // UP by $10
  const d = decide({ ...ok, proj, top: { yesAsk: 0.4, noAsk: 99.7 } });
  assert.equal(d.act, "buy"); assert.equal(d.side, "yes"); assert.equal(d.askCents, 0.4); assert.equal(d.multiplier, 250);
  assert.ok(d.cost <= 5 + 1e-9 && d.cost > 4.9, `about $5 with the fee: ${d.cost}`);
  // box says UP but UP costs 60¢: not a long shot -> nothing (and never the other side)
  assert.equal(decide({ ...ok, proj, top: { yesAsk: 60, noAsk: 41 } }).act, "none");
  // box says UP, DOWN is the cheap side: nothing
  assert.equal(decide({ ...ok, proj, top: { yesAsk: 99.5, noAsk: 0.6 } }).act, "none");
});

test("100x-1000x window, margin, one per round, limits", () => {
  const proj = projectFinish({ left: 20, avgSoFar: 46000, elapsed: 40, price: 46060, strike: 46010 });
  assert.equal(decide({ ...ok, proj, top: { yesAsk: 1, noAsk: 99 } }).act, "buy", "1¢ = 100x is in");
  assert.equal(decide({ ...ok, proj, top: { yesAsk: 1.1, noAsk: 98.9 } }).act, "none", "1.1¢ is out");
  assert.equal(decide({ ...ok, proj, top: { yesAsk: 0.1, noAsk: 99.9 } }).act, "buy", "0.1¢ = 1000x is in");
  const thin = projectFinish({ left: 20, avgSoFar: 46000, elapsed: 40, price: 46060, strike: 46019 }); // only +$1
  assert.equal(decide({ ...ok, proj: thin, top: { yesAsk: 0.3, noAsk: 99.7 } }).act, "none", "needs $2 past the strike");
  assert.equal(decide({ ...ok, cfg: { ...LM_DEFAULTS, marginDollars: 0 }, proj: thin, top: { yesAsk: 0.3, noAsk: 99.7 } }).act, "buy", "margin 0 = the box's exact flip");
  const t = { yesAsk: 0.3, noAsk: 99.7 };
  assert.equal(decide({ ...ok, proj, top: t, alreadyBet: true }).act, "none");
  assert.equal(decide({ ...ok, proj, top: t, left: 75 }).act, "none");
  assert.equal(decide({ ...ok, proj, top: t, gapSamples: 1 }).act, "none");
  assert.equal(decide({ ...ok, proj, top: t, bookAgeMs: 5000 }).act, "none");
  assert.equal(decide({ ...ok, proj, top: t, cash: 3 }).act, "none");
  assert.equal(decide({ ...ok, proj, top: t, stop: true }).act, "none");
  assert.equal(decide({ ...ok, proj, top: t, nFeeds: 2 }).act, "none");
});

test("size: $5 including Kalshi's fee; order body on the YES book with sub-cent prices", () => {
  const n = sizeFor(5, 0.1); assert.ok(n * 0.001 + kalshiFeeDollars(n, 0.1) <= 5 && (n + 1) * 0.001 + kalshiFeeDollars(n + 1, 0.1) > 5, `${n} at 0.1¢`);
  assert.equal(sizeFor(5, 1) * 0.01 <= 5, true);
  assert.deepEqual(orderBody({ ticker: "KXBTC15M-X", side: "yes", askCents: 0.3, count: 1500, id: "i" }), { ticker: "KXBTC15M-X", client_order_id: "i", side: "bid", count: "1500", price: "0.0030", time_in_force: "immediate_or_cancel", self_trade_prevention_type: "taker_at_cross" });
  assert.equal(orderBody({ ticker: "KXBTC15M-X", side: "no", askCents: 0.3, count: 10, id: "i" }).side, "ask");
  assert.equal(orderBody({ ticker: "KXBTC15M-X", side: "no", askCents: 0.3, count: 10, id: "i" }).price, "0.9970", "buy DOWN at 0.3¢ = sell YES at 99.7¢");
});
