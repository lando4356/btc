// Checks radar-v47/calls.html (BTC Calls: our chart with the owner's Bucko settings) with fake Coinbase candles.
// Run: NODE_PATH="$(npm root -g)" node bot/test/calls-page.check.mjs   (needs Playwright + Chrome; not part of the paper-bot Action)
// Passes when:
//   rules:  the defaults are the Bucko settings (swing 2/2, 4 candles apart, Liquidity OR Exhaustion, 5-candle anti-whipsaw,
//           swing stop, 1.5 reward:risk, ATR 14, body 0.6, big candle 1.2 ATR, Bias Alignment OFF);
//           a big-volume break WITH the trend -> LONG / SHORT; the same break AGAINST the trend -> a call with Bias Alignment off,
//           none with it on; a liquidity sweep -> REV (none with REV off); a stretched hammer -> REV from exhaustion;
//           Asia isn't skipped (just one point lower); a squeeze reads as chop; FVGs are found and close when filled;
//           across every run: calls 4+ candles apart, no opposite call within 5, chop costs exactly 2 points,
//           grades match scores, stops 0.3-3 ATR on the right side, target = 1.5x the stop distance.
//   page:   loads 1m + 1h candles, fills the HUD, the 15-minute window (price to beat, gap), the typed-in price to beat,
//           settings start on the Bucko values and Reset brings them back, scorecard, chart drawn, switches to 15m,
//           no script errors, and nothing is wider than a 360px phone.
//   whales: the 🐋 card shows this window's big Polymarket bets (Up vs Down) from /pm/whales, a WHALE CALL that shows up
//           while the page is open sounds the banner (ones already there at load don't), the last window's calls are
//           scored on this phone, and the whale settings start on $2,000 calls / $500 bets / on.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(HERE, "../../radar-v47"), FILE = path.join(DIR, "calls.html");
const html = fs.readFileSync(FILE, "utf8");
const BK = new Function(html.slice(html.indexOf("const BK = (() => {"), html.indexOf("window.BK = BK;")) + "; return BK;")();

let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? "✅" : "❌"} ${msg}`); if (!cond) fails++; };

// ---------- fake candles ----------
const TF = 300000;
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
// 5-minute candles on a steady trend (dir +1 up / -1 down), ending with a push to a swing extreme and a shallow pullback.
// Volume sits a little under its average, so only the candles we add on top have strong volume.
function build({ n = 800, endUtcHour = 15, dir = 1, slope = 2.5, pull = 2, pullStep = 6, compress = 0, seed = 7 } = {}) {
  const r = rng(seed), end = Date.UTC(2026, 11, 7, endUtcHour, 0, 0), t0 = end - n * TF, out = [];
  let p = 47000;
  const push = (o, c, wick) => { out.push({ t: t0 + out.length * TF, o, h: Math.max(o, c) + wick, l: Math.min(o, c) - wick, c, v: 1000 - out.length * 0.5 }); };
  const baseN = n - (pull + 2);
  for (let i = 0; i < baseN; i++) {
    const small = compress && i > baseN - compress;
    const o = p, c = p + dir * slope * (small ? 0.1 : 1) + (r() - 0.5) * (small ? 1 : 8);
    push(o, c, small ? 0.5 + r() : 5 + r() * 8); p = c;
  }
  push(p, p + dir * 8, 9); p += dir * 8;
  push(p, p + dir * 2, 9); p += dir * 2;
  for (let k = 0; k < pull; k++) { push(p, p - dir * pullStep, 9); p -= dir * pullStep; }
  return out;
}
// a random walk that keeps switching between up, down and flat stretches (lots of calls both ways)
function walk({ n = 900, seed = 3 } = {}) {
  const r = rng(seed), t0 = Date.UTC(2026, 11, 5, 0, 0, 0), out = []; let p = 47000, drift = 0;
  for (let i = 0; i < n; i++) {
    if (i % 40 === 0) drift = (r() - 0.5) * 12;
    const o = p, big = r() < 0.08, c = p + drift + (r() - 0.5) * (big ? 60 : 16);
    out.push({ t: t0 + i * TF, o, h: Math.max(o, c) + r() * 8, l: Math.min(o, c) - r() * 8, c, v: 500 + r() * 800 + (big ? 1500 : 0) }); p = c;
  }
  return out;
}
// 1-hour candles built from the 5-minute ones, plus 60 earlier hours on the same trend (for the 50 EMA)
function hourly(c5) {
  const m = new Map();
  for (const b of c5) { const t = Math.floor(b.t / 3600000) * 3600000, x = m.get(t); if (!x) m.set(t, { ...b, t }); else { x.h = Math.max(x.h, b.h); x.l = Math.min(x.l, b.l); x.c = b.c; x.v += b.v; } }
  const out = [...m.values()].sort((a, b) => a.t - b.t), dir = Math.sign(c5[c5.length - 1].c - c5[0].c) || 1, pre = [];
  let q = out[0].o - dir * 30 * 60;
  for (let k = 60; k > 0; k--) { pre.push({ t: out[0].t - k * 3600000, o: q, h: Math.max(q, q + dir * 30) + 10, l: Math.min(q, q + dir * 30) - 10, c: q + dir * 30, v: 12000 }); q += dir * 30; }
  return pre.concat(out);
}
const runs = [];
function run(c, opt = {}) { const R = BK.run(c, hourly(c), TF, opt); runs.push({ R, opt: Object.assign({}, BK.DEF, opt), c }); return R; }
function lastSig(c, opt = {}) { const R = run(c, opt), s = R.sig[R.sig.length - 1]; return s && s.i === c.length - 1 ? s : null; }
const next = (c, o, h, l, cl, vMult = 3) => c.concat([{ t: c[c.length - 1].t + TF, o, h, l, c: cl, v: c[c.length - 1].v * vMult }]);
// one big candle that closes just past the last swing high (side +1) or swing low (side -1), on 3x volume
function addBreak(c, side) {
  const R = BK.run(c, hourly(c), TF), i = c.length - 1, A = R.A[i], last = c[i];
  const lvl = side > 0 ? R.SH[i] : R.SL[i], o = last.c, cl = lvl + side * 0.6 * A;
  return next(c, o, Math.max(o, cl) + 1, Math.min(o, cl) - 1, cl);
}
const desc = s => s ? `${s.type === "rev" ? "REV" : s.side > 0 ? "LONG" : "SHORT"} ${s.grade} ${s.score}/11${s.why ? " · " + s.why : ""}` : "none";

// ---------- the rules ----------
const D = BK.DEF;
ok(D.swL === 2 && D.swR === 2 && D.minGap === 4 && D.revGate === "liqOrExh" && D.whip === 5 && D.exhAtr === 1.5 && D.wickMult === 1.2
  && D.slMode === "swing" && D.rr === 1.5 && D.atrLen === 14 && D.minBody === 0.6 && D.dispMult === 1.2 && D.biasAlign === false,
  "defaults = the Bucko settings (2 2 · 4 · Liquidity OR Exhaustion · 5 · 1.5 1.2 · Swing Based · 1.5 · 14 · 0.6 · 1.2 · Bias Alignment off)");

const longWith = lastSig(addBreak(build({ dir: 1 }), 1));
ok(longWith && longWith.side === 1 && longWith.type === "trend" && longWith.withTrend, `uptrend + big-volume break of the swing high -> LONG (${desc(longWith)})`);
ok(longWith && longWith.sl < longWith.entry && Math.abs((longWith.tp - longWith.entry) - 1.5 * (longWith.entry - longWith.sl)) < 1e-6, "LONG: stop below entry, target 1.5x the stop distance above");
const shortWith = lastSig(addBreak(build({ dir: -1 }), -1));
ok(shortWith && shortWith.side === -1 && shortWith.type === "trend" && shortWith.withTrend, `downtrend + big-volume break of the swing low -> SHORT (${desc(shortWith)})`);

const againstC = addBreak(build({ dir: -1 }), 1);
const againstOff = lastSig(againstC, { minScore: 6 }), againstOn = lastSig(againstC, { minScore: 6, biasAlign: true });
ok(againstOff && againstOff.side === 1 && !againstOff.withTrend, `downtrend + big green break of the swing high, Bias Alignment OFF -> LONG anyway (${desc(againstOff)})`);
ok(!againstOn, "…and nothing with Bias Alignment ON");
ok(againstOff && longWith && againstOff.score < longWith.score, `the against-trend call grades lower than the with-trend one (${againstOff ? againstOff.score : "?"} vs ${longWith ? longWith.score : "?"})`);

{ // liquidity sweep: poke under the last swing low and close back above it, green, on 3x volume
  const c = build({ dir: -1 }), R = BK.run(c, hourly(c), TF), i = c.length - 1, A = R.A[i], lvl = R.SL[i], o = c[i].c, cl = o + 0.3 * A;
  const sw = next(c, o, cl + 1, lvl - 0.5 * A, cl);
  const rev = lastSig(sw, { minScore: 6 });
  ok(rev && rev.side === 1 && rev.type === "rev" && /sweep/.test(rev.why), `downtrend + sweep of the swing low that closes back above it -> REV ▲ (${desc(rev)})`);
  ok(!lastSig(sw, { minScore: 6, revGate: "off" }), "…and nothing with REV calls off");
  ok(rev && rev.sl < lvl - 0.5 * A + 1e-9 && rev.sl < rev.entry, "REV stop goes past the sweep wick");
}
{ // exhaustion: five big red candles stretch price far under the 21 line, then a hammer
  let c = build({ dir: -1 }); const R0 = BK.run(c, hourly(c), TF), A = R0.A[c.length - 1];
  for (let k = 0; k < 5; k++) { const o = c[c.length - 1].c, cl = o - 1.3 * A; c = next(c, o, o + 1, cl - 1, cl, 2); }
  const o = c[c.length - 1].c, cl = o + 0.2 * A, ham = next(c, o, cl + 0.1 * A, o - 1.6 * A, cl, 2);
  const ex = lastSig(ham, { minScore: 5, revGate: "exh" });
  ok(ex && ex.side === 1 && ex.type === "rev" && ex.why === "exhaustion", `stretched 1.5+ ATR under the 21 line + hammer -> REV ▲ from exhaustion (${desc(ex)})`);
  ok(!lastSig(ham, { minScore: 5, revGate: "liq" }), "…and nothing when REV is set to liquidity sweeps only");
}
{
  const asia = lastSig(addBreak(build({ dir: 1, endUtcHour: 3 }), 1), { minScore: 6 });
  ok(asia && longWith && asia.side === 1 && asia.score === longWith.score - 1, `the same break at 3 AM UTC (Asia) still calls, one point lower (${desc(asia)})`);
}
{
  const c = build({ dir: 1, compress: 70 }), R = run(c);
  const sq = R.rows.slice(c.length - 44, c.length - 4), k = sq.filter(r => r.chop).length;
  ok(k >= sq.length * 0.8, `a squeezed, low-volatility stretch reads as chop (${k} of ${sq.length} candles)`);
}
{ // FVG: a gap between candle 1's high and candle 3's low, closed once price trades back through it
  let c = build({ n: 200, dir: 1 }); const R0 = BK.run(c, hourly(c), TF), A = R0.A[c.length - 1], h0 = c[c.length - 1].h;
  c = next(c, h0 - 2, h0 + 3 * A, h0 - 3, h0 + 2.8 * A, 2);
  const lowGap = h0 + 0.8 * A; c = next(c, h0 + 2.8 * A, h0 + 3.4 * A, lowGap, h0 + 3.2 * A, 1);
  const f = BK.run(c, hourly(c), TF).fvg.slice(-1)[0];
  ok(f && f.dir === 1 && Math.abs(f.bot - h0) < 1e-9 && Math.abs(f.top - lowGap) < 1e-9 && f.end == null, "3-candle gap -> FVG ↑ box from candle 1's high to candle 3's low");
  c = next(c, h0 + 3.2 * A, h0 + 3.3 * A, h0 - 1, h0 + 0.5 * A, 1);
  const f2 = BK.run(c, hourly(c), TF).fvg.find(z => z.i === f.i && z.dir === 1);
  ok(f2 && f2.end === c.length - 1, "…and it closes when price trades back through it");
}
for (const seed of [3, 11, 23, 37, 51, 77]) for (const opt of [{}, { minScore: 6 }, { minScore: 6, biasAlign: true }, { minScore: 6, slMode: "atr", rr: 2 }]) run(walk({ seed }), opt);
for (const seed of [11, 23]) for (const dir of [1, -1]) run(build({ dir, seed, n: 900, slope: 1 + seed % 3 }), { minScore: 6 });

let total = 0, bad = { gap: 0, whip: 0, chop: 0, grade: 0, min: 0, stretch: 0, bias: 0, stop: 0, target: 0 }, sides = new Set(), types = new Set();
for (const { R, opt } of runs) {
  let prev = null;
  for (const s of R.sig) {
    total++; sides.add(s.side); types.add(s.type);
    const r = R.rows[s.i], A = R.A[s.i], risk = (s.entry - s.sl) * s.side;
    if (prev && s.i - prev.i < opt.minGap) bad.gap++;
    if (prev && prev.side !== s.side && s.i - prev.i < opt.whip) bad.whip++;
    if (s.score !== s.raw - (s.chop ? 2 : 0)) bad.chop++;
    if (s.grade !== BK.GRADE(s.score)) bad.grade++;
    if (s.score < opt.minScore) bad.min++;
    if (s.type === "trend" && (s.side > 0 ? r.extL : r.extS) > opt.maxExt) bad.stretch++;
    if (opt.biasAlign && !s.withTrend) bad.bias++;
    if (!(risk >= 0.3 * A - 1e-9 && risk <= 3 * A + 1e-9)) bad.stop++;
    if (Math.abs((s.tp - s.entry) * s.side - opt.rr * risk) > 1e-6) bad.target++;
    prev = s;
  }
}
ok(total > 50 && sides.size === 2 && types.size === 2 && Object.values(bad).every(v => v === 0),
  `across ${total} calls (both sides, both kinds): spacing, anti-whipsaw, chop penalty, grades, stops and targets all hold ${JSON.stringify(bad)}`);

// ---------- the page in Chrome ----------
let chromium;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch (e) { console.log("⚠️  Playwright not found: page checks skipped (set NODE_PATH=\"$(npm root -g)\")"); }
if (chromium) {
  const srv = http.createServer((q, r) => { // serve the folder like Cloudflare does
    const f = path.join(DIR, decodeURIComponent(new URL(q.url, "http://x").pathname));
    if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { "Content-Type": f.endsWith(".html") ? "text/html; charset=utf-8" : "text/plain" }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const now = Date.now();
  const fake = (g, n) => { // Coinbase format, newest first: up, down and flat stretches with some big-volume candles, ending at the current candle
    const out = [], end = Math.floor(now / (g * 1000)) * g; let p = 47000, drift = 0; const r = rng(g);
    for (let k = n - 1; k >= 0; k--) {
      if (k % 40 === 0) drift = (r() - 0.5) * 12;
      const t = end - k * g, o = p, big = r() < 0.08, c = p + drift + (r() - 0.5) * (big ? 60 : 16);
      out.push([t, Math.min(o, c) - r() * 8, Math.max(o, c) + r() * 8, o, c, 50 + r() * 80 + (big ? 150 : 0)]); p = c;
    }
    return out.reverse();
  };
  const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
  const page = await browser.newPage({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 });
  const errors = [], asked = [];
  page.on("pageerror", e => errors.push(String(e)));
  page.on("console", m => { if (m.type() === "error" && !/WebSocket|ERR_|Failed to load/.test(m.text())) errors.push(m.text()); });
  await page.route(/api\.exchange\.coinbase\.com/, r => {
    const u = new URL(r.request().url()), g = +u.searchParams.get("granularity"); asked.push(g);
    const end = Date.parse(u.searchParams.get("end")), all = fake(g, 1500).filter(x => x[0] * 1000 <= end).slice(0, 290);
    r.fulfill({ json: all, headers: { "Access-Control-Allow-Origin": "*" } });
  });
  let wsRoute = null;
  await page.routeWebSocket(/coinbase/, ws => { wsRoute = ws; ws.onMessage(() => {}); }); // live trades are sent by the test below
  // Polymarket bets for the whale card, through our worker's /pm/whales (built with the worker's own code)
  const { whaleReport } = await import("../../worker/whales.js");
  const wStart = Math.floor(Date.now() / 900000) * 900000, nowSec = Math.floor((Date.now() - wStart) / 1000);
  const wtr = (start, sec, outcome, side, price, size, name) => ({ timestamp: Math.floor(start / 1000) + sec, outcome, side, price, size, name });
  const whaleRows = [wtr(wStart, Math.max(0, nowSec - 40), "Up", "BUY", 0.6, 2000, "bigfish"), wtr(wStart, Math.max(0, nowSec - 20), "Down", "BUY", 0.45, 1600, "orca")];
  const prevCalls = whaleReport([wtr(wStart - 900000, 100, "Up", "BUY", 0.5, 5000, "humpback")], wStart - 900000).calls;
  await page.route(/\/pm\/whales/, r => r.fulfill({ json: { ...whaleReport(whaleRows, wStart), prev: { start: wStart - 900000, winner: "Up", calls: prevCalls } } }));
  await page.goto(`http://127.0.0.1:${srv.address().port}/calls.html`);
  await page.waitForFunction(() => window.__calls && window.__calls().bars > 300, null, { timeout: 15000 });
  await page.waitForTimeout(1200);
  let st = await page.evaluate(() => window.__calls());
  ok(st.tf === 60 && asked.includes(60) && asked.includes(3600), `opens on 1-minute candles like the Bucko chart, plus 1-hour (${st.bars} closed 1m candles)`);
  ok(["BULL", "BEAR", "MIXED"].includes(st.hud[0]) && ["Asia", "London", "New York"].includes(st.hud[1]) && /x$|—/.test(st.hud[2]) && /^(READY|CHOP|WAIT \d+)$/.test(st.hud[3]),
    `top panel filled: ${st.hud.join(" · ")}`);
  ok(/–/.test(st.win[0]) && /^\$\d/.test(st.win[1]) && /\$/.test(st.win[2]) && /Coinbase/.test(st.win[3]), `15-min window: ${st.win[0]}, price to beat ${st.win[1]}, BTC ${st.win[2]}`);
  const typed = "$" + (parseFloat(st.win[1].replace(/[$,]/g, "")) + 12.5).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  page.once("dialog", d => d.accept(typed));
  await page.click("#wEdit");
  await page.waitForTimeout(300);
  st = await page.evaluate(() => window.__calls());
  ok(st.win[1] === typed && /typed in/.test(st.win[3]), `typing Polymarket's number sets the price to beat (${typed} -> ${st.win[1]})`);
  const opts = await page.evaluate(() => ["oBias", "oRev", "oGap", "oWhip", "oSl", "oRR", "oGrade", "oZones"].map(id => { const e = document.getElementById(id); return e.type === "checkbox" ? e.checked : e.value; }));
  ok(JSON.stringify(opts) === JSON.stringify([false, "liqOrExh", "4", "5", "swing", "1.5", "6", true]), `settings start on the Bucko values (${opts.join(", ")})`);
  await page.evaluate(() => { document.getElementById("set").open = true; });
  await page.click("#oBias");
  const on = await page.evaluate(() => window.__calls().opt.biasAlign);
  await page.click("#reset");
  const back = await page.evaluate(() => window.__calls().opt.biasAlign);
  ok(on === true && back === false, "Bias Alignment can be turned on, and Reset puts it back off");
  const sc = await page.$eval("#sc", t => t.rows.length);
  ok(sc >= 9, "scorecard filled (with/against trend and REV rows)");
  const wopt = await page.evaluate(() => ["oWhBurst", "oWhMin", "oWhale"].map(id => { const e = document.getElementById(id); return e.type === "checkbox" ? e.checked : e.value; }));
  ok(JSON.stringify(wopt) === JSON.stringify(["2000", "500", true]), `whale settings start on $2,000 calls, $500 bets, shown on the chart (${wopt.join(", ")})`);
  let wh = (await page.evaluate(() => window.__calls())).whale;
  ok(wh.up === "Up $1.2k" && wh.down === "Down $720" && /bigfish/.test(wh.list) && /orca/.test(wh.list) && /No whale call this window yet/.test(wh.call),
    `🐋 card: ${wh.up} vs ${wh.down}, bets listed, no call yet ("${wh.call}")`);
  ok(/On this phone: 1 of 1 whale calls right/.test(wh.score), `last window's whale call scored on this phone ("${wh.score.slice(0, 60)}…")`);
  ok(!/WHALE/.test(wh.banner), "no alert for whale calls that were already there when the page opened");
  whaleRows.push(wtr(wStart, Math.min(835, Math.max(0, Math.floor(nowSec / 5) * 5 - 5)), "Up", "BUY", 0.58, 4000, "megawhale"));
  await page.evaluate(() => whalePoll());
  await page.waitForTimeout(300);
  wh = (await page.evaluate(() => window.__calls())).whale;
  ok(/🐋 WHALE CALL · UP · \$2\.3k on Up at 58¢/.test(wh.banner) && /^🐋 UP · \$2\.3k on Up at 58¢/.test(wh.call), `a new $2,320 Up bet sounds a WHALE CALL ("${wh.banner}")`);
  const px0 = (await page.evaluate(() => window.__calls())).price;
  for (let k = 0; k < 40; k++) wsRoute.send(JSON.stringify({ type: "match", price: String(px0 + k * 1.5), size: k % 4 === 0 ? "0.1" : "0.3", side: k % 4 === 0 ? "buy" : "sell", time: new Date().toISOString() }));
  await page.waitForTimeout(900);
  const fl = (await page.evaluate(() => window.__calls())).flow;
  ok(fl[0] === "Buy 90%" && fl[1] === "Sell 10%", `volume box: up-tick trades count as buys (${fl[0]} · ${fl[1]} · ${fl[5]})`);
  ok(/^[▲▼]?[+−]\$\d/.test(fl[2]) && /^[▲▼]?[+−]\$\d/.test(fl[3]), `momentum box: 1m ${fl[2]} · 5m ${fl[3]} ${fl[4]}`);
  const box = await page.evaluate(() => { const w = document.getElementById("cvwrap").getBoundingClientRect(), o = document.getElementById("ovl").getBoundingClientRect(); return o.left >= w.left && o.right <= w.right - 60 && o.top >= w.top && o.bottom <= w.top + 70; });
  ok(box, "both boxes sit in the chart's top-left corner, clear of the price scale");
  ok(st.sig.length > 0, `calls show up on live-looking data (${st.sig.length} in the loaded history)`);
  const drawn = await page.evaluate(() => { const c = document.getElementById("cv"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 400) if (d[i] > 0) k++; return k; });
  ok(drawn > 200, "chart is drawn");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 360, `fits a 360px phone (page is ${wide}px wide)`);
  fs.mkdirSync("/tmp/calls-shots", { recursive: true });
  await page.evaluate(() => { document.getElementById("set").open = false; window.scrollTo(0, 0); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: "/tmp/calls-shots/calls-1m-top.png" }); // viewport shots: a full-page shot resizes the page and blanks the canvas
  await page.evaluate(() => document.getElementById("cvwrap").scrollIntoView());
  await page.waitForTimeout(400);
  await page.screenshot({ path: "/tmp/calls-shots/calls-1m-chart.png" });
  await page.click('#tfs [data-tf="900"]');
  await page.waitForFunction(() => window.__calls().tf === 900 && window.__calls().bars > 100, null, { timeout: 15000 });
  ok(asked.includes(900), "switches to 15-minute candles");
  await page.waitForTimeout(600);
  await page.screenshot({ path: "/tmp/calls-shots/calls-15m.png" });
  { // a phone that saved the old default (A + B only) before C grades became the default
    const p2 = await browser.newPage({ viewport: { width: 360, height: 780 } });
    await p2.route(/api\.exchange\.coinbase\.com/, r => r.fulfill({ json: [], headers: { "Access-Control-Allow-Origin": "*" } }));
    await p2.routeWebSocket(/coinbase/, ws => { ws.onMessage(() => {}); });
    await p2.addInitScript(() => { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("btcCalls", JSON.stringify({ tf: 60, opt: { biasAlign: false, revGate: "liqOrExh", minGap: 4, whip: 5, slMode: "swing", rr: 1.5, minScore: 8, zones: true } })); } });
    await p2.goto(`http://127.0.0.1:${srv.address().port}/calls.html`);
    await p2.waitForTimeout(500);
    const g1 = await p2.$eval("#oGrade", e => e.value);
    await p2.evaluate(() => { document.getElementById("set").open = true; }); await p2.selectOption("#oGrade", "8"); await p2.reload(); await p2.waitForTimeout(500);
    const g2 = await p2.$eval("#oGrade", e => e.value);
    ok(g1 === "6" && g2 === "8", `an old saved "A + B" moves to A + B + C once (${g1}), and choosing A + B again afterwards sticks (${g2})`);
    await p2.close();
  }
  ok(errors.length === 0, `no script errors${errors.length ? ": " + errors.join(" | ") : ""}`);
  await browser.close(); srv.close();
}

console.log(fails ? `\n${fails} check(s) failed` : "\nall checks passed");
process.exit(fails ? 1 : 0);
