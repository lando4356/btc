// Checks radar-v47/whale.html (/whale: TAKEOFF's copy where the whale prints are the whole engine; owner Dec 21 2026 6:12 PM CT:
// "Make another one where whale is the engine don't touch the one I use now") with a fake clock, fake candles, fake trades and a
// fake Kalshi /k (no network): a $300k whale BUY print calls BUY UP even with the 4 votes all DOWN, a $120k print only makes a
// dot, a big one-sided 3 s sweep calls that side, the takeoff surge alone never calls, TAKEOFF's guards hold (20 s, 32-78c,
// last 45 s), and its position is kept apart from TAKEOFF's. Then (6:42-6:44 PM CT "whale and liq as engine", "Sweep mode with chop
// engine"): $300k of longs liquidated in 3 s calls DOWN, a mixed liquidation burst doesn't, a $150k whale + $120k shorts liquidated
// calls UP, a sweep in chop is skipped while a whale in chop still calls, and the liquidation feeds read the right side (Deribit M/T,
// Bybit inverse, OKX inverse, BitMEX) and a Crypto.com reconnect replay is not counted again.
// Run: NODE_PATH="$(npm root -g)" node bot/test/whale-page.check.mjs
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const HTML = fs.readFileSync(path.resolve(HERE, "../../radar-v47/whale.html"), "utf8");
let fails = 0; const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => { window.ONE_TEST = true; window.__WS = []; window.WebSocket = function (u) { const w = { url: u, send() {}, close() {} }; window.__WS.push(w); return w; }; try { localStorage.setItem("takeoff-pos", JSON.stringify({ side: "DOWN", entry: 0.5, slug: "x" })); } catch (e) {} });
await page.route("**/*", (r) => { const u = r.request().url();
  if (u.startsWith("http://t.test/whale")) return r.fulfill({ status: 200, contentType: "text/html", body: HTML });
  if (u.endsWith("/k")) { const R0 = Math.floor(Date.now() / 900000) * 900; return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ticker: "KXBTC15M-TEST", open_time: new Date(R0 * 1000).toISOString(), close_time: new Date((R0 + 900) * 1000).toISOString(), floor_strike: 45098.25, yes_bid_dollars: "0.4300", yes_ask_dollars: "0.4400", no_bid_dollars: "0.5600", no_ask_dollars: "0.5700" }) }); }
  return r.fulfill({ status: 200, contentType: "application/json", body: "{}" }); });
await page.goto("http://t.test/whale");
const R = await page.evaluate(async () => {
  const out = {}, R0 = Math.floor(Date.now() / 900000) * 900; OFF = (R0 + 300) * 1000 - Date.now(); // 5 min into the round
  out.mode = $("mkt").textContent; out.title = document.title; await pollKalshi();
  // falling 1-minute candles: the 4 votes all DOWN
  S.c1 = []; for (let i = 120; i >= 1; i--) { const t = (R0 + 300 - i * 60) * 1000, p = 45400 - (120 - i) * 2; S.c1.push({ t, o: p + 1, h: p + 2, l: p - 1, c: p, v: 5, pv: 5 * p }); }
  for (let i = 0; i < 20; i++) { OFF += 500; agg("Coinbase", 45150, 20000, i % 2 === 0, now()); K.at = Date.now(); tick(); }
  out.cons = TK.consensus_up_pct;
  // a $120k print: a dot, no call
  OFF += 200; agg("Coinbase", 45150, 120000, true, now()); OFF += 200; agg("Coinbase", 45150, 1000, true, now()); K.at = Date.now(); tick();
  out.small = { calls: S.calls.length, dots: WH.filter((w) => w.kind === "whale").length };
  // a $300k whale BUY print in two fills 40 ms apart on one exchange (counted as one print) -> BUY UP at Kalshi's YES ask, votes DOWN
  OFF += 2000; agg("Coinbase", 45151, 160000, true, now()); OFF += 40; agg("Coinbase", 45152, 140000, true, now()); OFF += 200; agg("Coinbase", 45152, 1000, true, now()); K.at = Date.now(); tick();
  out.call1 = { sig: TK.active_signal, banner: $("call").textContent, reason: TK.signal_reason, n: S.calls.length };
  // 5 s later a $700k sell sweep: cooldown, no call
  OFF += 5000; for (const ex of ["OKX futures", "Bybit futures", "Binance futures"]) agg(ex, 45140, 240000, false, now()); K.at = Date.now(); tick(); out.cool = S.calls.length;
  // takeoff surge with no whale: big buy % + momentum, all small trades -> no call
  TK.candles_1m.forEach((c, i) => { c.c = 44000 + i * 5; c.o = c.c - 1; c.h = c.c + 1; c.l = c.c - 2; }); OFF += 25000;
  for (let i = 0; i < 30; i++) { OFF += 300; agg("Coinbase", 45200 + i * 2, 30000, true, now()); K.at = Date.now(); tick(); }
  out.surge = { calls: S.calls.length, cons: TK.consensus_up_pct, vol: TK.buy_vol_pct };
  // a $650k one-sided SELL sweep across markets (no single print $250k+) -> BUY DOWN at Kalshi's NO ask
  OFF += 21000; for (const ex of ["OKX futures", "Bybit futures", "Gemini", "Kraken"]) { agg(ex, 45230, 165000, false, now()); OFF += 300; } K.at = Date.now(); tick();
  out.call2 = { sig: TK.active_signal, banner: $("call").textContent, reason: TK.signal_reason, n: S.calls.length };
  $("bDn").click(); out.pos = $("pos").textContent; out.ownPos = localStorage.getItem("whale-pos") != null; out.takeoffPos = localStorage.getItem("takeoff-pos");
  // LIQ: $300k of longs liquidated on Bybit within 3 s (forced sells) -> BUY DOWN
  OFF += 25000; aggLiq("Bybit futures", 45200, 180000, true, now()); OFF += 800; aggLiq("Bybit futures", 45190, 120000, true, now()); K.at = Date.now(); tick();
  out.liq1 = { sig: TK.active_signal, banner: $("call").textContent, reason: TK.signal_reason, n: S.calls.length, t3: $("t3").textContent };
  // a mixed burst: $260k longs + $150k shorts (63% one way) -> no call
  OFF += 25000; aggLiq("Binance futures", 45200, 150000, false, now()); aggLiq("OKX futures", 45200, 260000, true, now()); K.at = Date.now(); tick(); out.mixed = S.calls.length;
  // WHALE + LIQ: a $150k whale BUY print (not a call alone) + $120k of shorts liquidated within 3 s -> BUY UP
  OFF += 25000; agg("Coinbase", 45210, 150000, true, now()); OFF += 200; agg("Coinbase", 45210, 1000, true, now()); K.at = Date.now(); tick(); out.whaleOnly = S.calls.length;
  OFF += 600; aggLiq("OKX futures", 45212, 120000, false, now()); K.at = Date.now(); tick();
  out.combo = { sig: TK.active_signal, banner: $("call").textContent, reason: TK.signal_reason, n: S.calls.length };
  // CHOP: the price keeps crossing its 60-minute VWAP -> a $660k buy sweep is skipped
  for (let i = 0; i < 60; i++) { const c = S.c1[S.c1.length - 60 + i], p = 45200 + (i % 2 ? 40 : -40); c.c = p; c.o = p; c.h = p + 5; c.l = p - 5; c.pv = c.v * p; }
  OFF += 25000; for (const ex of ["OKX futures", "Bybit futures", "Gemini", "Kraken"]) { agg(ex, 45210, 165000, true, now()); OFF += 300; } K.at = Date.now(); tick();
  out.chop = { n: S.calls.length, t2: $("t2").textContent, t3: $("t3").textContent, regime: chopState() }; { const A0 = S.active, s0 = TK.active_signal; S.active = null; TK.active_signal = "WAIT"; render(); out.chop.fair = $("fair").textContent; S.active = A0; TK.active_signal = s0; } // the idle line
  // ... but a $300k whale SELL in chop still calls
  OFF += 25000; agg("Coinbase", 45200, 300000, false, now()); OFF += 200; agg("Coinbase", 45200, 1000, false, now()); K.at = Date.now(); tick();
  out.chopWhale = { sig: TK.active_signal, banner: $("call").textContent, reason: TK.signal_reason, n: S.calls.length };
  // the last 45 s: a whale prints, no call
  OFF = (R0 + 870) * 1000 - Date.now(); agg("Coinbase", 45230, 400000, true, now()); OFF += 200; agg("Coinbase", 45230, 1000, true, now()); K.at = Date.now(); tick();
  out.late = { n: S.calls.length, sub: $("sub").textContent };
  // the feeds (stubbed sockets, last 45 s so nothing calls): who was liquidated, and replays
  feeds(); const ws = (k, i = 0) => __WS.filter((w) => w.url.includes(k))[i], send = (w, m) => w.onmessage({ data: JSON.stringify(m) }), lastLiq = () => { const x = S.liqs[S.liqs.length - 1]; return `${x.src} ${x.side} ${Math.round(x.usd)}`; };
  out.liqFeeds = [];
  await send(ws("deribit"), { params: { data: [{ price: 45200, amount: 50000, direction: "buy", timestamp: now(), liquidation: "M" }] } }); out.liqFeeds.push(lastLiq()); // taker bought, the maker (a long) was liquidated
  await send(ws("deribit"), { params: { data: [{ price: 45200, amount: 40000, direction: "buy", timestamp: now(), liquidation: "T" }] } }); out.liqFeeds.push(lastLiq()); // the taker (a short) was liquidated
  await send(ws("public/inverse"), { topic: "allLiquidation.BTCUSD", data: [{ T: now(), s: "BTCUSD", S: "Sell", v: "80000", p: "45200" }] }); out.liqFeeds.push(lastLiq());
  await send(ws("okx.com"), { arg: { channel: "liquidation-orders", instType: "SWAP" }, data: [{ instId: "BTC-USD-SWAP", instFamily: "BTC-USD", details: [{ posSide: "net", side: "sell", sz: "700", bkPx: "45200", ts: String(now()) }] }] }); out.liqFeeds.push(lastLiq());
  await send(ws("bitmex"), { table: "liquidation", action: "insert", data: [{ symbol: "XBTUSD", side: "Buy", price: 45210, leavesQty: 60000 }] }); out.liqFeeds.push(lastLiq());
  out.bybitInvSub = JSON.stringify(ws("public/inverse").url) + (ws("bitmex").url.includes("liquidation:XBTUSD") ? " bitmex-liq" : "");
  const cdc = () => S.trades.filter((x) => x.src === "Crypto.com").length, big = { result: { instrument_name: "BTC_USDT", data: [{ p: "45200", q: "10", s: "BUY", t: now() }] } };
  const c0 = cdc(), w1 = ws("crypto.com"); await send(w1, big); const c1 = cdc(); await send(w1, big); const c2 = cdc();
  w1.onclose(); await new Promise((r) => setTimeout(r, 3300)); const w2 = __WS.filter((w) => w.url.includes("crypto.com")).pop();
  const wh0 = WH.length; await send(w2, big); const c3 = cdc(); await new Promise((r) => setTimeout(r, 300));
  out.replay = { first: c1 - c0, live: c2 - c1, reconnectReplay: c3 - c2, newSocket: w2 !== w1, fakeWhale: WH.length - wh0 };
  draw(); out.wide = document.documentElement.scrollWidth; out.info = $("info").textContent;
  return out;
});
await page.screenshot({ path: "/tmp/whale.png" });
await browser.close();
ok(R.mode === "KALSHI" && R.title === "WHALE · BTC 15m", `its own page (${R.title}), Kalshi by default`);
ok(R.cons === 0, `the 4 votes all DOWN (UP ${R.cons}%), and that doesn't block a whale`);
ok(R.small.calls === 0 && R.small.dots >= 1, `a $120k print: a dot on the chart, no call`);
ok(R.call1.sig === "LONG" && R.call1.banner === "BUY UP @ 44¢" && /WHALE BUY \$300k · Coinbase -> BUY LONG @ 44c/.test(R.call1.reason), `$300k whale BUY print (two fills, one print) = ${R.call1.banner} · ${R.call1.reason}`);
ok(R.cool === 1, "20 s between calls");
ok(R.surge.calls === 1 && R.surge.cons >= 75 && R.surge.vol >= 62, `takeoff surge alone (votes UP ${R.surge.cons}%, buy ${R.surge.vol.toFixed(0)}%) makes no call`);
ok(R.call2.sig === "SHORT" && R.call2.banner === "BUY DOWN @ 57¢" && /3S SELL SWEEP \$660k \(100%\)/.test(R.call2.reason), `one-sided sell sweep = ${R.call2.banner} · ${R.call2.reason}`);
ok(/holding DOWN @ 57¢/.test(R.pos) && R.ownPos && /"slug":"x"/.test(R.takeoffPos || ""), `its own position (${R.pos}); TAKEOFF's saved position untouched`);
ok(R.late.n === R.chopWhale.n && /Round closing guard/.test(R.late.sub), `last 45 s: ${R.late.sub}`);
ok(R.liq1.sig === "SHORT" && R.liq1.banner === "BUY DOWN @ 57¢" && /LIQ LONGS OUT \$300k in 3s -> BUY SHORT @ 57c/.test(R.liq1.reason) && /LONGS OUT \$/.test(R.liq1.t3), `$300k of longs liquidated in 3 s = ${R.liq1.banner} · ${R.liq1.reason}`);
ok(R.mixed === R.liq1.n, `a mixed liquidation burst ($260k longs / $150k shorts) makes no call`);
ok(R.whaleOnly === R.liq1.n && R.combo.sig === "LONG" && R.combo.banner === "BUY UP @ 44¢" && /WHALE\+LIQ BUY \$270k \(whale \$150k \+ liq \$120k\)/.test(R.combo.reason), `$150k whale alone no call; + $120k shorts liquidated = ${R.combo.banner} · ${R.combo.reason}`);
ok(R.chop.regime === true && R.chop.n === R.combo.n && /Regime CHOP/.test(R.chop.t2) && /buy sweep \$660k skipped \(chop\)/i.test(R.chop.t3) && /Whale \$250k\+ · Liq \$250k\+\/3s · CHOP: no sweeps/.test(R.chop.fair), `chop: the $660k buy sweep is skipped (${R.chop.t3.split(" · ").pop()})`);
ok(R.chopWhale.sig === "SHORT" && R.chopWhale.n === R.combo.n + 1 && /WHALE SELL \$300k/.test(R.chopWhale.reason), `a $300k whale in chop still calls: ${R.chopWhale.banner}`);
ok(R.liqFeeds.join(" | ") === "Deribit long 50000 | Deribit short 40000 | Bybit inverse short 80000 | OKX inverse long 70000 | BitMEX short 60000" && /allLiquidation\.BTCUSD|inverse/.test(R.bybitInvSub) && /bitmex-liq/.test(R.bybitInvSub), `liquidation feeds read the right side: ${R.liqFeeds.join(" | ")}`);
ok(R.replay.first === 0 && R.replay.live === 1 && R.replay.newSocket && R.replay.reconnectReplay === 0 && R.replay.fakeWhale === 0, `Crypto.com: first push skipped, live counted, a reconnect's replay not counted again (no fake $452k whale) ${JSON.stringify(R.replay)}`);
ok(/whale is the engine/.test(R.info) && /No consensus needed/.test(R.info) && /whale and liq as engine/.test(R.info) && /every<\/b> liquidation|every liquidation/.test(R.info) && /chop engine/i.test(R.info), "ⓘ explains the whale, liquidation and chop rules");
ok(R.wide <= 390 && errors.length === 0, `fits a 390px phone, no script errors ${errors.join(" | ")}`);
console.log(fails ? `\n${fails} FAILED` : "\nall checks passed");
process.exit(fails ? 1 : 0);
