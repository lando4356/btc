// Checks radar-v47/nova.html (/nova: the owner's NOVA15 with the live-feed / chart fixes and the Oracle + SCAN boxes) in an
// iPhone-size browser with fake feeds: Coinbase streams every trade, the last 15 minutes are filled from Coinbase's trade
// history (no holes), a dead socket reopens at once when the page comes back, the Oracle box makes his LONG on a bullish
// tape with Kalshi's strike (and no call without it), the SCAN box shows the scan bot's call, the chart draws, no errors.
// Run: NODE_PATH="$(npm root -g)" node bot/test/nova-page.check.mjs   (SHOT=/path.png saves a phone screenshot)
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SITE = path.resolve(HERE, "../../radar-v47");
const file = (f) => fs.readFileSync(path.join(SITE, f), "utf8");
let fails = 0; const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
const page = await browser.newPage({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3 });
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
const R0 = Math.floor(Date.now() / 900000) * 900000, LOAD = Date.now(), fakeNow = () => R0 + 300000 + (Date.now() - LOAD);
await page.addInitScript((r0) => {
  const real = Date.now.bind(Date), OFF = r0 + 300000 - real(); // 5 minutes into the round
  Date.now = () => real() + OFF;
  window.__WS = []; window.__W = [];
  window.WebSocket = function (url) { this.url = url; this.readyState = 1; this.send = () => {}; this.close = () => { this.readyState = 3; if (this.onclose) this.onclose(); }; window.__WS.push(this); };
  window.Worker = function () { this.postMessage = (m) => window.__W.push(m); };
}, R0);
const STRIKE = 46000.5;
let histCalls = 0;
await page.route("**/*", (r) => {
  const u = new URL(r.request().url()), j = (x) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(x) });
  if (u.host === "t.test" && u.pathname === "/nova") return r.fulfill({ status: 200, contentType: "text/html", body: file("nova.html") });
  if (u.pathname === "/nova-app.js" || u.pathname === "/nova-bet.js") return r.fulfill({ status: 200, contentType: "text/javascript", body: file(u.pathname.slice(1)) });
  if (u.pathname === "/nova-model.json") return r.fulfill({ status: 200, contentType: "application/json", body: file("nova-model.json") });
  if (u.pathname === "/nova/api/market") {
    const s = Math.floor(fakeNow() / 900000) * 900;
    return j({ start: s, end: s + 900, ticker: "KXBTC15M-TEST-15", eventTicker: "KXBTC15M-TEST", strike: STRIKE, strikeSource: "Kalshi published floor strike", volume: 1234, openInterest: 567, at: Date.now(),
      odds: { up: { bid: 0.73, ask: 0.74, at: fakeNow() }, down: { bid: 0.26, ask: 0.27, at: fakeNow() } } });
  }
  if (u.pathname === "/flip-core.mjs") return r.fulfill({ status: 200, contentType: "text/javascript", body: file("flip-core.mjs") });
  if (u.pathname === "/model/latest" && u.searchParams.get("name") === "flip") // the GitHub flip brain: trusted, leaning toward a flip
    return j({ latest: { postedAt: fakeNow() - 20000, flip: { w: [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], n: 123456, res: [], trusted: true, hiN: 4321, hiHit: 0.71 } } });
  if (u.host === "api.exchange.coinbase.com" && u.pathname.endsWith("/candles")) { const t = Math.floor(fakeNow() / 60000) * 60; return j(Array.from({ length: 62 }, (_, i) => [t - i * 60, 45970, 46030, 46000, 46000 * (1 + (i % 2 ? 0.0005 : -0.0005)), 1])); }
  if (u.pathname === "/model/latest") {
    const at = fakeNow() - 120000;
    return j({ latest: { ok: true, at: fakeNow() - 20000, postedAt: fakeNow() - 19000, side: "UP", pUp: 57.4, lines: ["Out-of-Sample Accuracy (All Bars): 0.5303", "Next 15m Prediction: UP (P(Up) = 57.40%)"], recent: [{ at: fakeNow() - 20000, side: "UP", pUp: 57.4 }, { at: fakeNow() - 80000, side: "DOWN", pUp: 48.2 }] },
      apex: { postedAt: fakeNow() - 2000, apex: { engine: "macro", market: "pm5", pApex: 0.83, votesYes: 3, votesNo: 1, signal: "MACRO CALL: BUY YES (test)", at: fakeNow() - 2000, idx: 46020, roundCall: { type: "BUY YES", reason: "test", at: fakeNow() - 30000 } } },
      ...(u.searchParams.has("after5") ? { unified: { postedAt: fakeNow() - 5000, unified: { state: "LONG", spot: 46012.5, perp: 46020.1, spread: 7.6, cvd30: 3.2, probUp: 71.3, warm: true, learning: true, started: fakeNow() - 600000, flips: [{ at: fakeNow() - 95000, state: "LONG", price: 46001, probUp: 69 }, { at: fakeNow() - 400000, state: "SHORT", price: 46050, probUp: 29 }] } } } : {}),
      scan: { postedAt: fakeNow() - 8000, at: fakeNow() - 8000, pUp: 63.4, signal: "UP", signalAt: at, signalConf: 63.4, signalPrice: 46031.2, lines: ["acc", "scanning", "[Volume Takeoff]"], recent: [{ at, side: "UP", pUp: 63.4 }] } });
  }
  if (u.host === "api.exchange.coinbase.com" && u.pathname.endsWith("/trades")) { // Coinbase history: a trade every 0.5 s, newest first
    histCalls++;
    const now = fakeNow() / 1000, newest = Math.floor((now - 1) * 2), after = Number(u.searchParams.get("after")) || Infinity, rows = [];
    for (let k = newest; rows.length < 1000 && k > newest - 4000; k--) { const id = 5e8 + k; if (id >= after) continue; rows.push({ trade_id: id, side: k % 3 ? "sell" : "buy", size: "0.01", price: String(46010 + Math.sin(k / 40) * 8), time: new Date(k * 500).toISOString() }); }
    return j(rows);
  }
  if (u.pathname.startsWith("/nova/api/")) return j({ rows: [] });
  return r.fulfill({ status: 404, body: "" });
});
await page.goto("http://t.test/nova");
await page.waitForTimeout(2600); // the first fill runs 1.5 s after opening
const R = await page.evaluate(async () => {
  const out = {}, cb = __WS.find((w) => w.url.includes("ws-feed.exchange.coinbase.com")), kr = __WS.find((w) => w.url.includes("futures.kraken.com"));
  out.cbSub = cb && cb.url; cb.onopen(); kr.onopen();
  const t0 = Date.now() / 1000, h = hist.coinbase;
  let gap = 0; for (let i = 1; i < h.length; i++) if (h[i][0] >= t0 - 880) gap = Math.max(gap, h[i][0] - h[i - 1][0]);
  out.filledFrom = t0 - h[0][0]; out.maxGap = gap; out.bars5 = [...(candles["coinbase:5"] || new Map()).keys()].length;
  // a bullish tape: 120 trades climbing $46,010 -> $46,030, 85% taker buys (maker "sell" = taker buy)
  for (let i = 0; i < 120; i++) cb.onmessage({ data: JSON.stringify({ type: "match", product_id: "BTC-USD", trade_id: 9e8 + i, price: String(46010 + i / 6), size: "0.05", side: i % 7 === 0 ? "buy" : "sell", time: new Date(Date.now() - (120 - i) * 20).toISOString() }) });
  cb.onmessage({ data: JSON.stringify({ type: "match", product_id: "BTC-USD", trade_id: 9e8 + 5, price: "1", size: "9", side: "sell", time: new Date().toISOString() }) }); // a repeat id: ignored
  kr.onmessage({ data: JSON.stringify({ feed: "ticker", product_id: "PF_XBTUSD", last: 46036, time: Date.now() }) }); // perp $6 over spot
  await new Promise((r) => setTimeout(r, 400));
  oracleUpdate();
  out.price = document.getElementById("price").textContent; out.strike = document.getElementById("strike").textContent;
  out.oCall = document.getElementById("oCall").textContent; out.oSub = document.getElementById("oSub").textContent;
  out.oUp = document.getElementById("oUp").textContent; out.oBox = document.getElementById("oracleBox").className;
  out.gates = [1, 2, 3, 4, 5, 6].map((i) => document.getElementById("og" + i).className + ":" + document.getElementById("og" + i).textContent);
  out.oLast = document.getElementById("oLast").textContent;
  out.sCall = document.getElementById("sCall").textContent; out.sMeta = document.getElementById("sMeta").textContent; out.sUp = document.getElementById("sUp").textContent;
  out.sHist = document.getElementById("sHist").textContent;
  // no Kalshi strike for this round -> no Oracle call
  const keep = market; market = { ...keep, strike: undefined }; oracleUpdate(); out.noStrike = document.getElementById("oCall").textContent + " / " + document.getElementById("oSub").textContent; market = keep; oracleUpdate();
  // frames: the chart redraws every frame
  let n = 0; const f = () => { n++; if (n < 400) requestAnimationFrame(f); }; requestAnimationFrame(f); const tf = performance.now(); await new Promise((r) => setTimeout(r, 1000)); out.frames = n; out.ms = performance.now() - tf;
  const c = document.getElementById("canvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  let colored = 0; for (let i = 0; i < d.length; i += 16) if (!(d[i] > 245 && d[i + 1] > 245 && d[i + 2] > 245)) colored++;
  out.colored = colored; out.cw = c.width; out.ccw = c.clientWidth;
  // the page comes back from the background with Coinbase's socket dead: it reopens at once, the feed worker is told too
  const before = __WS.length; cb.readyState = 3; document.dispatchEvent(new Event("visibilitychange"));
  out.reopened = __WS.slice(before).some((w) => w.url.includes("ws-feed.exchange.coinbase.com")); out.workerWake = __W.some((m) => m && m.type === "wake");
  out.scrollW = document.documentElement.scrollWidth; out.vw = innerWidth;
  out.apex = document.getElementById("apexStrip").textContent; { const m = document.getElementById("modelBox"); const r = m.getBoundingClientRect(), o = document.getElementById("oracleBox").getBoundingClientRect(); out.model = { call: document.getElementById("mCall").textContent, meta: document.getElementById("mMeta").textContent, acc: document.getElementById("mAcc").textContent, hist: document.getElementById("mHist").children.length, cls: m.className, below: r.top >= o.bottom - 1, wide: r.width > o.width * 1.5 }; } out.apexHud = APHUD; out.apexCalls = APC.length; out.apexBand = APH.length;
  out.plotH = document.getElementById("plot").clientHeight; out.mode = document.querySelector("[data-mode].active").dataset.mode; out.bar = document.querySelector("[data-bar].active").dataset.bar;
  return out;
});
ok(R.cbSub && histCalls > 0, `Coinbase Exchange matches feed on the page; Coinbase history asked ${histCalls}x`);
ok(R.filledFrom > 880 && R.maxGap < 4, `last 15 minutes filled from Coinbase history (back ${Math.round(R.filledFrom)} s, biggest hole ${R.maxGap} s, ${R.bars5} 5s candles)`);
ok(R.price === "$46,029.83", `price shows the last trade: ${R.price} (the repeated trade id was ignored)`);
ok(R.strike === "$46,000.50", `price to beat = Kalshi's strike: ${R.strike}`);
ok(R.oCall === "▲ LONG" && R.oUp === "UP 6/6" && R.oBox.includes("long"), `Oracle: ${R.oCall} · ${R.oUp} · ${R.oSub}`);
console.log("   gates:", R.gates.join(" | "), "|", R.oLast);
ok(R.noStrike.startsWith("WAIT"), `no Kalshi strike = no Oracle call: ${R.noStrike}`);
ok(R.sCall === "▲ CALL UP 63.4%" && R.sUp === "UP 63.4%" && R.sHist.includes("UP"), `SCAN: ${R.sCall} · ${R.sMeta} · ${R.sUp}`);
ok(R.frames >= 50, `chart redraws every frame: ${R.frames} frames in ${Math.round(R.ms)} ms`);
ok(R.cw === R.ccw * 3 && R.colored > 5000, `chart at full 3x sharpness (${R.cw} px for ${R.ccw} pt) and drawn (${R.colored} colored samples)`);
ok(R.reopened && R.workerWake, `back from background: Coinbase socket reopened at once, feed worker woken`);
ok(R.scrollW <= R.vw, `nothing scrolls sideways (${R.scrollW} ≤ ${R.vw})`);
ok(/APEX ▲ UP 83% ▼ DOWN 17% ■■■□ ■□□□ 🎯 BUY UP/.test(R.apex) && /Polymarket 5-min round/.test(R.apex) && R.apexCalls === 1 && R.apexBand >= 1, `APEX on the chart: strip "${R.apex}", ${R.apexCalls} call arrow, band from ${R.apexBand} reading(s)`);
ok(R.apexHud === "▲ UP 83% 3/4 · ▼ DOWN 17% 1/4", `APEX consensus drawn on the chart: "${R.apexHud}"`);
ok(R.model.call === "▲ BET UP 57.4%" && /UTC round/.test(R.model.meta) && /53\.0%/.test(R.model.acc) && R.model.hist === 2 && /long/.test(R.model.cls) && R.model.below && R.model.wide, `MODEL next-round box at the top: "${R.model.call}" · ${R.model.meta} · ${R.model.acc} · ${R.model.hist} past runs · full width under Oracle/Scan`);
ok(R.plotH >= 440 && R.mode === "both" && R.bar === "1", `big chart: ${R.plotH} pt tall, candles on (${R.mode}), ${R.bar}s candles`);
await page.click("#fsOpen"); await page.waitForTimeout(250);
const FS = await page.evaluate(() => { const r = document.getElementById("canvas").getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight }; });
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace(/\.png$/, "-full.png") });
await page.click("#fsClose"); await page.waitForTimeout(150);
const back = await page.evaluate(() => !document.getElementById("plot").classList.contains("full"));
ok(FS.w >= FS.vw - 2 && FS.h >= FS.vh - 40 && back, `full screen: chart fills the screen (${FS.w}×${FS.h} of ${FS.vw}×${FS.vh}), ✕ closes it`);
if (process.env.SHOT) { await page.locator("#plot").scrollIntoViewIfNeeded(); await page.locator("#plot").screenshot({ path: process.env.SHOT.replace(/\.png$/, "-chart.png") }); }
// DEMAND / SUPPLY zones, BUY / SELL only when price moves all the way through one, TP / SL on that call
const Z = await page.evaluate(() => {
  const now = Date.now() / 1000, s0 = Math.floor(now), m0 = Math.floor(now / 60) * 60, px = 46020, rows = [];
  for (let k = 40; k >= 1; k--) { let o = px, c = px + (k % 2 ? 1 : -1), h = px + 2, l = px - 2; // quiet $4 candles
    if (k === 30) l = px - 5;                                                                    // swing low
    if (k === 20) [o, c, h, l] = [px + 1, px + 2, px + 4, px];                                   // last green candle = SUPPLY
    if (k === 19) [o, c, h, l] = [px + 1, px - 12, px + 1, px - 12.5];                           // red break of the swing low
    if (k === 18) [o, c, h, l] = [px - 11, px - 10, px - 9, px - 12]; if (k === 17) [o, c, h, l] = [px - 10, px - 9, px - 8.5, px - 11];
    if (k === 16) [o, c, h, l] = [px - 9, px - 8, px - 7, px - 10]; if (k === 15) [o, c, h, l] = [px - 8.5, px - 9.5, px - 8, px - 10.5];
    if (k === 14) [o, c, h, l] = [px - 9, px - 10, px - 8.5, px - 11];                           // last red candle = DEMAND
    if (k === 13) [o, c, h, l] = [px - 10, px + 1, px + 1.5, px - 10.5];                         // green break of the swing high
    rows.push([m0 - k * 60, l, h, o, c, 1]); }
  const keepC = candles["coinbase:1"], keepH = fastHist.coinbase, keepP = prices.coinbase, tape = (f) => { const m = new Map(), n = 90; fastHist.coinbase = []; for (let i = 0; i < n; i++) { const t = s0 - n + i, c = f(n - i), o = i ? m.get(t - 1).c : c; m.set(t, { t, o, c, h: Math.max(o, c) + .3, l: Math.min(o, c) - .3, ft: t, lt: t }); fastHist.coinbase.push([t, c]); } candles["coinbase:1"] = m; prices.coinbase = { ...keepP, price: f(1) }; ZC = []; TPSL.clear(); zcAt = 0; draw(); return { calls: ZC.map((c) => (c.d > 0 ? "BUY " : "SELL ") + c.price), boxes: ZHUD.boxes.slice(), at: ZHUD.at.slice() }; };
  ZN.key = ""; zonesTake(rows.reverse());
  const out = {}, wob = (k) => Math.sin(k / 3) * 1.2;
  out.none = tape((k) => px + wob(k)); out.zones = ZHUD.zones.slice();
  out.inside = tape((k) => k > 30 ? px + wob(k) : px + 3);          // goes INTO supply, not through
  out.sell = tape((k) => k > 40 ? px + wob(k) : k > 20 ? px - (40 - k) * .7 : px - 14);
  out.buy = tape((k) => k > 40 ? px + wob(k) : k > 20 ? px + (40 - k) * .3 : px + 6 + wob(k) / 4);
  const b = [...TPSL.values()][0]; out.rr = b && (b.tp - b.entry) / (b.entry - b.sl); out.tp = b && b.tp;
  candles["coinbase:1"].set(s0, { t: s0, o: b.tp, h: b.tp + .1, l: b.tp - .1, c: b.tp }); window.__k = [keepC, keepH, keepP]; return out;
});
if (process.env.SHOT) { await page.evaluate(() => { const m = candles["coinbase:1"]; m.delete([...m.keys()].at(-1)); const b = [...TPSL.values()][0]; b.res = 'open'; b.endT = ZC[0].end; draw(); }); await page.locator("#plot").screenshot({ path: process.env.SHOT.replace(/\.png$/, "-zones.png") }); await page.evaluate((tp) => { const s = Math.floor(Date.now() / 1000); candles["coinbase:1"].set(s, { t: s, o: tp, h: tp + .1, l: tp - .1, c: tp }); }, Z.tp); }
const Z2 = await page.evaluate(() => { draw(); const hit = [...TPSL.values()][0].res, k = selected; selected = "bybit"; const perp = callBoxes().length; selected = k;
  [candles["coinbase:1"], fastHist.coinbase, prices.coinbase] = window.__k; ZN = { key: "", zones: [], A: [], SH: [], SL: [], c: [] }; ZC = []; TPSL.clear(); return { hit, perp }; });
ok(Z.zones.some((z) => z.startsWith("SUPPLY")) && Z.zones.some((z) => z.startsWith("DEMAND")), `supply and demand zones on the chart: ${Z.zones.join(" · ")}`);
ok(!Z.none.calls.length && !Z.inside.calls.length, "price between the zones or only inside one: no call");
ok(Z.buy.calls.length === 1 && /^BUY/.test(Z.buy.calls[0]) && Z.sell.calls.length === 1 && /^SELL/.test(Z.sell.calls[0]), `up through supply = ${Z.buy.calls}; down through demand = ${Z.sell.calls} (once per zone)`);
ok(Math.abs(Z.rr - 1.5) < 1e-6 && Z.buy.boxes.length === 1 && Z.sell.boxes.length === 1, `TP / SL on the call, target 1.5x the stop: ${Z.buy.boxes} / ${Z.sell.boxes}`);
const onChart = (at) => ["TP", "SL"].every((n) => at.some(([s, y, line]) => s.includes(` ${n} `) && !/[↑↓]/.test(s) && Math.abs(y - line) < 1));
ok(onChart(Z.buy.at) && onChart(Z.sell.at), `TP and SL names sit on their own lines on the chart: ${Z.buy.at.map((a) => a[0]).join(" · ")} / ${Z.sell.at.map((a) => a[0]).join(" · ")}`);
ok(Z2.hit === "tp" && Z2.perp === 0, "price reaching the target marks TP hit; no zone calls on the futures feeds (different price)");
// FLIP · BIG FLIP box: spot trades from 2 exchanges drifting up then turning down toward Kalshi's strike
const F = await page.evaluate(async () => {
  for (const k of Object.keys(fEx)) delete fEx[k]; FS.hist.length = FS.trades.length = FS.szs.length = FS.VB.length = 0; fLastPush = 0;
  const now = Date.now(), px = (s) => s > 45 ? 46006 : s > 10 ? 46006 + (45 - s) * 6 / 35 : 46012 - (10 - s) * 0.4; // flat, up $6 (away), then back down $4 toward the strike
  for (let s = 60; s >= 0; s -= 0.25) { const t = now - s * 1000; fTrade("Bitstamp", px(s), 0.05, s < 10 ? false : true, true, t); fTrade("Kraken", px(s) + 0.5, 0.05, s < 10 ? false : true, true, t + 5); }
  feedWorker.onmessage({ data: { type: "flip", a: [["Gemini", 46008.2, 0.02, 0, "spot", Date.now()], ["OKX futures", 46001, 30, 0, "okx", Date.now()]] } }); // worker raw trades reach the box
  flipUpdate();
  const g = (id) => document.getElementById(id).textContent, out = { fw: g("fwCall"), fwSub: g("fwSub"), bf: g("bfCall"), bfSub: g("bfSub"), brain: g("bfBrain"), age: g("fAge"), cls: document.getElementById("flipBox").className, gem: !!fEx.Gemini, perp: FS.perp.length };
  const keep = market; market = { ...keep, strike: undefined }; flipUpdate(); out.noStrike = g("fwCall") + " / " + g("bfCall") + " / " + g("bfSub"); market = keep; flipUpdate();
  const r = document.getElementById("flipBox").getBoundingClientRect(), m = document.getElementById("modelBox").getBoundingClientRect(); out.below = r.top >= m.bottom - 1; out.wide = r.width >= m.width - 2;
  return out;
});
const UNI = await page.evaluate(() => { renderUnified(); const g = (id) => document.getElementById(id).textContent, b = document.getElementById("uniBox"), r = b.getBoundingClientRect(), f = document.getElementById("flipBox").getBoundingClientRect();
  const out = { call: g("uCall"), meta: g("uMeta"), up: g("uUp"), flow: g("uFlow"), hist: document.getElementById("uHist").children.length, cls: b.className, below: r.top >= f.bottom - 1 };
  const keep = UN; UN = { ...keep, postedAt: Date.now() - 300000 }; renderUnified(); out.stale = g("uCall"); UN = null; renderUnified(); out.none = g("uCall"); UN = keep; renderUnified(); return out; });
ok(UNI.call === "▲ LONG · LOCKED" && /held 1:3\d/.test(UNI.meta) && /ProbUP ≤ 30%/.test(UNI.meta) && UNI.up === "UP 71.3%" && /spread \+\$7\.60/.test(UNI.flow) && UNI.hist === 2 && /long/.test(UNI.cls) && UNI.below, `UNIFIED box under Flip: "${UNI.call}" · ${UNI.meta} · ${UNI.up} · ${UNI.flow}`);
ok(UNI.stale === "OFFLINE" && UNI.none === "…", `UNIFIED: OFFLINE when its last reading is old, … before the first post`);
ok(file("flip-core.mjs") === fs.readFileSync(path.resolve(HERE, "../../flip/core.mjs"), "utf8"), "the box's /flip-core.mjs is byte-identical to the nonstop learner's flip/core.mjs");
ok(F.fw === "FLIP WATCH: DOWN" && /above the strike/.test(F.fwSub) && /Momentum turning ✓/.test(F.fwSub), `FLIP WATCH: "${F.fw}" · ${F.fwSub}`);
ok(F.bf === "BIG FLIP LIKELY: DOWN" && /Learned 88%/.test(F.bfSub) && /123,456 answers learned/.test(F.brain) && /flip followed 71%/.test(F.brain), `BIG FLIP with the GitHub brain: "${F.bf}" · ${F.bfSub.slice(0, 60)}… · ${F.brain}`);
ok(/short/.test(F.cls) && F.below && F.wide && F.gem && F.perp >= 1, `one box, full width under the Model box, red for DOWN; worker trades (Gemini, OKX futures) reach it · ${F.age}`);
ok(F.noStrike.startsWith("WAIT / WAIT / No Kalshi strike"), `no Kalshi strike = no flip readings: ${F.noStrike}`);
ok(errors.length === 0, `no script errors${errors.length ? ": " + errors.join(" | ") : ""}`);
if (process.env.SHOT) { await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: process.env.SHOT }); }
await browser.close();
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
