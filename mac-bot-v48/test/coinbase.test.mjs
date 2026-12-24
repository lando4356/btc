import test from "node:test";
import assert from "node:assert/strict";
import { createCoinbaseTape } from "../src/coinbase.mjs";
import { createIndex } from "../src/index.mjs";
// a fake Coinbase: 2 trades a second, all of them on its history page; the stream can lose any of them
function world() {
  const w = { now: 1_000_000_000, calls: 0, down: false, all: [], id: 100 };
  const make = (buy = true, size = 1) => { const x = { trade_id: ++w.id, size: String(size), side: buy ? "sell" : "buy", time: new Date(w.now).toISOString() }; w.all.push(x); return x; };
  const get = async (after) => { w.calls++; if (w.down) throw new Error("down"); return w.all.filter((x) => !after || x.trade_id < after).slice(-1000).reverse(); };
  for (let i = 0; i < 240; i++) { w.now += 500; make(true); }
  const tape = createCoinbaseTape({ get, clock: () => w.now });
  return { w, make, tape, live: (x) => tape.add(x.trade_id, Date.parse(x.time), +x.size, x.side === "sell") };
}
test("Coinbase volume: the minute before the bot started is read from Coinbase's history", async () => {
  const { w, tape } = world(); assert.equal(tape.read(), null, "nothing known yet = no answer, never a guess"); await tape.tick(); assert.deepEqual(tape.read(), { s5: 1, s60: 1 }); assert.equal(w.calls, 1);
});
test("Coinbase volume: trades the stream loses are fetched, counted once, and nothing is answered meanwhile", async () => {
  const { w, make, tape, live } = world(); await tape.tick();
  w.now += 100; make(false, 10); w.now += 100; const x = make(true, 1); live(x); assert.equal(tape.read(), null, "one trade is missing"); w.now += 2000; await tape.tick();
  const r = tape.read(); assert.ok(r.s5 < 0.5, "the lost $10 sale counts"); live(x); assert.deepEqual(tape.read(), r, "the same trade twice counts once");
});
test("Coinbase volume: a heartbeat that names a trade we never got also finds the hole", async () => {
  const { w, make, tape } = world(); await tape.tick(); w.now += 100; make(false, 50); tape.head(w.id); w.now += 2500; tape.head(w.id); assert.equal(tape.read(), null); await tape.tick(); assert.ok(tape.read().s60 < 0.8);
});
test("Coinbase volume: stream gone = history is read every 2 seconds; both gone = no answer", async () => {
  const { w, make, tape } = world(); await tape.tick(); for (let i = 0; i < 12; i++) { w.now += 1000; make(false); await tape.tick(); } assert.ok(w.calls <= 7, "not more than once every 2 seconds"); assert.equal(tape.read().s5, 0);
  w.down = true; for (let i = 0; i < 8; i++) { w.now += 1000; await tape.tick(); } assert.equal(tape.read(), null);
});
test("Coinbase volume: a busy minute longer than one history page is read to its start", async () => {
  const { w, make, tape } = world(); for (let i = 0; i < 2600; i++) { w.now += 20; make(i > 1300); } await tape.tick(); const r = tape.read(); assert.ok(r, "complete"); assert.ok(r.s60 > 0.4 && r.s60 < 0.7, "older sales on page 2 and 3 count: " + r.s60); assert.equal(r.s5, 1);
});
test("liquidations: OKX's forced closes, by side, Bitcoin only", () => {
  const got = {}; const ix = createIndex({ enabled: { coinbase: false, kraken: false, bitstamp: false, gemini: false, cryptocom: false }, socket: (o) => { got[o.name] = o; return { connected: true, stop() {} }; } });
  const sent = []; got.okxPerp.onOpen({ send: (o) => sent.push(o) }); assert.deepEqual(sent.flatMap((s) => s.args.map((a) => a.channel)), ["tickers", "liquidation-orders"]);
  const say = (instId, posSide, side, sz, bkPx) => got.okxPerp.onMessage(JSON.stringify({ arg: { channel: "liquidation-orders", instType: "SWAP" }, data: [{ instId, details: [{ posSide, side, sz: String(sz), bkPx: String(bkPx) }] }] }));
  say("BTC-USDT-SWAP", "long", "sell", 1000, 50000); say("BTC-USDT-SWAP", "net", "buy", 200, 50000); say("ETH-USDT-SWAP", "long", "sell", 9999, 3000);
  assert.deepEqual(ix.liquidated(60000), [500000, 100000]); assert.equal(ix.perpMove(1000), null, "a liquidation is never read as a price"); ix.stop();
});
