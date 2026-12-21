// Checks radar-v47/unified.html (/unified, the one-screen DESK for the owner's monitor) in a 1920x1080 browser with fake
// exchanges: aggr.trade's feeds come in (Coinbase, Kraken, Bybit + OKX futures), 1-second candles + 60 s TWAP + Kalshi's
// strike + the perp line draw on the white finplot chart, liquidations from Bybit / OKX / Deribit and a whale print are
// picked up, the UNIFIED / SCAN / MODEL boxes show their calls, DESK (the AI agent) sends the live snapshot, shows + speaks
// the reply, answers a typed question, and says plainly when the Anthropic key isn't set; everything fits one screen.
// Run: NODE_PATH="$(npm root -g)" node bot/test/unified-desk.check.mjs   (SHOT=/path.png saves a screenshot)
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SITE = path.resolve(HERE, "../../radar-v47");
let fails = 0; const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
const T0 = Math.floor(Date.now() / 900000) * 900000 + 300000; // 5 minutes into a round
await page.addInitScript((t0) => {
  window.__off = t0 - Date.now(); const real = Date.now.bind(Date); Date.now = () => real() + window.__off;
  window.__WS = []; window.__spoken = [];
  window.WebSocket = function (url) { this.url = url; this.readyState = 1; this.send = () => {}; this.close = () => {}; window.__WS.push(this); setTimeout(() => this.onopen && this.onopen(), 0); };
  Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speak: (u) => window.__spoken.push(u.text), cancel() {}, getVoices: () => [] } });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
}, T0);
const STRIKE = 46000.5;
let agentMode = "ok", agentBodies = [];
await page.route("**/*", async (r) => {
  const u = new URL(r.request().url()), j = (x, status = 200) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(x) });
  if (u.host === "t.test" && u.pathname === "/unified") return r.fulfill({ status: 200, contentType: "text/html", body: fs.readFileSync(path.join(SITE, "unified.html"), "utf8") });
  if (u.pathname === "/nova/api/market") { const s = Math.floor(T0 / 900000) * 900; return j({ start: s, end: s + 900, ticker: "KXBTC15M-T", strike: STRIKE, odds: { up: { bid: 0.61, ask: 0.62, at: T0 }, down: { bid: 0.37, ask: 0.39, at: T0 } } }); }
  if (u.pathname === "/model/latest") return j({
    latest: { postedAt: T0 - 30000, at: T0 - 30000, ok: true, pUp: 58.2, lines: ["Out-of-Sample Accuracy (last 20%): 0.552"], recent: [{ at: T0 - 30000, pUp: 58.2 }] },
    scan: { postedAt: T0 - 9000, at: T0 - 9000, pUp: 63.4, signal: "UP", signalAt: T0 - 120000, signalConf: 63.4, signalPrice: 46011, lines: ["acc", "scanning", ""], recent: [{ at: T0 - 120000, side: "UP", pUp: 63.4 }] },
    unified: { postedAt: T0 + 118000, unified: { state: "LONG", spot: 46012.5, perp: 46021, spread: 8.5, cvd30: 42.1, probUp: 71.3, warm: true, learning: true, venues: 27, venuesOf: 33, liqL30: 0, liqS30: 92000, liqFeeds: ["Bybit futures"], flips: [{ at: T0 - 50000, state: "LONG", price: 46004, probUp: 69 }] } } });
  if (u.pathname === "/unified/agent") {
    agentBodies.push(JSON.parse(r.request().postData() || "{}"));
    if (agentMode === "nokey") return j({ error: "no-key" }, 503);
    return j({ text: agentBodies.length === 1 ? "BTC is about twelve dollars over the strike with ten minutes left, UNIFIED is locked long and shorts are getting squeezed." : "Scan says up and the model leans up next round." });
  }
  if (u.host === "api.exchange.coinbase.com") return j({ price: "1.0002" });
  return r.fulfill({ status: 404, body: "" });
});
await page.goto("http://t.test/unified");
await page.waitForTimeout(400);
const R = await page.evaluate(async () => {
  const ws = (s) => __WS.find((w) => w.url.includes(s)), push = (w, m) => w.onmessage({ data: JSON.stringify(m) });
  const cb = ws("ws-feed.exchange.coinbase.com"), kr = ws("ws.kraken.com/v2"), byf = ws("stream.bybit.com/v5/public/linear"), okx = __WS.find((w) => w.url.includes("ws.okx.com") && !w.__inv), der = ws("deribit.com");
  // 120 seconds of tape: price drifts 46,000 -> 46,012, futures ~$8 over spot
  for (let s = 0; s < 120; s++) {
    window.__off += 1000; const p = 46000 + s * 0.1 + Math.sin(s / 5) * 2;
    for (let i = 0; i < 4; i++) push(cb, { type: "match", product_id: "BTC-USD", price: String(p + i * 0.2), size: "0.05", side: i % 3 ? "sell" : "buy", time: new Date(Date.now()).toISOString() });
    push(kr, { channel: "trade", type: "update", data: [{ symbol: "BTC/USD", price: p + 0.5, qty: 0.03, side: "buy", timestamp: new Date(Date.now()).toISOString() }] });
    push(byf, { topic: "publicTrade.BTCUSDT", data: [{ p: String(p + 8), v: "0.2", S: "Buy", T: Date.now() }] });
    push(okx, { arg: { channel: "trades", instId: "BTC-USDT-SWAP" }, data: [{ px: String(p + 8.2), sz: "30", side: "buy", ts: String(Date.now()) }] });
  }
  push(cb, { type: "match", product_id: "BTC-USD", price: "46012", size: "6", side: "sell", time: new Date().toISOString() }); // a $276k market buy: whale
  push(byf, { topic: "allLiquidation.BTCUSDT", data: [{ T: Date.now(), s: "BTCUSDT", S: "Sell", v: "2", p: "46013" }] }); // a short liquidated ($92k)
  push(okx, { arg: { channel: "liquidation-orders", instType: "SWAP" }, data: [{ instId: "BTC-USDT-SWAP", details: [{ bkPx: "45990", sz: "800", side: "sell", posSide: "long", ts: String(Date.now()) }] }] }); // a long liquidated ($368k)
  push(der, { params: { data: [{ price: 46011, amount: 50000, direction: "buy", timestamp: Date.now(), liquidation: "T" }] } }); // taker bought + taker liquidated = a short liquidated ($50k)
  push(der, { params: { data: [{ price: 46010, amount: 20000, direction: "buy", timestamp: Date.now(), liquidation: "M" }] } }); // taker bought + MAKER liquidated = the maker sold = a long liquidated ($20k)
  // Crypto.com: each (re)subscribe replays the last 50 trades; only trade IDs newer than the newest seen may count
  const cdx = ws("stream.crypto.com"), cmk = (ids, q) => ({ id: -1, method: "subscribe", result: { instrument_name: "BTC_USDT", subscription: "trade.BTC_USDT", channel: "trade", data: ids.map((i) => ({ d: String(i), t: Date.now(), p: "46012", q: String(q), s: "BUY", i: "BTC_USDT" })) } });
  push(cdx, cmk([901, 902, 903], 25)); push(cdx, cmk([904], 0.01)); push(cdx, cmk([902, 903, 904], 25)); // history (big), 1 new (small), replay after a reconnect (big)
  const cdcOk = !!S.seen["Crypto.com"] && !WH.some((w) => w.src === "Crypto.com");
  await new Promise((r) => setTimeout(r, 700));
  const g = (id) => document.getElementById(id).textContent, c = document.getElementById("cv"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  let teal = 0, red = 0, cyan = 0, amber = 0, orange = 0;
  for (let i = 0; i < d.length; i += 4) { const [r, gg, b] = [d[i], d[i + 1], d[i + 2]];
    if (r < 60 && gg > 140 && gg < 190 && b > 130 && b < 175) teal++; else if (r > 220 && gg < 110 && b < 110) red++; else if (r < 40 && gg > 170 && b > 190) cyan++; else if (r > 230 && gg > 150 && gg < 180 && b < 60) amber++; else if (r > 240 && gg > 165 && gg < 195 && b > 35 && b < 90) orange++; }
  return { feeds: g("feeds"), px: g("px"), strike: g("strike"), diff: g("diff"), twapd: g("twapd"), left: g("left"), odds: g("odds"), liq30: g("liq30"), teal, red, cyan, amber, orange,
    liqs: S.liqs.map((q) => (q.long ? "L" : "S") + Math.round(q.usd / 1000)), whales: WH.map((w) => w.kind + Math.round(w.usd / 1000)), perp: S.perp && S.px ? S.perp - S.px : null,
    cdcOk, uCall: g("uCall"), uFlow: g("uFlow"), sCall: g("sCall"), mCall: g("mCall"), mMeta: g("mMeta"),
    fit: document.documentElement.scrollHeight <= innerHeight && document.querySelector(".agent").getBoundingClientRect().bottom <= innerHeight + 1 };
});
ok(/AGGR 6\/33 LIVE/.test(R.feeds) && /Bybit/.test(R.feeds) && /OKX/.test(R.feeds) && /Deribit/.test(R.feeds), `33-exchange feed + liquidation feeds: ${R.feeds}`);
ok(R.px.startsWith("$46,01") && R.strike === "$46,000.50" && R.diff.startsWith("+$1") && R.twapd.startsWith("+$") && /^[78]:\d\d$/.test(R.left) && R.odds === "62¢ / 39¢", `header: ${R.px} · strike ${R.strike} · ${R.diff} · TWAP ${R.twapd} · ${R.left} left · ${R.odds}`);
ok(R.liqs.join() === "S92,L368,S50,L20" && /L \$388k · S \$142k/.test(R.liq30), `liquidations: ${R.liqs.join(" ")} · header ${R.liq30}`);
ok(R.whales.some((w) => /^whale2[78]\d$/.test(w)), `whale print picked up: ${R.whales.join(" ")}`);
ok(R.cdcOk, "Crypto.com: the new trade counts, the 50-trade replay after a reconnect does not (no fake $1M+ whale)");
ok(R.perp > 6 && R.perp < 12, `global perp line ~$8-10 over spot: ${R.perp && R.perp.toFixed(2)}`);
ok(R.teal > 400 && R.red > 50 && R.cyan > 300 && R.amber > 200 && R.orange > 40, `chart drawn: candles ${R.teal}/${R.red} px, TWAP ${R.cyan}, strike ${R.amber}, perp ${R.orange}`);
ok(R.uCall === "▲ LONG · LOCKED" && /27\/33 exchanges/.test(R.uFlow) && /S \$92k/.test(R.uFlow) && R.sCall === "▲ CALL UP 63.4%" && R.mCall === "▲ BET UP 58.2%" && /next round/.test(R.mMeta), `boxes: ${R.uCall} · ${R.sCall} · ${R.mCall} (${R.mMeta})`);
ok(R.fit, "everything fits one screen (no scrolling)");
// DESK: start -> snapshot sent, reply shown + spoken; a typed question; no key = says so
await page.click("#start"); await page.waitForTimeout(500);
let b0 = agentBodies[0] || {}, sn = b0.snap || {};
ok(sn.round && sn.round.strike === STRIKE && sn.round.secondsLeft > 400 && sn.liquidations && sn.liquidations.longs30sUSD > 300000 && sn.whales5m && sn.whales5m.length >= 1 && sn.unified && sn.unified.state === "LONG" && sn.scan && sn.model && sn.model.call === "BET UP" && sn.market.exchangesLive === 6,
  `DESK gets the live snapshot (strike, ${sn.round && sn.round.secondsLeft}s left, liqs, ${sn.whales5m && sn.whales5m.length} whale, UNIFIED ${sn.unified && sn.unified.state}, SCAN, MODEL ${sn.model && sn.model.call})`);
let A = await page.evaluate(() => ({ log: [...document.querySelectorAll("#log .msg")].map((m) => m.textContent), spoken: __spoken.filter(Boolean) }));
ok(A.log.some((x) => /twelve dollars over the strike/.test(x)) && A.spoken.some((x) => /twelve dollars/.test(x)), `DESK's reply shown and spoken: "${A.spoken.filter(Boolean)[0] || ""}"`);
await page.fill("#ask", "What do the bots say?"); await page.press("#ask", "Enter"); await page.waitForTimeout(500);
A = await page.evaluate(() => [...document.querySelectorAll("#log .msg")].map((m) => m.textContent));
ok(agentBodies[1] && agentBodies[1].ask === "What do the bots say?" && agentBodies[1].history.length === 2 && A.some((x) => /model leans up/.test(x)), "a typed question goes to DESK with the conversation, and its answer shows");
agentMode = "nokey"; await page.fill("#ask", "and now?"); await page.press("#ask", "Enter"); await page.waitForTimeout(500);
A = await page.evaluate(() => [...document.querySelectorAll("#log .msg")].map((m) => m.textContent));
ok(A.some((x) => /ANTHROPIC_API_KEY/.test(x)), "with no Anthropic key on the site, DESK says how to turn it on");
ok(errors.length === 0, `no script errors${errors.length ? ": " + errors.join(" | ") : ""}`);
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
await browser.close();
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
