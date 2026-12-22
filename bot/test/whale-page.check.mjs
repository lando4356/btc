// Checks radar-v47/whale.html (/whale: TAKEOFF's copy where the whale prints are the whole engine; owner Dec 21 2026 6:12 PM CT:
// "Make another one where whale is the engine don't touch the one I use now") with a fake clock, fake candles, fake trades and a
// fake Kalshi /k (no network): a $300k whale BUY print calls BUY UP even with the 4 votes all DOWN, a $120k print only makes a
// dot, a big one-sided 3 s sweep calls that side, the takeoff surge alone never calls, TAKEOFF's guards hold (20 s, 32-78c,
// last 45 s), and its position is kept apart from TAKEOFF's.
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
await page.addInitScript(() => { window.ONE_TEST = true; window.WebSocket = function () { return { send() {}, close() {} }; }; try { localStorage.setItem("takeoff-pos", JSON.stringify({ side: "DOWN", entry: 0.5, slug: "x" })); } catch (e) {} });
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
  // the last 45 s: a whale prints, no call
  OFF = (R0 + 870) * 1000 - Date.now(); agg("Coinbase", 45230, 400000, true, now()); OFF += 200; agg("Coinbase", 45230, 1000, true, now()); K.at = Date.now(); tick();
  out.late = { n: S.calls.length, sub: $("sub").textContent };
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
ok(R.late.n === 2 && /Round closing guard/.test(R.late.sub), `last 45 s: ${R.late.sub}`);
ok(/whale is the engine/.test(R.info) && /No consensus needed/.test(R.info), "ⓘ explains the whale rules");
ok(R.wide <= 390 && errors.length === 0, `fits a 390px phone, no script errors ${errors.join(" | ")}`);
console.log(fails ? `\n${fails} FAILED` : "\nall checks passed");
process.exit(fails ? 1 : 0);
