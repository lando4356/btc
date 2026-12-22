import test from "node:test";
import assert from "node:assert/strict";
import { backdrop, read, cash, C } from "../src/chart.mjs";
import { createEngine } from "../src/engine.mjs";
import { PaperBroker } from "../src/broker.mjs";
import { KBook } from "../src/book.mjs";
import { buildConfig } from "../src/config.mjs";
import fs from "node:fs";
const ex = JSON.parse(fs.readFileSync(new URL("../config.example.json", import.meta.url)));
const good = { price: 45040, p5: 45020, p10: 45005, p30: 45000, sig: 2.5, bg: { fast: 45005, slow: 45000, hi: 45010, lo: 44980 }, leans: [0.6, 0.3, 0.4, 1, 0.3, 0.3, 0.2], worth: 15, moved: 5, top: { yesAsk: 40, yesBid: 39, noAsk: 61, noBid: 60 } };
test("chart: buys a big confirmed move that Kalshi has not caught up with, either way", () => {
  const u = read(good); assert.equal(u.buy, true); assert.equal(u.side, "yes"); assert.equal(u.yes, 6);
  const d = read({ ...good, price: 44960, p5: 44980, p10: 44995, bg: { fast: 44995, slow: 45000, hi: 45020, lo: 44990 }, leans: good.leans.map((x) => -x), worth: -15, moved: -5, top: { yesAsk: 61, yesBid: 60, noAsk: 40, noBid: 39 } }); assert.equal(d.buy, true); assert.equal(d.side, "no");
});
test("chart: says why it passes", () => {
  assert.equal(read({ ...good, price: 45012 }).why, "no big move"); assert.equal(read({ ...good, p5: 45045 }).why, "the move already stopped"); assert.match(read({ ...good, leans: good.leans.map(() => -1) }).why, /tools agree/);
  assert.equal(read({ ...good, moved: 14 }).why, "big move, but Kalshi already caught up"); assert.equal(read({ ...good, moved: null }).buy, false); assert.match(read({ ...good, top: { yesAsk: 80, yesBid: 79, noAsk: 21, noBid: 20 } }).why, /out of range/); assert.equal(read({ ...good, bg: null }), null);
});
test("chart: rides through a small dip, cashes a big win when it stops, cuts when the move is undone", () => {
  const t = () => ({ side: "yes", from: 45005 }), at = (o) => ({ price: 45040, bid: 45, gain: 0.05, sig: 2.5, left: 400, ...o });
  let a = t(); assert.equal(cash(a, at({})), null); assert.equal(cash(a, at({ price: 45025, gain: -0.1 })), null, "small dip"); assert.equal(cash(a, at({ price: 45080, gain: 0.5 })), null, "still running"); assert.equal(cash(a, at({ price: 45070, gain: 0.42 })), "big win, the move stopped");
  a = t(); assert.equal(cash(a, at({ price: 45004, gain: -0.3 })), "the whole move came back"); a = t(); assert.equal(cash(a, at({ left: 50, gain: 0.4 })), "last minute, took the win"); assert.equal(cash(t(), at({ left: 10 })), "round is ending");
  const d = { side: "no", from: 44995 }; assert.equal(cash(d, at({ price: 44960 })), null); assert.equal(cash(d, at({ price: 44996 })), "the whole move came back");
});
test("chart: backdrop leaves the newest seconds out of the range", () => { const at = (s) => (s > 990 ? 200 : 100 + (s % 2)); const b = backdrop(at, 1000); assert.equal(b.hi, 101); assert.equal(backdrop((s) => (s > 950 ? 1 : null), 1000), null); });
test("chart: a full trade through the engine, own account, others untouched", async () => {
  const px = new Map(), w = { ya: 40, na: 61 }, real = Date.now, base = real(); let off = 0; Date.now = () => real() + off;
  try {
    const ticker = "KXBTC15M-T", market = { ticker, closeMs: base + 600000, strike: 45060 }, book = new KBook(ticker), kalshi = { state: { market }, book: () => { book.applySnapshot({ yes: [[100 - w.na, 5000]], no: [[100 - w.ya, 5000]] }); return book; }, latency: () => ({}) };
    let move = 0; const index = { value: () => 45000 + move, vol: () => ({ sigma: 0.00005 }), at: (s) => 45000 + (s % 2), avg: () => null, flow: () => 0.6, perpMove: () => 0.002, fresh: () => [["a", { bidQty: 3, askQty: 1 }], ["b", { bidQty: 3, askQty: 1 }]] };
    const cfg = buildConfig(ex, { paperDelayMs: 0 }, () => {}), acc = () => new PaperBroker({ kalshi, startBalance: 500, delayMs: 0 }), brokers = { straight: acc(), green: acc(), chart: acc(), flow: acc() }; let kept = null;
    const e = createEngine({ cfg, platform: { loadState: () => null, saveState: (o) => { kept = o; }, stopActive: () => false }, kalshi, index, brokers, logger: { write() {} }, notifier: { notify() {} }, flowGet: async () => ({ ok: false, status: 0 }) });
    e.onSecond(Math.floor(Date.now() / 1000)); await new Promise((r) => setTimeout(r, 20));
    for (let i = 0; i < 40; i++) { off += 250; await e.chart(e.compute()); } assert.equal(e.st.open.chart, undefined);
    move = 35; assert.equal(await e.chart(e.compute()), "bought the move"); const t = e.st.open.chart; assert.equal(t.entry, 40); assert.equal(t.count, 125, "$50 at 40c"); assert.ok(t.saw.lag >= 3); assert.equal(brokers.green.balance(), 500);
    w.ya = 66; w.na = 35; move = 80; assert.match(await e.chart(e.compute()), /holding, up/); move = 68; assert.equal(await e.chart(e.compute()), "sold: big win, the move stopped");
    const s = e.score("chart"); assert.equal(s.trades, 1); assert.ok(s.total > 26 && s.total < 31.3, "pnl " + s.total); assert.equal(kept.closed.chart.length, 1);
  } finally { Date.now = real; }
});
