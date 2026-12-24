import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { takerFeeDollars, makerFeeDollars, feePerContractCents, holdEdgeCents } from "../src/fees.mjs";
import { createLogger, readLogs } from "../src/logger.mjs";
import { KBook } from "../src/book.mjs";
import { encodeFrame, decodeFrames } from "../src/ws.mjs";
import { GapTracker, fairUp } from "../src/fair.mjs";

test("taker fee matches Kalshi formula with centicent round-up", () => {
  assert.equal(takerFeeDollars(50, 1), 0.0175);   // 0.07*0.5*0.5
  assert.equal(takerFeeDollars(20, 1), 0.0112);   // 0.07*0.2*0.8
  assert.equal(takerFeeDollars(85, 1), 0.0090);   // 0.008925 -> 0.0090
  assert.equal(takerFeeDollars(50, 100), 1.75);
  assert.equal(takerFeeDollars(50, 0), 0);
});
test("maker fee is zero on plain quadratic series, 0.0175 rate otherwise", () => {
  assert.equal(makerFeeDollars(50, 10), 0);
  assert.equal(makerFeeDollars(50, 100, { feeType: "quadratic_with_maker_fees" }), 0.4375);
});
test("hold edge subtracts price and fee", () => {
  assert.ok(Math.abs(feePerContractCents(50, 1) - 1.75) < 1e-9);
  assert.ok(Math.abs(holdEdgeCents(0.55, 50, 1) - 3.25) < 1e-9);
  assert.ok(holdEdgeCents(0.5, 50, 1) < 0); // a fair coin at 50c loses the fee
});
test("JSONL logger writes and reads back", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "v48log-"));
  const lg = createLogger(dir); lg.write("ticks", { a: 1 }); lg.write("ticks", { a: 2 }); lg.write("events", { event: "X" }); await lg.close();
  const t = readLogs(dir, "ticks"); assert.deepEqual(t.map((x) => x.a), [1, 2]); assert.ok(t[0].ts > 0);
  assert.equal(readLogs(dir, "events")[0].event, "X");
});
test("Kalshi book: fp snapshot, deltas, asks and fills", () => {
  const b = new KBook("T");
  b.applySnapshot({ yes_dollars_fp: [["0.4500", "10"], ["0.4400", "5"]], no_dollars_fp: [["0.5300", "7"], ["0.5200", "20"]] });
  assert.deepEqual(b.top(), { yesBid: 45, yesBidQty: 10, noBid: 53, noBidQty: 7, yesAsk: 47, yesAskQty: 7, noAsk: 55, noAskQty: 10 });
  const f = b.fillBuy("yes", 10, 48); assert.equal(f.filled, 10); assert.ok(Math.abs(f.avg - (47 * 7 + 48 * 3) / 10) < 1e-9);
  b.applyDelta({ side: "no", price_dollars: "0.5300", delta_fp: "-7" }); assert.equal(b.top().yesAsk, 48);
});
test("WebSocket frames round-trip (masked, 16-bit length)", () => {
  const msg = "x".repeat(300), { frames, rest } = decodeFrames(Buffer.concat([encodeFrame(msg), encodeFrame("hi", 1, false)]));
  assert.equal(frames[0].payload.toString(), msg); assert.equal(frames[1].payload.toString(), "hi"); assert.equal(rest.length, 0);
});
test("gap tracker counts the shared strike/settlement minute once; fair value sane", () => {
  const g = new GapTracker(null, { priorSd: 3 });
  g.add("close", 100000, 99995, 1000); g.add("open", 100000, 99995, 2000); assert.equal(g.e.n, 1);
  assert.ok(Math.abs(fairUp({ price: 100000, leftSec: 600, strike: 100000, sigma: 0.00003 }) - 0.5) < 0.01);
  assert.ok(fairUp({ price: 100100, leftSec: 30, strike: 100000, sigma: 0.00003 }) > 0.9);
});

test("Cloudflare signer (WebCrypto RSA-PSS) produces signatures Node verifies like Kalshi does", async () => {
  const crypto = await import("node:crypto");
  const { cfSigner } = await import("../src/platform-cf.mjs");
  const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" });
  const s = await cfSigner({ KALSHI_KEY_ID: "k", KALSHI_PRIVATE_KEY: pem });
  const msg = "1795884844973GET/trade-api/v2/portfolio/balance", sig = Buffer.from(await s.sign(msg), "base64");
  assert.ok(crypto.verify("sha256", Buffer.from(msg), { key: publicKey, padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 }, sig));
  const pkcs1 = privateKey.export({ type: "pkcs1", format: "pem" });
  await assert.rejects(cfSigner({ KALSHI_KEY_ID: "k", KALSHI_PRIVATE_KEY: pkcs1 }), /PKCS#1/);
  assert.equal(await cfSigner({}), null);
});
test("config: fake money only, whatever the settings say", async () => {
  const { buildConfig } = await import("../src/config.mjs"), ex = JSON.parse(fs.readFileSync(new URL("../config.example.json", import.meta.url))), q = () => {};
  assert.equal(buildConfig(ex, {}, q).mode, "paper"); assert.equal(buildConfig(ex, { mode: "real", confirmRealMoney: "I understand this uses real money" }, q).mode, "paper");
  assert.equal(buildConfig(ex, { limits: { maxSlipCents: 10, minSecondsLeft: 5 } }, q).limits.maxSlipCents, 3);
  for (const f of fs.readdirSync(new URL("../src/", import.meta.url))) if (f !== "kalshi.mjs") assert.ok(!/placeOrder|RealBroker/.test(fs.readFileSync(new URL("../src/" + f, import.meta.url), "utf8")), f + " can't send an order");
});
test("real BRTI: read from Kalshi's own stream, sent to the pages, recorded every second", async () => {
  const { createKalshi } = await import("../src/kalshi.mjs"), sent = []; let sock;
  const k = createKalshi({ cfg: { restPollMs: 1e9 }, signer: { hasKey: true, keyId: "k", sign: async () => "s" }, socket: (o) => { sock = o; return { connected: true, stop() {} }; } });
  k.state.market = { ticker: "KXBTC15M-X", closeMs: 1, strike: 1 }; const got = []; k.onBrti = (b) => got.push(b); k.req = async () => ({}); k.startBookStream(); sock.onOpen({ send: (o) => sent.push(o) });
  const subs = sent.filter((o) => o.cmd === "subscribe").map((o) => o.params.channels[0] + ":" + (o.params.index_ids || o.params.market_tickers).join());
  assert.deepEqual(subs, ["orderbook_delta:KXBTC15M-X", "trade:KXBTC15M-X", "cfbenchmarks_value:BRTI", "cfbenchmarks_value_5hz:BRTI"]);
  const say = (type, msg) => sock.onMessage(JSON.stringify({ type, sid: 1, seq: 1, msg }));
  // the two messages below are the examples in Kalshi's docs (docs.kalshi.com/websockets/cfbenchmarks-value)
  say("cfbenchmarks_value", { index_id: "BRTI", received_at: 1710000000123, data: '{"type":"value","id":"BRTI","time":1710000000123,"value":"68000.12"}', avg_60s_data: { value: "68001.50000000", window_size: 60 }, last_60s_windowed_average_15min: { value: "68000.23000000", window_size: 14 } });
  assert.deepEqual([k.state.brti.v, k.state.brti.at, k.state.brti.avg, k.state.brti.end, k.state.brti.endN], [68000.12, 1710000000123, 68001.5, 68000.23, 14]);
  say("cfbenchmarks_value_5hz", { index_id: "BRTI", value_usd: "68002.12000000", source_ts_ms: 1710000000323 }); assert.equal(k.state.brti.v, 68002.12); assert.equal(k.state.brti.avg, 68001.5, "the averages stay from the once-a-second channel");
  say("cfbenchmarks_value_5hz", { index_id: "BRTI", value_usd: "1.0", source_ts_ms: 1709999999000 }); say("cfbenchmarks_value_5hz", { index_id: "ETHUSD_RTI", value_usd: "3000", source_ts_ms: 1710000009000 }); say("cfbenchmarks_value_5hz", { index_id: "BRTI", value_usd: "x", source_ts_ms: 1710000009000 });
  assert.equal(k.state.brti.v, 68002.12, "old, other-coin and broken messages are ignored"); assert.equal(got.length, 2);
  say("cfbenchmarks_value", { index_id: "BRTI", data: '{"time":1710000061000,"value":"68010"}', avg_60s_data: { value: "68005" } }); assert.deepEqual([k.state.brti.end, k.state.brti.endN], [null, 0], "the final-minute average is gone outside the final minute");
  for (const [side, n, m] of [["yes", "136.00"], ["no", "40.00"], ["yes", "5.00", "OTHER"]]) say("trade", { market_ticker: m || "KXBTC15M-X", count_fp: n, taker_side: side, taker_outcome_side: side }); assert.deepEqual(k.bought(60000), [136, 40], "Kalshi's own buyers: contracts on YES and NO, this round only"); k.stop();
  const { createBot } = await import("../src/app.mjs"), wrote = [], out = [];
  const bot = createBot({ cfg: { feeds: { coinbase: false, kraken: false, bitstamp: false, gemini: false, cryptocom: false, okxPerp: false }, paperStartBalance: 500, paperDelayMs: 0, strategy: { betDollars: 50 }, limits: {} }, platform: { loadState: () => null, saveState() {}, stopActive: () => false, readSamples: () => [] }, signer: null, socket: () => ({ connected: false, stop() {} }), logger: { write: (kind, o) => wrote.push([kind, o]) }, notifier: { notify() {} } });
  bot.kalshi.state.market = { ticker: "KXBTC15M-X", closeMs: Date.now() + 6e5, strike: 68000 }; bot.kalshi.book("KXBTC15M-X").applySnapshot({ yes_dollars_fp: [["0.4500", "10"]], no_dollars_fp: [["0.5300", "7"]] }, Date.now()); bot.watchers.add((q, ev) => out.push([ev || "", q]));
  bot.kalshi.state.brti = { v: 68002.12, at: Date.now(), t: Date.now(), avg: 68001.5, end: null, endN: 0 }; bot.kalshi.onBrti(bot.kalshi.state.brti);
  assert.equal(out[0][0], "brti"); assert.deepEqual(JSON.parse(out[0][1]), { v: 68002.12, avg: 68001.5, end: null, n: 0, by: 0, bn: 0 });
  bot.record(1710000000); const row = wrote.find(([kind]) => kind === "ticks")[1];
  assert.deepEqual([row.m, row.k, row.b, row.a, row.q], ["KXBTC15M-X", 68000, 68002.12, 68001.5, [45, 10, 47, 7]], "strike, BRTI, its average, best YES bid + size, best YES ask + size");
  bot.kalshi.state.brti.t -= 6000; bot.kalshi.book("KXBTC15M-X").updated -= 6000; bot.record(1710000001); const old = wrote.filter(([kind]) => kind === "ticks")[1][1]; assert.deepEqual([old.b, old.q], [null, null], "nothing stale is ever recorded as live"); const n = wrote.length; bot.kalshi.state.market.closeMs = Date.now() - 1; bot.record(1710000002); assert.equal(wrote.length, n, "a round that is over is not recorded on and on"); bot.stop();
});
