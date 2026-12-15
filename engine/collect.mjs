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

let fails = 0, sample = null;
const windows = await pool(starts, 6, async (s, i) => {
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
  if (upTok) {
    const h = await getJson(`https://clob.polymarket.com/prices-history?market=${upTok}&startTs=${s - 600}&endTs=${s + 960}&fidelity=1`);
    w.upHist = Array.isArray(h?.history) ? h.history.map((p) => [p.t, Number(p.p)]) : { err: h };
  }
  if (!sample) { sample = { event: e, hist: w.upHist }; }
  if (i % 100 === 0) console.log(`${i}/${starts.length}`, s, w.beat, w.final, w.winner, Array.isArray(w.upHist) ? w.upHist.length : "hist?");
  return w;
});

// Coinbase 1-minute candles (300 per request)
const candles = [];
const t0 = starts[0] - 3 * 3600, t1 = lastStart + 900;
const chunks = [];
for (let a = t0; a < t1; a += 300 * 60) chunks.push([a, Math.min(a + 300 * 60, t1)]);
const res = await pool(chunks, 3, async ([a, b]) => {
  const j = await getJson(`https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60&start=${new Date(a * 1000).toISOString()}&end=${new Date(b * 1000).toISOString()}`);
  await sleep(150);
  return Array.isArray(j) ? j : (console.log("candle err", a, JSON.stringify(j).slice(0, 200)), []);
});
for (const r of res) for (const c of r) candles.push(c); // [time, low, high, open, close, volume]
const seen = new Set();
const cs = candles.filter((c) => !seen.has(c[0]) && seen.add(c[0])).sort((a, b) => a[0] - b[0]);
console.log(`candles: ${cs.length}`);

mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/windows.json.gz`, gzipSync(JSON.stringify(windows)));
writeFileSync(`${OUT}/candles.json.gz`, gzipSync(JSON.stringify(cs)));
writeFileSync(`${OUT}/sample-event.json`, JSON.stringify(sample, null, 1).slice(0, 200000));
const ok = windows.filter((w) => !w.missing);
console.log(`saved ${ok.length} windows (${fails} missing), with beat: ${ok.filter((w) => w.beat != null).length}, with history: ${ok.filter((w) => Array.isArray(w.upHist) && w.upHist.length).length}`);
