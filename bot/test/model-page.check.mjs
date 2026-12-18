// Checks radar-v47/model.html (Sweaty Hands) with fake candles and fake calls from both bots.
// Run: NODE_PATH="$(npm root -g)" node bot/test/model-page.check.mjs   (needs Playwright + Chrome; not part of the Actions)
// Passes when:
//   boxes:  the MODEL box shows the model's bet and the SCAN BOT box shows the scan bot's call (side, confidence, price),
//           both from ONE request (/model/latest?name=both), and the scan bot's box turns gray once its 15 minutes are up;
//   zones:  a planted "red candle, then a big green candle that closes over the last swing high" makes a DEMAND box at that
//           red candle, and a close under it removes it (Bucko chart rule);
//   TP/SL:  each call gets a box with the stop on the right side, 0.3-3 ATR away, and the target 1.5x the stop distance;
//   page:   both charts draw, no script errors, nothing wider than a 360px phone (long text is cut off with …), no scrolling.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.resolve(HERE, "../../radar-v47/model.html");
let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? "✅" : "❌"} ${msg}`); if (!cond) fails++; };

const G = 60000, NOW = Date.now(), NB = Math.floor(NOW / G) * G;
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
// 290 closed 1-minute candles: a quiet walk, then 40 minutes ago a swing high, a red candle and a big green breakout candle
function candles({ breakAfter = false } = {}) {
  const r = rng(11), out = [], n = 290; let p = 45000;
  for (let i = 0; i < n; i++) {
    const t = NB - (n - i) * G, k = n - i; let o = p, c, h, l;
    if (k === 46) { c = o + 4; h = o + 40; l = o - 3; }               // the swing high (2 lower highs on each side)
    else if (k === 45 || k === 44) { c = o - 3; h = o + 4; l = o - 6; }
    else if (k === 43) { c = o - 8; h = o + 2; l = o - 14; }          // the red candle -> DEMAND box
    else if (k === 42) { c = o + 95; h = c + 6; l = o - 3; }          // big green candle, closes over the swing high
    else if (breakAfter && k === 5) { c = o - 150; h = o + 2; l = c - 4; } // a later close under the box removes it
    else { c = o + (r() - 0.45) * 12; h = Math.max(o, c) + r() * 6; l = Math.min(o, c) - r() * 6; }
    out.push({ t, o, h, l, c, v: 10 + r() * 20 }); p = c;
  }
  return out;
}
const toCb = (bs) => JSON.stringify(bs.slice().reverse().map((b) => [b.t / 1000, b.l, b.h, b.o, b.c, b.v]));

const model = { at: NOW - 3 * G, ok: true, side: "UP", pUp: 61.4, lines: ["P(Up) 61.4%"], why: "schedule", postedAt: NOW - 3 * G,
  recent: [{ at: NOW - 3 * G, side: "UP", pUp: 61.4 }] };
const scan = { at: NOW - 20000, ok: true, side: "DOWN", pUp: 44.1, price: 45100, lines: ["Validation Accuracy: 55.10%", "scanning every 10 s for 60%+"],
  signal: "DOWN", signalAt: NOW - 5 * G, signalPrice: 45352.5, signalConf: 62.4, postedAt: NOW - 20000,
  recent: [{ at: NOW - 5 * G, side: "DOWN", pUp: 37.6 }] };
const pre = { at: NOW - 3000, ok: true, side: null, pUp: null, price: null, lines: ["running"], signal: "UP", signalKind: "call", signalAt: NOW - 20000, postedAt: NOW - 3000,
  recent: [{ at: NOW - 20000, side: "UP", pUp: 57 }], pre: { state: "open", setup: "A", name: "LEAD-LAG JUMP", side: "YES", entry: 57, target: 72, at: NOW - 20000,
  ticker: "KXBTC15M-26DEC171730-30", mins: 8.2, futLead: 40, vol6s: 400 } };

let chromium;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch (e) { console.log("⚠️  Playwright not found: page checks skipped (set NODE_PATH=\"$(npm root -g)\")"); }
if (chromium) {
  let both = 0, latestPlain = 0; const after3s = [];
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    const J = (o) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (u.pathname === "/model") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end(fs.readFileSync(FILE)); }
    if (u.pathname === "/model/latest") {
      if (u.searchParams.get("name") === "both") { both++; const wait = +u.searchParams.get("wait") || 0;
        const out = () => J({ latest: model, scan, pre, ask: null, now: Date.now(), store: "d1" });
        if (u.searchParams.has("after3") && wait) after3s.push(+u.searchParams.get("after3"));
        return wait && +u.searchParams.get("after") >= model.postedAt && +u.searchParams.get("after2") >= scan.postedAt && +u.searchParams.get("after3") >= pre.postedAt ? setTimeout(out, 1500) : out(); }
      latestPlain++; return J({ latest: model, ask: null, now: Date.now(), store: "d1" });
    }
    if (u.pathname === "/k") return J({ floor_strike: 45330, close_time: new Date(Math.floor(Date.now() / 900000) * 900000 + 900000).toISOString() });
    if (u.pathname === "/pm/beat") return J({});
    res.writeHead(404); res.end("{}");
  });
  await new Promise((r) => srv.listen(0, r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
  async function open(bs, w = 360, h = 400) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    const page = await ctx.newPage(), errs = [];
    page.on("pageerror", (e) => errs.push(String(e)));
    await page.route(/api\.exchange\.coinbase\.com\/products\/BTC-USD\/candles/, (rt) => rt.fulfill({ status: 200, contentType: "application/json", body: toCb(bs) }));
    await page.route(/api\.exchange\.coinbase\.com\/products\/BTC-USD\/trades/, (rt) => rt.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
    await page.routeWebSocket(/.*/, () => {}); // no live exchange feeds in the test
    await page.goto(base + "/model");
    await page.waitForFunction(() => bars.length > 200 && D2 && D3 && D, null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(600);
    return { page, errs, ctx };
  }
  try {
    const bs = candles();
    const { page, errs, ctx } = await open(bs);
    const t = await page.evaluate(() => ({ side: $("side").textContent, tag: $("box").querySelector(".tag").textContent, cls: $("box").className,
      side2: $("side2").textContent, prob2: $("prob2").textContent, cls2: $("box2").className, m2: $("meta2b").textContent, m2a: $("meta2a").textContent }));
    ok(t.tag === "MODEL" && t.side === "BET UP" && /\bup\b/.test(t.cls), `the MODEL box shows the model's bet (${t.side})`);
    ok(t.side2 === "CALL DOWN" && /62\.4%/.test(t.prob2) && /45,353/.test(t.m2a) && /\bdn\b/.test(t.cls2), `the SCAN box shows its call (${t.side2} ${t.prob2} ${t.m2a})`);
    ok(/UP 44\.1% · DOWN 55\.9%/.test(t.m2), `…and what it sees right now (${t.m2})`);
    const t3 = await page.evaluate(() => ({ s: $("side3").textContent, p: $("prob3").textContent, c: $("box3").className, a: $("meta3a").textContent, b: $("meta3b").textContent, tag: $("box3").querySelector(".tag").textContent }));
    ok(t3.tag === "SCALP" && t3.s === "BUY YES" && t3.p === "57¢" && /\bup\b/.test(t3.c) && /target 72¢/.test(t3.a) && /8\.2m left/.test(t3.a), `the SCALP box shows its open scalp (${t3.s} ${t3.p} ${t3.a})`);
    ok(/FutLead \+40/.test(t3.b) && /Vol6s \+\$400k/.test(t3.b) && /held \d+s/.test(t3.b), `…with its FutLead and Vol6s (${t3.b})`);
    ok(after3s.length > 0 && after3s.every((v) => v === 0 || v === pre.postedAt), `the page waits on the SCALP box too (after3=${after3s.slice(-1)})`);
    ok(both >= 1 && latestPlain === 0, `one request gets both bots (${both} both-requests, ${latestPlain} single)`);
    const z = await page.evaluate(() => { zonesCalc(); return ZN.zones.map((z) => ({ ...z })); });
    const red = bs[bs.length - 43], dem = z.find((x) => x.dir === 1 && x.t === red.t);
    ok(!!dem && Math.abs(dem.top - Math.max(red.o, red.c)) < 1e-6 && Math.abs(dem.bot - red.l) < 1e-6 && dem.end == null, "the red candle before the breakout is a DEMAND box (open)");
    const bx = await page.evaluate(() => callBoxes().map((b) => ({ ...b, a: ZN.A[ZN.c.findLastIndex((c) => c.t < b.t)] })));
    ok(bx.length === 2 && bx.some((b) => b.who === "MODEL" && b.d === 1) && bx.some((b) => b.who === "SCAN" && b.d === -1), `the model's bet and the scan call get a TP/SL box (the scalp has its own ¢ target) (${bx.map((b) => b.who + (b.d > 0 ? "↑" : "↓")).join(", ")})`);
    for (const b of bx) {
      const risk = (b.entry - b.sl) * b.d;
      ok(risk > 0 && risk >= 0.3 * b.a - 1e-6 && risk <= 3 * b.a + 1e-6 && Math.abs((b.tp - b.entry) * b.d - 1.5 * risk) < 1e-6,
        `${b.who}: stop on the right side ${(risk / b.a).toFixed(2)} ATR away, target 1.5× (entry ${b.entry.toFixed(0)}, TP ${b.tp.toFixed(0)}, SL ${b.sl.toFixed(0)})`);
    }
    ok(bx.find((b) => b.who === "SCAN").entry === 45352.5, "the scan bot's box starts at its call price");
    // MICRO: his AggrTimeSync clock + AggrSignalEngine calls
    const mi = await page.evaluate(() => {
      const d = Date.now();
      for (const o of [-180, -220, -200, 5000, -190]) syncClock(d + o); // one wild sample: the median ignores it
      const off = TSYNC.off;
      Object.assign(ENG, { ticks: [], vol: [], win: null, strike: null, last: 0, markers: [], log: [], hist: [] });
      const W0 = Math.floor(d / 900000) * 900000 - 900000, calls = [];
      Object.assign(KASK, { ya: 68, na: 46, at: Date.now(), end: W0 + 900000, ticker: "KXBTC15M-TEST" }); // Kalshi's live asks for that window
      const feed = (ms, p, sz, side, spot) => { const m = engTick(ms, p, sz, side, spot); if (m) calls.push({ s: (ms - W0) / 1000, dir: m.direction, act: m.action, vel: ENG.vel, buy: ENG.buyPct, dist: m.dist }); };
      // a quiet minute: alternating small trades (strike locks to the first TWAP of the window)
      for (let s = 0; s < 120; s++) feed(W0 + s * 1000, 45000, 0.1, s % 2 ? "buy" : "sell", true);
      const strike = ENG.strike, twapQuiet = ENG.twap;
      // buyers step in: a run of bigger taker buys -> LONG (BUY YES)
      for (let s = 120; s < 135; s++) feed(W0 + s * 1000, 45000 + (s - 120) * 0.5, 0.35, "buy", true);
      const afterLong = calls.length;
      // quiet again past the 25 s cooldown, then sellers -> SHORT (BUY NO)
      for (let s = 135; s < 300; s++) feed(W0 + s * 1000, 45005, 0.1, s % 2 ? "buy" : "sell", true);
      for (let s = 300; s < 315; s++) feed(W0 + s * 1000, 45005 - (s - 300) * 0.5, 0.35, "sell", true);
      const afterShort = calls.length;
      // the Kalshi filter: YES at 75¢ (over 70¢) -> the same buy burst makes no LONG; price unknown -> no call either
      KASK.ya = 75; const before = calls.length;
      for (let s = 400; s < 520; s++) feed(W0 + s * 1000, 45005, 0.1, s % 2 ? "buy" : "sell", true);
      for (let s = 520; s < 535; s++) feed(W0 + s * 1000, 45005, 0.35, "buy", true);
      const blocked = calls.length === before, skipped = ENG.skipped && { ...ENG.skipped };
      KASK.ya = 68; KASK.at = Date.now() - 60000; // stale price
      for (let s = 560; s < 680; s++) feed(W0 + s * 1000, 45005, 0.1, s % 2 ? "buy" : "sell", true);
      for (let s = 680; s < 695; s++) feed(W0 + s * 1000, 45005, 0.35, "buy", true);
      const staleBlocked = calls.length === before; KASK.at = Date.now();
      // the final 90 s: no calls even on a burst
      for (let s = 815; s < 840; s++) feed(W0 + s * 1000, 45000, 0.1, s % 2 ? "buy" : "sell", true);
      for (let s = 840; s < 855; s++) feed(W0 + s * 1000, 45000, 0.35, "buy", true);
      engTick(W0 + 300000, 45100, 0.5, "buy", false); // a Kraken futures tick (perp): flow, not the TWAP
      microLoop(); fdraw();
      return { off, strike, twapQuiet, calls, afterLong, afterShort, blocked, skipped, staleBlocked, firstAsk: ENG.log[ENG.log.length - 1] && ENG.log[ENG.log.length - 1].ask, strip: $("micro").innerText, log: $("mLog").innerText, k: k15win(Date.UTC(2026, 11, 18, 17, 14, 30)), lead: $("mLead").textContent, panelHidden: $("mPanel").hidden };
    });
    ok(Math.abs(mi.off + 190) <= 5, `the clock follows the exchanges' timestamps (median offset ${mi.off} ms, the wild sample ignored)`);
    ok(mi.strike === 45000 && mi.twapQuiet === 45000, `the strike locks to the 60s TWAP at the window's first trade ($${mi.strike})`);
    ok(mi.afterLong >= 1 && mi.calls[0].dir === "LONG" && mi.calls[0].act === "BUY YES" && mi.calls[0].buy >= 66 && mi.calls[0].vel >= 1.6 && mi.calls[0].vel <= 4.5, `buyers stepping in -> LONG · BUY YES (${JSON.stringify(mi.calls[0])})`);
    ok(mi.calls.slice(0, mi.afterLong).every((c, i, a) => i === 0 || c.s - a[i - 1].s >= 25), "calls are at least 25 s apart");
    ok(mi.afterShort > mi.afterLong && mi.calls[mi.afterShort - 1].dir === "SHORT" && mi.calls[mi.afterShort - 1].act === "BUY NO", `sellers -> SHORT · BUY NO (${JSON.stringify(mi.calls[mi.afterShort - 1])})`);
    ok(mi.firstAsk === 68, `a call at 68¢ goes through (up to 70¢) and carries Kalshi's ask (${mi.firstAsk}¢)`);
    ok(mi.blocked && mi.skipped && mi.skipped.dir === "LONG" && mi.skipped.ask === 75, `Kalshi filter: no LONG when YES costs 75¢ (over 70¢) (${JSON.stringify(mi.skipped)})`);
    ok(mi.staleBlocked, "no call when Kalshi's price is stale or unknown");
    ok(mi.calls.length === mi.afterShort && mi.calls.every((c) => c.s < 810), "no calls in the final 90 seconds");
    ok(/\[(LONG|SHORT)\] BUY (YES|NO) @ \$[\d,.]+ \| TWAP Diff: [+-]?[\d.]+.* (YES|NO) ask \d+¢/.test(mi.log) && /(LONG|SHORT) · BUY (YES|NO)/.test(mi.strip), `his print line in the log, the call on the strip (${mi.strip.replace(/\s+/g, " ").slice(0, 90)})`);
    const fl = await page.evaluate(() => { // the owner (Dec 18): the original rules (25 s cooldown, time-left reach rule), but calls up to $200 from the strike
      const d = Date.now(), W0 = Math.floor(d / 900000) * 900000 - 900000, calls = [];
      Object.assign(ENG, { ticks: [], vol: [], win: null, strike: null, last: 0, markers: [], log: [], hist: [] });
      Object.assign(KASK, { ya: 45, na: 40, at: Date.now(), end: W0 + 900000, ticker: "KXBTC15M-TEST" });
      const feed = (s, p, sz, side) => { const m = engTick(W0 + s * 1000, p, sz, side, true); if (m) calls.push({ s, dir: m.direction, dist: m.dist }); };
      for (let s = 0; s < 120; s++) feed(s, 45000, 0.1, s % 2 ? "buy" : "sell");          // strike locks at $45,000
      for (let s = 120; s < 240; s++) feed(s, 45180, 0.1, s % 2 ? "buy" : "sell");        // BTC sits $180 over it
      for (let s = 240; s < 244; s++) feed(s, 45180, 0.35, "sell");                        // sellers step in
      const short = calls.find((c) => c.dir === "SHORT"), nShort = calls.filter((c) => c.dir === "SHORT").length;
      for (let s = 244; s < 248; s++) feed(s, 45180, 0.35, "sell");                        // still selling: no repeat SHORT inside 25 s
      const repeat = calls.filter((c) => c.dir === "SHORT").length > nShort;
      for (let s = 248; s < 262; s++) feed(s, 45180, 0.5, "buy");                          // buyers take over: no LONG until 25 s after the SHORT
      const flip = calls.find((c) => c.dir === "LONG");
      for (let s = 300; s < 420; s++) feed(s, 45250, 0.1, s % 2 ? "buy" : "sell");        // $250 over the strike
      const before = calls.length;
      for (let s = 420; s < 435; s++) feed(s, 45250, 0.35, "sell");
      return { short, repeat, flip, far: calls.length === before, calls };
    });
    ok(fl.short && fl.short.dist > 170, `a SHORT comes with BTC $180 over the strike (up to $200 now; his code had $15) (${JSON.stringify(fl.short)})`);
    ok(!fl.repeat, "the same side doesn't repeat within 25 s");
    ok(!fl.flip || fl.flip.s - fl.short.s >= 25, `the original 25 s cooldown is back: no LONG right after the SHORT (${fl.flip ? fl.flip.s - fl.short.s + "s later" : "none"})`);
    ok(fl.far, "nothing when BTC is more than $200 from the strike");
    ok(mi.k.remaining === 30 && mi.k.inTwap && mi.k.start === Date.UTC(2026, 11, 18, 17, 0) / 1000, "the round and its final-60-second window come from his window math");
    const fb = await page.evaluate(() => { // his get_candle_bucket: a trade goes into the candle of its own exchange time
      FREADY = true; const t = nowMs(), b0 = Math.floor(t / 1000) * 1000;
      flow("Coinbase", 45000, 1000, true, t); const cur = fcur.t;
      flow("Binance", 45001, 5000, true, b0 + 1000); // next second: rolls to a new candle
      flow("Kraken futures", 45002, 700, false, b0 + 10); // late trade from the previous second: its volume goes to that candle
      const prev = fbars.find((x) => x.t === b0);
      return { cur, b0, nowT: fcur.t, prevB: prev && prev.b, prevX: prev && prev.x };
    });
    ok(fb.cur === fb.b0 && fb.nowT === fb.b0 + 1000 && fb.prevX === 700 && fb.prevB >= 1000, `trades go into the candle of their exchange time (late one back into its own second: sells $${fb.prevX})`);
    const mp = await page.evaluate(() => { $("micro").click(); return [$("mPanel").hidden, $("mStrike").textContent, $("mG1").textContent, $("mG2").textContent, $("mG6").textContent]; });
    ok(mi.panelHidden && mp[0] === false && /\$/.test(mp[1]) && /%$/.test(mp[2]) && /x$/.test(mp[3]), `tapping MICRO opens the 6 gates (strike ${mp[1]}, flow ${mp[2]}, velocity ${mp[3]}, time ${mp[4]})`);
    await page.evaluate(() => { $("micro").click(); });
    const lay = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, ih: innerHeight,
      fcv: $("fcv").width > 0, wide: [...document.querySelectorAll("#app > *, #top > *, #top2 > *, #top3 > *, .hud, #foot > *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && getComputedStyle(e).display !== "none").map((e) => e.id || e.className).slice(0, 5) }));
    ok(lay.sw <= 360 && lay.wide.length === 0, `nothing wider than a 360px phone (long text is cut off with …) ${lay.wide.join(",")}`);
    ok(lay.sh <= lay.ih, `no scrolling (${lay.sh} ≤ ${lay.ih})`);
    await page.screenshot({ path: "/tmp/model-5s.png" });
    await page.click("#t1"); await page.waitForTimeout(500); await page.screenshot({ path: "/tmp/model-1m.png" });
    ok(errs.length === 0, `no script errors ${errs.join(" | ")}`);
    await ctx.close();
    // the call's 15 minutes are up -> gray
    scan.signalAt = NOW - 16 * G; scan.recent = [{ at: NOW - 16 * G, side: "DOWN", pUp: 37.6 }];
    const o2 = await open(bs);
    const c2 = await o2.page.evaluate(() => ({ cls: $("box2").className, m: $("meta2a").textContent }));
    ok(/skip/.test(c2.cls) && /15 min up/.test(c2.m), `the scan bot's box turns gray after its 15 minutes (${c2.m})`);
    await o2.ctx.close();
    // a bounce call shows as BOUNCE
    scan.signalAt = NOW - 2 * G; scan.signal = "UP"; scan.signalKind = "bounce"; scan.signalConf = 31.5; scan.recent = [{ at: scan.signalAt, side: "UP", pUp: 31.5 }];
    const o6 = await open(bs);
    const w6 = await o6.page.evaluate(() => [$("side2").textContent, $("box2").className]);
    ok(w6[0] === "BOUNCE UP" && /\bup\b/.test(w6[1]), `a bounce call shows as BOUNCE (${w6.join(" | ")})`);
    const w7 = await o6.page.evaluate(() => { D3 = { ...D3, pre: { ...D3.pre, state: "tp", exit: 72, pnl: 15, held: 31, exitAt: Date.now() - 1000 } }; render3();
      return [$("side3").textContent, $("prob3").textContent, $("box3").className, $("meta3a").textContent]; });
    ok(w7[0] === "TP YES" && w7[1] === "+15¢" && /\bup\b/.test(w7[2]) && /57¢ → 72¢ in 31s/.test(w7[3]), `a finished scalp shows how it ended (${w7.join(" | ")})`);
    const w8 = await o6.page.evaluate(() => { D3 = { ...D3, pre: { ...D3.pre, state: "stop", side: "NO", exit: 50, entry: 55, pnl: -5, held: 12 } }; render3(); return [$("side3").textContent, $("prob3").textContent, $("box3").className]; });
    ok(w8[0] === "STOP NO" && w8[1] === "−5¢" && /\bdn\b/.test(w8[2]), `a stopped scalp shows red with the ¢ lost (${w8.join(" | ")})`);
    await o6.ctx.close();
    // a close under the demand box removes it
    const o3 = await open(candles({ breakAfter: true }));
    const z3 = await o3.page.evaluate(() => { zonesCalc(); return ZN.zones.map((z) => ({ ...z })); });
    ok(z3.some((x) => x.dir === 1 && x.t === red.t && x.end != null), "a close under the DEMAND box removes it");
    await o3.page.setViewportSize({ width: 820, height: 420 }); await o3.page.waitForTimeout(300);
    await o3.ctx.close();
  } finally { await browser.close(); srv.close(); }
}
console.log(fails ? `\n${fails} check(s) failed` : "\nall checks passed");
process.exit(fails ? 1 : 0);
