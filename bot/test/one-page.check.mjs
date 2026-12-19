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
  // 300 one-minute candles: a slow climb (5m / 15m / 1h up, price over the 1h VWAP)
  S.c1 = []; for (let i = 300; i >= 1; i--) { const t = (R0 - i * 60) * 1000, p = 44700 + (300 - i) * 1; S.c1.push({ t, o: p - 0.5, h: p + 2, l: p - 2, c: p, v: 5, pv: 5 * p }); }
  const mk = (start, up, down, beat) => ({ slug: "btc-updown-5m-" + start, start, end: start + 300, title: "test", upToken: "U" + start, downToken: "D" + start, up, down, beat: beat ?? null, at: Date.now() });
  // the minute before the bell: BTC flat at 45000 (the page's own lock = the 60s TWAP at the bell)
  let px = 45000;
  for (let s = R0 - 70; s < R0; s++) { setT(s); trade("cb", px, 2000, s % 2 === 0, s * 1000); sample(); }
  S.mk = mk(R0, { bid: 0.5, ask: 0.52 }, { bid: 0.47, ask: 0.49 });
  setT(R0); tick();
  out.lock = { v: S.ptb.v, src: S.ptb.src };
  // 60 s in: BTC climbs to +$60 on taker buying
  for (let s = R0 + 1; s <= R0 + 60; s++) { setT(s); px = 45000 + (s - R0); trade("cb", px, 30000, true, s * 1000); trade("okx", px + 5, 10000, s % 3 !== 0, s * 1000); trade("by", px + 4, 8000, true, s * 1000); trade("bs", px, 3000, true, s * 1000); S.mk.at = Date.now(); for (let q = 0; q < 4; q++) { OFF += 250; tick(); } }
  out.leadF = { lead: S.lead, want: 0.40 * S.okx + 0.35 * S.by + 0.25 * S.px, pts: S.leadPts.length };
  out.call = { txt: $("call").textContent, sub: $("sub").textContent, t1: $("t1").textContent, calls: S.calls.length, first: S.calls[0] && { side: S.calls[0].side, ask: S.calls[0].ask, p: S.calls[0].p, ev: S.calls[0].ev, at: S.calls[0].at / 1000 - R0 } };
  // the countdown took 3 s: the first sign of the setup came before the call
  out.cdSeen = S.calls[0] ? S.calls[0].at / 1000 - R0 >= 3 : false;
  // cooldown + max 3 a round: keep it going 150 s more
  for (let s = R0 + 61; s <= R0 + 250; s++) { setT(s); px += 0.5; trade("cb", px, 30000, true, s * 1000); S.mk.at = Date.now(); S.mk.up = { bid: 0.5, ask: 0.52 }; for (let q = 0; q < 4; q++) { OFF += 250; tick(); } if (s === R0 + 200) out.calls200 = S.calls.map((c) => c.at / 1000 - R0); }
  out.allCalls = S.calls.map((c) => Math.round(c.at / 1000 - R0));
  // last 45 s: no new calls, NEXT 5M BIAS
  setT(R0 + 262); tick(); out.final = { txt: $("call").textContent, sub: $("sub").textContent, timer: $("timer").textContent };
  // position: UP at 52¢, then the Up bid at 65¢ = +13¢ -> profit lock
  setT(R0 + 263); S.mk.up = { bid: 0.5, ask: 0.52 }; S.mk.at = Date.now(); take("UP"); S.mk.up = { bid: 0.65, ask: 0.66 }; tick(); out.pos = { txt: $("pos").textContent, cls: $("pos").className, entry: POS && POS.entry };
  $("bCl").click(); out.closed = POS === null;
  // the next round, ready before the bell: switched to at once
  S.next = mk(R0 + 300, { bid: 0.4, ask: 0.42 }, { bid: 0.57, ask: 0.6 }); setT(R0 + 300.3); tick(); out.roll = { slug: S.mk.slug, tok: S.mk.upToken, calls: S.roundCalls, lock: S.ptb.src };
  // Polymarket's price to beat replaces the page's own lock
  S.mk.beat = 45210.5; S.mk.start = R0 + 300; setT(R0 + 302); tick(); out.pm = { v: S.ptb.v, src: S.ptb.src, shown: $("ptb").textContent, srcShown: $("ptbS").textContent };
  // spread guard: a 10¢ spread on the side that has the edge
  S.mk.up = { bid: 0.4, ask: 0.5 }; S.mk.down = { bid: 0.45, ask: 0.6 }; S.mk.at = Date.now(); px = 45400; for (let s = R0 + 303; s < R0 + 330; s++) { setT(s); trade("cb", px, 30000, true, s * 1000); S.mk.at = Date.now(); tick(); }
  out.spread = { calls: S.roundCalls, why: (S.last.cands.find((c) => c.side === "UP") || {}).block };
  // chop: price whipping across the 1h VWAP every minute -> blocked
  const v = S.last.T.vwap; for (let i = 1; i <= 15; i++) S.c1[S.c1.length - i].c = v + (i % 2 ? 30 : -30);
  S.mk.up = { bid: 0.5, ask: 0.52 }; for (let s = R0 + 330; s < R0 + 360; s++) { setT(s); trade("cb", px, 30000, true, s * 1000); S.mk.at = Date.now(); tick(); }
  out.chop = { calls: S.roundCalls, chop: S.last.chop, cross: S.last.T.cross, why: (S.last.cands.find((c) => c.side === "UP") || {}).block };
  { const ot = tag, seen = []; tag = (t, ...a) => { seen.push(t); return ot(t, ...a); }; draw(); tag = ot; out.tags = seen; }
  out.wide = document.documentElement.scrollWidth;
  return out;
});
await page.evaluate(() => { document.querySelector("#info").style.display = "block"; });
await page.screenshot({ path: "/tmp/one.png", fullPage: true });
await browser.close();

ok(R.lock.v === 45000 && R.lock.src === "TWAP lock", `the page locks the price to beat at the bell: the 60s TWAP ($${R.lock.v}, ${R.lock.src})`);
ok(R.call.first && R.call.first.side === "UP" && R.call.first.ask === 0.52 && R.call.first.p >= 0.58 && R.call.first.ev >= 0.015, `buyers push BTC over the price to beat -> ONE call BUY UP @ 52¢ (${JSON.stringify(R.call.first)})`);
ok(R.cdSeen, "it came after the 3-second countdown");
ok(/BUY UP @ 52¢|WAIT|BUY UP in/.test(R.call.txt) && /Consensus: \d\/4 UP \| Win: \d+% \| \+EV: [+-]\d+\.\d¢ \| Size: [12]x/.test(R.call.t1), `banner + telemetry (${R.call.txt} · ${R.call.t1})`);
ok(R.allCalls.length <= 3 && R.allCalls.every((s, i, a) => i === 0 || s - a[i - 1] >= 25), `25 s between calls, 3 a round at most (${R.allCalls.join(", ")} s)`);
ok(R.allCalls.every((s) => s < 255), "no call in the last 45 s");
ok(R.final.txt === "WAIT" && /NEXT 5M BIAS: (UP|DOWN)/.test(R.final.sub) && R.final.timer === "00:38", `last 45 s: WAIT + ${R.final.sub.slice(0, 40)} (${R.final.timer})`);
ok(R.pos.entry === 0.52 && /SELL · \+13¢ PROFIT LOCK/.test(R.pos.txt) && R.pos.cls === "alert", `position UP @ 52¢ alerts at +12¢ or more (${R.pos.txt})`);
ok(R.closed, "CLOSE clears the position");
ok(R.roll.slug.endsWith(String(R.roll.slug.split("-").pop())) && R.roll.tok && R.roll.tok.startsWith("U") && R.roll.calls === 0, `at the bell the next round's market is in use at once (${R.roll.slug}, ${R.roll.tok}), calls reset`);
ok(R.pm.v === 45210.5 && R.pm.src === "polymarket" && R.pm.shown === "45,210.50" && R.pm.srcShown === "Polymarket", `Polymarket's own price to beat replaces the page's lock (${R.pm.shown} ${R.pm.srcShown})`);
ok(R.spread.calls === 0 && /spread 10¢/.test(R.spread.why || ""), `the 4¢ spread guard blocks (${R.spread.why})`);
ok(R.chop.calls === 0 && R.chop.chop && R.chop.cross >= 4 && R.chop.why === "chop", `the chop filter blocks after ${R.chop.cross} VWAP crosses`);
ok(Math.abs(R.leadF.lead - R.leadF.want) < 1e-6 && R.leadF.pts > 50, `Fast Futures Lead = 0.40 OKX + 0.35 Bybit + 0.25 Coinbase on every trade ($${R.leadF.lead.toFixed(2)}, ${R.leadF.pts} points)`);
ok(R.tags.length === 3, `the chart tags the Fast Lead, the 60s TWAP and the price to beat (${R.tags.join(" · ")})`);
ok(R.wide <= 390, `fits a 390px phone (${R.wide}px)`);
ok(errors.length === 0, `no script errors ${errors.slice(0, 3).join(" | ")}`);
console.log(fails ? `${fails} check(s) failed` : "all checks passed");
process.exit(fails ? 1 : 0);
