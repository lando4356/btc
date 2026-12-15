// Collects past Polymarket BTC 15-minute windows for testing the calls engine.
// Runs on GitHub's computers (display-only research; no trading, no keys).
// Output: $OUT/windows.json.gz and $OUT/candles.json.gz
import { writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";

const DAYS = Number(process.env.DAYS || 14);
const OUT = process.env.OUT || "engine-data";
const UA = { "User-Agent": "btc-calls-research/1.0", Accept: "application/json" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 5) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue; }
      if (!r.ok) return { __status: r.status, __body: (await r.text()).slice(0, 200) };
      return await r.json();
    } catch (e) { await sleep(1000 * (i + 1)); }
  }
  return { __status: "fail" };
}

async function pool(items, n, fn) {
  const out = new Array(items.length); let k = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (k < items.length) { const i = k++; out[i] = await fn(items[i], i); }
  }));
  return out;
}

const now = Math.floor(Date.now() / 1000);
const lastStart = Math.floor(now / 900) * 900 - 900 * 2; // only finished windows
const starts = [];
for (let s = lastStart; s > lastStart - DAYS * 86400; s -= 900) starts.push(s);
starts.reverse();
console.log(`windows: ${starts.length}, ${new Date(starts[0] * 1000).toISOString()} .. ${new Date(lastStart * 1000).toISOString()}`);

let fails = 0, sample = null, sampleTrade = null, histErrs = 0, tradeErrs = 0;
const windows = await pool(starts, 4, async (s, i) => {
  const ev = await getJson(`https://gamma-api.polymarket.com/events?slug=btc-updown-15m-${s}`);
  const e = Array.isArray(ev) ? ev[0] : null;
  if (!e) { fails++; if (fails < 5) console.log("no event", s, JSON.stringify(ev).slice(0, 200)); return { start: s, missing: true }; }
  const m = (e.markets || [])[0] || {};
  const parse = (x) => { try { return typeof x === "string" ? JSON.parse(x) : x; } catch { return null; } };
  const outcomes = parse(m.outcomes) || [];
  const prices = parse(m.outcomePrices) || [];
  const tokens = parse(m.clobTokenIds) || [];
  const meta = e.eventMetadata || {};
  const w = {
    start: s, beat: meta.priceToBeat ?? null, final: meta.finalPrice ?? null,
    outcomes, outcomePrices: prices, tokens, conditionId: m.conditionId || null,
    volume: Number(m.volume || e.volume || 0), feeInfo: m.feesEnabled ?? m.takerBaseFee ?? null,
  };
  const iUp = outcomes.findIndex((o) => /up/i.test(o));
  w.winner = prices.length === 2 ? (Number(prices[iUp]) > 0.5 ? "Up" : "Down") : null;
  const upTok = tokens[iUp >= 0 ? iUp : 0];
  // Real taker trades (what people actually paid / got), bucketed every 5 s from window start.
  // Bucket: [sec, upBuyMin, upBuyVwap, upSellMax, upSellVwap, downBuyMin, downBuyVwap, downSellMax, downSellVwap, upBuyVol, upSellVol, downBuyVol, downSellVol]
  if (w.conditionId) {
    const all = [];
    let cursor = null;
    for (let page = 0; page < 40; page++) {
      const u = `https://data-api.polymarket.com/v2/trades?condition=${w.conditionId}&limit=1000&taker_only=true${cursor ? "&cursor=" + encodeURIComponent(cursor) : ""}`;
      const t = await getJson(u);
      const rows = Array.isArray(t?.data) ? t.data : null;
      if (!rows) { if (tradeErrs++ < 3) console.log("trades err", s, JSON.stringify(t).slice(0, 300)); break; }
      all.push(...rows);
      cursor = t.pagination?.next_cursor || null;
      if (!cursor || !rows.length) break;
    }
    if (!sampleTrade && all.length) sampleTrade = all.slice(0, 3);
    const B = new Map();
    for (const tr of all) {
      const ts = Number(tr.timestamp), px = Number(tr.price), sz = Number(tr.size);
      if (!(ts >= s && ts < s + 900) || !(px > 0)) continue;
      const k = Math.floor((ts - s) / 5) * 5;
      let b = B.get(k); if (!b) { b = { k, a: [[], [], [], []] }; B.set(k, b); }
      const oi = tr.outcome_index ?? tr.outcomeIndex; const isUp = tr.outcome ? /up/i.test(tr.outcome) : Number(oi) === iUp;
      const isBuy = String(tr.side).toUpperCase() === "BUY";
      b.a[(isUp ? 0 : 2) + (isBuy ? 0 : 1)].push([px, sz]);
    }
    const agg = (arr, buy) => {
      if (!arr.length) return [null, null, 0];
      let v = 0, n = 0, ex = buy ? 2 : -1;
      for (const [px, sz] of arr) { v += px * sz; n += sz; ex = buy ? Math.min(ex, px) : Math.max(ex, px); }
      return [ex, +(v / n).toFixed(4), +n.toFixed(2)];
    };
    w.trades = [...B.values()].sort((a, b) => a.k - b.k).map((b) => {
      const [ub, ubv, ubn] = agg(b.a[0], true), [us, usv, usn] = agg(b.a[1], false), [db, dbv, dbn] = agg(b.a[2], true), [ds, dsv, dsn] = agg(b.a[3], false);
      return [b.k, ub, ubv, us, usv, db, dbv, ds, dsv, ubn, usn, dbn, dsn];
    });
    w.nTrades = all.length;
  }
  if (!sample) { sample = { event: e }; }
  if (i % 100 === 0) console.log(`${i}/${starts.length}`, s, w.beat, w.final, w.winner, w.nTrades);
  return w;
});

const TRADES_ONLY = process.env.TRADES_ONLY === "1";
// Coinbase 1-minute candles (300 per request)
const candles = [];
const t0 = starts[0] - 3 * 3600, t1 = lastStart + 900;
const chunks = [];
for (let a = t0; a < t1; a += 300 * 60) chunks.push([a, Math.min(a + 300 * 60, t1)]);
const res = TRADES_ONLY ? [] : await pool(chunks, 3, async ([a, b]) => {
  const j = await getJson(`https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60&start=${new Date(a * 1000).toISOString()}&end=${new Date(b * 1000).toISOString()}`);
  await sleep(150);
  return Array.isArray(j) ? j : (console.log("candle err", a, JSON.stringify(j).slice(0, 200)), []);
});
for (const r of res) for (const c of r) candles.push(c); // [time, low, high, open, close, volume]
const seen = new Set();
const cs = candles.filter((c) => !seen.has(c[0]) && seen.add(c[0])).sort((a, b) => a[0] - b[0]);
console.log(`candles: ${cs.length}`);

// Kraken BTC/USD trades -> last price every 5 s (finer than 1-min candles)
const ticks = new Map(); // sec(5s) -> last price
let since = BigInt(starts[0] - 3600) * 1000000000n, kcalls = 0;
const kEnd = BigInt(lastStart + 900);
while (!TRADES_ONLY && kcalls < 3000) {
  const j = await getJson(`https://api.kraken.com/0/public/Trades?pair=XBTUSD&since=${since}&count=1000`);
  kcalls++;
  if (!j || j.error?.length || !j.result) { console.log("kraken err", JSON.stringify(j).slice(0, 200)); await sleep(3000); if (kcalls > 20 && !ticks.size) break; continue; }
  const key = Object.keys(j.result).find((k) => k !== "last");
  const arr = j.result[key] || [];
  for (const t of arr) ticks.set(Math.floor(Number(t[2]) / 5) * 5, Number(t[0]));
  const last = BigInt(j.result.last);
  if (!arr.length || last <= since) break;
  since = last;
  if (since / 1000000000n > kEnd) break;
  if (kcalls % 100 === 0) console.log("kraken", kcalls, new Date(Number(since / 1000000000n) * 1000).toISOString(), ticks.size);
  await sleep(1100);
}
const tickArr = [...ticks.entries()].sort((a, b) => a[0] - b[0]);
console.log(`kraken 5s ticks: ${tickArr.length} in ${kcalls} calls`);

mkdirSync(OUT, { recursive: true });
if (!TRADES_ONLY) writeFileSync(`${OUT}/ticks.json.gz`, gzipSync(JSON.stringify(tickArr)));
writeFileSync(`${OUT}/sample-trades.json`, JSON.stringify(sampleTrade, null, 1));
writeFileSync(`${OUT}/windows.json.gz`, gzipSync(JSON.stringify(windows)));
if (!TRADES_ONLY) writeFileSync(`${OUT}/candles.json.gz`, gzipSync(JSON.stringify(cs)));
writeFileSync(`${OUT}/sample-event.json`, JSON.stringify(sample, null, 1).slice(0, 200000));
const ok = windows.filter((w) => !w.missing);
console.log(`saved ${ok.length} windows (${fails} missing), with beat: ${ok.filter((w) => w.beat != null).length}, with trades: ${ok.filter((w) => w.trades?.length).length}, avg trades ${Math.round(ok.reduce((a, w) => a + (w.nTrades || 0), 0) / ok.length)}`);
