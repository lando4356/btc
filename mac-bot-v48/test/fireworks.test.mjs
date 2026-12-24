import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEngine } from "../src/engine.mjs";
import { PaperBroker } from "../src/broker.mjs";
import { KBook } from "../src/book.mjs";
import { buildConfig } from "../src/config.mjs";
const ex = JSON.parse(fs.readFileSync(new URL("../config.example.json", import.meta.url))), T = "KXBTC15M-T";
function world({ state = null, flow = 0.6, result = "yes" } = {}) {
  const store = { state }, w = { ya: 50, flow, age: 0, qty: 5000 }, market = { ticker: T, closeMs: Date.now() + 600000, strike: 45000 }, books = {}, log = [];
  const book = (t) => { const b = (books[t] ||= new KBook(t)); b.applySnapshot({ yes: [[w.ya - 1, w.qty]], no: [[100 - w.ya, w.qty]] }); b.updated = Date.now() - w.age; return b; };
  const kalshi = { state: { market }, book, latency: () => ({}), marketResult: async () => ({ result }) };
  const index = { value: () => null, vol: () => ({ sigma: null }), at: () => null, avg: () => null, flow: () => 0, coinbase: { read: () => (w.flow == null ? null : { s5: (1 + w.flow) / 2, s60: (1 + w.flow) / 2 }) }, liquidated: () => w.liq || [0, 0], perpMove: () => 0, fresh: () => [] };
  const cfg = buildConfig(ex, { paperDelayMs: 0 }, () => {}), brokers = Object.fromEntries(["straight", "green", "chart", "fwSell", "fwHold"].map((n) => [n, new PaperBroker({ kalshi, startBalance: 500, delayMs: 0, saved: state?.brokers?.[n] })]));
  const e = createEngine({ cfg, brokers, kalshi, index, platform: { loadState: () => store.state, saveState: (o) => { store.state = o; }, stopActive: () => !!w.stop }, logger: { write: (k, o) => log.push(o) }, notifier: { notify() {} } });
  let sec = 1000; const at = async (ya, extra = {}) => { Object.assign(w, { ya }, extra); e.st.stopFile = !!w.stop; await e.fireworks.step(++sec); };
  return { w, e, store, log, at, market, jump: async () => { for (const ya of [50, 46, 42, 60, 68, 68]) await at(ya); } }; // both start red, YES gets cheaper and is bought again at 42, then shoots up
}
test("Fireworks: buys the side that shoots up with volume behind it, $50 at the real ask with the fee", async () => {
  const { e, jump } = world(); await jump();
  for (const n of ["fwSell", "fwHold"]) { const t = e.st.open[n]; assert.equal(t.side, "yes"); assert.equal(t.entry, 68); assert.equal(t.count, 73); assert.ok(t.entryFee > 1); }
  assert.equal(e.st.open.straight, undefined, "the other accounts are left alone");
});
test("Fireworks: no volume behind it, a stale price or the stop button = no buy", async () => {
  const a = world({ flow: 0 }); await a.jump(); assert.equal(a.e.st.open.fwHold, undefined);
  const d = world({ flow: null }); d.w.flow = null; await d.jump(); assert.equal(d.e.st.open.fwHold, undefined, "Coinbase's volume has a hole: no buy"); assert.match(d.e.fireworks.state().doing, /volume/);
  const l = world(); l.w.liq = [400000, 0]; await l.jump(); assert.equal(l.e.st.open.fwHold, undefined, "heavy forced selling against a YES"); l.w.liq = [0, 400000]; const l2 = world(); l2.w.liq = [0, 400000]; await l2.jump(); assert.ok(l2.e.st.open.fwHold);
  const b = world(); b.w.age = 6000; await b.jump(); assert.equal(b.e.st.open.fwHold, undefined);
  const c = world(); c.w.stop = true; await c.jump(); assert.equal(c.e.st.open.fwHold, undefined);
});
test("Fireworks: one sells green when volume turns, the other holds to Kalshi's result", async () => {
  const { e, at, jump, market } = world(); await jump(); await at(80, { flow: -0.6 }); await at(80); await at(80);
  const s = e.score("fwSell"); assert.equal(s.trades, 1); assert.ok(s.total > 0); assert.equal(s.recent[0].in, 68); assert.equal(s.recent[0].out, 79); assert.ok(e.st.open.fwHold);
  const real = setTimeout; globalThis.setTimeout = (f) => real(f, 0); await e.settle(market.ticker); globalThis.setTimeout = real;
  const h = e.score("fwHold"); assert.equal(h.trades, 1); assert.equal(h.recent[0].how, "won at the end"); assert.ok(Math.abs(h.balance - 500 - h.total) < 0.011);
});
test("Fireworks: waiting for a result doesn't block the next round", async () => {
  const { e, at, jump, market } = world(); await jump(); const old = market.ticker; market.ticker = "KXBTC15M-U"; await jump();
  assert.equal(e.st.open.fwHold.ticker, "KXBTC15M-U"); const real = setTimeout; globalThis.setTimeout = (f) => real(f, 0); await e.settle(old); globalThis.setTimeout = real;
  assert.equal(e.score("fwHold").trades, 1); assert.equal(e.st.open.fwHold.ticker, "KXBTC15M-U"); void at;
});
test("Fireworks: a restart keeps the open trade and still sells it", async () => {
  const a = world(); await a.jump(); a.e.save(); const b = world({ state: a.store.state }); await b.at(80, { flow: -0.6 }); await b.at(80); await b.at(80);
  assert.equal(b.e.score("fwSell").trades, 1); assert.equal(b.e.st.open.fwHold.entry, 68); await b.at(80, { flow: 0.6 }); assert.equal(b.e.st.open.fwHold.entry, 68);
});
test("Fireworks: a state saved before these accounts existed still loads", () => {
  const a = world(); a.e.st.closed.green = [{ pnl: 1, count: 10, in: 50 }]; a.e.save(); const s = a.store.state; delete s.closed.fwSell; delete s.closed.fwHold; delete s.brokers.fwSell; delete s.brokers.fwHold;
  const b = world({ state: s }); assert.equal(b.e.score("fwHold").trades, 0); assert.equal(b.e.score("fwHold").balance, 500); assert.equal(b.e.score("green").trades, 1);
});
test("Fireworks: between rounds (Kalshi closes Thursdays 3 to 5 AM ET) it says so and does nothing", async () => {
  const { e, jump, market } = world(); market.closeMs = Date.now() - 1000; await jump(); assert.equal(e.st.open.fwHold, undefined); assert.match(e.fireworks.state().doing, /no round open/);
});
