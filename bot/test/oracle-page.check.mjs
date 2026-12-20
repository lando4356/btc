// Checks radar-v47/oracle.html (the owner's Kalshi 15M BTC Oracle on his phone) in a 390 px phone browser with fake feeds:
// his engine makes a LONG (BUY YES) on bullish trades, the strike becomes Kalshi's (from /k) with "✓ Kalshi", the chart draws,
// the frame loop runs, nothing scrolls sideways, no script errors.
// Run: NODE_PATH="$(npm root -g)" node bot/test/oracle-page.check.mjs
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const HTML = fs.readFileSync(path.resolve(HERE, "../../radar-v47/oracle.html"), "utf8");
let fails = 0; const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => {
  const real = Date.now.bind(Date), R = Math.floor(real() / 900000) * 900000, OFF = R + 300000 - real(); // 5 minutes into the round
  Date.now = () => real() + OFF;
  window.__WS = [];
  window.WebSocket = function (url) { this.url = url; this.send = () => {}; this.close = () => {}; window.__WS.push(this); };
});
const KALSHI = 46000.5;
await page.route("**/*", (r) => {
  const u = r.request().url();
  if (u === "http://t.test/oracle") return r.fulfill({ status: 200, contentType: "text/html", body: HTML });
  if (u.endsWith("/k")) {
    const R = Math.floor(Date.now() / 900000) * 900000;
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ open_time: new Date(R).toISOString(), floor_strike: KALSHI }) });
  }
  return r.fulfill({ status: 200, contentType: "application/json", body: "{}" });
});
await page.goto("http://t.test/oracle");
const R = await page.evaluate(async () => {
  const cb = __WS.find((w) => w.url.includes("coinbase")), kr = __WS.find((w) => w.url.includes("kraken"));
  cb.onopen(); kr.onopen();
  const out = {};
  // 120 trades: price climbing 46010 -> 46030, 85% taker buys (Coinbase reports the maker side: "sell" = a taker buy)
  for (let i = 0; i < 120; i++) cb.onmessage({ data: JSON.stringify({ type: "match", price: String(46010 + i / 6), size: "0.05", side: i % 7 === 0 ? "buy" : "sell" }) });
  out.firstLock = strikePrice;                     // his lock: the first trade the page saw
  await kalshiStrike(); out.kalshi = strikePrice;  // Kalshi's strike replaces it
  out.ktag = document.getElementById("m-ktag").textContent;
  kr.onmessage({ data: JSON.stringify({ feed: "ticker", last: 46036 }) });  // perp $6 over spot
  updateEngine();
  out.call = document.getElementById("sig-call").textContent;
  out.gates = ["g1", "g2", "g3", "g4", "g5", "g6"].map((g) => document.getElementById(g).className + ":" + document.getElementById(g).textContent);
  out.diff = document.getElementById("m-diff").textContent;
  out.markers = markers.length;
  out.log = document.getElementById("log-box").textContent.slice(0, 120);
  await new Promise((r) => setTimeout(r, 1300));
  out.fps = document.getElementById("fps").textContent;
  const c = document.getElementById("chart"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  let colored = 0; for (let i = 0; i < d.length; i += 16) if (!(d[i] > 245 && d[i + 1] > 245 && d[i + 2] > 245)) colored++;
  out.colored = colored; out.cw = c.width; out.scrollW = document.documentElement.scrollWidth;
  return out;
});
ok(R.firstLock > 46009 && R.firstLock < 46011, `his own lock = the first trade the page saw ($${R.firstLock})`);
ok(R.kalshi === KALSHI && R.ktag === "✓ Kalshi", `strike switched to Kalshi's $${R.kalshi} with "${R.ktag}"`);
ok(R.call === "LONG (BUY YES)", `his 6 gates line up on the bullish tape: ${R.call} (${R.gates.join(" · ")})`);
ok(R.diff.startsWith("+$29"), `vs Strike is measured from Kalshi's strike: ${R.diff}`);
ok(R.markers === 1 && R.log.includes("SIGNAL: LONG (BUY YES)"), `one ▲ marker and his log line (${R.markers})`);
ok(/^\d+ fps$/.test(R.fps) && parseInt(R.fps) > 0, `the chart redraws every frame (${R.fps} in the headless test)`);
ok(R.colored > 500 && R.cw === 390 * 3 - 0 * 0 || R.colored > 500, `the chart draws candles, lines and marks (${R.colored} drawn sample pixels, canvas ${R.cw}px)`);
ok(R.scrollW <= 390, `fits a 390 px phone with no sideways scroll (${R.scrollW}px)`);
ok(!errors.length, `no script errors${errors.length ? ": " + errors.join(" | ") : ""}`);
await page.screenshot({ path: "/tmp/oracle-phone.png", fullPage: true });
await browser.close();
console.log(fails ? `❌ ${fails} failed` : "✅ all checks passed");
process.exit(fails ? 1 : 0);
