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

let chromium;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch (e) { console.log("⚠️  Playwright not found: page checks skipped (set NODE_PATH=\"$(npm root -g)\")"); }
if (chromium) {
  let both = 0, latestPlain = 0;
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    const J = (o) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (u.pathname === "/model") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end(fs.readFileSync(FILE)); }
    if (u.pathname === "/model/latest") {
      if (u.searchParams.get("name") === "both") { both++; const wait = +u.searchParams.get("wait") || 0;
        const out = () => J({ latest: model, scan, ask: null, now: Date.now(), store: "d1" });
        return wait && +u.searchParams.get("after") >= model.postedAt && +u.searchParams.get("after2") >= scan.postedAt ? setTimeout(out, 1500) : out(); }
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
    await page.waitForFunction(() => bars.length > 200 && D2 && D, null, { timeout: 15000 }).catch(() => {});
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
    ok(/UP 44\.1% · DOWN 55\.9% · (calls from \d+:\d\d|call window open)/.test(t.m2), `…and what it sees right now (${t.m2})`);
    ok(both >= 1 && latestPlain === 0, `one request gets both bots (${both} both-requests, ${latestPlain} single)`);
    const z = await page.evaluate(() => { zonesCalc(); return ZN.zones.map((z) => ({ ...z })); });
    const red = bs[bs.length - 43], dem = z.find((x) => x.dir === 1 && x.t === red.t);
    ok(!!dem && Math.abs(dem.top - Math.max(red.o, red.c)) < 1e-6 && Math.abs(dem.bot - red.l) < 1e-6 && dem.end == null, "the red candle before the breakout is a DEMAND box (open)");
    const bx = await page.evaluate(() => callBoxes().map((b) => ({ ...b, a: ZN.A[ZN.c.findLastIndex((c) => c.t < b.t)] })));
    ok(bx.length === 2 && bx.some((b) => b.who === "MODEL" && b.d === 1) && bx.some((b) => b.who === "SCAN" && b.d === -1), `both calls get a TP/SL box (${bx.map((b) => b.who + (b.d > 0 ? "↑" : "↓")).join(", ")})`);
    for (const b of bx) {
      const risk = (b.entry - b.sl) * b.d;
      ok(risk > 0 && risk >= 0.3 * b.a - 1e-6 && risk <= 3 * b.a + 1e-6 && Math.abs((b.tp - b.entry) * b.d - 1.5 * risk) < 1e-6,
        `${b.who}: stop on the right side ${(risk / b.a).toFixed(2)} ATR away, target 1.5× (entry ${b.entry.toFixed(0)}, TP ${b.tp.toFixed(0)}, SL ${b.sl.toFixed(0)})`);
    }
    ok(bx.find((b) => b.who === "SCAN").entry === 45352.5, "the scan bot's box starts at its call price");
    const lay = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, ih: innerHeight,
      fcv: $("fcv").width > 0, wide: [...document.querySelectorAll("#app > *, #top > *, #top2 > *, .hud, #foot > *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && getComputedStyle(e).display !== "none").map((e) => e.id || e.className).slice(0, 5) }));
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
    // after a call the bot waits for the next round (one call per round): the box says so
    scan.signalAt = Math.floor(NOW / 900000) * 900000 + 2000; scan.recent = [{ at: scan.signalAt, side: "DOWN", pUp: 37.6 }];
    scan.lines = ["Validation Accuracy: 55.10%", "called · waiting for the next round"];
    const o4 = await open(bs);
    const w4 = await o4.page.evaluate(() => $("meta2b").textContent);
    ok(/⏸ called · scans again at \d+:\d\d/.test(w4), `after a call it says it's waiting for the next round (${w4})`);
    // an early 60%+ (before the last 5 minutes) shows as a reading, not a call
    scan.signalAt = NOW - 40 * G; scan.recent = []; scan.signal = null; scan.at = NOW - 5000; scan.pUp = 38.2;
    scan.lines = ["Validation Accuracy: 55.10%", "early DOWN 61.8% · not a call (before the last 5 min)"];
    const o5 = await open(bs);
    const w5 = await o5.page.evaluate(() => [$("side2").textContent, $("meta2b").textContent]);
    ok(w5[0] === "SCANNING" && /early DOWN 61\.8% \(not a call\)/.test(w5[1]) && /calls from|call window open/.test(w5[1]), `an early 60%+ isn't a call (${w5.join(" | ")})`);
    await o5.ctx.close();
    await o4.ctx.close();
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
