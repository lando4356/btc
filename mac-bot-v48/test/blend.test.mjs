import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chance, pick, contracts, wiggle, B } from "../src/blend.mjs";
import { createWatcher, describe, turned, A, QUESTIONS } from "../src/watcher.mjs";
import { createEngine } from "../src/engine.mjs";
import { PaperBroker } from "../src/broker.mjs";
import { KBook } from "../src/book.mjs";
import { buildConfig } from "../src/config.mjs";
import { takerFeeDollars } from "../src/fees.mjs";
const ex = JSON.parse(fs.readFileSync(new URL("../config.example.json", import.meta.url))), near = (a, b, e = 1e-5) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`), top = (y, n) => ({ yesAsk: y, noAsk: n, yesBid: 100 - n, noBid: 100 - y });
const says = (sell, why = "turning") => ({ answers: { call: { type: "choice", choice: sell > 0.5 ? "sell" : "hold", probabilities: { sell, hold: 1 - sell }, confidence: 0.8 }, why: { type: "choice", choice: why } }, usage: { input_tokens: 500 } });

test("chance: the same numbers as the rule that was tested on recorded rounds", () => {
  near(chance({ price: 47300, strike: 47250, left: 600, sig: 3, flow: 0.2, mid: 0.66 }), 0.714069); near(chance({ price: 47200, strike: 47250, left: 130, sig: 2.2, flow: -0.7, mid: 0.2 }), 0.041652); near(chance({ price: 47251, strike: 47250, left: 700, sig: 4, mid: 0.5 }), 0.501941);
  assert.equal(chance({ price: null, strike: 1, left: 600, sig: 3, mid: 0.5 }), null); assert.equal(chance({ price: 1, strike: 1, left: 600, sig: 3, mid: null }), null);
});
test("wiggle: a steady $2 every 5 seconds reads as 2/sqrt(5), and no history gives nothing", () => { near(wiggle((s) => 40000 + (s % 10 < 5 ? 0 : 2), 5000), 2 / Math.sqrt(5), 1e-9); assert.equal(wiggle(() => null, 5000), null); assert.equal(wiggle((s) => (s > 4990 ? 40000 : null), 5000), null); });
test("pick: 55-93c and 2c+ cheap after the fee, either side", () => {
  assert.equal(pick(0.72, top(66, 35)).side, "yes"); assert.equal(pick(0.28, top(35, 66)).side, "no"); assert.equal(pick(0.695, top(66, 35)), null, "1.5c is not enough"); assert.equal(pick(0.6, top(50, 51)), null, "under 55c"); assert.equal(pick(0.99, top(94, 7)), null, "over 93c"); assert.equal(pick(null, top(60, 41)), null);
});
test("never more than $10 a bet, fee and slip included", () => { for (let ask = 55; ask <= 93; ask += 0.5) { const n = contracts(ask), worst = (n * (ask + B.slip)) / 100 + takerFeeDollars(ask + B.slip, n); assert.ok(n >= 10 && worst <= 10, `${ask}c: ${n} for $${worst}`); } });
test("the AI reads Up and Down bets the same way round", () => {
  const v = { side: "yes", entry: 65, left: 380, bid: 78, gain: 0.17, win: 0.51, best: 0.33, bestAgo: 40, dist: 35, far: 78, farAgo: 40, moves: [[10, -14], [60, -21]], normal: 18, flow: -0.42, path: [64, 80, 78] }, up = describe(v), dn = describe({ ...v, side: "no" });
  assert.match(up, /above the target/); assert.match(dn, /below the target/); assert.match(up, /6 min 20 s/); assert.match(up, /\$35 on the winning side/); assert.match(up, /10 s -\$14, 1 min 0 s -\$21/); assert.match(up, /71% against the bet/); assert.match(describe({ ...v, dist: -5 }), /LOSING side/); assert.equal(up.split("\n").slice(1).join(), dn.split("\n").slice(1).join()); assert.deepEqual(Object.keys(QUESTIONS.call.criteria), ["hold", "sell"]);
});
test("turned: a real run, a real pullback, and still falling. Everything against BTC's normal move, so $20 is a turn on a quiet day and nothing on a wild one", () => {
  const t = { start: 10, far: 80, dist: 50, m10: -8, m30: -25, normal: 20 }; assert.equal(turned(t), true); assert.equal(turned({ ...t, normal: 40 }), false, "too small a run and pullback for a wild day"); assert.equal(turned({ ...t, far: 65, dist: 20 }), false, "never really ran"); assert.equal(turned({ ...t, dist: 55 }), false, "only a wiggle back"); assert.equal(turned({ ...t, m10: 3 }), false, "already bouncing"); assert.equal(turned({ ...t, m30: -9 }), false, "not falling"); assert.equal(turned({ ...t, m30: null }), false);
});
test("watcher: looks when something changed, stops at the free limit, starts over the next day", async () => {
  let t = Date.parse("2026-12-23T20:00:00Z"), n = 0; const w = createWatcher({ ai: { run: async () => { n++; return says(0.2, "running"); } }, now: () => t }), view = { side: "yes", entry: 65, left: 300, bid: 70, gain: 0.05, win: 0.5, best: 0.05, bestAgo: 0, dist: 30, far: 30, farAgo: 0, moves: [], normal: 20, flow: 0, path: [65] };
  assert.equal(w.due(null, 30, 20), true); const e = await w.look(view); assert.equal(e.sell, false); assert.equal(e.sure, 0.8); assert.equal(w.due(e, 60, 20), false, "not twice within 10 s"); t += 11000; assert.equal(w.due(e, 31, 20), false, "nothing moved"); assert.equal(w.due(e, 45, 20), true, "it moved"); t += 35000; assert.equal(w.due(e, 30, 20), true, "45 s went by");
  while (!w.state().out) await w.look(view); assert.ok(n * 500 * A.rate <= A.cap + 11 && n > 700, n + " looks"); assert.equal(w.due(null, 30, 20), false); const w2 = createWatcher({ ai: { run: async () => says(0.2) }, now: () => t, saved: JSON.parse(JSON.stringify(w)) }); assert.equal(w2.due(null, 30, 20), false, "the count survives a restart"); t += 86400000; assert.equal(w2.due(null, 30, 20), true);
});
test("watcher: an AI that fails, hangs or answers nonsense never sells", async () => {
  const v = { side: "yes", entry: 65, left: 300, bid: 70, gain: 0.05, win: 0.5, best: 0.05, bestAgo: 0, dist: 30, far: 30, farAgo: 0, moves: [], normal: 20, flow: 0, path: [65] }, real = setTimeout; assert.equal(createWatcher().due(null, 1, 1), false);
  for (const run of [async () => { throw new Error("busy"); }, async () => ({}), () => new Promise(() => {})]) { globalThis.setTimeout = (f, ms) => real(f, ms / 100); const w = createWatcher({ ai: { run } }), a = await w.look(v); globalThis.setTimeout = real; assert.equal(a.sell, false); assert.ok(w.state().error); }
});

function world({ sell = () => 0.1, ai = true, left = 600, saved = null, result = "yes" } = {}) {
  const ticker = "KXBTC15M-A", w = { ya: 66, na: 35, px: 45060, saved, asked: 0, log: [[-9e9, 45060], [-1, 45060]] }, now0 = Date.now(), close = now0 + left * 1000, book = new KBook(ticker);
  const kalshi = { state: { market: { ticker, closeMs: close, strike: 45000 } }, book: () => { book.applySnapshot({ yes: [[100 - w.na, 5000]], no: [[100 - w.ya, 5000]] }); return book; }, latency: () => ({}), marketResult: async () => ({ result: w.result ?? result }) };
  const index = { value: () => w.px, vol: () => ({ sigma: 0.00003 }), at: (s) => { const q = s - now0 / 1000, i = w.log.findLastIndex((x) => x[0] <= q), a = w.log[i], b = w.log[i + 1]; return (b && a[0] > -1e9 ? a[1] + ((b[1] - a[1]) * (q - a[0])) / (b[0] - a[0]) : a[1]) + (s % 10 < 5 ? 0 : 1); }, avg: () => w.px, flow: () => 0, perpMove: () => 0, fresh: () => [["a", { bidQty: 1, askQty: 1 }], ["b", { bidQty: 1, askQty: 1 }]] };
  const cfg = buildConfig(ex, { paperDelayMs: 0 }, () => {}), acc = (n, s = 500) => new PaperBroker({ kalshi, startBalance: s, delayMs: 0, saved: saved?.brokers?.[n] }), brokers = { straight: acc("straight"), green: acc("green"), chart: acc("chart"), flow: acc("flow"), blend: acc("blend", B.start) };
  const e = createEngine({ cfg, platform: { loadState: () => w.saved, saveState: (o) => { w.saved = o; }, stopActive: () => !!w.stop }, kalshi, index, brokers, logger: { write() {} }, notifier: { notify() {} }, flowGet: async () => ({ ok: false, status: 0 }), ai: ai ? { run: async (m, q) => { w.asked++; w.q = q; return says(sell(w)); } } : null });
  const at = async (secs, f) => { const real = Date.now; Date.now = () => now0 + secs * 1000; try { return await f(); } finally { Date.now = real; } };
  return { w, e, kalshi, ticker, step: (secs, o = {}) => { Object.assign(w, o); w.log.push([secs, w.px]); return at(secs, () => e.blend.step(e.compute())); }, at, settle: async () => { const real = setTimeout; globalThis.setTimeout = (f) => real(f, 0); try { await e.settle(ticker); } finally { globalThis.setTimeout = real; } } };
}
test("bot: buys at most $10 once a round, asks the AI only in profit, sells when it says so, and keeps what holding would have made", async () => {
  const x = world({ sell: (w) => (w.ya < 85 ? 0.9 : 0.1), result: "no" }); assert.equal(await x.step(0), "bought"); const t = x.e.st.open.blend; assert.equal(t.side, "yes"); assert.equal(t.count, contracts(66)); assert.ok((t.entry * t.count) / 100 + t.entryFee <= 10);
  assert.match(await x.step(1), /holding, down/); assert.match(await x.step(60, { ya: 92, na: 9, px: 45160 }), /letting it run, up \$3\.\d\d$/); assert.match(await x.step(65, { px: 45158 }), /letting it run/); assert.equal(x.w.asked, 0, "a bet moving its way is left alone");
  assert.match(await x.step(85, { ya: 88, na: 13, px: 45122 }), /the AI said hold, up \$2\.\d\d/); assert.equal(x.w.asked, 1, "the move turned: now the AI is asked"); assert.match(x.w.q.state, /Sell now: 87 cents/); assert.equal(x.w.q.model, "clef-2"); await x.step(87); assert.equal(x.w.asked, 1, "nothing new to ask");
  assert.equal(await x.step(100, { ya: 80, na: 21, px: 45095 }), "AI sold: turning back"); assert.equal(x.e.st.open.blend, undefined); const s = x.e.score("blend"), r = s.recent[0]; assert.equal(s.trades, 1); assert.ok(r.pnl > 1 && r.out === 79, JSON.stringify(r)); near(s.balance, 100 + r.pnl, 0.011); assert.equal(r.held, null);
  assert.equal(await x.step(103), "done for this round"); await x.at(606, async () => { x.e.blend.step(x.e.compute()); await new Promise((f) => setImmediate(f)); }); near(x.e.score("blend").recent[0].held, -(t.entry * t.count) / 100 - t.entryFee, 0.001); const v = x.e.blend.state().versus; assert.deepEqual([v.bets, v.sold], [1, 1]); assert.ok(v.ai > 0 && v.hold < -9); assert.equal(x.e.score("blend").refills, 0);
});
test("bot: no AI, or an AI that always says hold, holds to Kalshi's result", async () => {
  for (const o of [{ ai: false }, { sell: () => 0.2 }]) { const x = world(o); await x.step(0); await x.step(60, { ya: 92, na: 9, px: 45160 }); await x.step(80, { ya: 88, na: 13, px: 45122 }); assert.ok(x.e.st.open.blend); assert.equal(x.w.asked, o.ai === false ? 0 : 1); await x.settle(); const s = x.e.score("blend"), r = s.recent[0]; assert.equal(s.won, 1); assert.equal(r.how, "won at the end"); assert.equal(r.held, undefined); near(x.e.blend.state().versus.hold, s.total, 0.011); }
});
test("bot: the AI said sell but the profit is gone by then: it does not sell at a loss", async () => { const x = world({ sell: (w) => { w.ya = 60; w.na = 41; return 0.95; } }); await x.step(0); await x.step(60, { ya: 92, na: 9, px: 45160 }); assert.equal(await x.step(80, { ya: 88, na: 13, px: 45122 }), "AI said sell, but the price was gone"); assert.ok(x.e.st.open.blend); });
test("bot: waits for the first two minutes and the last minute, obeys the stop button, and picks up an open bet after a restart", async () => {
  assert.equal(await world({ left: 800 }).step(0), "letting the round settle in"); assert.equal(await world({ left: 50 }).step(0), "round is ending"); const s = world(); s.w.stop = true; s.e.onSecond(1); assert.equal(await s.step(0), "stopped from the dashboard");
  const a = world(); await a.step(0); a.e.save(); const kept = JSON.parse(JSON.stringify(a.w.saved)); kept.open.blend.ticker = "KXBTC15M-A"; const b = world({ saved: kept, sell: () => 0.9 }); assert.equal(b.e.st.open.blend.count, a.e.st.open.blend.count); await b.step(60, { ya: 92, na: 9, px: 45160 }); assert.equal(await b.step(80, { ya: 88, na: 13, px: 45122 }), "AI sold: turning back"); assert.equal(await b.step(73), "done for this round");
});
