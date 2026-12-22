// Checks radar-v47/takeoff.html (the owner's ApexTakeoffEngine on Polymarket's 15-minute market) with a fake clock,
// fake candles and fake trades (no network). Run: NODE_PATH="$(npm root -g)" node bot/test/takeoff-page.check.mjs
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const HTML = fs.readFileSync(path.resolve(HERE, "../../radar-v47/takeoff.html"), "utf8");
let fails = 0; const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => { window.ONE_TEST = true; window.WebSocket = function () { return { send() {}, close() {} }; }; try { localStorage.setItem("takeoff-mkt", "poly"); } catch (e) {} }); // these first checks: the Polymarket market, exactly as before
await page.route("**/*", (r) => r.request().url().startsWith("http://t.test/") ? r.fulfill({ status: 200, contentType: "text/html", body: HTML }) : r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
await page.goto("http://t.test/takeoff");
const R = await page.evaluate(() => {
  const out = {}, R0 = Math.floor(Date.now() / 900000) * 900; OFF = (R0 + 300) * 1000 - Date.now(); // 5 min into a 15-min round
  S.c1 = []; for (let i = 120; i >= 1; i--) { const t = (R0 + 300 - i * 60) * 1000, p = 45000 + (120 - i) * 2; S.c1.push({ t, o: p - 1, h: p + 1, l: p - 2, c: p, v: 5, pv: 5 * p }); }
  S.mk = { slug: "btc-updown-15m-" + R0, start: R0, end: R0 + 900, up: { bid: 0.49, ask: 0.5 }, down: { bid: 0.49, ask: 0.51 }, beat: 45100, at: Date.now() };
  const T = () => now() / 1000;
  for (let i = 0; i < 20; i++) { OFF += 500; agg("Coinbase", 45260, 20000, i % 2 === 0, now()); tick(); }
  out.cons = [TK.consensus_up_pct, TK.consensus_down_pct]; out.slug = S.mk.slug;
  // a single $300k taker buy with consensus 100% UP -> instant LONG at 50c
  OFF += 200; agg("Coinbase", 45262, 300000, true, now()); out.trig = TK.instant_trigger && TK.instant_trigger.tag; S.mk.at = Date.now(); tick();
  out.call1 = { sig: TK.active_signal, reason: TK.signal_reason, banner: $("call").textContent, calls: S.calls.length };
  // 20 s cooldown: another whale 5 s later makes no call
  OFF += 5000; agg("Coinbase", 45263, 300000, true, now()); S.mk.at = Date.now(); tick(); out.cool = S.calls.length;
  // price band: a whale when Up costs 85c -> no call
  OFF += 21000; S.mk.up = { bid: 0.84, ask: 0.85 }; agg("Coinbase", 45264, 300000, true, now()); S.mk.at = Date.now(); tick(); out.band = S.calls.length;
  // last 45 s -> WAIT
  OFF = (R0 + 880) * 1000 - Date.now(); S.mk.at = Date.now(); tick(); out.late = { sig: TK.active_signal, sub: $("sub").textContent, banner: $("call").textContent };
  draw(); out.wide = document.documentElement.scrollWidth; out.t1 = $("t1").textContent;
  return out;
});
await page.screenshot({ path: "/tmp/takeoff.png" });
// Kalshi (owner, Dec 21 5:43 PM CT: "Put on kalshi price and 1 min logic"): the default market; Kalshi's strike + YES / NO prices
// from the site's /k drive the same engine; the chart turns to 1-second candles in the final minute
const page2 = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
page2.on("pageerror", (e) => errors.push(e.message));
await page2.addInitScript(() => { window.ONE_TEST = true; window.WebSocket = function () { return { send() {}, close() {} }; }; try { localStorage.removeItem("takeoff-mkt"); } catch (e) {} });
await page2.route("**/*", (r) => { const u = r.request().url();
  if (u.startsWith("http://t.test/takeoff")) return r.fulfill({ status: 200, contentType: "text/html", body: HTML });
  if (u.endsWith("/k")) { const R0 = Math.floor(Date.now() / 900000) * 900; return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ticker: "KXBTC15M-TEST", open_time: new Date(R0 * 1000).toISOString(), close_time: new Date((R0 + 900) * 1000).toISOString(), floor_strike: 45098.25, yes_bid_dollars: "0.4300", yes_ask_dollars: "0.4400", no_bid_dollars: "0.5600", no_ask_dollars: "0.5700", price_source: "order book" }) }); }
  return r.fulfill({ status: 200, contentType: "application/json", body: "{}" }); });
await page2.goto("http://t.test/takeoff");
const K2 = await page2.evaluate(async () => {
  const out = {}, R0 = Math.floor(Date.now() / 900000) * 900; OFF = (R0 + 300) * 1000 - Date.now();
  out.mode = $("mkt").textContent; await pollKalshi();
  S.c1 = []; for (let i = 120; i >= 1; i--) { const t = (R0 + 300 - i * 60) * 1000, p = 45000 + (120 - i) * 2; S.c1.push({ t, o: p - 1, h: p + 1, l: p - 2, c: p, v: 5, pv: 5 * p }); }
  S.mk = { slug: "btc-updown-15m-" + R0, start: R0, end: R0 + 900, up: { bid: 0.79, ask: 0.8 }, down: { bid: 0.19, ask: 0.2 }, beat: 45100.5, at: Date.now() }; // Polymarket's numbers differ on purpose
  for (let i = 0; i < 20; i++) { OFF += 500; agg("Coinbase", 45260, 20000, i % 2 === 0, now()); tick(); }
  out.ptb = $("ptb").textContent; out.ptbS = $("ptbS").textContent; out.book = $("book").textContent; out.feeds = $("feeds").textContent;
  OFF += 200; agg("Coinbase", 45262, 300000, true, now()); K.at = Date.now(); tick();
  out.call = { sig: TK.active_signal, banner: $("call").textContent, reason: TK.signal_reason };
  $("bUp").click(); out.pos = $("pos").textContent;
  draw(); out.tf5 = $("tfl").textContent;
  // the 5s / 1s switch (owner, Dec 21 7:22 PM CT: "add 1 second chart to it also so I can pic between the 2"), saved on the phone; black chart
  $("tf1").click(); draw(); out.pick1 = { label: $("tfl").textContent, on: $("tf1").className, saved: localStorage.getItem("takeoff-tf") };
  { const c = $("cv"), d = c.getContext("2d").getImageData(0, Math.round(c.height * 0.3), Math.round(c.width * 0.8), 1).data; let dark = 0, n = 0; for (let i = 0; i < d.length; i += 4) { n++; if (d[i] < 20 && d[i + 1] < 20 && d[i + 2] < 20) dark++; } out.bg = Math.round(dark / n * 100); }
  out.under = FP.under; out.lead = FP.lead;
  // the VWAP line (owner, Dec 21 9:35 PM CT): under the price = PUSHING UP, over it = PUSHING DOWN; hidden without data
  { const c0 = JSON.stringify([S.calls.length, TK.active_signal]), mk = (p) => { VC = []; for (let i = 90; i >= 0; i--) VC.push({ t: R0 + 300 - i * 60, v: i % 2 ? 1 : 3, pv: (i % 2 ? p : p + 4) * (i % 2 ? 1 : 3) }); }; const v = [];
    draw(); v.push(S.vw); mk(45240); draw(); v.push(S.vw); mk(45300); draw(); v.push(S.vw); mk(44000); draw(); v.push(S.vw); mk(45225); draw(); out.vw = { v, same: c0 === JSON.stringify([S.calls.length, TK.active_signal]), img: $("cv").toDataURL() }; }
  const calls0 = S.calls.length, sig0 = TK.active_signal;
  $("tf5").click(); draw(); out.pick5 = { label: $("tfl").textContent, on: $("tf5").className, saved: localStorage.getItem("takeoff-tf"), sameEngine: S.calls.length === calls0 && TK.active_signal === sig0 };
  OFF = (R0 + 860) * 1000 - Date.now(); for (let i = 0; i < 6; i++) { OFF += 1000; agg("Coinbase", 45270 + i, 20000, true, now()); } K.at = Date.now(); tick(); draw(); out.tf1 = $("tfl").textContent;
  $("mkt").click(); out.poly = { mode: $("mkt").textContent, ptbS: $("ptbS").textContent, book: $("book").textContent };
  return out;
});
await page2.screenshot({ path: "/tmp/takeoff-kalshi.png" });
await browser.close();
ok(K2.mode === "KALSHI", "Kalshi is the default market");
ok(K2.ptb === "45,098.25" && K2.ptbS === "Kalshi", `price to beat = Kalshi's strike: ${K2.ptb} (${K2.ptbS})`);
ok(/Kalshi YES 43\/44¢ · NO 56\/57¢/.test(K2.book) && /KALSHI ●/.test(K2.feeds), `Kalshi's prices: ${K2.book} · ${K2.feeds}`);
ok(K2.call.sig === "LONG" && K2.call.banner === "BUY UP @ 44¢" && /@ 44c/.test(K2.call.reason), `same engine on Kalshi's YES ask: ${K2.call.banner}`);
ok(/holding UP @ 44¢ · bid 43¢/.test(K2.pos), `position on Kalshi's prices: ${K2.pos}`);
ok(/5s candles/.test(K2.tf5) && /1s candles · final minute/.test(K2.tf1), `chart: ${K2.tf5} → final minute: ${K2.tf1}`);
ok(/1s candles/.test(K2.pick1.label) && K2.pick1.on === "on" && K2.pick1.saved === "1" && /5s candles/.test(K2.pick5.label) && K2.pick5.on === "on" && K2.pick5.saved === "5" && K2.pick5.sameEngine, `5s / 1s switch: 1s → "${K2.pick1.label}", 5s → "${K2.pick5.label}", saved on the phone, engine untouched`);
ok(K2.bg >= 70 && K2.under === "#ff5470" && K2.lead === "#2ee67a", `black chart background (${K2.bg}% of a row is black); Fast Lead line green over the price to beat, red under it (not black)`);
fs.writeFileSync("/tmp/vwap.png", Buffer.from(K2.vw.img.split(",")[1], "base64"));
ok(K2.vw.v[0] === null && K2.vw.v[1].up === true && Math.abs(K2.vw.v[1].v - 45243.27) < 0.1 && K2.vw.v[2].up === false && K2.vw.v[3].up === true && K2.vw.same, `VWAP line: ${K2.vw.v[1].v.toFixed(2)} under the price = up, ${K2.vw.v[2].v.toFixed(2)} over it = down; no data = no line; engine untouched`);
ok(K2.poly.mode === "POLY" && K2.poly.ptbS === "Polymarket" && /^Up 79\/80¢/.test(K2.poly.book), `switch back to Polymarket: ${K2.poly.ptbS} · ${K2.poly.book}`);
ok(R.slug.startsWith("btc-updown-15m-"), `15-minute market (${R.slug})`);
ok(R.cons[0] === 100, `consensus from his 4 votes on 1-minute candles: UP ${R.cons[0]}%`);
ok(/WHALE BUY \$300k/.test(R.trig || "") && R.call1.sig === "LONG" && R.call1.banner === "BUY UP @ 50¢" && /WHALE BUY \$300k -> BUY LONG @ 50c \| Cons 100%/.test(R.call1.reason), `a $300k taker buy with consensus 100% = instant ${R.call1.banner} (${R.call1.reason})`);
ok(R.cool === 1, "20 s cooldown");
ok(R.band === 1, "no call when the side costs over 78¢");
ok(R.late.sig === "WAIT" && /Round closing guard/.test(R.late.sub), `last 45 s: ${R.late.sub}`);
ok(R.wide <= 390 && errors.length === 0, `fits a 390px phone, no script errors ${errors.join(" | ")}`);
console.log(fails ? `${fails} check(s) failed` : "all checks passed"); process.exit(fails ? 1 : 0);
