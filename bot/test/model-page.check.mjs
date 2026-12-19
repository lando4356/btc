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
    const ksk = await page.evaluate(() => { // the owner (Dec 18): the strike is Kalshi's real Target Price, kept all round, new one each round
      const d = Date.now(), W0 = Math.floor(d / 900000) * 900000 - 1800000, calls = [];
      Object.assign(ENG, { ticks: [], vol: [], win: null, strike: null, last: 0, markers: [], log: [], hist: [] });
      Object.assign(KASK, { ya: 4, na: 97, at: Date.now(), end: W0 + 900000, ticker: "KXBTC15M-A", strike: 45611.48 });
      const feed = (s, p, sz, side) => { const m = engTick(W0 + s * 1000, p, sz, side, true); if (m) calls.push(m); };
      for (let s = 0; s < 400; s++) feed(s, 45611, 0.1, s % 2 ? "buy" : "sell");
      const atStart = ENG.strike;
      ENG.win = null;                                                                    // the page restarts mid-round (reload / back from the Kalshi app)
      for (let s = 420; s < 540; s++) feed(s, 45495, 0.1, s % 2 ? "buy" : "sell");      // BTC is $116 lower now
      for (let s = 540; s < 555; s++) feed(s, 45495, 0.35, "buy");                       // buyers step in
      const afterReload = ENG.strike, dist = ENG.dist, longs = calls.filter((m) => m.direction === "LONG").length;
      Object.assign(KASK, { end: W0 + 1800000, ticker: "KXBTC15M-B", strike: 45480.1 });   // next round's market
      feed(905, 45490, 0.1, "buy");
      const nextRound = ENG.strike;
      Object.assign(KASK, { strike: null, end: 0 });
      ENG.win = null; feed(1500, 45700, 0.1, "buy");                                    // Kalshi's not loaded: falls back to its own lock
      return { atStart, afterReload, dist, longs, nextRound, fallback: ENG.strike, badge: (microLoop(), $("mStrike").textContent), lockOff: $("mLock").disabled };
    });
    ok(ksk.atStart === 45611.48 && ksk.afterReload === 45611.48, `the strike is Kalshi's Target Price and stays on it after a mid-round restart ($${ksk.afterReload})`);
    ok(ksk.dist < -100 && ksk.longs === 0, `so a restart can't make it think BTC is at the strike: gap ${ksk.dist.toFixed(0)}, no LONG at 4¢`);
    ok(ksk.nextRound === 45480.1, `a new round starts over on its own Kalshi strike ($${ksk.nextRound})`);
    ok(ksk.fallback === 45700, "until Kalshi's strike loads it uses its own lock (as before)");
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
    // the owner (Dec 18 ~10:30 PM): "Apex and micro are suppose to be working together as one": his first Apex (micro, the box) + V2 (macro, A.macro); a call only when both agree
    const gx = await page.evaluate(() => {
      const said = [], real = Date.now, t0 = real(); let off = 0; Date.now = () => t0 + off;
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
      Object.defineProperty(window, "speechSynthesis", { value: { speak: (u) => said.push(u.text), cancel: () => {} }, configurable: true });
      const A = D4.apex, keep = JSON.parse(JSON.stringify(A)), snap = () => ({ s: $("side4").textContent, a: $("meta4a").textContent, b: $("meta4b").textContent, c: $("box4").className, mt: $("cons").querySelector(".mt").textContent });
      const step = (ms) => { off = ms; A.at = A.macro.at = Date.now(); Object.assign(KASK, { at: Date.now(), ticker: "KXBTC15M-T7" }); render4(); };
      soundOn = true; POS = null; SCD = null; savePos(); A4V.buy = null; A4V.saidAt = null; Object.assign(FLOWADD, { liqs: [], perp: null, usdt: null, sweep: null, poke: { hi: null, lo: null } }); FLOWADD.tick = () => {};
      Object.assign(A, { ticker: "KXBTC15M-T7", cd: null, pApex: 0.7, votesYes: 3, votesNo: 0 });
      A.macro = { engine: "macro", v2: true, ticker: "KXBTC15M-T7", strike: 45330, idx: 45340, twap: 45338, closeTs: t0 + 500000, ema5: 0.2, ema15: 0.06, cvd5m: 2, pApex: 0.8,
        prevHrHigh: 45600, prevHrLow: 45000, macroBias: "STRONG 15M-1H UPTREND", votesYes: 2, votesNo: 0, roundCall: null, signal: "WAITING FOR CLEAN 15M-1H TREND SETUP (Y:2/4 | N:0/4)", events: [{ at: t0, text: "MACRO V2 LEARNED X -> YES" }] };
      Object.assign(KASK, { ya: 40, na: 61, yb: 39, nb: 60 });
      const out = {}; step(0); out.scan = snap();
      A.cd = { type: "BUY YES", start: t0 + 1000, reason: "@ 40¢ (+9.0% EV | 3/4 VOTES)", exec: false }; step(2100); out.cdOk = snap(); out.said1 = said.splice(0);
      A.cd = null; step(7000); said.splice(0);
      Object.assign(A.macro, { ema5: -0.2, pApex: 0.3, macroBias: "STRONG 15M-1H DOWNTREND" });
      A.cd = { type: "BUY YES", start: t0 + 8000, reason: "@ 41¢ (+8.0% EV | 3/4 VOTES)", exec: false }; step(9000); out.blocked = snap(); out.said2 = said.splice(0);
      A.cd.exec = true; step(14000); out.blockedExec = snap(); out.said3 = said.splice(0);
      A.pApex = 0.2; A.cd = { type: "BUY NO", start: t0 + 15000, reason: "@ 61¢ (+6.0% EV | 3/4 VOTES)", exec: false }; step(16000); out.noOk = snap();
      Object.assign(A.macro, { ema5: 0.2, pApex: 0.8, idx: 45590 }); step(17000); out.ceiling = snap();
      Object.assign(A.macro, { idx: 45340, roundCall: { type: "BUY NO", reason: "@ 60¢", at: t0, ticker: "KXBTC15M-T7" } });
      A.cd = { type: "BUY YES", start: t0 + 18000, reason: "@ 40¢", exec: false }; step(19000); out.rcBlocks = snap();
      A.cd = null; A.macro.roundCall = null; step(25000); said.splice(0);
      // the EV gate (owner: net +EV >= +1.5¢ after the fee, 75 s+ left), on the blend of both layers' 4 models
      Object.assign(A.macro, { ema5: 0.2, pApex: 0.51 }); A.pApex = 0.55; KASK.ya = 52; KASK.na = 49;
      A.cd = { type: "BUY YES", start: Date.now() + 100, reason: "@ 52¢", exec: false }; step(19500); out.evBlock = snap(); out.blend = blendP(A);
      A.pApex = 0.75; KASK.ya = 40; A.macro.pApex = 0.8; A.closeTs = Date.now() + 60000; step(19600); out.lateBlock = snap(); A.closeTs = t0 + 500000;
      A.cd = null; step(25000); said.splice(0);
      // exits: +14¢ lock, macro reversal, CVD reversal
      $("aY").click(); out.entry = POS.entry; said.splice(0); A.pApex = 0.6; KASK.yb = 53; step(26000); out.hold13 = snap();
      KASK.yb = 55; step(27000); out.lock = snap(); out.saidLock = said.splice(0);
      KASK.yb = 45; step(28000); said.splice(0); Object.assign(A.macro, { ema5: -0.2, pApex: 0.3 }); step(29000); out.macroRev = snap();
      Object.assign(A.macro, { ema5: 0.2, pApex: 0.8, cvd5m: -6.2 }); SCD = null; step(30000); out.cvdRev = snap();
      A.macro.cvd5m = 2; SCD = null; step(31000);
      KASK.yb = 61; step(32000); out.bothSell = snap();
      A.macro.at = Date.now() - 30000; off = 28000; A.at = Date.now(); KASK.at = Date.now(); render4(); out.macroSilent = snap();
      $("aC").click(); A.cd = { type: "BUY YES", start: Date.now(), reason: "@ 40¢", exec: false }; render4(); out.silentBlocks = snap();
      A.cd = null; render4(); document.dispatchEvent(new KeyboardEvent("keydown", { key: "n" })); out.keyN = POS && POS.side; out.closeTxt = $("aC").textContent;
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "c" })); out.keyC = POS;
      A.macro.at = Date.now(); A.cd = null; render4(); $("box4").click(); out.panel = $("aRows").textContent; out.h4 = $("aPanel").querySelector("h4").textContent; out.log = $("aLog").textContent; $("box4").click();
      Date.now = real; delete window.speechSynthesis; for (const k of Object.keys(A)) delete A[k]; Object.assign(A, keep); A.at = Date.now(); POS = null; SCD = null; savePos(); render4();
      return out;
    });
    ok(gx.scan.mt === "MACRO ▲" && /macro: ▲ trend up · STRONG 15M-1H UPTREND/.test(gx.scan.b), `TWO LAYERS: the strip and the box show what the macro layer allows (${gx.scan.mt} · ${gx.scan.b})`);
    ok(gx.cdOk.s === "⏳ BUY YES 4" && gx.said1.join(" / ") === "Get ready to buy up.", `…micro BUY YES + macro up = the countdown runs and talks (${gx.cdOk.s} · ${gx.said1.join(" / ")})`);
    ok(gx.blocked.s === "⛔ BUY YES" && /micro says BUY YES · macro: trend down/.test(gx.blocked.a) && /both layers must agree/.test(gx.blocked.b) && gx.blocked.mt === "MACRO ▼" && gx.said2.length === 0,
      `…micro BUY YES + macro down = no call, says why, stays quiet (${gx.blocked.s} · ${gx.blocked.a})`);
    ok(gx.blockedExec.s === "⛔ BUY YES" && gx.said3.length === 0, "…not even at the micro layer's EXECUTE");
    ok(gx.noOk.s === "⏳ BUY NO 4", `…micro BUY NO + macro down = the countdown runs (${gx.noOk.s})`);
    ok(gx.ceiling.s === "⛔ BUY NO" && /macro: paused under last hour’s high/.test(gx.ceiling.a), `…and V2's guard under last hour's high blocks a side too (${gx.ceiling.a})`);
    ok(gx.rcBlocks.s === "⛔ BUY YES" && /its round call is BUY NO/.test(gx.rcBlocks.a), `…after V2's round call only that side (${gx.rcBlocks.a})`);
    ok(gx.evBlock.s === "⛔ BUY YES" && /net EV -0\.7¢ \(blend 53% vs 52¢ \+ fee\) < \+1\.5¢/.test(gx.evBlock.a) && /EV gate/.test(gx.evBlock.b) && Math.abs(gx.blend - 0.53) < 1e-9,
      `EV GATE: micro + macro agree but the blend of both layers' 4 models leaves under +1.5¢ after the fee: no call (${gx.evBlock.a})`);
    ok(gx.lateBlock.s === "⛔ BUY YES" && /under 75 s left/.test(gx.lateBlock.a), `…and no call with under 75 s left (${gx.lateBlock.a})`);
    ok(/net EV \+/.test(gx.cdOk.b), `…a call that passes shows its net EV (${gx.cdOk.b})`);
    ok(gx.hold13.s === "HOLDING YES" && /\+13¢ of \+14¢ lock · macro ▲ · CVD \+2\.0 · HOLD/.test(gx.hold13.a), `EXITS: +13¢ holds (${gx.hold13.a})`);
    ok(gx.lock.s === "⏳ SELL YES 5" && /PROFIT LOCK HIT \(\+15¢\)/.test(gx.lock.a) && gx.saidLock.includes("Get ready to sell your up."), `…+14¢ or more = sell countdown, out loud (${gx.lock.a})`);
    ok(gx.macroRev.s.startsWith("⏳ SELL YES") && /MACRO REVERSAL \(trend down/.test(gx.macroRev.a), `…the macro layer flipping to the other side = sell (${gx.macroRev.a})`);
    ok(gx.cvdRev.s.startsWith("⏳ SELL YES") && /CVD REVERSAL \(5-min flow -6\.2 BTC against you\)/.test(gx.cvdRev.a), `…5 BTC of 5-minute flow against you = sell (${gx.cvdRev.a})`);
    ok(gx.bothSell.s === "⏳ SELL YES 5" && /PROFIT LOCK HIT \(\+21¢\)/.test(gx.bothSell.a), `…+21¢ = sell (${gx.bothSell.a})`);
    ok(gx.keyN === "NO" && gx.keyC === null && gx.closeTxt === "CLOSE", "his y / n / c keys work on a computer (n = I bought NO, c = CLOSE)");
    // the owner (Dec 18 ~10:45 PM): GlobalOrderFlowAddons (OKX/Bybit liquidations, OKX perp basis, last-hour sweep, USDT premium) -> one status line + a nudge to the gate's win chance
    const fx = await page.evaluate(() => {
      const said = [], real = Date.now, t0 = real(); let off = 0; Date.now = () => t0 + off;
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
      Object.defineProperty(window, "speechSynthesis", { value: { speak: (u) => said.push(u.text), cancel: () => {} }, configurable: true });
      const F = new GlobalOrderFlowAddons(), out = {}, keepBars = bars, keepLP = lastPrice, keepF = FLOWADD.score.bind(FLOWADD);
      F.onOkx({ arg: { channel: "liquidation-orders" }, data: [{ instId: "BTC-USDT-SWAP", details: [{ sz: "40000", bkPx: "45000", posSide: "short", side: "buy" }] }] }); 
      F.liqs = []; F.onOkx({ arg: { channel: "liquidation-orders" }, data: [{ instId: "BTC-USDT-SWAP", details: [{ sz: "400", bkPx: "45000", posSide: "short", side: "buy" }] }, { instId: "ETH-USDT-SWAP", details: [{ sz: "9", bkPx: "3000", posSide: "long" }] }] });
      F.onBybit({ topic: "allLiquidation.BTCUSDT", data: [{ T: t0, s: "BTCUSDT", S: "Sell", v: "2.5", p: "45000" }, { T: t0, s: "BTCUSDT", S: "Buy", v: "1", p: "45000" }] });
      out.liq = F.liq30(Date.now());
      lastPrice = 45300; F.onOkx({ arg: { channel: "tickers" }, data: [{ instId: "BTC-USDT-SWAP", last: "45342" }] });
      F.usdt = 1.0011; F.usdtAt = Date.now();
      const s0 = Math.floor(nowMs() / 1000); VSEC.push({ s: s0, b: 900000, x: 100000 });
      F.tick(Date.now()); out.line = F.line(Date.now()); out.score = F.score(Date.now());
      F.spot = [{ t: Date.now() - 20000, p: 45320 }]; F.perp = 45360; out.fake = F.score(Date.now());
      off = 40000; out.expired = F.liq30(Date.now()); off = 0;
      // the gate: the nudge moves the win chance the EV gate uses
      const A = D4.apex, keep = JSON.parse(JSON.stringify(A));
      Object.assign(A, { pApex: 0.5, at: Date.now() }); A.macro = { engine: "macro", pApex: 0.5, at: Date.now() };
      Object.assign(KASK, { ya: 50, na: 51, yb: 49, nb: 50, at: Date.now() });
      F.perp = 45342; F.spot = []; FLOWADD.score = F.score.bind(F); out.ev = evGate(A, "YES", 600);
      // a sweep above last hour's high: $15-40 poke, back under it within 90 s, selling
      const H = 45500, b = []; for (let i = 0; i < 125; i++) { const t = Math.floor((t0 - (125 - i) * 60000) / 60000) * 60000; b.push({ t, o: 45400, h: t < t0 - 3600000 && t >= t0 - 7200000 && i === 30 ? H : 45450, l: 45350, c: 45400, v: 1 }); }
      bars = b; F.liqs = []; F.usdt = null; F.perp = null;
      lastPrice = 45520; F.tick(Date.now()); off = 20000; lastPrice = 45532; F.tick(Date.now());
      VSEC.push({ s: Math.floor(nowMs() / 1000), b: 100000, x: 2000000 });
      off = 40000; lastPrice = 45480; F.tick(Date.now()); out.hl = F.hl; out.sweep = F.sweep && { ...F.sweep }; out.sweepLine = F.line(Date.now());
      // the APEX box: the sweep overrides, if the EV gate still passes
      FLOWADD.sweep = F.sweep; FLOWADD.tick = () => {}; FLOWADD.score = F.score.bind(F); soundOn = true; POS = null; savePos();
      Object.assign(A, { ticker: "KXBTC15M-T8", cd: null, pApex: 0.35, at: Date.now(), closeTs: Date.now() + 500000 });
      A.macro = { engine: "macro", ticker: "KXBTC15M-T8", strike: 45330, idx: 45480, twap: 45480, ema5: 0, pApex: 0.4, at: Date.now(), closeTs: Date.now() + 500000 };
      Object.assign(KASK, { ya: 60, na: 41, yb: 59, nb: 40, at: Date.now(), ticker: "KXBTC15M-T8" }); render4();
      out.box = { s: $("side4").textContent, a: $("meta4a").textContent, b: $("meta4b").textContent, c: $("meta4c").textContent }; out.said = said.splice(0);
      off = 110000; A.at = A.macro.at = KASK.at = Date.now(); F.tick(Date.now()); FLOWADD.sweep = F.sweep; render4(); out.after = $("side4").textContent;
      Date.now = real; delete window.speechSynthesis; bars = keepBars; lastPrice = keepLP; FLOWADD.score = keepF; FLOWADD.sweep = null;
      for (const k of Object.keys(A)) delete A[k]; Object.assign(A, keep); A.at = Date.now(); render4();
      return out;
    });
    ok(Math.round(fx.liq.short) === 292500 && Math.round(fx.liq.long) === 45000, `ADD-ONS: OKX + Bybit liquidations, BTC only, 30 s (shorts $${Math.round(fx.liq.short)}, longs $${Math.round(fx.liq.long)})`);
    ok(fx.expired.short === 0 && fx.expired.long === 0, "…older than 30 s drop out");
    ok(fx.line === "Liq 30s: +$248k | Basis: +$42 | USDT: $1.0011 | Sweep: NONE", `…one status line (${fx.line})`);
    ok(Math.abs(fx.score.adj - 0.06) < 1e-9 && /short liqs \+3%/.test(fx.score.parts.join()) && /basis breakout \+2%/.test(fx.score.parts.join()) && /USDT premium \+1%/.test(fx.score.parts.join()),
      `…shorts > $250k + basis > $35 with buying + USDT > 1.0008 = +6% to YES (${fx.score.parts.join(", ")})`);
    ok(fx.fake.fake && /basis fakeout −3%/.test(fx.fake.parts.join()), `…basis +$60 while Coinbase drops = fakeout warning (${fx.fake.parts.join(", ")})`);
    ok(/blend 53% \(\+3% flow\) vs 50¢/.test(fx.ev.why), `…and it goes into the EV gate right before a call (${fx.ev.why})`);
    ok(fx.hl && fx.hl.hi === 45500 && fx.hl.src === "Coinbase 1m" && fx.sweep && fx.sweep.side === "NO" && /LIQUIDITY SWEEP SHORT \(BUY NO\)/.test(fx.sweep.type) && /Sweep: ACTIVE/.test(fx.sweepLine),
      `SWEEP: +$32 over last hour's high ($${fx.hl && fx.hl.hi}), back under in 40 s, selling = ${fx.sweep && fx.sweep.type}`);
    ok(fx.box.s === "🎯 BUY NO" && /LIQUIDITY SWEEP SHORT \(BUY NO\) at \$45,500/.test(fx.box.a) && /net EV \+/.test(fx.box.b) && /Sweep: ACTIVE/.test(fx.box.c) && fx.said.some((t) => /Liquidity sweep\. Buy down now, 41 cents\./.test(t)),
      `…overrides in the APEX box when the EV gate passes, out loud (${fx.box.s} · ${fx.box.a})`);
    ok(fx.after !== "🎯 BUY NO", `…and ends after 60 s (${fx.after})`);
    // the owner (Dec 18 ~10:50 PM): ExecutionSafeguards (spread guard, chop filter, quarter-Kelly size tag) plugged into the call trigger
    const sx = await page.evaluate(() => {
      const said = [], real = Date.now, t0 = real(); let off = 0; Date.now = () => t0 + off;
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
      Object.defineProperty(window, "speechSynthesis", { value: { speak: (u) => said.push(u.text), cancel: () => {} }, configurable: true });
      const out = {}, keepLP = lastPrice;
      // chop: Coinbase spot crossing its 5-minute VWAP 4+ times in 10 minutes
      const X = new ExecutionSafeguards(), sec = () => Math.floor(nowMs() / 1000) - 1;
      for (let i = 0; i < 40; i++) { off = i * 1000; VSEC.push({ s: sec(), b: 50000, x: 50000 }); lastPrice = 45300 + (Math.floor(i / 5) % 2 ? 8 : -8); X.sample(Date.now()); }
      out.chop = { regime: X.regime(), crosses: X.crossT.length, hi: X.chop && X.chop.hi, lo: X.chop && X.chop.lo };
      off = 41000; lastPrice = 45320; X.sample(Date.now()); out.broke = { regime: X.regime(), crosses: X.crossT.length };
      const Y = new ExecutionSafeguards(); for (let i = 0; i < 40; i++) { off = 60000 + i * 1000; VSEC.push({ s: sec(), b: 50000, x: 50000 }); lastPrice = 45300 + i * 2; Y.sample(Date.now()); }
      out.trend = Y.regime();
      // the APEX box
      const A = D4.apex, keep = JSON.parse(JSON.stringify(A)), snap = () => ({ s: $("side4").textContent, a: $("meta4a").textContent, b: $("meta4b").textContent, l2: $("meta4c2").textContent });
      off = 200000; soundOn = true; POS = null; SCD = null; savePos(); A4V.buy = null; A4V.saidAt = null;
      Object.assign(FLOWADD, { liqs: [], perp: null, usdt: null, sweep: null }); FLOWADD.tick = () => {}; SAFE.chop = null; SAFE.crossT = [];
      const step = (ms) => { off = ms; A.at = A.macro.at = Date.now(); Object.assign(KASK, { at: Date.now(), ticker: "KXBTC15M-T9" }); render4(); };
      Object.assign(A, { ticker: "KXBTC15M-T9", cd: null, pApex: 0.62, closeTs: t0 + 900000 });
      A.macro = { engine: "macro", ticker: "KXBTC15M-T9", strike: 45330, idx: 45340, twap: 45338, closeTs: t0 + 900000, ema5: 0.2, ema15: 0.06, cvd5m: 2, pApex: 0.62, prevHrHigh: 46000, prevHrLow: 45000, macroBias: "STRONG 15M-1H UPTREND", events: [] };
      Object.assign(KASK, { ya: 52, na: 49, yb: 46, nb: 47 });
      A.cd = { type: "BUY YES", start: t0 + 201000, reason: "@ 52¢", exec: false }; step(202000); out.wide = snap();
      KASK.yb = 51; step(202500); out.std = snap();
      FLOWADD.addLiq(120000, false, Date.now()); KASK.ya = 50; KASK.yb = 49; step(203000); out.big = snap();
      A.cd.exec = true; step(207000); out.bigExec = snap(); out.said = said.splice(0);
      A.cd = null; step(208000); said.splice(0);
      SAFE.chop = { hi: 45360, lo: 45300, since: Date.now() };
      A.cd = { type: "BUY YES", start: t0 + 209000, reason: "@ 50¢", exec: false }; step(210000); out.chopBlock = snap(); out.saidChop = said.splice(0);
      A.cd = null; FLOWADD.sweep = { side: "NO", type: "LIQUIDITY SWEEP SHORT (BUY NO)", at: Date.now(), until: Date.now() + 60000, level: 45500 };
      A.pApex = 0.62; A.macro.pApex = 0.62; Object.assign(KASK, { na: 51, nb: 50 }); step(211000); out.sweepWeak = snap();
      A.pApex = 0.2; A.macro.pApex = 0.2; step(212000); out.sweepStrong = snap(); out.saidSweep = said.splice(0);
      Date.now = real; delete window.speechSynthesis; lastPrice = keepLP; FLOWADD.sweep = null; FLOWADD.liqs = []; SAFE.chop = null; SAFE.crossT = [];
      for (const k of Object.keys(A)) delete A[k]; Object.assign(A, keep); A.at = Date.now(); POS = null; SCD = null; savePos(); render4();
      return out;
    });
    ok(sx.chop.regime === "CHOP" && sx.chop.crosses >= 4 && sx.chop.hi === 45308 && sx.chop.lo === 45292, `CHOP: spot crossing its 5-min VWAP ${sx.chop.crosses} times in 10 min = CHOPPY RANGE ($${sx.chop.lo}–$${sx.chop.hi})`);
    ok(sx.broke.regime === "TREND", "…until price breaks cleanly out of that range");
    ok(sx.trend === "TREND", "…a steady climb is not chop");
    ok(sx.wide.s === "⛔ BUY YES" && /SPREAD TOO WIDE \(6c\)/.test(sx.wide.a) && /execution safeguard/.test(sx.wide.b), `SPREAD: a 6¢ YES spread blocks the call (${sx.wide.a})`);
    ok(sx.std.s.startsWith("⏳ BUY YES") && /SIZE: 1x \(STANDARD\)/.test(sx.std.b) && /Size: 1x/.test(sx.std.l2) && /Spread: 1c\/2c \| Regime: TREND/.test(sx.std.l2), `SIZE: 1x when the edge is there but no liquidations back it (${sx.std.b.slice(0, 40)}… · ${sx.std.l2})`);
    ok(/SIZE: 2x \(HIGH CONVICTION\)/.test(sx.big.b) && /Size: 2x/.test(sx.big.l2), `…2x with net edge over +3.5¢ + macro + shorts liquidated (${sx.big.b.slice(0, 50)}…)`);
    ok(sx.said.some((t) => /^Buy up now, 50 cents\. Size two x\.$/.test(t)), `…and it's said at EXECUTE (${sx.said.join(" / ")})`);
    ok(sx.chopBlock.s === "⛔ BUY YES" && /CHOPPY RANGE: trend calls paused until a clean break out of \$45,300–\$45,360/.test(sx.chopBlock.a) && sx.saidChop.length === 0, `CHOP blocks trend calls, quietly (${sx.chopBlock.a})`);
    ok(sx.sweepWeak.s !== "🎯 BUY NO", `…a liquidity sweep with weak edge waits in chop too (${sx.sweepWeak.s})`);
    ok(sx.sweepStrong.s === "🎯 BUY NO" && /SIZE: [12]x/.test(sx.sweepStrong.b) && sx.saidSweep.some((t) => /Liquidity sweep\. Buy down now, 51 cents\. Size (one|two) x\./.test(t)), `…but fires with strong edge (over +3.5¢) (${sx.sweepStrong.b.slice(0, 60)}…)`);
    // the owner (Dec 18 ~11 PM): window.BotCoordinator links APEX, the Hit-and-Run (MODEL box) and SCAN by the round's clock
    const cx = await page.evaluate(() => {
      const said = [], real = Date.now; window.SpeechSynthesisUtterance = function (t) { this.text = t; };
      Object.defineProperty(window, "speechSynthesis", { value: { speak: (u) => said.push(u.text), cancel: () => {} }, configurable: true });
      const C = window.BotCoordinator, ws = Math.floor(real() / W) * W, out = {}, keepLock = LOCK, keepD2 = D2, A = D4.apex, keep = JSON.parse(JSON.stringify(A));
      let now = ws + 300000; Date.now = () => now;
      soundOn = true; POS = null; SCD = null; savePos(); A4V.buy = null; Object.assign(FLOWADD, { liqs: [], perp: null, usdt: null, sweep: null }); FLOWADD.tick = () => {}; SAFE.chop = null;
      C.tick(ws + 10000); out.open = C.phase; C.tick(ws + 300000); out.main = C.phase; C.tick(ws + W - 30000); out.close = C.phase; out.spot = $("top").classList.contains("spot"); C.tick(ws + 300000); out.spotOff = !$("top").classList.contains("spot");
      // the Hit-and-Run's next-round bet -> the opening seed
      LOCK = { at: ws + 200000, side: "UP", pUp: 61.2, why: "", v: "up" }; C.nextBias = null; C.seed = null;
      C.tick(ws + W - 30000); out.next = C.nextBias && { ...C.nextBias }; out.closeLine = C.line();
      LOCK = null; now = ws + W + 20000; C.tick(now); out.seed = C.seed && C.seed.side; out.openLine = C.line();
      Object.assign(A, { ticker: "KXBTC15M-TC", cd: null, pApex: 0.3, closeTs: ws + 2 * W, at: now });
      A.macro = { engine: "macro", ticker: "KXBTC15M-TC", strike: 45330, idx: 45300, twap: 45300, closeTs: ws + 2 * W, ema5: -0.2, ema15: -0.06, cvd5m: -2, pApex: 0.3, prevHrHigh: 46000, prevHrLow: 44000, macroBias: "STRONG 15M-1H DOWNTREND", events: [], at: now };
      Object.assign(KASK, { ya: 40, na: 61, yb: 39, nb: 60, at: now, ticker: "KXBTC15M-TC" });
      A.cd = { type: "BUY NO", start: now - 1000, reason: "@ 61¢", exec: false }; render4(); out.seedBlock = { s: $("side4").textContent, a: $("meta4a").textContent };
      C.seed = { side: "NO", forWindow: ws + W }; render4(); out.seedWith = $("meta4b").textContent;
      now = ws + W + 300000; A.at = A.macro.at = KASK.at = now; C.tick(now); render4(); out.afterOpen = $("side4").textContent;
      // SCAN: its surge tag feeds APEX; its own alert only for a 25-38¢ bounce while APEX is neutral and the checks pass
      D2 = { at: now, lines: ["", "", "10:00 UP 61% [Volume Breakdown]"], pUp: 40 }; C.tick(now); out.surge = C.scanSurge && C.scanSurge.side; render4(); out.surgeEv = $("meta4b").textContent; out.l2 = $("meta4c2").textContent;
      A.cd = null; A.pApex = 0.5; A.macro.pApex = 0.5; Object.assign(KASK, { ya: 30, yb: 29, na: 71, nb: 70, at: now });
      D2 = { at: now, signal: "UP", signalKind: "bounce", signalAt: now - 10000, signalConf: 31, signalPrice: 45300, lines: [] };
      render4(); C.tick(now); out.alert = { hidden: $("scanTag").hidden, txt: $("scanTag").textContent, go: $("scanTag").classList.contains("go") }; out.saidAlert = said.splice(0);
      C.tick(now + 1000); out.saidAgain = said.splice(0);
      C.apexBusy = true; C.scanCheck(now); out.busy = $("scanTag").textContent;
      C.apexBusy = false; KASK.ya = 45; KASK.yb = 44; C.scanCheck(now); out.pricey = $("scanTag").textContent;
      D2 = { ...D2, signalKind: "call" }; KASK.ya = 30; KASK.yb = 29; C.scanCheck(now); out.call = $("scanTag").textContent;
      Date.now = real; delete window.speechSynthesis; LOCK = keepLock; D2 = keepD2; C.seed = null; C.nextBias = null; C.apexBusy = false;
      for (const k of Object.keys(A)) delete A[k]; Object.assign(A, keep); A.at = Date.now(); POS = null; savePos(); render4(); render2(); C.tick(Date.now());
      return out;
    });
    ok(cx.open === "OPEN" && cx.main === "MAIN" && cx.close === "CLOSE" && cx.spot && cx.spotOff, "COORDINATOR: the round's phases (OPEN 15:00-13:45 · MAIN · CLOSE last 60 s, Hit-and-Run box spotlighted)");
    ok(cx.next && cx.next.side === "YES" && / CLOSE · Next: UP/.test(cx.closeLine), `…in the last 60 s the Hit-and-Run's UP/DOWN for the next round is saved (${cx.closeLine})`);
    ok(cx.seed === "YES" && / OPEN · Seed: UP/.test(cx.openLine), `…and the new round opens with it as APEX's seed (${cx.openLine})`);
    ok(cx.seedBlock.s === "⛔ BUY NO" && /against the opening seed \(Hit-and-Run said UP for this round\)/.test(cx.seedBlock.a), `…APEX calls against the seed wait (${cx.seedBlock.a})`);
    ok(/\(\+2% bots\)/.test(cx.seedWith), `…calls with the seed get +2% (${cx.seedWith.slice(0, 70)}…)`);
    ok(cx.afterOpen.startsWith("⏳ BUY NO") || cx.afterOpen.startsWith("🚀 BUY NO") || cx.afterOpen === "SCANNING" || cx.afterOpen.startsWith("⛔"), `…the seed only applies to the opening (${cx.afterOpen})`);
    ok(cx.surge === "NO" && /\| Scan ▼/.test(cx.l2), `SCAN's surge tag feeds APEX (${cx.l2})`);
    ok(cx.alert.go && !cx.alert.hidden && cx.alert.txt === "🔔 ALERT 30¢" && cx.saidAlert.includes("Scan bounce. Buy up now, 30 cents.") && cx.saidAgain.length === 0,
      `…SCAN's own alert: a 30¢ bounce while APEX is neutral and the checks pass, said once (${cx.alert.txt})`);
    ok(cx.busy === "📡 radar" && cx.pricey === "📡 radar" && cx.call === "📡 radar", "…otherwise its calls are radar only (APEX busy, outside 25-38¢, or not a bounce)");
    ok(gx.macroSilent.s.startsWith("⏳ SELL YES") || gx.macroSilent.s.startsWith("🚀 SELL YES"), "…if V2 goes silent, the micro sell check alone can still get you out");
    ok(gx.silentBlocks.s === "⛔ BUY YES" && /macro layer silent/.test(gx.silentBlocks.a), "…but no buys without the macro layer");
    ok(/Apex: micro \+ macro/.test(gx.h4) && /MACRO \(V2\) allows YES/.test(gx.panel) && /Macro trend 5m slope/.test(gx.panel) && /MACRO: MACRO V2 LEARNED/.test(gx.log), "tapping the box shows both layers' numbers and both event feeds");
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
