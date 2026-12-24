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
await page.route("**/*", (r) => /\/takeoff-(claude|combo|bet)\.js|\/nova-bet\.js/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: "text/javascript", body: "" }) : r.request().url().startsWith("http://t.test/") ? r.fulfill({ status: 200, contentType: "text/html", body: HTML }) : r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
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
  OFF = (R0 + 880) * 1000 - Date.now(); S.mk.at = Date.now(); tick(); out.late = { sig: TK.active_signal, sub: $("sub").textContent, banner: $("call").textContent, why: TK.signal_reason };
  { // one trade at a time: the same call again = HOLD, the line = SELL, the other way = SELL + the new BUY; the scale never flattens the candles
    const h = (out.one = {}), at = (s) => { OFF = (R0 + s) * 1000 - Date.now(); S.mk.at = Date.now(); }, call = (side, c, px) => { S.px = S.lead = px; TK.call(now() / 1000, px, side, "TEST", c); render(); }, look = () => (engineTick(), render(), $("call").textContent), n = () => S.calls.filter((c) => !c.rep).length;
    ZN = { key: "x", zones: [{ dir: 1, top: 45150, bot: 45120, t: R0 - 600, born: R0 - 500, end: null }], c: [{ t: R0 + 180, l: 45190, h: 45215, o: 45210, c: 45200 }], A: [40], SH: [45260], SL: [45100] };
    const book2 = (b) => { S.mk.down = { bid: b, ask: b + 0.01 }; S.mk.up = { bid: 0.99 - b, ask: 1 - b }; S.mk.at = Date.now(); };
    TR = null; S.calls = []; S.sold = []; at(20); book2(0.43); call("SHORT", 44, 45200); h.early = [look(), $("sub").textContent, n()]; at(61); call("SHORT", 44, 45200); h.minute = $("call").textContent; TR = null; S.calls = []; S.sold = []; at(300); book2(0.43); call("SHORT", 44, 45200); h.buy = $("call").textContent; h.sub = $("sub").textContent; h.tp = [TR.tp, TR.nm, Math.round(TR.sl)];
    at(325); call("SHORT", 47, 45190); h.hold = look(); h.holdSub = $("sub").textContent; at(350); call("SHORT", 50, 45185); h.hold2 = look(); h.marks = n();
    draw(); h.img = $("cv").toDataURL(); S.px = 45170; h.notYet = look(); book2(0.6); const B = () => $("sellBtn") || {}; trCard(); h.btn = [B().hidden === false, B().textContent, B().className]; $("sellBtn")?.click(); h.sell = look(); h.sellSub = $("sub").textContent; trCard(); h.gone = B().hidden; at(380); h.after = look(); h.wait = $("sub").textContent; call("SHORT", 60, 45140); h.blocked = look(); S.px = 45110; call("SHORT", 70, 45110); h.again = $("call").textContent;
    { const k = (out.line = {}), G = { TR, S: S.sold, at: T() }; TR = null; S.sold = []; at(500); book2(0.43); trOpen("DOWN", 44, 45200, "TEST"); S.px = 45153; S.mk.down = { bid: null, ask: 0.61 }; S.mk.at = Date.now(); k.nobid = [look(), TR.exit, S.sold.length]; S.px = 45175; book2(0.6); k.line = look(); k.sub = $("sub").textContent; k.st = [TR.exit, S.sold.length]; trCard(); k.gone = B().hidden; TR = null; S.sold = []; trOpen("DOWN", 44, 45200, "TEST"); TR.mine = true; S.px = TR.sl + 1; k.mine = [look(), TR.exit, S.sold.length]; TR = null; S.sold = []; trOpen("DOWN", 44, 45200, "TEST"); take("DOWN"); S.px = TR.tp - 1; look(); k.tapped = [TR.mine, TR.exit, S.sold.length]; POS = null; savePos();
      TR = null; S.sold = []; trOpen("DOWN", 44, 45200, "TEST"); S.px = 45153; S.mk.down = { bid: null, ask: 0.61 }; S.mk.at = Date.now(); look(); k.waiting = $("sub").textContent; S.px = TR.sl + 1; look(); book2(0.05); look(); k.late = [TR.exit, $("call").textContent];
      { const z = ZN; ZN = { ...ZN, zones: [], SH: [NaN], SL: [NaN], A: [40] }; TR = null; S.px = 45200; const g = (trOpen("DOWN", 44, 45200, "TEST"), trGate()); k.gate = [g.up, g.dn]; ZN = z; }
      TR = G.TR; S.sold = G.S; }
    { // bets the side the TP is on, unless the TP is too far (owner, Dec 23)
      const w = (out.tp = {}), Z0 = ZN, box = (id, d, tp, sl, end = R0 + 900) => ({ id, t: T() - 5, d, entry: 45200, tp, sl, res: "open", end }), go = (px) => { S.px = S.lead = px; TK.signal_reason = "Watching"; TK.active_signal = "WAIT"; return look(); };
      ZN = { ...ZN, zones: [], A: [20] }; const reset = (s, px) => { TR = null; S.calls = []; S.sold = []; at(s); S.px = S.lead = px; };
      reset(300, 45200); book2(0.43); ZC = [box("a", 1, 45230, 45180)]; w.up = go(45200); w.upSub = $("sub").textContent; w.lines = [TR && TR.tp, TR && TR.sl]; w.calls = S.calls.length;
      at(330); w.sold = go(45231); w.soldSub = $("sub").textContent; w.once = (at(340), go(45210), [trOn(), S.sold.length]);
      reset(300, 45200); ZC = [box("b", -1, 45170, 45220)]; w.down = go(45200);
      reset(300, 45200); ZC = [box("c", 1, 45300, 45150)]; w.far = go(45200); w.farSub = $("sub").textContent;
      at(320); w.nearer = go(45265);
      reset(840, 45200); ZC = [box("d", 1, 45230, 45180)]; w.late = go(45200);
      reset(30, 45200); ZC = [box("e", 1, 45230, 45180)]; w.early = go(45200); at(62); w.minute = go(45200);
      reset(300, 45200); book2(0.15); ZC = [box("f", 1, 45230, 45180)]; w.dear = go(45200);
      reset(300, 45200); book2(0.43); ZC = [box("g", 1, 45230, 45180)]; tpUsed.add("g"); call("SHORT", 44, 45200); w.against = trOn();
      ZC = []; ZN = Z0; reset(400, 45200); }
    TR = null; S.sold = []; at(400); book2(0.43); call("SHORT", 44, 45200); at(430); call("LONG", 55, 45210); h.flip = [$("call").textContent, $("sub").textContent, TR.exit, S.sold.length]; call("SHORT", 44, 45200); h.unflip = $("sub").textContent; TR = null; at(440); call("LONG", 55, 45210); at(470); S.px = TR.sl - 1; h.stop = [look(), $("sub").textContent, TR.exit, S.sold.length]; TR = null; }
  draw(); out.wide = document.documentElement.scrollWidth; out.t1 = $("t1").textContent;
  return out;
});
await page.screenshot({ path: "/tmp/takeoff.png" });
// a real finger on the button while the card redraws under it every 250 ms
await page.evaluate(() => { const R0 = roundOf(now()); OFF += (R0 + 300) * 1000 - now(); S.mk.down = { bid: 0.43, ask: 0.44 }; S.mk.up = { bid: 0.55, ask: 0.57 }; S.mk.at = Date.now(); S.px = S.lead = 45200; TR = null; S.sold = []; trOpen("DOWN", 44, 45200, "TEST"); let k = 0; window.__j = setInterval(() => { S.mk.down.bid = 0.6 + (k++ % 2) / 100; S.mk.at = Date.now(); }, 100); });
await page.waitForTimeout(600);
const tapped = await page.click("#sellBtn", { delay: 600, timeout: 3000 }).then(() => true).catch(() => false);
const tap = await page.evaluate(() => { clearInterval(window.__j); return TR && TR.exit; });
const X = await page.evaluate(() => {
  const x = {}, R0 = roundOf(now()), at = (sec) => { OFF += (R0 + sec) * 1000 - now(); S.mk.at = Date.now(); }, up = () => { S.mk.up = { bid: 0.55, ask: 0.57 }; S.mk.down = { bid: 0.43, ask: 0.44 }; S.mk.start = R0; S.mk.beat = 45100; };
  const fresh = (sec) => { TR = null; POS = null; S.calls = []; S.sold = []; S.secs = []; up(); at(sec); S.px = S.lead = 45200; TK.active_signal = "WAIT"; engineTick(); render(); trCard(); };
  const seen = () => !$("sellBtn").hidden && $("sellBtn").getBoundingClientRect().height > 0;
  fresh(300); trOpen("UP", 57, 45200, "TEST"); render(); trCard(); scrollTo(0, 0); x.stake = $("trc").textContent; x.onScreen = seen() && $("sellBtn").getBoundingClientRect().bottom <= 844 && $("card").contains($("sellBtn"));
  fresh(300); $("bUp").click(); trCard(); x.own = [TR && TR.side, $("sellBtn").hidden]; $("bCl").click(); render(); x.ownClosed = [$("call").textContent, !POS];
  fresh(300); POS = { side: "UP", entry: 0.5, slug: "an-older-round", at: 0 }; trOpen("DOWN", 44, 45200, "TEST"); $("bCl").click(); x.stale = [TR && TR.exit, S.sold.length, !POS];
  fresh(300); trOpen("UP", 57, 45200, "TEST"); S.mk.up = { bid: null, ask: 0.57 }; $("bCl").click(); x.nobid = [TR && TR.exit, S.sold.length];
  const bell = (side, cents, px, how) => { fresh(880); trOpen(side, cents, 45200, "TEST"); TR.tp = 46000; TR.sl = 44000; /* lines out of reach: this one rides to the bell */ at(898); S.px = S.lead = px; S.pxT = how === "stale" ? now() - 60000 : now(); if (how === "est") { S.mk.beat = 0; S.ptb = { start: R0, v: 45100, src: "late open" }; } engineTick(); engineTick(); at(903); S.mk.start = R0 + 900; S.px = S.lead = 45200; engineTick(); render(); return [$("call").textContent, $("sub").textContent, TR === null]; };
  x.old = bell("UP", 57, 45200, "stale"); x.est = bell("UP", 57, 45200, "est");
  x.won = bell("UP", 57, 45200); x.lost = bell("UP", 57, 45000); x.close = bell("UP", 57, 45103);
  fresh(600); trOpen("UP", 57, 45200, "TEST"); engineTick(); at(903); S.mk.start = R0 + 900; engineTick(); render(); x.away = [$("call").textContent, $("sub").textContent];
  return x;
});
// Kalshi (owner, Dec 21 5:43 PM CT: "Put on kalshi price and 1 min logic"): the default market; Kalshi's strike + YES / NO prices
// from the site's /k drive the same engine; the chart turns to 1-second candles in the final minute
const page2 = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
page2.on("pageerror", (e) => errors.push(e.message));
await page2.addInitScript(() => { window.ONE_TEST = true; window.WebSocket = function () { return { send() {}, close() {} }; }; try { localStorage.setItem("takeoff-mkt2", "kalshi"); } catch (e) {} });
await page2.route("**/*", (r) => { const u = r.request().url(); if (/\/takeoff-(claude|combo|bet)\.js|\/nova-bet\.js/.test(u)) return r.fulfill({ status: 200, contentType: "text/javascript", body: "" });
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
// zones, BUY / SELL only through a zone, TP / SL on their own lines; his engine never reads them
const Z = await page2.evaluate(() => {
  const R0 = Math.floor(Date.now() / 900000) * 900, px = 45120, rows = [], out = {}; OFF = (R0 + 300) * 1000 - Date.now(); TF = 1; VC = []; S.mk && (S.mk.at = Date.now());
  const m0 = R0 + 300, sig = () => JSON.stringify([S.calls.length, TK.active_signal, TK.last_call_ts]), e0 = sig();
  for (let k = 40; k >= 1; k--) { let o = px, c = px + (k % 2 ? 1 : -1), h = px + 2, l = px - 2;
    if (k === 30) l = px - 5; if (k === 20) [o, c, h, l] = [px + 1, px + 2, px + 4, px]; if (k === 19) [o, c, h, l] = [px + 1, px - 12, px + 1, px - 12.5];
    if (k === 18) [o, c, h, l] = [px - 11, px - 10, px - 9, px - 12]; if (k === 17) [o, c, h, l] = [px - 10, px - 9, px - 8.5, px - 11]; if (k === 16) [o, c, h, l] = [px - 9, px - 8, px - 7, px - 10]; if (k === 15) [o, c, h, l] = [px - 8.5, px - 9.5, px - 8, px - 10.5];
    if (k === 14) [o, c, h, l] = [px - 9, px - 10, px - 8.5, px - 11]; if (k === 13) [o, c, h, l] = [px - 10, px + 1, px + 1.5, px - 10.5];
    rows.push([m0 - k * 60, l, h, o, c, 1]); }
  ZN.key = ""; zonesTake(rows.reverse()); const wob = (k) => Math.sin(k / 3) * 1.2;
  const tape = (f) => { OB1.clear(); S.leadPts = []; S.secs = []; let pc = f(90); for (let k = 90; k >= 1; k--) { const c = f(k), t = (m0 - k) * 1000; OB1.set(t, { o: pc, c, h: Math.max(pc, c) + .3, l: Math.min(pc, c) - .3 }); S.leadPts.push({ t, v: c }); S.secs.push({ t: m0 - k, tw: px + 1 }); pc = c; }
    S.lead = S.px = f(1); S.last.tw = px + 1; S.last.K = px - 4; ZC = []; zcAt = 0; draw(); return { calls: ZHUD.calls.slice(), at: ZHUD.at.slice() }; };
  out.none = tape((k) => px + wob(k)); out.zones = ZHUD.zones.slice(); out.inside = tape((k) => k > 30 ? px + wob(k) : px + 3);
  out.sell = tape((k) => k > 40 ? px + wob(k) : k > 20 ? px - (40 - k) * .7 : px - 14); out.buy = tape((k) => k > 40 ? px + wob(k) : k > 20 ? px + (40 - k) * .3 : px + 6 + wob(k) / 4);
  const b = ZC[0]; out.rr = b && (b.tp - b.entry) / (b.entry - b.sl); out.same = e0 === sig(); out.img = $("cv").toDataURL();
  if (b) { OB1.set((m0 - 1) * 1000, { o: b.entry, h: b.tp + 1, l: b.entry - .1, c: b.tp }); zcAt = 0; draw(); out.hit = ZC[0].res; }
  return out;
});
// PAPER BOT box
const PBX = await page2.evaluate(() => { const o = {}, t = now() / 1000; PB = null; renderPaper(); o.none = $("pb").textContent; PBAT = Date.now();
  PB = { paper: { balance: 461.74, start: 500, bets: 3, won: 2, pnl: 11.74, before: { bets: 73, won: 52, pnl: -249.19 }, open: [{ at: t - 60, close: t + 300, side: "NO", price: 50, count: 100, bid: 58, target: 80, stop: 30 }], last: [{ at: t - 900, side: "YES", price: 50, sold: 80, pnl: 27.1, won: true }, { at: t - 1800, side: "NO", price: 48, sold: 28, pnl: -24.3, won: false }, { at: t - 2700, side: "YES", price: 75, pnl: 8.94, won: true }] } };
  renderPaper(); o.live = $("pb").textContent; o.wide = document.documentElement.scrollWidth; PBAT = Date.now() - 600000; renderPaper(); o.old = $("pbS").textContent; PBAT = Date.now(); renderPaper(); return o; });
await page2.locator("#pb").screenshot({ path: "/tmp/paper-box.png" });
fs.writeFileSync("/tmp/takeoff-zones.png", Buffer.from(Z.img.split(",")[1], "base64"));
await browser.close();
const onLine = (at) => ["TP", "SL"].every((n) => at.some(([s, y, l]) => s.startsWith(n + " ") && Math.abs(y - l) < 1));
{ const w = R.tp;
  ok(w.up.startsWith("BUY UP @ 57") && /TP 45,230 is above/.test(w.upSub) && w.lines[0] === 45230 && w.lines[1] === 45180 && w.calls === 0, `TP above and within reach = the chart bets UP: ${w.up} (${w.upSub}); his engine makes no call`);
  ok(w.down.startsWith("BUY DOWN @ 44"), `TP below = ${w.down}`);
  ok(w.sold === "PRACTICE CASHED OUT" && /was not sold · UP/.test(w.soldSub) && !w.once[0] && w.once[1] === 1, `the TP side bet cashes out at its TP, once, no rebuy on the same box: ${w.sold} (${w.soldSub})`);
  ok(w.far === "WAIT" && /too far/.test(w.farSub) && w.nearer.startsWith("BUY UP"), `TP too far = no bet ("${w.farSub}"), bets once the price is close enough: ${w.nearer}`);
  ok(w.late === "WAIT" && w.early === "WAIT" && w.minute.startsWith("BUY UP") && w.dear === "WAIT", "same TP with 1 minute left = too far; no bet in the first minute, none when the side costs over 78¢");
  ok(!w.against, "a takeoff call against a TP within reach doesn't buy"); }
ok(Z.zones.some((z) => z.startsWith("SUPPLY")) && Z.zones.some((z) => z.startsWith("DEMAND")), `supply and demand zones: ${Z.zones.join(" · ")}`);
ok(!Z.none.calls.length && !Z.inside.calls.length, "price between zones or only inside one: no BUY / SELL");
ok(Z.buy.calls.length === 1 && /^BUY/.test(Z.buy.calls[0]) && Z.sell.calls.length === 1 && /^SELL/.test(Z.sell.calls[0]), `through supply = ${Z.buy.calls}; through demand = ${Z.sell.calls}`);
ok(onLine(Z.buy.at) && onLine(Z.sell.at) && Math.abs(Z.rr - 1.5) < 1e-6 && Z.hit === "tp", `TP / SL names on their own lines, target 1.5x the stop, hit marked: ${Z.buy.at.map((a) => a[0]).join(" · ")}`);
ok(Z.same, "the takeoff engine and its calls don't change");
ok(/WAITING/.test(PBX.none) && /● LIVE/.test(PBX.live) && /\$461\.74/.test(PBX.live) && /Down\s*100 contracts at 50¢\s*\+\$8\.00/.test(PBX.live) && /worth \$58\.00 now at 58¢/.test(PBX.live) && /sells at 80¢ · stop 30¢/.test(PBX.live) && /UP 50¢sold 80¢\+\$27\.10/.test(PBX.live) && /10 min ago/.test(PBX.old) && PBX.wide <= 390, `PAPER BOT box: live, waiting and stopped (${PBX.old})`);
ok(K2.mode === "KALSHI", "Kalshi when picked on the button (Polymarket is the default)");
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
ok(R.late.sig === "WAIT" && /Round closing guard/.test(R.late.why) && /^HOLD/.test(R.late.banner), `last 45 s: no new calls, the trade stays on HOLD (${R.late.why})`);
{ const o = R.one; fs.writeFileSync("/tmp/takeoff-hold.png", Buffer.from(o.img.split(",")[1], "base64")); ok(o.buy === "BUY DOWN @ 44¢" && o.hold === "HOLD DOWN" && o.hold2 === "HOLD DOWN" && o.marks === 1, `three calls the same way = one BUY, then HOLD: ${o.buy} → ${o.hold} (${o.holdSub})`);
  ok(o.early[0] === "WAIT" && /New round\. No buys for/.test(o.early[1]) && o.early[2] === 0 && /^BUY DOWN/.test(o.minute), `first minute: ${o.early[0]} (${o.early[1]}), then ${o.minute}`);
  const k = R.line;
  ok(o.tp[0] === 45154 && o.tp[1] === "demand" && o.notYet === "HOLD DOWN" && k.line === "PRACTICE CASHED OUT" && /was not sold · DOWN @ 60¢ · \+\d+¢/.test(k.sub) && k.st[0] === "tp" && k.st[1] === 1 && k.gone, `cashes out at the TP line: ${k.line} · ${k.sub}`);
  ok(k.nobid[1] === null && k.nobid[2] === 0, "no buyers at the line: it waits, then sells when one is back");
  ok(k.tapped[0] === true && k.tapped[1] === null && k.tapped[2] === 0, "he taps the side the bot holds: it is his, not sold");
  ok(/SELLING AT THE FIRST BUYER/.test(k.waiting) && k.late[0] === "sl" && k.late[1] === "PRACTICE STOPPED OUT", `a waiting sale says so, and past the stop it is called a stop: ${k.late[1]}`);
  ok(k.gate[0] === 45212 && k.gate[1] === 45188, `no line beyond the sale: a new buy still needs a real move (${k.gate})`);
  ok(k.mine[1] === null && k.mine[2] === 0, "a bet he marked himself is never sold by the page");
  ok(o.btn[0] && /^PRACTICE SELL DOWN · \+\$\d+\.\d\d$/.test(o.btn[1]) && o.btn[2] === "ahead", `SELL button while ahead: "${o.btn[1]}"`);
  ok(o.sell === "PRACTICE SOLD" && /^Fake money\. Your Kalshi bet was not sold · DOWN @ 60¢/.test(o.sellSub) && o.gone, `the button sells, and says it was only practice: ${o.sell} · ${o.sellSub}`);
  ok(o.after === "WAIT" && o.blocked === "WAIT" && /under 45,120/.test(o.wait) && o.again === "BUY DOWN @ 70¢", `after selling, no new buy until it crosses the line: "${o.wait}" → ${o.again}`);
  ok(o.flip[0] === "HOLD DOWN" && /TAKEOFF NOW SAYS UP/.test(o.flip[1]) && o.flip[2] === null && o.flip[3] === 0 && !/NOW SAYS/.test(o.unflip), `a call the other way does not sell: ${o.flip[0]} · ${o.flip[1]}`);
  ok(o.stop[0] === "PRACTICE STOPPED OUT" && o.stop[2] === "sl" && o.stop[3] === 1, `stops out at the SL line: ${o.stop[0]} · ${o.stop[1]}`); }
ok(tapped && tap === "you", `a tap held across card redraws still sells (${tap})`);
ok(/17 contracts at 57¢/.test(X.stake) && /Paid \$9\.\d\d/.test(X.stake), `$10 practice bets: ${(X.stake.match(/\d+ contracts.*?Paid \$[\d.]+/) || [X.stake])[0]}`);
ok(X.old[0] === "ROUND OVER" && /not watching/.test(X.old[1]) && X.est[0] === "ROUND OVER" && /no price to beat/.test(X.est[1]), `no result from a dead price feed or an estimated price to beat: ${X.old[1]} / ${X.est[1]}`);
ok(X.onScreen, "the practice SELL button is in the top card, on the first screen, above the real-money box");
ok(X.own[0] === "UP" && X.own[1] === true && X.ownClosed[0] === "WAIT" && X.ownClosed[1], `a bet he marked himself (UP / DOWN) gets no practice button and no "sold" banner: ${X.ownClosed[0]}`);
ok(X.stale[0] === null && X.stale[1] === 0 && X.stale[2], "CLOSE on an old round's marker leaves the bot's new trade alone");
ok(X.nobid[0] === null && X.nobid[1] === 0, "CLOSE with no buyers does not record a sale");
ok(X.won[0] === "PRACTICE WON" && /UP held to the end · about \+\$/.test(X.won[1]) && X.won[2] && X.lost[0] === "PRACTICE LOST" && /about −\$/.test(X.lost[1]), `an unsold trade says how it ended: ${X.won[0]} (${X.won[1]}) / ${X.lost[0]} (${X.lost[1]})`);
ok(X.close[0] === "ROUND OVER" && /too close/.test(X.close[1]) && X.away[0] === "ROUND OVER" && /not watching/.test(X.away[1]), `it does not guess: ${X.close[1]} / ${X.away[1]}`);
ok(R.wide <= 390 && errors.length === 0, `fits a 390px phone, no script errors ${errors.join(" | ")}`);
console.log(fails ? `${fails} check(s) failed` : "all checks passed"); process.exit(fails ? 1 : 0);
