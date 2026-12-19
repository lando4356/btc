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

const apex = { at: NOW - 2000, ok: true, lines: ["LIVE (0.5s POLL)"], postedAt: NOW - 2000, apex: { status: "LIVE (0.5s POLL)", ticker: "KXBTC15M-T1", strike: 45330, closeTs: NOW + 400000,
  signal: "SCANNING — NO 3/4 CONSENSUS +EV (Y:1/4 | N:2/4)", cd: null, pApex: 0.352, pPhys: 0.351, pSgd: 0.883, pArf: 0.126, pAmf: 0.19, weights: [0.48, 0.14, 0.2, 0.18],
  votesYes: 1, votesNo: 2, evYes: -0.048, evNo: -0.002, yesAsk: 0.38, noAsk: 0.63, yesBid: 0.37, noBid: 0.62, idx: 45300, kPrice: 45301, kVel: -0.25, twap: 45310, lead: 1.36,
  obi: -0.16, spoof: 0.25, sigma: 3.02, vr: 0.68, hold: 75, samples: 57, brier: { phys: 0.359, sgd: 0.458, arf: 0.324, amf: 0.355 },
  events: [{ at: NOW - 60000, text: "APEX LEARNED KXBTC15M-T0 -> YES (57 pts)" }], at: NOW - 2000 } };

let chromium;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch (e) { console.log("⚠️  Playwright not found: page checks skipped (set NODE_PATH=\"$(npm root -g)\")"); }
if (chromium) {
  let both = 0, latestPlain = 0; const after3s = [], after4s = [];
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    const J = (o) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (u.pathname === "/model") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end(fs.readFileSync(FILE)); }
    if (u.pathname === "/model/latest") {
      if (u.searchParams.get("name") === "both") { both++; const wait = +u.searchParams.get("wait") || 0;
        const out = () => J({ latest: model, scan, pre, apex: u.searchParams.has("after4") ? apex : null, ask: null, now: Date.now(), store: "d1" });
        if (u.searchParams.has("after3") && wait) after3s.push(+u.searchParams.get("after3"));
        if (u.searchParams.has("after4") && wait) after4s.push(+u.searchParams.get("after4"));
        return wait && +u.searchParams.get("after") >= model.postedAt && +u.searchParams.get("after2") >= scan.postedAt && +u.searchParams.get("after3") >= pre.postedAt ? setTimeout(out, 1500) : out(); }
      latestPlain++; return J({ latest: model, ask: null, now: Date.now(), store: "d1" });
    }
    if (u.pathname === "/k") return J({ floor_strike: 45330, close_time: new Date(Math.floor(Date.now() / 900000) * 900000 + 900000).toISOString() });
    if (u.pathname === "/pm/beat") return J({});
    if (u.pathname === "/pm5") { const st = Math.floor(Date.now() / 300000) * 300; return J({ slug: "btc-updown-5m-" + st, start: st, end: st + 300, title: "test", upAsk: 45, upBid: 44, downAsk: 56, downBid: 55, beat: 45320, at: Date.now() }); }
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
    // MICRO: his AggrTimeSync clock + AggrSignalEngine calls — since Dec 19 on Polymarket's 5-minute round (owner: "I need everything on Polymarket 5 min")
    const mi = await page.evaluate(() => {
      const d = Date.now();
      for (const o of [-180, -220, -200, 5000, -190]) syncClock(d + o); // one wild sample: the median ignores it
      const off = TSYNC.off;
      Object.assign(ENG, { ticks: [], vol: [], win: null, strike: null, last: 0, markers: [], log: [], hist: [] });
      const R0 = Math.floor(d / 300000) * 300000 - 900000, calls = []; // three past 5-minute rounds: R0, R0+5m, R0+10m
      const pm = (k, o) => Object.assign(PM, { start: (R0 + k * 300000) / 1000, end: (R0 + k * 300000) / 1000 + 300, beat: null, upAsk: 68, downAsk: 46, at: Date.now(), slug: "t" + k }, o || {}); // Polymarket's live prices for that round
      const feed = (ms, p, sz, side, spot) => { const m = engTick(ms, p, sz, side, spot); if (m) calls.push({ s: (ms - R0) / 1000, dir: m.direction, act: m.action, vel: ENG.vel, buy: ENG.buyPct, dist: m.dist }); };
      pm(0);
      // a quiet two minutes: alternating small trades (strike locks to the first TWAP of the round until Polymarket's loads)
      for (let s = 0; s < 120; s++) feed(R0 + s * 1000, 45000, 0.1, s % 2 ? "buy" : "sell", true);
      const strike = ENG.strike, twapQuiet = ENG.twap;
      // buyers step in: a run of bigger taker buys -> LONG (BUY UP)
      for (let s = 120; s < 135; s++) feed(R0 + s * 1000, 45000 + (s - 120) * 0.5, 0.35, "buy", true);
      const afterLong = calls.length;
      // quiet again past the 25 s cooldown, then sellers -> SHORT (BUY DOWN)
      for (let s = 135; s < 175; s++) feed(R0 + s * 1000, 45005, 0.1, s % 2 ? "buy" : "sell", true);
      for (let s = 175; s < 190; s++) feed(R0 + s * 1000, 45005 - (s - 175) * 0.5, 0.35, "sell", true);
      const afterShort = calls.length;
      // the price filter: Up at 75¢ (over 70¢) -> the same buy burst makes no LONG; price unknown -> no call either
      pm(1, { upAsk: 75 }); const before = calls.length;
      for (let s = 300; s < 420; s++) feed(R0 + s * 1000, 45005, 0.1, s % 2 ? "buy" : "sell", true);
      for (let s = 420; s < 435; s++) feed(R0 + s * 1000, 45005, 0.35, "buy", true);
      const blocked = calls.length === before, skipped = ENG.skipped && { ...ENG.skipped };
      pm(2, { at: Date.now() - 60000 }); // stale price
      for (let s = 600; s < 720; s++) feed(R0 + s * 1000, 45005, 0.1, s % 2 ? "buy" : "sell", true);
      for (let s = 720; s < 735; s++) feed(R0 + s * 1000, 45005, 0.35, "buy", true);
      for (let s = 735; s < 760; s++) feed(R0 + s * 1000, 45005, 0.1, s % 2 ? "buy" : "sell", true); // the burst leaves the 15-s flow window
      const staleBlocked = calls.length === before; PM.at = Date.now();
      // the final 90 s: no calls even on a burst
      for (let s = 760; s < 815; s++) feed(R0 + s * 1000, 45005, 0.1, s % 2 ? "buy" : "sell", true);
      for (let s = 815; s < 830; s++) feed(R0 + s * 1000, 45005, 0.35, "buy", true);
      engTick(R0 + 830000, 45100, 0.5, "buy", false); // a Kraken futures tick (perp): flow, not the TWAP
      microLoop(); fdraw();
      return { off, strike, twapQuiet, calls, afterLong, afterShort, blocked, skipped, staleBlocked, firstAsk: ENG.log[ENG.log.length - 1] && ENG.log[ENG.log.length - 1].ask, strip: $("micro").innerText, log: $("mLog").innerText, k: k5win(Date.UTC(2026, 11, 18, 17, 4, 30)), lead: $("mLead").textContent, panelHidden: $("mPanel").hidden };
    });
    ok(Math.abs(mi.off + 190) <= 5, `the clock follows the exchanges' timestamps (median offset ${mi.off} ms, the wild sample ignored)`);
    ok(mi.strike === 45000 && mi.twapQuiet === 45000, `the strike locks to the 60s TWAP at the round's first trade until Polymarket's loads ($${mi.strike})`);
    ok(mi.afterLong >= 1 && mi.calls[0].dir === "LONG" && mi.calls[0].act === "BUY UP" && mi.calls[0].buy >= 66 && mi.calls[0].vel >= 1.6 && mi.calls[0].vel <= 4.5, `buyers stepping in -> LONG · BUY UP (${JSON.stringify(mi.calls[0])})`);
    ok(mi.calls.slice(0, mi.afterLong).every((c, i, a) => i === 0 || c.s - a[i - 1].s >= 25), "calls are at least 25 s apart");
    ok(mi.afterShort > mi.afterLong && mi.calls[mi.afterShort - 1].dir === "SHORT" && mi.calls[mi.afterShort - 1].act === "BUY DOWN", `sellers -> SHORT · BUY DOWN (${JSON.stringify(mi.calls[mi.afterShort - 1])})`);
    ok(mi.firstAsk === 68, `a call at 68¢ goes through (up to 70¢) and carries Polymarket's Up price (${mi.firstAsk}¢)`);
    ok(mi.blocked && mi.skipped && mi.skipped.dir === "LONG" && mi.skipped.ask === 75, `price filter: no LONG when Up costs 75¢ (over 70¢) (${JSON.stringify(mi.skipped)})`);
    ok(mi.staleBlocked, "no call when Polymarket's price is stale or unknown");
    ok(mi.calls.length === mi.afterShort && mi.calls.every((c) => (c.s % 300) < 210), "no calls in the final 90 seconds of a 5-minute round");
    ok(/\[(LONG|SHORT)\] BUY (UP|DOWN) @ \$[\d,.]+ \| TWAP Diff: [+-]?[\d.]+.* (Up|Down) ask \d+¢/.test(mi.log) && /(LONG|SHORT) · BUY (UP|DOWN)/.test(mi.strip), `his print line in the log, the call on the strip (${mi.strip.replace(/\s+/g, " ").slice(0, 90)})`);
    const ksk = await page.evaluate(() => { // the strike is Polymarket's 5-minute price to beat, kept all round, new one each round
      const d = Date.now(), R0 = Math.floor(d / 300000) * 300000 - 1200000, calls = [];
      Object.assign(ENG, { ticks: [], vol: [], win: null, strike: null, last: 0, markers: [], log: [], hist: [] });
      Object.assign(PM, { start: R0 / 1000, end: R0 / 1000 + 300, beat: 45611.48, upAsk: 4, downAsk: 97, at: Date.now(), slug: "a" });
      const feed = (s, p, sz, side) => { const m = engTick(R0 + s * 1000, p, sz, side, true); if (m) calls.push(m); };
      for (let s = 0; s < 100; s++) feed(s, 45611, 0.1, s % 2 ? "buy" : "sell");
      const atStart = ENG.strike;
      ENG.win = null;                                                                    // the page restarts mid-round (reload)
      for (let s = 100; s < 180; s++) feed(s, 45495, 0.1, s % 2 ? "buy" : "sell");      // BTC is $116 lower now
      for (let s = 180; s < 195; s++) feed(s, 45495, 0.35, "buy");                       // buyers step in
      const afterReload = ENG.strike, dist = ENG.dist, longs = calls.filter((m) => m.direction === "LONG").length;
      Object.assign(PM, { start: R0 / 1000 + 300, end: R0 / 1000 + 600, beat: 45480.1 }); // next round's price to beat
      feed(305, 45490, 0.1, "buy");
      const nextRound = ENG.strike;
      Object.assign(PM, { beat: null, start: 0 });
      ENG.win = null; feed(905, 45700, 0.1, "buy");                                      // Polymarket's not loaded: falls back to its own lock
      return { atStart, afterReload, dist, longs, nextRound, fallback: ENG.strike, badge: (microLoop(), $("mStrike").textContent), lockOff: $("mLock").disabled };
    });
    ok(ksk.atStart === 45611.48 && ksk.afterReload === 45611.48, `the strike is Polymarket's 5-minute price to beat and stays on it after a mid-round restart ($${ksk.afterReload})`);
    ok(ksk.dist < -100 && ksk.longs === 0, `so a restart can't make it think BTC is at the strike: gap ${ksk.dist.toFixed(0)}, no LONG`);
    ok(ksk.nextRound === 45480.1, `a new 5-minute round starts over on its own price to beat ($${ksk.nextRound})`);
    ok(ksk.fallback === 45700, "until Polymarket's price to beat loads it uses its own lock (as before)");
    ok(mi.k.remaining === 30 && mi.k.inTwap && mi.k.start === Date.UTC(2026, 11, 18, 17, 0) / 1000, "the 5-minute round and its final-60-second window");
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
    // APEX (box 4): his Apex Engine's numbers + buy countdown from GitHub; his y / n / c as buttons; his sell check on the phone
    const a0 = await page.evaluate(() => ({ tag: $("box4").querySelector(".tag").textContent, s: $("side4").textContent, p: $("prob4").textContent, a: $("meta4a").textContent, c: $("box4").className }));
    ok(a0.tag === "APEX" && a0.s === "SCANNING" && a0.p === "YES 35.2%" && /NO 3\/4 CONSENSUS/.test(a0.a) && /skip/.test(a0.c), `the APEX box shows his engine scanning (${a0.s} ${a0.p} · ${a0.a})`);
    ok(after4s.length > 0 && after4s.every((v) => v === 0 || v === apex.postedAt), `the page waits on the APEX box too (after4=${after4s.slice(-1)})`);
    // the owner (Dec 18): the APEX consensus strip right above the chart: % for each side + x/4 votes, flashing at 4/4
    const cs = await page.evaluate(() => {
      const g = (id) => ({ t: $(id).textContent, on: $(id).querySelectorAll("i.on").length, full: $(id).classList.contains("full") });
      const r = { y: g("cUp"), n: g("cDn"), above: $("cons").nextElementSibling === $("main") };
      const A = D4.apex, keep = { ...A }; A.at = Date.now(); A.pApex = 0.18; A.votesYes = 0; A.votesNo = 4; render4(); r.y4 = g("cUp"); r.n4 = g("cDn");
      A.at = Date.now() - 30000; render4(); r.stale = { y: g("cUp"), note: $("cNote").textContent }; Object.assign(A, keep); render4(); return r;
    });
    ok(cs.above && cs.y.t === "UP 35%1/4" && cs.y.on === 1 && cs.n.t === "DOWN 65%2/4" && cs.n.on === 2 && !cs.y.full && !cs.n.full, `right above the chart: APEX's % and votes for each side (${cs.y.t} · ${cs.n.t})`);
    ok(cs.n4.t === "DOWN 82%4/4" && cs.n4.on === 4 && cs.n4.full && cs.y4.on === 0 && !cs.y4.full, `…and a side flashes at 4/4 (${cs.n4.t})`);
    ok(cs.stale.y.t === "UP —–/4" && cs.stale.y.on === 0 && cs.stale.note === "engine silent", "…and goes blank if the engine goes silent");
    const ax = await page.evaluate(async () => {
      const out = {}, A = D4.apex, now = Date.now(), snap = () => ({ s: $("side4").textContent, p: $("prob4").textContent, a: $("meta4a").textContent, b: $("meta4b").textContent, c: $("box4").className, y: !$("aY").hidden, sold: !$("aC").hidden });
      Object.assign(KASK, { ya: 38, na: 63, yb: 37, nb: 62, at: now, ticker: "KXBTC15M-T1" });
      A.at = now; A.cd = { type: "BUY YES", start: now - 1200, reason: "@ 38¢ (+12.0% EV | 3/4 VOTES)", exec: false }; render4(); out.cd = snap();
      A.cd.exec = true; render4(); out.ex = snap();
      $("aY").click(); out.pos = { ...POS }; out.hold = snap();
      A.pApex = 0.6; KASK.yb = 51; render4(); out.sell = snap();
      SCD.start = Date.now() - 5100; render4(); out.sellEx = snap(); out.lev1 = LEV.map((e) => e.text);
      KASK.yb = 40; render4(); out.abort = snap(); out.lev2 = LEV.map((e) => e.text);
      A.pApex = 0.2; render4(); out.edge = snap();
      A.pApex = 0.6; $("aC").click(); out.sold = snap(); out.posAfter = POS; out.lev3 = LEV.map((e) => e.text);
      $("aN").click(); KASK.ticker = "KXBTC15M-T2"; render4(); out.round = snap(); out.posRound = POS; out.lev4 = LEV.map((e) => e.text);
      A.cd = null; A.at = Date.now() - 30000; render4(); out.stale = snap(); A.at = Date.now();
      $("box4").click(); out.panel = { open: !$("aPanel").hidden, txt: $("aRows").textContent, log: $("aLog").textContent };
      $("micro").click(); out.micro = { m: !$("mPanel").hidden, a: !$("aPanel").hidden }; $("micro").click();
      return out;
    });
    ok(ax.cd.s === "⏳ BUY YES 4" && /\bcd\b/.test(ax.cd.c) && ax.cd.p === "38¢" && /\+12\.0% EV \| 3\/4 VOTES/.test(ax.cd.a), `his 5-second buy countdown shows (${ax.cd.s} ${ax.cd.p} · ${ax.cd.a})`);
    ok(ax.ex.s === "🚀 BUY YES" && /\bup\b/.test(ax.ex.c) && /EXECUTE NOW/.test(ax.ex.b), `…then EXECUTE (${ax.ex.s} · ${ax.ex.b})`);
    ok(ax.pos.side === "YES" && ax.pos.entry === 0.38 && ax.pos.ticker === "KXBTC15M-T1" && ax.hold.s === "HOLDING YES" && ax.hold.sold && !ax.hold.y, `his y key = the YES button: your trade is noted at the ask (${ax.hold.s} ${ax.hold.p})`);
    ok(ax.sell.s === "⏳ SELL YES 5" && /PROFIT TARGET HIT \(\+13¢\) — LOCK IN BID @ 51¢/.test(ax.sell.a), `his sell check: +12¢ starts the sell countdown (${ax.sell.s} · ${ax.sell.a})`);
    ok(ax.sellEx.s === "🚀 SELL YES" && /SELL NOW/.test(ax.sellEx.b) && ax.lev1.some((t) => /EXECUTE SELL YES PROFIT TARGET/.test(t)), `…then EXECUTE SELL (${ax.sellEx.s})`);
    ok(ax.abort.s === "HOLDING YES" && ax.lev2.some((t) => /ABORTED SELL YES/.test(t)), "a sell countdown stops if the reason goes away, like his");
    ok(/EDGE EXHAUSTED \(Model 20% < Net Bid 38¢\)/.test(ax.edge.a), `his edge-exhausted rule (${ax.edge.a})`);
    ok(ax.posAfter === null && ax.sold.y && !ax.sold.sold && ax.lev3.some((t) => /CLOSED YES @ 40¢ \(\+2\.0¢\)/.test(t)), "his c key = SOLD: the trade is closed with its ¢");
    ok(ax.posRound === null && ax.lev4.some((t) => /ROUND OVER: your NO @ 63¢ cleared/.test(t)), "a new round clears your trade, like his");
    ok(/engine silent · last news 30s ago/.test(ax.stale.a), `a silent engine is flagged (${ax.stale.a})`);
    ok(ax.panel.open && /4 models.*Phys.*SGD.*ARF.*Mondrian/.test(ax.panel.txt) && /Brier/.test(ax.panel.txt) && /APEX LEARNED/.test(ax.panel.log) && /POSITION LOGGED/.test(ax.panel.log), "tapping APEX opens all his numbers + his event feed");
    ok(ax.micro.m && !ax.micro.a, "the MICRO and APEX panels don't open on top of each other");
    // the owner (Dec 18): APEX talks ("get ready to buy up… 3, 2, 1… buy up now", "sell 3 2 1", "hold the bet")
    const vx = await page.evaluate(() => {
      const said = [], real = Date.now, t0 = real(); let off = 0; Date.now = () => t0 + off;
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
      Object.defineProperty(window, "speechSynthesis", { value: { speak: (u) => said.push(u.text), cancel: () => said.push("|") }, configurable: true });
      const A = D4.apex, step = (ms) => { off = ms; A.at = Date.now(); Object.assign(KASK, { at: Date.now(), ticker: "KXBTC15M-T2" }); render4(); };
      let osc = 0; AC = { resume() {}, destination: {}, createGain: () => ({ connect() {}, gain: {} }), createOscillator: () => { osc++; return { connect() {}, start() {}, stop() {}, frequency: {} }; } };
      soundOn = false; $("bell").click(); beep(); const bell = said.splice(0), beeps = osc;
      soundOn = true; POS = null; SCD = null; savePos(); A.ticker = "KXBTC15M-T2"; Object.assign(KASK, { ya: 38, na: 63, yb: 37, nb: 62 }); A.pApex = 0.6;
      A.cd = { type: "BUY YES", start: t0, reason: "@ 38¢ (+12.0% EV | 3/4 VOTES)", exec: false };
      for (const ms of [0, 1100, 2100, 3100, 4100]) step(ms);
      A.cd.exec = true; step(5200); const buy = said.splice(0);
      $("aY").click(); const took = said.splice(0);
      KASK.yb = 51; for (const ms of [6000, 7100, 8100, 9100, 10100, 11100]) step(ms); const sell = said.splice(0);
      KASK.yb = 40; step(11500); const hold = said.splice(0);
      $("aC").click(); const sold = said.splice(0);
      A.cd = null; step(12000); const quiet = said.splice(0);
      A.cd = { type: "BUY NO", start: Date.now(), reason: "@ 63¢", exec: false }; step(12100); A.cd = null; step(13000); const cancel = said.splice(0);
      A.pApex = 0.2; $("aN").click(); Object.assign(KASK, { at: Date.now(), ticker: "KXBTC15M-T3" }); render4(); const round = said.splice(0);
      soundOn = false; A.cd = { type: "BUY YES", start: Date.now(), reason: "x", exec: false }; render4(); const off1 = said.splice(0);
      A.cd = null; render4(); Date.now = real; delete window.speechSynthesis; return { buy, took, sell, hold, sold, quiet, cancel, round, off1, bell, beeps: beeps + osc };
    });
    const said = (a) => a.filter((t) => t !== "|").join(" / ");
    // the owner (Dec 19): the 5M box = his MICRO engine (AggrSignalEngine) on Polymarket's 5-minute rounds
    const p5 = await page.evaluate(async () => {
      const realNow = nowMs, W5 = 300000, st = Math.floor(realNow() / W5) * W5, out = {};
      await pollPM5(); out.pm = { beat: PM.beat, up: PM.upAsk, down: PM.downAsk, start: PM.start * 1000 === st };
      let T = st + 30000; nowMs = () => T;
      Object.assign(ENG5, { ticks: [], vol: [], win: null, strike: null, last: 0, log: [], twap: null, dist: null });
      for (let i = 0; i < 60; i++) { T = st + 20000 + i * 500; engTick5(T, 45330, 0.05, i % 2 ? "buy" : "sell", true); engTick5(T, 45335, 0.05, i % 2 ? "sell" : "buy", false); }
      render5(); out.scan = { s: $("side5").textContent, a: $("meta5a").textContent, b: $("meta5b").textContent };
      out.strike = ENG5.strike;
      let call = null; for (let i = 0; i < 12 && !call; i++) { T += 100; call = engTick5(T, 45340, 1.5, "buy", true); }
      out.call = call; render5(); out.box = { s: $("side5").textContent, p: $("prob5").textContent, c: $("box5").className, b: $("meta5b").textContent };
      // the 70¢ cap and the last 90 s
      PM.downAsk = 75; ENG5.last = 0; let c2 = null; for (let i = 0; i < 12 && !c2; i++) { T += 100; c2 = engTick5(T, 45322, 1.5, "sell", true); } out.capped = { call: c2, skipped: ENG5.skipped && ENG5.skipped.ask };
      PM.downAsk = 56; ENG5.last = 0; ENG5.log = []; T = st + W5 - 60000; nowMs = () => T; let c3 = null; for (let i = 0; i < 12 && !c3; i++) { T += 100; c3 = engTick5(T, 45345, 2, "buy", true); } out.late = c3;
      render5(); out.lateB = $("meta5b").textContent;
      nowMs = realNow; ENG5.log = []; render5(); return out;
    });
    ok(p5.pm.beat === 45320 && p5.pm.up === 45 && p5.pm.down === 56 && p5.pm.start, "5M: Polymarket's 5-minute round, its price to beat and live Up/Down prices come from /pm5");
    ok(p5.strike === 45320 && p5.scan.s === "SCANNING" && /beat \$45,320 · \+\$1[05]/.test(p5.scan.a) && /left · Up 45¢ · Down 56¢/.test(p5.scan.b), `…the strike is Polymarket's price to beat (${p5.scan.a} · ${p5.scan.b})`);
    ok(p5.call && p5.call.action === "BUY UP" && p5.call.ask === 45 && p5.box.s === "BUY UP" && p5.box.p === "45¢" && /\bup\b/.test(p5.box.c), `…his LONG rule (buy % 66+, velocity 1.6+) = BUY UP at Polymarket's Up price (${p5.box.s} ${p5.box.p})`);
    ok(!p5.capped.call && p5.capped.skipped === 75, "…not when that side costs more than 70¢ (his MICRO cap)");
    ok(!p5.late && /no calls in the last 90 s/.test(p5.lateB), `…and none in the last 90 s of the 5 minutes (${p5.lateB})`);
    const ch5 = await page.evaluate(async () => { // the whole page on Polymarket's 5-minute round: the yellow line, the header and its time left
      const seen = [], of = ftag, ot = tag, tab = TAB, kb = fbars, kc = fcur, kp = { ...PM }; let err = null, f = null, m = null;
      const p0 = lastPrice || 45340, t0 = Math.floor(nowMs() / 1000) * 1000, r0 = Math.floor(nowMs() / 300000) * 300; // a few minutes of 1-second bars so the 1s/5s chart has something to draw
      fbars = Array.from({ length: 240 }, (_, k) => { const c = p0 + Math.sin(k / 9) * 12; return { t: t0 - (240 - k) * 1000, o: c, h: c + 2, l: c - 2, c, b: 1, x: 1, ll: 0, sl: 0, cvd: k }; }); fcur = null;
      ftag = (t, ...a) => { seen.push("f:" + t); return of(t, ...a); }; tag = (t, ...a) => { seen.push("m:" + t); return ot(t, ...a); };
      let hud5 = null, want = null;
      try {
        Object.assign(PM, { start: r0, end: r0 + 300, beat: Math.round(p0) + 3.25, at: Date.now() }); want = fmt(Math.round(p0) + 3.25, 0);
        showTab("5s"); await new Promise((r) => setTimeout(r, 300)); seen.length = 0; fdirty = true; fdraw(); f = seen.slice();
        showTab("1m"); await new Promise((r) => setTimeout(r, 300)); seen.length = 0; draw(); m = seen.slice();
        hud(); hud5 = { vs: $("vsPtb").textContent, left: $("left").textContent, ptb: ptb() };
      } catch (e) { err = e.message; }
      ftag = of; tag = ot; fbars = kb; fcur = kc; Object.assign(PM, kp); showTab(tab); return { f, m, err, want, hud5 };
    });
    ok(!ch5.err && ch5.f.includes("f:" + ch5.want) && ch5.m.includes("m:" + ch5.want), `the yellow price-to-beat line on the 1s/5s and 1m charts is Polymarket's 5-minute price to beat (${ch5.want}; ${ch5.err || ""})`);
    ok(ch5.hud5 && /PM 5M/.test(ch5.hud5.vs) && /^[0-4]:\d\d left$/.test(ch5.hud5.left), `the header is vs Polymarket's 5-minute price to beat, with the 5-minute round's time left (${ch5.hud5 && ch5.hud5.vs} · ${ch5.hud5 && ch5.hud5.left})`);
    // APEX on the Polymarket 5-minute round (owner, Dec 19: "Make apex go off of it also")
    const ap5 = await page.evaluate(async () => {
      await pollPM5(); const A = D4.apex, keep = JSON.parse(JSON.stringify(A)), kp = POS, now = Date.now();
      Object.assign(A, { market: "pm5", engine: "macro", ticker: PM.slug, strike: PM.beat, at: now, closeTs: PM.end * 1000, cd: null, callsThisRound: 1,
        roundCall: { type: "BUY YES", reason: "@ 45¢ (+12.0% EV | 4/4 VOTES | 15M BULL)", at: now - 1000, ticker: PM.slug } });
      POS = null; SCD = null; render4();
      const call = { s: $("side4").textContent, p: $("prob4").textContent, b: $("meta4b").textContent, y: $("aY").textContent, n: $("aN").textContent };
      $("aY").click(); const pos = POS && { side: POS.side, entry: POS.entry, ticker: POS.ticker }, bid = apexBid("YES", A);
      $("aPanel").hidden = false; render4(); const rows = $("aRows").textContent; $("aPanel").hidden = true;
      for (const k of Object.keys(A)) delete A[k]; Object.assign(A, keep); POS = kp; SCD = null; savePos(); render4();
      return { call, pos, bid, rows, slug: PM.slug, yAfter: $("aY").textContent };
    });
    ok(ap5.call.s === "🎯 BUY UP" && ap5.call.p === "45¢" && ap5.call.y === "UP" && ap5.call.n === "DOWN" && /tap UP after you buy/.test(ap5.call.b), `APEX on 5M: its call reads BUY UP at Polymarket's Up ask (${ap5.call.s} ${ap5.call.p} · ${ap5.call.b})`);
    ok(ap5.pos && ap5.pos.side === "YES" && ap5.pos.entry === 0.45 && ap5.pos.ticker === ap5.slug && ap5.bid === 0.44, `APEX on 5M: tapping UP holds the 5-minute round at the Up ask; the sell side watches the Up bid (${JSON.stringify(ap5.pos)} bid ${ap5.bid})`);
    ok(/Polymarket 5M UP ask\/bid/.test(ap5.rows) && ap5.yAfter === "YES", "APEX on 5M: the panel shows Polymarket's Up / Down book; on Kalshi the buttons stay YES / NO");
    // his MACRO-TREND Apex (owner Dec 18: "Put it on the webpage with the chart"): one call per round that stays up, his +20¢ / thesis-broken exit
    const mx = await page.evaluate(() => {
      const said = [], real = Date.now, t0 = real(); let off = 0; Date.now = () => t0 + off;
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
      Object.defineProperty(window, "speechSynthesis", { value: { speak: (u) => said.push(u.text), cancel: () => {} }, configurable: true });
      const A = D4.apex, keep = JSON.parse(JSON.stringify(A)), snap = () => ({ s: $("side4").textContent, p: $("prob4").textContent, a: $("meta4a").textContent, b: $("meta4b").textContent, c: $("box4").className });
      const step = (ms) => { off = ms; A.at = Date.now(); Object.assign(KASK, { at: Date.now(), ticker: "KXBTC15M-T5" }); render4(); };
      soundOn = true; POS = null; SCD = null; savePos(); A4V.saidAt = null;
      Object.assign(A, { engine: "macro", ticker: "KXBTC15M-T5", strike: 45330, idx: 45360, pApex: 0.9, ema5: 0.2, ema15: 0.07, cvd5m: 1.4, kVel: 0.1, macroBias: "STRONG UPTREND (BULLISH)", callsThisRound: 0, roundCall: null, v2: true, vwap1h: 45300, prevHrHigh: 45500, prevHrLow: 45100, fundingBias: 0.36, warmup: "WARM (1H VWAP: $45,300)",
        signal: "WAITING FOR CLEAN 15M TREND SETUP (Y:2/4 | N:0/4)" });
      Object.assign(KASK, { ya: 74, na: 27, yb: 73, nb: 26 });
      const out = {}; step(0); out.wait = snap();
      A.cd = { type: "BUY YES", start: t0 + 1000, reason: "@ 74¢ (+18.3% EV | 4/4 VOTES | 15M BULL)", exec: false }; for (const ms of [1000, 3100, 4100, 5100]) step(ms);
      A.cd = null; A.callsThisRound = 1; A.roundCall = { type: "BUY YES", reason: "@ 74¢ (+18.3% EV | 4/4 VOTES | 15M BULL)", at: t0 + 6000, ticker: "KXBTC15M-T5" };
      A.signal = "ROUND CALL COMPLETED (BUY YES) — WAITING FOR NEXT 15M CONTRACT"; step(6500); out.call = snap(); out.said1 = said.splice(0);
      step(60000); out.later = snap(); out.said2 = said.splice(0);
      $("aY").click(); said.splice(0); KASK.yb = 86; step(61000); out.hold13 = snap();
      KASK.yb = 95; step(62000); out.lock = snap();
      KASK.yb = 60; step(63000); Object.assign(A, { idx: 45300, ema5: -0.3, ema15: -0.2, kVel: -0.4, pApex: 0.3 }); step(64000); out.broken = snap();
      $("aC").click(); Object.assign(KASK, { ticker: "KXBTC15M-T6" }); A.roundCall = { ...A.roundCall }; off = 70000; KASK.at = Date.now(); A.at = Date.now(); render4(); out.newRound = snap();
      $("box4").click(); out.panel = $("aRows").textContent; out.h4 = $("aPanel").querySelector("h4").textContent; $("box4").click();
      Date.now = real; delete window.speechSynthesis; for (const k of Object.keys(A)) delete A[k]; Object.assign(A, keep); A.at = Date.now(); POS = null; savePos(); render4();
      return out;
    });
    ok(mx.wait.s === "SCANNING" && /WAITING FOR CLEAN 15M TREND SETUP/.test(mx.wait.a) && /STRONG UPTREND/.test(mx.wait.b), `MACRO: waits for a clean 15M setup (${mx.wait.a} · ${mx.wait.b})`);
    ok(mx.call.s === "🎯 BUY YES" && /\bup\b/.test(mx.call.c) && /round call @ 74¢ \(\+18\.3% EV \| 4\/4 VOTES \| 15M BULL\)/.test(mx.call.a) && /his 1 call this round/.test(mx.call.b), `MACRO: its one round call shows (${mx.call.s} · ${mx.call.a})`);
    ok(mx.said1.join(" / ") === "Get ready to buy up. / 3 / 2 / 1 / Buy up now, 74 cents." && !mx.said1.includes("Cancel."), `…said out loud, no "Cancel" when the countdown becomes the call (${mx.said1.join(" / ")})`);
    ok(mx.later.s === "🎯 BUY YES" && mx.said2.length === 0, "…and it stays up for the rest of the round without repeating");
    ok(mx.hold13.s === "HOLDING YES" && /riding the 15M trend — HOLD/.test(mx.hold13.a), `MACRO: +12¢ is not his macro target (${mx.hold13.a})`);
    ok(mx.lock.s === "⏳ SELL YES 5" && /MACRO TARGET HIT \(\+21¢\) — LOCK PROFIT @ 95¢/.test(mx.lock.a), `MACRO: +20¢ starts the sell countdown (${mx.lock.a})`);
    ok(/MACRO THESIS BROKEN/.test(mx.broken.a), `MACRO: the whole 15M trend breaking across the strike starts the sell countdown (${mx.broken.a})`);
    ok(mx.newRound.s === "SCANNING", `MACRO: the old round's call clears in a new round (${mx.newRound.s})`);
    ok(/Macro-Trend Apex V2/.test(mx.h4) && /1H magnets 1H VWAP \$45,300\.00 \(\+0\.00\).*funding bias \+0\.36/.test(mx.panel) && /15M structure STRONG UPTREND/.test(mx.panel) && /calls this round 1\/1/.test(mx.panel), "MACRO: the panel shows his 15M structure numbers");
    ok(said(vx.bell) === "Voice on." && vx.beeps === 0, `🔔 says "Voice on" and nothing on the page beeps anymore (owner: "Turn beep off"; ${vx.beeps} beeps)`);
    ok(said(vx.buy) === "Get ready to buy up. / 3 / 2 / 1 / Buy up now, 38 cents.", `APEX says the buy out loud (${said(vx.buy)})`);
    ok(said(vx.took) === "Got it. Holding up, 38 cents.", `…and the YES tap (${said(vx.took)})`);
    ok(said(vx.sell) === "Get ready to sell your up. / 3 / 2 / 1 / Sell now, 51 cents.", `…and the sell countdown (${said(vx.sell)})`);
    ok(said(vx.hold) === "Hold the bet." && said(vx.sold) === "Sold, up 2 cents.", `…"hold the bet" when the sell stops, and SOLD (${said(vx.hold)} · ${said(vx.sold)})`);
    ok(said(vx.quiet) === "" && said(vx.cancel) === "Get ready to buy down. / Cancel.", `…"cancel" only for a buy countdown it gave up on (${said(vx.cancel)})`);
    ok(said(vx.round) === "Got it. Holding down, 63 cents. / Round over. Trade cleared." && vx.off1.length === 0, `…round over, and it stays quiet with 🔔 off (${said(vx.round)})`);
    await page.evaluate(() => { const A = D4.apex; A.cd = { type: "BUY NO", start: Date.now() - 2100, reason: "@ 63¢ (+9.7% EV | 3/4 VOTES)", exec: false }; render4(); });
    await page.screenshot({ path: "/tmp/apex-cd.png" });
    await page.evaluate(() => { D4.apex.cd = null; $("box4").click(); });
    await page.screenshot({ path: "/tmp/apex-panel.png" });
    await page.evaluate(() => { $("aPanel").hidden = true; render4(); });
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
