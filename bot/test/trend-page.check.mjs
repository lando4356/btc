// Checks radar-v47/trend.html (the Trend Rider chart page) with fake Coinbase candles.
// Run: NODE_PATH="$(npm root -g)" node bot/test/trend-page.check.mjs   (needs Playwright + Chrome; not part of the paper-bot Action)
// Passes when:
//   rules:  a big-volume structure break WITH the trend -> LONG (and the mirror -> SHORT);
//           the same kind of break AGAINST the trend -> no signal; during the Asia session -> no signal (fires when Asia is allowed);
//           a squeezed, low-volatility stretch reads as chop;
//           across every run: no signal on a chop candle, none stretched past 2.5 ATR, none against the trend, none in Asia,
//           and never a new signal while the last one is still open.
//   page:   loads 5m + 1h candles, draws the chart, fills the HUD and scorecard, switches to 15m,
//           no script errors, and nothing is wider than a 360px phone.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.resolve(HERE, "../../radar-v47/trend.html");
const html = fs.readFileSync(FILE, "utf8");
const TR = new Function(html.slice(html.indexOf("const TR = (() => {"), html.indexOf("window.TR = TR;")) + "; return TR;")();

let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? "✅" : "❌"} ${msg}`); if (!cond) fails++; };

// ---------- fake candles ----------
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
// 5-minute candles on a steady trend (dir +1 up / -1 down), ending with a push to a swing extreme and a shallow pullback.
// Volume sits a little under its average the whole time, so only the breakout candle has strong volume.
function build({ n = 800, endUtcHour = 15, dir = 1, slope = 2.5, pull = 2, pullStep = 6, compress = 0, seed = 7, tf = 300000 } = {}) {
  const r = rng(seed), end = Date.UTC(2026, 11, 7, endUtcHour, 0, 0), t0 = end - n * tf, out = [];
  let p = 47000;
  const push = (o, c, wick) => { out.push({ t: t0 + out.length * tf, o, h: Math.max(o, c) + wick, l: Math.min(o, c) - wick, c, v: 1000 - out.length * 0.5 }); };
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
// one big candle that closes just past the last swing high (side +1) or swing low (side -1), on 3x volume
function addBreak(c5, side, opt) {
  const R = TR.run(c5, hourly(c5), 300000, opt), i = c5.length - 1, A = R.A[i], last = c5[i];
  const lvl = side > 0 ? R.SH[i] : R.SL[i], o = last.c, c = lvl + side * 0.6 * A;
  return c5.concat([{ t: last.t + 300000, o, h: Math.max(o, c) + 1, l: Math.min(o, c) - 1, c, v: last.v * 3 }]);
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
function lastSig(c, opt = {}) {
  const R = TR.run(c, hourly(c), 300000, opt), s = R.sig[R.sig.length - 1];
  runs.push({ R, opt: Object.assign({}, TR.DEF, opt), c });
  return s && s.i === c.length - 1 ? s : null;
}

// ---------- the rules ----------
const longWith = lastSig(addBreak(build({ dir: 1 }), 1));
ok(longWith && longWith.side === 1, `uptrend + big-volume break of the swing high -> LONG (${longWith ? longWith.grade + " " + longWith.score + "/7" : "none"})`);
ok(longWith && longWith.sl < longWith.entry && longWith.tp > longWith.entry && Math.abs((longWith.tp - longWith.entry) - 1.5 * (longWith.entry - longWith.sl)) < 1e-6, "LONG: stop below entry, target 1.5x the stop distance above");
const shortWith = lastSig(addBreak(build({ dir: -1 }), -1));
ok(shortWith && shortWith.side === -1, `downtrend + big-volume break of the swing low -> SHORT (${shortWith ? shortWith.grade + " " + shortWith.score + "/7" : "none"})`);
const against = lastSig(addBreak(build({ dir: -1 }), 1), { minScore: 5 });
ok(!against, "downtrend + big green candle breaking the swing high -> no LONG (against the trend), even with C grades allowed");
const asia = addBreak(build({ dir: 1, endUtcHour: 3 }), 1);
ok(!lastSig(asia), "same with-trend break at 3 AM UTC (Asia) -> no signal");
const asiaOn = lastSig(asia, { skipAsia: false });
ok(asiaOn && asiaOn.side === 1, "…and it fires when Asia is allowed");
{
  const c = build({ dir: 1, compress: 70 }), R = TR.run(c, hourly(c), 300000);
  runs.push({ R, opt: TR.DEF, c });
  const sq = R.rows.slice(c.length - 44, c.length - 4), k = sq.filter(r => r.chop).length; // the last 40 candles of a 70-candle squeeze, before the push at the end
  ok(k >= sq.length * 0.8, `a squeezed, low-volatility stretch reads as chop (${k} of ${sq.length} candles)`);
}
for (const seed of [11, 23, 37, 51]) for (const dir of [1, -1]) { // longer random runs for the always-true checks
  const c = build({ dir, seed, n: 900, slope: 1 + seed % 3 }), opt = seed % 2 ? {} : { minScore: 5 };
  runs.push({ R: TR.run(c, hourly(c), 300000, opt), opt: Object.assign({}, TR.DEF, opt), c });
}
let total = 0, bad = { chop: 0, stretch: 0, trend: 0, asia: 0, overlap: 0 };
for (const { R, opt, c } of runs) {
  let prevExit = -1;
  for (const s of R.sig) {
    total++;
    const r = R.rows[s.i], hr = new Date(c[s.i].t).getUTCHours();
    if (r.chop) bad.chop++;
    if ((s.side > 0 ? r.extL : r.extS) > opt.maxExt) bad.stretch++;
    if (opt.trendOnly && !(s.side > 0 ? r.tBull : r.tBear)) bad.trend++;
    if (opt.skipAsia && hr >= 0 && hr < 7) bad.asia++;
    if (s.i < prevExit || prevExit === null) bad.overlap++;
    prevExit = s.exitI;
  }
}
ok(total > 0 && Object.values(bad).every(v => v === 0), `across ${total} signals: none in chop, stretched, against the trend, in Asia, or on top of an open one ${JSON.stringify(bad)}`);

// ---------- the page in Chrome ----------
let chromium;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch (e) { console.log("⚠️  Playwright not found: page checks skipped (set NODE_PATH=\"$(npm root -g)\")"); }
if (chromium) {
  const now = Date.now();
  const fake = (g, n) => { // Coinbase format, newest first, a gentle uptrend ending at the current candle
    const out = [], end = Math.floor(now / (g * 1000)) * g; let p = 47000 - n * 2, r = rng(g);
    for (let k = n - 1; k >= 0; k--) { const t = end - k * g, o = p, c = p + 2 + (r() - 0.5) * 10; out.push([t, Math.min(o, c) - 5 - r() * 5, Math.max(o, c) + 5 + r() * 5, o, c, 100 + r() * 30]); p = c; }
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
  await page.routeWebSocket(/coinbase/, ws => { ws.onMessage(() => {}); }); // no live trades in the test
  await page.goto("file://" + FILE);
  await page.waitForFunction(() => window.__trend && window.__trend().bars > 100, null, { timeout: 15000 });
  await page.waitForTimeout(600);
  const st = await page.evaluate(() => window.__trend());
  ok(st.tf === 300 && asked.includes(300) && asked.includes(3600), `loads 5-minute and 1-hour candles (${st.bars} closed 5m candles)`);
  ok(["BULL", "BEAR", "MIXED"].includes(st.hud[0]) && st.hud[1] !== "—", `HUD filled: trend ${st.hud[0]}, state ${st.hud[1]}`);
  const sc = await page.$eval("#sc", t => t.rows.length);
  ok(sc >= 6, "scorecard filled");
  const drawn = await page.evaluate(() => { const c = document.getElementById("cv"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 400) if (d[i] > 0) k++; return k; });
  ok(drawn > 200, "chart is drawn");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 360, `fits a 360px phone (page is ${wide}px wide)`);
  fs.mkdirSync("/tmp/trend-shots", { recursive: true });
  await page.screenshot({ path: "/tmp/trend-shots/trend-5m.png", fullPage: true });
  await page.click('#tfs [data-tf="900"]');
  await page.waitForFunction(() => window.__trend().tf === 900 && window.__trend().bars > 100, null, { timeout: 15000 });
  ok(asked.includes(900), "switches to 15-minute candles");
  await page.waitForTimeout(400);
  await page.screenshot({ path: "/tmp/trend-shots/trend-15m.png" });
  ok(errors.length === 0, `no script errors${errors.length ? ": " + errors.join(" | ") : ""}`);
  await browser.close();
}

console.log(fails ? `\n${fails} check(s) failed` : "\nall checks passed");
process.exit(fails ? 1 : 0);
