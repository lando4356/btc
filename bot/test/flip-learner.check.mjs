// Checks the radar page's flip learner (radar-v47/index.html) after it got live readings (Dec 20): all-source $ volume
// flow 15 s / 1 m, volume surge, futures lead 10 s, futures move 30 s, 3 s momentum. Same question and same learning as
// before; an older 9-reading brain keeps its weights. Fake feeds in a phone-size browser, no network.
// Run: NODE_PATH="$(npm root -g)" node bot/test/flip-learner.check.mjs
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";
import * as core from "../../flip/core.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), PAGE = fs.readFileSync(path.resolve(HERE, "../../radar-v47/index.html"), "utf8");
let fails = 0; const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
const page = await browser.newPage({ viewport: { width: 440, height: 956 } });
const errors = []; page.on("pageerror", (e) => errors.push(e.message + " @ " + String(e.stack).split("\n").slice(1, 3).join(" ")));
const OLD = [0.1, 2.5, -0.3, 0.2, 0.4, 0.1, 0.3, 0.2, 0.05];
await page.addInitScript((old) => {
  localStorage.setItem("btcModel", JSON.stringify({ w: old, n: 42 }));
  window.WebSocket = function () { this.readyState = 1; this.send = () => {}; this.close = () => {}; };
}, OLD);
let BRAIN = null; // what /model/latest?name=flip answers (the nonstop learner's brain)
await page.route("**/*", (r) => { const u = new URL(r.request().url());
  if (u.host === "t.test" && (u.pathname === "/" || u.pathname === "/index.html")) return r.fulfill({ status: 200, contentType: "text/html", body: PAGE });
  if (u.pathname === "/model/latest" && u.searchParams.get("name") === "flip") return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(BRAIN ? { latest: { postedAt: Date.now() - 5000, flip: BRAIN } } : { latest: null }) });
  if (u.pathname === "/books") return r.fulfill({ status: 503, body: "" });
  return r.fulfill({ status: 200, contentType: "application/json", body: "{}" }); });
await page.goto("http://t.test/");
await page.waitForTimeout(800);
const R = await page.evaluate((old) => {
  const out = {}; out.kept = MW.length === 15 && old.every((w, i) => Math.abs(MW[i] - w) < 1e-12) && MW.slice(9).every((w) => w === 0); out.n = MN;
  // price $40 under the strike (a flip = UP); the last 60 s: price climbing, buyers in charge, futures moving first
  const now = Date.now(), strike = 46040, base = 46000;
  hist.length = 0; for (let k = 120; k >= 0; k--) hist.push({ t: now - k * 1000, p: base - k * 0.15 });
  for (let k = 0; k < 60; k++) trades.push({ t: now - k * 500, sz: 0.05, buy: k % 4 !== 0, ex: "coinbase" });
  VB.length = 0; const s0 = Math.floor(now / 1000);
  for (let k = 300; k >= 0; k--) VB.push({ s: s0 - k, d: { coinbase: k < 15 ? [9000, 2000] : [1500, 1500], okx: k < 15 ? [6000, 1000] : [1000, 1000] } });
  perp.length = 0; for (let k = 40; k >= 0; k--) perp.push({ t: now - k * 1000, p: base + 4 - k * 0.6 }); perpOk = true;
  const f = feats(base, strike, 400, now); out.len = f.x.length; out.live = f.x.slice(9).map((v) => +v.toFixed(3)); out.L = { f15: f.L.f15, surge: f.L.surge, lead: f.L.lead, pm: f.L.pm };
  // same price below a strike ABOVE -> pointing toward a flip is positive; mirror: price ABOVE the strike, the same tape points AWAY
  const g = feats(base, 45960, 400, now); out.mirror = g.x.slice(9).map((v) => +v.toFixed(3));
  learner(base, strike, 400, now, false); out.card = document.getElementById("fl2").textContent;
  out.state = { hist: hist.slice(), trades: trades.slice(), szs: szs.slice(), VB: JSON.parse(JSON.stringify(VB)), perp: perp.slice(), perpOk, candleVol };
  out.pageX = feats(base, strike, 400, now).x; out.now = now; out.vol = vol();
  return out;
}, OLD);
ok(R.kept && R.n === 42, "an older 9-reading brain keeps its weights; the 6 new readings start at 0");
ok(R.len === 15, `15 readings (9 as before + 6 live): ${R.len}`);
ok(R.live[0] > 0.4 && R.live[1] > 0.1 && R.live[2] > 0.3 && R.live[3] > 0 && R.live[4] > 0 && R.live[5] > 0, `buyers + futures moving toward the strike all read positive: ${R.live.join(", ")}`);
ok(R.mirror[0] < -0.4 && R.mirror[3] < 0 && R.mirror[4] < 0 && R.mirror[5] < 0, `same tape with price above the strike reads negative (away from a flip): ${R.mirror.join(", ")}`);
ok(/Live: volume 15s \d+% toward the strike .* surge [\d.]+x .* futures lead [+−]\$\d+ .* futures 30s [+−]\$\d+/.test(R.card), `card shows the live readings: ${R.card.slice(R.card.indexOf("Live:"))}`);
// the GitHub learner (flip/core.mjs) reads the same numbers from the same market (its vol() reads the clock, so give it the page's)
{ const S = R.state, now = R.now; const realNow = Date.now; Date.now = () => now;
  const x = core.feats(S, 46000, 46040, 400, now).x; Date.now = realNow;
  const diff = Math.max(...x.map((v, i) => Math.abs(v - R.pageX[i])));
  ok(x.length === 15 && diff < 1e-9, `GitHub learner = page: same 15 readings on the same market (biggest difference ${diff.toExponential(1)})`); }
// the nonstop brain: when it's posted, the page uses its weights and shows how it's doing (and stops learning on its own)
BRAIN = { w: [0.2, 2.8, -0.2, 0.1, 0.3, 0.2, 0.2, 0.1, 0.05, 0.4, 0.3, 0.2, 0.5, 0.3, 0.1], n: 123456, res: Array.from({ length: 2400 }, (_, i) => [0.3, 0.25, i % 4 === 0 ? 1 : 0]), trusted: true, flips: 0.25, bl: 0.18, bb: 0.19, base: 0.1875, hiN: 40, hiHit: 0.6, learnedThisRun: 9000, feeds: 5, perp: true };
const S2 = await page.evaluate(async (w) => { await pullShared(); const now = Date.now(); learner(46000, 46040, 400, now, false);
  const f = feats(46000, 46040, 400, now); return { used: !!SHARED, pl: flNow.pl, want: 1 / (1 + Math.exp(-w.reduce((a, b, i) => a + b * f.x[i], 0))), ok: flNow.ok, card: document.getElementById("fl3").textContent, pend: PEND.length }; }, BRAIN.w);
ok(S2.used && Math.abs(S2.pl - Math.min(S2.want, 1)) < 1e-9 && S2.ok === true, `page uses the nonstop brain's weights (${S2.pl.toFixed(3)}) and its trusted flag`);
ok(/Learning nonstop on GitHub, every second: 123,456 answers learned/.test(S2.card) && S2.pend === 0, `card: ${S2.card.slice(0, 120)}…; no local learning`);
ok(errors.length === 0, `no script errors${errors.length ? ": " + errors.slice(0, 3).join(" | ") : ""}`);
await browser.close();
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
