// Checks radar-v47/call.html (the Bucko-style 15-min Oracle page) with fake market data and a fake clock.
// Run: NODE_PATH="$(npm root -g)" node bot/test/call-page.check.mjs   (needs Playwright + Chrome; not part of the paper-bot Action)
// Passes when: a steady climb with buyers -> UP ▲; flat price -> WAIT with a reason; a climb then a slide -> UP, then WAIT, then DOWN
// (never UP straight to DOWN); BTC sweeping the last window's high without ETH, then closing back down -> a SHORT setup tag on the chart;
// and in every run: only spot feeds (Coinbase, Kraken, Bitstamp; no futures, no Polymarket), Kalshi prices in the header,
// no script errors, and nothing wider than a 360px phone.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright"); // set NODE_PATH="$(npm root -g)" if Playwright is installed globally
const PAGE = "file://" + path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../radar-v47/call.html");
const START = Date.parse("2026-12-04T01:31:00Z"); // 7:31 PM Central, 14 minutes left in the 7:30 window
const WIN_END = Math.floor(START / 900000) * 900000 + 900000;
const BANNED = /binance|bybit|okx|bitmex|deribit|polymarket|\/pm$/;

// 90 one-minute candles: BTC swings between a floor near 95,000 and a ceiling near 95,300, ending at 95,100
function candles() {
  const out = [], n = 90, first = Math.floor(START / 60000) * 60000 - (n - 1) * 60000;
  let prev = 95100;
  for (let i = 0; i < n; i++) {
    const ph = (i % 20) / 20, tri = ph < 0.5 ? ph * 2 : 2 - ph * 2;
    const c = i === n - 1 ? 95100 : 95000 + 300 * (1 - tri) * (i % 40 < 20 ? 1 : 0.98);
    out.push([(first + i * 60000) / 1000, Math.min(prev, c) - 3, Math.max(prev, c) + 3, prev, c, 10]);
    prev = c;
  }
  return out.reverse(); // Coinbase sends newest first
}

// a price path: [seconds, fromPrice, toPrice, buyShare]
function events(legs) {
  const ev = [];
  for (const [sec, a, b, buy] of legs) {
    const n = Math.round(sec * 5);
    for (let i = 0; i < n; i++) {
      const p = a + ((b - a) * (i + 1)) / n + Math.sin(ev.length * 1.7) * 1.5;
      ev.push({ p: +p.toFixed(2), side: ev.length % 10 < buy * 10 ? "sell" : "buy" }); // maker "sell" = a buyer took it
    }
  }
  return ev;
}

async function run(browser, name, legs, expect, opts = {}) {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 });
  const errors = [], banned = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error" && !/net::|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on("request", (r) => { if (BANNED.test(r.url())) banned.push(r.url()); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route(/api\.exchange\.coinbase\.com/, (r) => {
    const u = r.request().url(), day = Math.floor(START / 86400000) * 86400;
    const json = /granularity=86400/.test(u) ? [[day, 94800, 95600, 95000, 95100, 1], [day - 86400, 94500, 95900, 94700, 95000, 1]]
      : /ETH-USD/.test(u) ? candles().map((c) => [c[0], c[1] / 30, c[2] / 30, c[3] / 30, c[4] / 30, c[5]])
      : /SOL-USD/.test(u) ? candles().map((c) => [c[0], c[1] / 600, c[2] / 600, c[3] / 600, c[4] / 600, c[5]]) : candles();
    r.fulfill({ json, headers: { "Access-Control-Allow-Origin": "*" } });
  });
  await page.route(/workers\.dev\/k$/, (r) => r.fulfill({ headers: { "Access-Control-Allow-Origin": "*" }, json: {
    ticker: "KXBTC15M-26DEC031945-45", floor_strike: 95080, close_time: new Date(WIN_END).toISOString(),
    yes_ask_dollars: "0.4500", yes_bid_dollars: "0.4300", no_ask_dollars: "0.5700", no_bid_dollars: "0.5500" } }));
  await page.clock.install({ time: START });
  await page.addInitScript(() => {
    window.__ws = [];
    window.WebSocket = class { constructor(u) { this.url = u; this.readyState = 0; __ws.push(this); setTimeout(() => { this.readyState = 1; this.onopen && this.onopen(); }, 0); } send() {} close() { this.readyState = 3; } };
    window.__send = (m, o) => { for (const w of __ws) if (w.url.includes(m) && w.onmessage) w.onmessage({ data: JSON.stringify(o) }); };
    window.__play = (ev, ethCap) => { const q = ev.slice(); const id = setInterval(() => { const e = q.shift(); if (!e) return clearInterval(id);
      __send("coinbase", { type: "match", product_id: "BTC-USD", price: String(e.p), size: "0.4", side: e.side });
      if (ethCap) __send("coinbase", { type: "match", product_id: "ETH-USD", price: Math.min(e.p / 30, ethCap).toFixed(2), size: "3", side: e.side }); }, 200); };
  });
  await page.goto(PAGE);
  const ev = events(legs);
  await page.evaluate(([e, c]) => window.__play(e, c), [ev, opts.ethCap || 0]);
  const seen = new Set(), seq = [];
  for (let s = 0; s < ev.length / 5 + 12; s++) {
    await page.clock.runFor(1000);
    await page.waitForTimeout(12); // let the fake fetches land
    const [call, reason, chart, kal, stk] = await page.evaluate(() => ["call", "reason", "ch", "kal", "stk"].map((id) => document.getElementById(id).textContent));
    if (seq[seq.length - 1] !== call) seq.push(call);
    [`CALL: ${call}`, `REASON: ${reason}`, `KALSHI: ${kal}`, `BEAT: ${stk}`].forEach((x) => seen.add(x));
    (chart.match(/(LONG|SHORT) [ABC]/g) || []).forEach((x) => seen.add("SETUP: " + x));
  }
  const all = [...seen].join("\n");
  const wsUrls = await page.evaluate(() => __ws.map((w) => w.url));
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  const wideBy = await page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > 360.5).map((e) => `${e.tagName}${e.id ? "#" + e.id : ""} → ${Math.round(e.getBoundingClientRect().right)}px`).slice(0, 6).join(", "));
  await page.screenshot({ path: `/tmp/oracle-${name}.png`, fullPage: true });
  await page.close();
  let flip = "";
  for (let i = 1; i < seq.length; i++) if (/UP|DOWN/.test(seq[i]) && /UP|DOWN/.test(seq[i - 1]) && seq[i] !== seq[i - 1]) flip = seq[i - 1] + " → " + seq[i];
  const spotOnly = !banned.length && !wsUrls.some((u) => BANNED.test(u)) && ["coinbase", "kraken", "bitstamp"].every((x) => wsUrls.some((u) => u.includes(x)));
  const ok = !flip && spotOnly && expect.every((re) => re.test(all)) && (!opts.order || opts.order.test(seq.join(" > ")))
    && /KALSHI: 45¢ \/ 57¢/.test(all) && /BEAT: \$95,080/.test(all) && !errors.length && wide <= 360;
  console.log(`${ok ? "✅" : "❌"} ${name}${ok ? "" : `\n  seen:\n  ${all.replace(/\n/g, "\n  ")}\n  call sequence: ${seq.join(" > ")}\n  UP straight to DOWN: ${flip || "no"}\n  spot only: ${spotOnly} (${wsUrls.join(", ")}; banned requests: ${banned.join(", ") || "none"})\n  errors: ${errors.join(" / ") || "none"}\n  page width: ${wide}px ${wideBy}`}`);
  return ok;
}

const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
const win0 = Math.floor(START / 900000) * 900000, prevBars = candles().filter((c) => c[0] * 1000 >= win0 - 900000 && c[0] * 1000 < win0);
const pH = Math.max(...prevBars.map((c) => c[2])), pL = Math.min(...prevBars.map((c) => c[1])); // last window's high / low
const results = [
  await run(browser, "oracle-up", [[60, 95100, 95100, 0.5], [300, 95100, 95285, 0.8]], [/CALL: UP ▲/, /REASON: [4-6] of 6 signals point up/]),
  await run(browser, "oracle-wait", [[120, 95100, 95100, 0.5]], [/CALL: WAIT/, /REASON: (Mixed|Not enough)/]),
  await run(browser, "up-then-down", [[60, 95100, 95100, 0.5], [240, 95100, 95285, 0.8], [300, 95285, 94900, 0.2]], [/CALL: UP ▲/, /CALL: DOWN ▼/], { order: /UP ▲.*> WAIT >.*DOWN ▼/ }),
  await run(browser, "smt-setup", [[60, 95100, 95100, 0.5], [120, 95100, pH + 12, 0.6], [100, pH + 12, pL + 2, 0.4], [25, pL + 2, pL - 75, 0.3]], [/SETUP: SHORT [ABC]/], { ethCap: pH / 30 - 0.5 }),
];
await browser.close();
process.exit(results.every(Boolean) ? 0 : 1);
