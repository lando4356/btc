import test from "node:test";
import assert from "node:assert/strict";
import { createEngine } from "../src/engine.mjs";
import { PaperBroker } from "../src/broker.mjs";
import { KBook } from "../src/book.mjs";
import { buildConfig } from "../src/config.mjs";
import fs from "node:fs";
const ex = JSON.parse(fs.readFileSync(new URL("../config.example.json", import.meta.url)));
// a small fake world: one round, one book, one BTC price
function world({ state = null, result = "yes" } = {}) {
  const store = { state }, w = { px: 45060, ya: 60, na: 41, left: 600 }, ticker = "KXBTC15M-T", closeMs = Date.now() + 600000, book = new KBook(ticker), market = { ticker, closeMs, strike: 45000 };
  const setBook = () => book.applySnapshot({ yes: [[100 - w.na, 500]], no: [[100 - w.ya, 500]] });
  const kalshi = { state: { market }, book: () => { setBook(); return book; }, latency: () => ({}), marketResult: async () => ({ result }) };
  const index = { value: () => w.px, vol: () => ({ sigma: 0.00005 }), at: () => w.px, avg: () => null, flow: () => 0.5, perpMove: () => 0, fresh: () => [["a", { bidQty: 3, askQty: 1 }], ["b", { bidQty: 1, askQty: 1 }]] };
  const cfg = buildConfig(ex, { paperDelayMs: 0, strategy: { confirmMs: 0 } }, () => {}), saved = state?.engine === "green-first" ? state.brokers : null, acc = (n) => new PaperBroker({ kalshi, startBalance: 500, delayMs: 0, saved: saved?.[n] }), log = [];
  const platform = { loadState: () => store.state, saveState: (o) => { store.state = o; }, stopActive: () => w.stop, put: (k, v) => { store[k] = v; } };
  const e = createEngine({ cfg, platform, kalshi, index, brokers: { straight: acc("straight"), green: acc("green"), chart: acc("chart"), flow: acc("flow") }, logger: { write: (k, o) => log.push(o) }, notifier: { notify() {} }, flowGet: async () => ({ ok: false, status: 0 }) });
  const step = async () => { e.st.wait = 0; return e.decide(e.compute()); };
  return { w, e, store, log, step, market };
}
test("green first: a test trade opens, and the green account waits", async () => { const { e, step } = world(); await step(); assert.equal(await step(), "test trade started"); assert.equal(e.st.open.straight.side, "yes"); assert.equal(e.st.open.green, undefined); assert.equal(await step(), "test trade running"); assert.equal(e.st.open.green, undefined); });
test("green first: buys only once the test is green after BOTH fees, at the price then", async () => {
  const { w, e, step } = world(); await step(); await step();
  w.ya = 63; w.na = 38; await step(); assert.equal(e.st.open.green, undefined, "bid 62 on a 60 buy is not green after fees");
  w.ya = 65; w.na = 36; assert.equal(await step(), "test turned green: bought"); assert.equal(e.st.open.green.entry, 65); assert.equal(e.st.open.straight.entry, 60);
});
test("holds while it moves, sells both $8 off the best, with real fees", async () => {
  const { w, e, step } = world(); await step(); await step(); w.ya = 65; w.na = 36; await step(); w.px = 45080; w.ya = 75; w.na = 26; await step(); w.px = 45073; assert.equal(await step(), "holding while it moves"); w.px = 45072; await step();
  assert.equal(e.st.open.green, undefined); const g = e.score("green"), s = e.score("straight"); assert.equal(g.trades, 1); assert.equal(s.trades, 1); assert.equal(g.recent[0].how, "it stopped moving");
  assert.equal(g.recent[0].count, 76, "$50 at 65c"); assert.equal(s.recent[0].count, 83, "$50 at 60c"); assert.ok(Math.abs(g.total - 76 * (0.09 - 0.07 * (0.65 * 0.35 + 0.74 * 0.26))) < 0.011, "green pnl " + g.total); assert.ok(s.total > g.total); assert.ok(Math.abs(g.balance - 500 - g.total) < 0.011);
});
test("a test that never turns green is never bought", async () => { const { w, e, step } = world(); await step(); await step(); w.px = 45050; w.ya = 50; w.na = 51; await step(); assert.equal(e.score("green").trades, 0); assert.equal(e.score("straight").trades, 1); assert.ok(e.score("straight").total < 0); assert.equal(e.st.closed.straight[0].green, false); });
test("nothing cheap = no trade; stop button blocks new trades", async () => { const { w, e, step } = world(); w.ya = 97; w.na = 4; await step(); assert.match(await step(), /no price in range|nothing cheap/); w.ya = 60; w.na = 41; w.stop = true; e.onSecond(1); assert.equal(await step(), "stopped from the dashboard"); });
test("the old brain's record is kept aside, not mixed in; a restart keeps the new one", async () => {
  const a = world({ state: { mode: "paper", closed: [{ pnl: -1 }], paper: { cash: 49.79 }, gap: null } }); assert.equal(a.store["state-old-brain"].paper.cash, 49.79); assert.equal(a.e.score("green").balance, 500); await a.step(); await a.step(); a.e.save();
  const b = world({ state: a.store.state }); assert.equal(b.e.st.open.straight.entry, 60); assert.ok(b.e.score("straight").balance < 500);
});
test("if no sale happens, Kalshi's own result settles it", async () => { const { w, e, step, market } = world({ result: "yes" }); await step(); await step(); const real = setTimeout; globalThis.setTimeout = (f) => real(f, 0); await e.settle(market.ticker); globalThis.setTimeout = real; const s = e.score("straight"); assert.equal(s.trades, 1); assert.ok(s.total > 31 && s.total < 33.2); assert.equal(s.recent[0].how, "won at the end"); });
test("a verdict needs 100 trades and more than luck", () => { const { e } = world(); const row = (c) => ({ pnl: c / 10, count: 10, in: 50 }); e.st.closed.green = Array.from({ length: 60 }, () => row(5)); assert.equal(e.verdict().ok, false); e.st.closed.green = Array.from({ length: 120 }, (_, i) => row(i % 3 ? 9 : -9)); assert.equal(e.verdict().ok, true); e.st.closed.green = Array.from({ length: 120 }, (_, i) => row(i % 2 ? 9 : -8.5)); assert.equal(e.verdict().ok, false); });
test("a new bet size starts both accounts even, keeps what the signals learned, and keeps the old trades aside", async () => {
  const a = world(); await a.step(); await a.step(); a.e.st.votes[0] = { n: 40, h: 30 }; a.e.save(); const s = a.store.state; delete s.bet;
  const b = world({ state: s }); assert.equal(b.store["state-old-bet"], s); assert.equal(b.e.st.open.straight, undefined); assert.equal(b.e.score("straight").balance, 500); assert.equal(b.e.st.votes[0].n, 40);
});
test("out of fake money: topped up, and the loss still counts", async () => { const a = world(); a.e.save(); const s = a.store.state; s.brokers.straight = { cash: 20, start: 500, open: {} }; const b = world({ state: s }); await b.step(); assert.equal(await b.step(), "test trade started"); assert.equal(b.e.score("straight").refills, 1); });
