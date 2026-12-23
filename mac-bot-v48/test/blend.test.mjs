import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chance, pick, contracts, wiggle, B } from "../src/blend.mjs";
import { createEngine } from "../src/engine.mjs";
import { PaperBroker } from "../src/broker.mjs";
import { KBook } from "../src/book.mjs";
import { buildConfig } from "../src/config.mjs";
import { takerFeeDollars } from "../src/fees.mjs";
const ex = JSON.parse(fs.readFileSync(new URL("../config.example.json", import.meta.url))), near = (a, b, e = 1e-5) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`), top = (y, n) => ({ yesAsk: y, noAsk: n, yesBid: 100 - n, noBid: 100 - y });

test("chance: the same numbers as the rule that was tested on recorded rounds", () => {
  near(chance({ price: 47300, strike: 47250, left: 600, sig: 3, flow: 0.2, mid: 0.66 }), 0.714069); near(chance({ price: 47200, strike: 47250, left: 130, sig: 2.2, flow: -0.7, mid: 0.2 }), 0.041652); near(chance({ price: 47251, strike: 47250, left: 700, sig: 4, mid: 0.5 }), 0.501941);
  assert.equal(chance({ price: null, strike: 1, left: 600, sig: 3, mid: 0.5 }), null); assert.equal(chance({ price: 1, strike: 1, left: 600, sig: 3, mid: null }), null);
});
test("wiggle: a steady $2 every 5 seconds reads as 2/sqrt(5), and no history gives nothing", () => { near(wiggle((s) => 40000 + (s % 10 < 5 ? 0 : 2), 5000), 2 / Math.sqrt(5), 1e-9); assert.equal(wiggle(() => null, 5000), null); assert.equal(wiggle((s) => (s > 4990 ? 40000 : null), 5000), null); });
test("pick: 55-93c and 2c+ cheap after the fee, either side", () => {
  assert.equal(pick(0.72, top(66, 35)).side, "yes"); assert.equal(pick(0.28, top(35, 66)).side, "no"); assert.equal(pick(0.695, top(66, 35)), null, "1.5c is not enough"); assert.equal(pick(0.6, top(50, 51)), null, "under 55c"); assert.equal(pick(0.99, top(94, 7)), null, "over 93c"); assert.equal(pick(null, top(60, 41)), null);
});
test("never more than $10 a bet, fee and slip included", () => { for (let ask = 55; ask <= 93; ask += 0.5) { const n = contracts(ask), worst = (n * (ask + B.slip)) / 100 + takerFeeDollars(ask + B.slip, n); assert.ok(n >= 10 && worst <= 10, `${ask}c: ${n} for $${worst}`); } });

function world({ left = 600, saved = null, result = "yes", up = true } = {}) {
  const ticker = "KXBTC15M-A", w = { ya: up ? 66 : 35, na: up ? 35 : 66, px: up ? 45060 : 44940, saved }, now0 = Date.now(), close = now0 + left * 1000, book = new KBook(ticker);
  const kalshi = { state: { market: { ticker, closeMs: close, strike: 45000 } }, book: () => { book.applySnapshot({ yes: [[100 - w.na, 5000]], no: [[100 - w.ya, 5000]] }); return book; }, latency: () => ({}), marketResult: async () => ({ result }) };
  const index = { value: () => w.px, vol: () => ({ sigma: 0.00003 }), at: (s) => w.px + (s % 10 < 5 ? 0 : 3), avg: () => w.px, flow: () => 0, perpMove: () => 0, fresh: () => [["a", { bidQty: 1, askQty: 1 }], ["b", { bidQty: 1, askQty: 1 }]] };
  const cfg = buildConfig(ex, { paperDelayMs: 0 }, () => {}), acc = (n, s = 500) => new PaperBroker({ kalshi, startBalance: s, delayMs: 0, saved: saved?.brokers?.[n] }), brokers = { straight: acc("straight"), green: acc("green"), chart: acc("chart"), flow: acc("flow"), blend: acc("blend", B.start) };
  const e = createEngine({ cfg, platform: { loadState: () => w.saved, saveState: (o) => { w.saved = o; }, stopActive: () => !!w.stop }, kalshi, index, brokers, logger: { write() {} }, notifier: { notify() {} }, flowGet: async () => ({ ok: false, status: 0 }) });
  return { w, e, kalshi, step: () => e.blend.step(e.compute()), settle: async () => { const real = setTimeout; globalThis.setTimeout = (f) => real(f, 0); try { await e.settle(ticker); } finally { globalThis.setTimeout = real; } } };
}
test("bot: one bet a round, $10 at most, held to Kalshi's result whatever the price does, won or lost, Up or Down", async () => {
  for (const [up, result, won] of [[true, "yes", 1], [true, "no", 0], [false, "no", 1]]) {
    const x = world({ up, result }); assert.equal(await x.step(), "bought, holding to the end"); const t = x.e.st.open.blend; assert.equal(t.side, up ? "yes" : "no"); assert.equal(t.count, contracts(66)); assert.ok((t.entry * t.count) / 100 + t.entryFee <= 10);
    for (const p of [95, 99, 30, 70]) { x.w.ya = up ? p : 101 - p; x.w.na = up ? 101 - p : p; assert.equal(await x.step(), "holding to the end"); } assert.equal(x.e.st.open.blend.count, t.count, "never sold");
    await x.settle(); const s = x.e.score("blend"); assert.equal(s.trades, 1); assert.equal(s.won, won); near(s.total, t.count * won - (t.entry * t.count) / 100 - t.entryFee, 0.011); near(s.balance, B.start + s.total, 0.011); assert.equal(s.refills, 0); assert.equal(await x.step(), "done for this round");
  }
});
test("bot: waits for the first two minutes and the last minute, obeys the stop button, and keeps an open bet through a restart", async () => {
  assert.equal(await world({ left: 800 }).step(), "letting the round settle in"); assert.equal(await world({ left: 50 }).step(), "round is ending"); const s = world(); s.w.stop = true; s.e.onSecond(1); assert.equal(await s.step(), "stopped from the dashboard");
  const a = world(); await a.step(); a.e.save(); const b = world({ saved: JSON.parse(JSON.stringify(a.w.saved)) }); assert.equal(b.e.st.open.blend.count, a.e.st.open.blend.count); assert.equal(await b.step(), "holding to the end"); await b.settle(); assert.equal(b.e.score("blend").trades, 1); assert.equal(await b.step(), "done for this round");
});
