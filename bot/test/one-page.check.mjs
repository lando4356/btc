// Checks radar-v47/one.html (ONE: the single-bot page for Polymarket's 5-minute BTC Up/Down rounds) with a fake clock,
// fake candles, fake trades and a fake Polymarket book. No network: the feeds are stubbed, the engine is driven by hand.
// Run: NODE_PATH="$(npm root -g)" node bot/test/one-page.check.mjs   (needs Playwright + Chrome)
// Passes when: a buy-heavy run above the price to beat gives a 3-second countdown then ONE call "BUY UP @ 52¢" (win 58%+,
// +EV after the fee 1.5¢+), the 4¢ spread guard and the chop filter block calls, the 25 s cooldown / 3 calls a round hold,
// no new calls in the last 45 s (NEXT 5M BIAS shows instead), the position alerts at +12¢, the next round's market is
// switched to at the bell with no poll, Polymarket's price to beat replaces the page's own lock, the chart draws, no
// script errors, nothing wider than a 390px phone.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HTML = fs.readFileSync(path.resolve(HERE, "../../radar-v47/one.html"), "utf8");
let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? "✅" : "❌"} ${msg}`); if (!cond) fails++; };

let chromium;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch (e) { console.log("⚠️  Playwright not found (set NODE_PATH=\"$(npm root -g)\")"); process.exit(0); }
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => { window.ONE_TEST = true; window.WebSocket = function () { return { send() {}, close() {} }; }; });
await page.route("**/*", (r) => r.request().url().startsWith("http://one.test/") ? r.fulfill({ status: 200, contentType: "text/html", body: HTML }) : r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
await page.goto("http://one.test/one");

const R = await page.evaluate(() => {
  const out = {}, R0 = Math.floor(Date.now() / 300000) * 300 + 600; // a round 10 min ahead, on our own clock
  const setT = (s) => { OFF = s * 1000 - Date.now(); };
  // 300 one-minute candles: a slow DROP (5m / 15m / 1h down, under the 1h VWAP): the 1h candles must not veto MICRO's UP
  S.c1 = []; for (let i = 300; i >= 1; i--) { const t = (R0 - i * 60) * 1000, p = 46000 - (300 - i) * 2; S.c1.push({ t, o: p + 0.5, h: p + 2, l: p - 2, c: p, v: 5, pv: 5 * p }); }
  const mk = (start, up, down, beat) => ({ slug: "btc-updown-5m-" + start, start, end: start + 300, title: "test", upToken: "U" + start, downToken: "D" + start, up, down, beat: beat ?? null, at: Date.now() });
  S.usdt = 0.9995; // USDT a little under a dollar: USDT markets get converted
  const all = (s, px, usd, buy) => { agg("Coinbase", px, usd, buy, s * 1000); agg("OKX futures", px + 5, usd, buy, s * 1000); agg("Bybit futures", px + 4, usd, buy, s * 1000); agg("Bitstamp", px, usd / 4, buy, s * 1000); agg("Binance", px + 1, usd / 2, buy, s * 1000); agg("Deribit", px + 3, usd / 2, buy, s * 1000, true); };
  const run = (a, b, fn) => { for (let s = a; s < b; s++) { setT(s); fn(s); S.mk.at = Date.now(); for (let q = 0; q < 4; q++) { OFF += 250; tick(); } } };
  // the minute before the bell: BTC flat at 45000, balanced small trades
  let px = 45000; S.mk = mk(R0 - 300, { bid: 0.5, ask: 0.51 }, { bid: 0.48, ask: 0.5 });
  run(R0 - 80, R0, (s) => all(s, px, 2000, s % 2 === 0));
  S.mk = mk(R0, { bid: 0.5, ask: 0.52 }, { bid: 0.47, ask: 0.49 }); setT(R0); tick();
  out.lock = { v: S.ptb.v, src: S.ptb.src };
  // 30 s quiet, then a buy burst: MICRO locks UP; Polymarket still asks 52¢ -> STALE QUOTE STRIKE at once
  run(R0 + 1, R0 + 30, (s) => all(s, px, 2000, s % 2 === 0));
  let lockAt = null; run(R0 + 30, R0 + 40, (s) => { px += 3; all(s, px, 12000, true); if (lockAt == null && microLock() === "UP") lockAt = s; });
  out.micro = { lock: microLock(), lockAt: lockAt && lockAt - R0, buy: M.buyPct, vel: M.vel };
  const RC = () => S.calls.filter((c) => c.round === R0), c0 = RC()[0]; out.stale = c0 && { kind: c0.kind, tag: c0.tag, side: c0.side, ask: c0.ask, gap: c0.gap, fair: c0.fair, at: c0.at / 1000 - R0, macroDown: S.last.T.dn };
  out.tug = { u: $("tugU").textContent, d: $("tugD").textContent, w: $("tugB").style.width, p: S.last.pUp };
  out.box = { call: $("call").textContent, sub: $("sub").textContent, fair: $("fair").textContent, t1: $("t1").textContent };
  // MICRO holds UP; the Fast Lead pulls back $25 from its 30-second high and Up drops from 66¢ to 55¢ -> MICRO DIP BUY at 55¢
  run(R0 + 40, R0 + 70, (s) => { all(s, px, 2000, s % 2 === 0); S.mk.up = { bid: 0.69, ask: 0.7 }; LV.up = new Map([[0.7, 500]]); askSeen("up"); });
  out.dipPre = { lock: microLock(), calls: S.calls.length };
  run(R0 + 70, R0 + 76, (s) => { px -= 5; all(s, px, 1500, true); const a = Math.round((0.7 - (s - R0 - 69) * 0.02) * 100) / 100; S.mk.up = { bid: a - 0.01, ask: a }; LV.up = new Map([[a, 400]]); askSeen("up"); }); // the ask slides 2¢ a second with the pullback
  const c1 = RC().find((c) => c.kind === "dip"); out.dip = c1 && { kind: c1.kind, tag: c1.tag, ask: c1.ask, disc: c1.disc, at: c1.at / 1000 - R0 };
  out.dipBox = $("sub").textContent;
  // SMART MONEY SWEEP: the Up ask size goes 500 -> 200 in 2 s while MICRO holds -> 2x
  run(R0 + 76, R0 + 110, (s) => { all(s, px, 2000, s % 2 === 0); S.mk.up = { bid: 0.54, ask: 0.55 }; LV.up = new Map([[0.55, 500]]); askSeen("up"); });
  setT(R0 + 110); LV.up = new Map([[0.55, 500]]); askSeen("up"); setT(R0 + 111.5); LV.up = new Map([[0.55, 200]]); askSeen("up");
  OFF += 100; S.last = evaluate(); const cu = S.last.cands.find((c) => c.side === "UP"); out.sweep = { sweep: cu && cu.sweep, size: cu && cu.size };
  out.allCalls = RC().map((c) => Math.round(c.at / 1000 - R0));
  // MICRO flips DOWN: UP calls are blocked
  run(R0 + 112, R0 + 140, (s) => { px -= 4; all(s, px, 12000, false); });
  out.flip = { lock: microLock(), upBlock: (S.last.cands.find((c) => c.side === "UP") || {}).block };
  // exits (owner, 7:26 AM): hold UP from 50¢; drive the win chance, futures and Coinbase by hand
  { const X = {}, T0 = R0 + 150, K = 45000; S.mk.up = { bid: 0.45, ask: 0.46 }; S.mk.at = Date.now();
    const at = (sec, o) => { setT(sec); const st = Math.floor(sec);
      S.secs = []; for (let k = st - 10; k <= st; k++) S.secs.push({ t: k, p: k < st - 5 ? o.spot0 : o.spot1, tw: o.tw ?? K + 5 }); S.px = o.spot1; S.cb = o.spot1; S.cbH = [{ t: (sec - 6) * 1000, v: o.spot0 }, { t: sec * 1000 - 50, v: o.spot1 }];
      S.fut = [{ t: (sec - 6) * 1000, v: o.fut0 }, { t: sec * 1000 - 50, v: o.fut1 }];
      S.trades = [{ t: sec * 1000 - 2000, usd: 50000, buy: o.spotBuy, src: "Coinbase" }]; M.vel = o.vel ?? 1;
      S.mk.at = Date.now(); return posCheck({ pUp: o.p, pDn: 1 - o.p, tw: o.tw ?? K + 5, K, left: o.left ?? 150, f30: { n: 0 } }); };
    const fall = { spot0: 45020, spot1: 45000, fut0: 45030, fut1: 45000, spotBuy: false };
    POS = { side: "UP", entry: 0.5, slug: S.mk.slug, at: now() };
    X.dip1 = at(T0, { ...fall, p: 0.45 }); X.dip2 = at(T0 + 1.5, { ...fall, p: 0.45 }); X.back = at(T0 + 2, { ...fall, p: 0.52 }); X.back2 = at(T0 + 4, { ...fall, p: 0.53 });
    POS.ex = null; at(T0 + 10, { ...fall, p: 0.46 }); X.s29 = at(T0 + 12.9, { ...fall, p: 0.46 }); X.s31 = at(T0 + 13.1, { ...fall, p: 0.46 });
    POS.ex = null; POS.alerted = null; const wick = { spot0: 45001, spot1: 45000, fut0: 45040, fut1: 45015, spotBuy: true };
    at(T0 + 20, { ...wick, p: 0.46 }); X.wick = at(T0 + 23.2, { ...wick, p: 0.46 });
    POS.ex = null; POS.alerted = null; const cush = { ...fall, spot0: 45060, spot1: 45040, tw: 45045, left: 60 };
    at(T0 + 30, { ...cush, p: 0.45 }); X.cush = at(T0 + 33.2, { ...cush, p: 0.45 }); X.cushEarly = (POS.ex = null, at(T0 + 40, { ...cush, p: 0.45, left: 150 }), at(T0 + 43.2, { ...cush, p: 0.45, left: 150 }));
    POS.ex = null; POS.alerted = null; const volHold = { ...fall, spotBuy: true, sm: 1 }; at(T0 + 45, { ...fall, p: 0.46 }); S.trades = []; setT(T0 + 48.2);
    S.trades = [{ t: now() - 2000, usd: 90000, buy: true, src: "Binance" }, { t: now() - 1000, usd: 20000, buy: false, src: "Coinbase" }];
    X.volHold = posCheck({ pUp: 0.46, pDn: 0.54, tw: K + 5, K, left: 150, f30: { n: 0 } });
    POS.ex = null; POS.alerted = null; X.crash = at(T0 + 50, { ...fall, p: 0.40, vel: 3 }); POS.ex = null; POS.alerted = null; X.crashQuiet = at(T0 + 60, { ...fall, p: 0.40, vel: 1 });
    X.box = (render(), $("pos").textContent);
    // whale prints: 3 Coinbase fills of $40k in 100 ms = one $120k order; then $300k of sells across markets in 3 s = a sweep
    WH.length = 0; setT(T0 + 70); for (let i = 0; i < 3; i++) { OFF += 30; agg("Coinbase", 45000, 40000, true, now()); } OFF += 300; for (const k in PEND) { whaleOut(PEND[k]); delete PEND[k]; }
    for (const v of ["Binance", "OKX futures", "Bybit futures"]) agg(v, 45000, 100000, false, now()); sweepCluster();
    X.whales = WH.map((w) => `${w.kind} ${w.buy ? "BUY" : "SELL"} ${Math.round(w.usd / 1000)}k`); S.last = evaluate(); render(); X.t3 = $("t3").textContent;
    POS = null; savePos(); out.exit = X; }
  // last 45 s: no new calls, NEXT 5M BIAS
  setT(R0 + 262); tick(); out.final = { txt: $("call").textContent, sub: $("sub").textContent, timer: $("timer").textContent };
  // position: UP at 52¢, then the Up bid at 65¢ = +13¢ -> profit lock
  setT(R0 + 263); S.mk.up = { bid: 0.5, ask: 0.52 }; S.mk.at = Date.now(); take("UP"); S.mk.up = { bid: 0.65, ask: 0.66 }; tick(); out.pos = { txt: $("pos").textContent, cls: $("pos").className, entry: POS && POS.entry };
  $("bCl").click(); out.closed = POS === null;
  // the next round, ready before the bell: switched to at once; MICRO starts over
  S.next = mk(R0 + 300, { bid: 0.4, ask: 0.42 }, { bid: 0.57, ask: 0.6 }); setT(R0 + 300.3); tick(); out.roll = { slug: S.mk.slug, tok: S.mk.upToken, calls: S.roundCalls, lock: microLock() };
  S.mk.beat = 45210.5; S.mk.start = R0 + 300; setT(R0 + 302); tick(); out.pm = { v: S.ptb.v, src: S.ptb.src, shown: $("ptb").textContent, srcShown: $("ptbS").textContent };
  // spread guard: MICRO UP but a 10¢ spread on Up
  px = 45205; run(R0 + 303, R0 + 330, (s) => all(s, px, 2000, s % 2 === 0));
  S.mk.up = { bid: 0.3, ask: 0.4 }; const nBefore = S.roundCalls; run(R0 + 330, R0 + 345, (s) => { px += 4; all(s, px, 12000, true); S.mk.up = { bid: 0.3, ask: 0.4 }; });
  out.spread = { lock: microLock(), calls: S.roundCalls - nBefore, why: (S.last.cands.find((c) => c.side === "UP") || {}).block };
  out.leadF = { lead: S.lead, want: 0.40 * S.okx + 0.35 * S.by + 0.25 * S.cb, pts: S.leadPts.length, okx: S.okx, okxRaw: LAST['OKX futures'] && LAST['OKX futures'].p, cb: S.cb, gpx: S.px, badge: $('feeds').textContent };
  { const b = S.liqs.length; aggLiq('Bybit futures', 45000, 100000, true); aggLiq('Binance futures', 45000, 50000, false); out.liq = { n: S.liqs.length - b, usd: S.liqs.slice(-2).map((x) => Math.round(x.usd)) }; }
  { const ot = tag, seen = []; tag = (t, ...a) => { seen.push(t); return ot(t, ...a); }; draw(); tag = ot; out.tags = seen; }
  { const r = cv.getBoundingClientRect(), ot = tag, seen = []; crossOn({ clientX: r.left + 100, clientY: r.top + 60 }); tag = (t, ...a) => { seen.push(t); return ot(t, ...a); }; draw(); tag = ot; out.cross = seen.filter((x) => /\.\d\d$/.test(x)).length >= 2; out.candles = OB.size; }
  out.wide = document.documentElement.scrollWidth;
  return out;
});
await page.evaluate(() => { document.querySelector("#info").style.display = "block"; });
await page.screenshot({ path: "/tmp/one.png", fullPage: true });
await browser.close();

ok(Math.abs(R.lock.v - 45000) < 15 && R.lock.src === "TWAP lock", `the page locks the price to beat at the bell: the 60s TWAP ($${R.lock.v}, ${R.lock.src})`);
ok(R.micro.lock === "UP" && R.micro.lockAt != null, `MICRO (his rules: buy % ≥ 66, velocity ≥ 1.6) locks UP on the buy burst (at ${R.micro.lockAt} s)`);
ok(R.stale && R.stale.kind === "stale" && R.stale.tag === "STALE QUOTE STRIKE" && R.stale.side === "UP" && R.stale.ask === 0.52 && R.stale.gap >= 8 && R.stale.at - R.micro.lockAt < 1.5, `STALE QUOTE STRIKE at once: fair ${R.stale && R.stale.fair}¢ vs ask 52¢ (gap +${R.stale && R.stale.gap}¢)`);
ok(R.stale && R.stale.macroDown >= 3, `…even with the 1h candles down (${R.stale && R.stale.macroDown}/4 down): no macro veto`);
ok(/Micro Fair: \d+¢ vs Poly Ask: 52¢ \(Gap: \+\d+¢\)/.test(R.box.fair) && /STALE QUOTE STRIKE @ 52¢/.test(R.box.sub), `in the box: ${R.box.fair} · ${R.box.sub.slice(0, 50)}`);
ok(/^UP \d+%$/.test(R.tug.u) && /^\d+% DOWN$/.test(R.tug.d) && parseInt(R.tug.u.slice(3)) + parseInt(R.tug.d) === 100 && Math.abs(parseFloat(R.tug.w) - R.tug.p * 100) < 0.2, `tug-of-war meter: ${R.tug.u} | ${R.tug.d}`);
ok(R.dipPre.lock === "UP" && R.dip && R.dip.kind === "dip" && R.dip.tag === "MICRO DIP BUY" && R.dip.ask <= 0.64 && R.dip.disc >= 6, `MICRO holds UP through a pullback: MICRO DIP BUY @ ${R.dip && Math.round(R.dip.ask * 100)}¢, ${R.dip && R.dip.disc}¢ off the peak`);
ok(/MICRO DIP BUY @ \d+¢ · Discount: −\d+¢ off peak/.test(R.dipBox), `box: ${R.dipBox.slice(0, 60)}`);
ok(R.sweep.sweep && R.sweep.size === "2x", "ask size −60% in 2 s while MICRO holds = SMART MONEY SWEEP, 2x");
ok(R.allCalls.length <= 3 && R.allCalls.every((s, i, a) => i === 0 || s - a[i - 1] >= 25), `25 s between calls, 3 a round at most (${R.allCalls.join(", ")} s)`);
ok(R.flip.lock === "DOWN" && /MICRO is DOWN/.test(R.flip.upBlock || ""), `MICRO flips DOWN: no UP calls (${R.flip.upBlock})`);
const X = R.exit, tx = (o) => o && o.txt;
ok(/^watching: under 49%/.test(tx(X.dip1)) && !X.dip2.alert && /^HOLDING — SHAKEOUT ABSORBED/.test(tx(X.back)) && /^HOLDING — SHAKEOUT ABSORBED/.test(tx(X.back2)), `a 2-second dip under 49% that comes back over 50%: no cash out (${tx(X.back)})`);
ok(!X.s29.alert && X.s31.alert && /^CASH OUT UP NOW/.test(tx(X.s31)), `under 49% for 3 full seconds with Coinbase falling too: ${tx(X.s31)} (not at 2.9 s)`);
ok(!X.wick.alert && /^HOLD — FUTURES WICK ONLY/.test(tx(X.wick)), `futures −$25 while Coinbase holds with buyers: ${tx(X.wick).slice(0, 40)}`);
ok(!X.cush.alert && /^HOLD — TWAP CUSHION/.test(tx(X.cush)) && X.cushEarly.alert, `under 90 s left with the TWAP and Coinbase $40 over the beat: ${tx(X.cush).slice(0, 30)} (with 150 s left it cashes out)`);
ok(!X.volHold.alert && /^HOLD — VOLUME STILL \d+% BUY/.test(tx(X.volHold)), `3 s under 49% but 15 s volume still mostly buying: ${tx(X.volHold).slice(0, 30)}`);
ok(X.whales.includes("whale BUY 120k") && X.whales.some((w) => /^cluster SELL [23]\d\dk$/.test(w)), `whale prints + cluster sweeps (${X.whales.join(", ")})`);
ok(/^Aggr Vol 15s: Buy \d+% \(\$[\d.]+[KM]?\) vs Sell \d+% \(\$[\d.]+[KM]?\)/.test(X.t3) && /🐋/.test(X.t3), `box: ${X.t3}`);
ok(X.crash.alert && /^CASH OUT UP NOW/.test(tx(X.crash)) && !X.crashQuiet.alert, "straight under 42% on massive volume (velocity 3x): cash out at once; on quiet volume it waits the 3 s");
ok(R.final.txt === "WAIT" && /NEXT 5M BIAS: (UP|DOWN)/.test(R.final.sub) && R.final.timer === "00:38", `last 45 s: WAIT + ${R.final.sub.slice(0, 40)} (${R.final.timer})`);
ok(R.pos.entry === 0.52 && /SELL · \+13¢ PROFIT LOCK/.test(R.pos.txt) && R.pos.cls === "alert", `position UP @ 52¢ alerts at +12¢ or more (${R.pos.txt})`);
ok(R.closed, "CLOSE clears the position");
ok(R.roll.tok && R.roll.tok.startsWith("U") && R.roll.calls === 0 && R.roll.lock === null, `at the bell the next round's market is in use at once (${R.roll.slug}), calls and MICRO start over`);
ok(R.pm.v === 45210.5 && R.pm.src === "polymarket" && R.pm.shown === "45,210.50" && R.pm.srcShown === "Polymarket", `Polymarket's own price to beat replaces the page's lock (${R.pm.shown} ${R.pm.srcShown})`);
ok(R.spread.lock === "UP" && R.spread.calls === 0 && /spread 10¢/.test(R.spread.why || ""), `the 4¢ spread guard blocks even MICRO (${JSON.stringify(R.spread)})`);
ok(Math.abs(R.leadF.lead - R.leadF.want) < 1e-6 && R.leadF.pts > 50, `Fast Futures Lead = 0.40 OKX + 0.35 Bybit + 0.25 Coinbase on every trade ($${R.leadF.lead.toFixed(2)}, ${R.leadF.pts} points)`);
ok(Math.abs(R.leadF.okx - (R.leadF.cb + 5) * 0.9995) < 0.01 && R.leadF.cb > 0 && R.leadF.gpx > 0, `USDT markets converted with the USDT-USD rate (OKX ${R.leadF.okx.toFixed(2)} = ${(R.leadF.cb + 5).toFixed(2)} USDT × 0.9995); global price $${R.leadF.gpx.toFixed(2)}`);
ok(/^AGGR: \d+\/33 LIVE/.test(R.leadF.badge), `feed badge: ${R.leadF.badge}`);
ok(R.liq.n === 2 && R.liq.usd[0] === Math.round(100000 * 0.9995) && R.liq.usd[1] === Math.round(50000 * 0.9995), `liquidations from every venue join one stream (${R.liq.usd.join(", ")})`);
ok(R.candles > 10 && R.cross, `finplot chart: ${R.candles} 5-second candles, crosshair with its price tag`);
ok(R.tags.length >= 3, `the chart tags the Fast Lead, the 60s TWAP and the price to beat (${R.tags.join(" · ")})`);
ok(R.wide <= 390, `fits a 390px phone (${R.wide}px)`);
ok(errors.length === 0, `no script errors ${errors.slice(0, 3).join(" | ")}`);
console.log(fails ? `${fails} check(s) failed` : "all checks passed");
process.exit(fails ? 1 : 0);
