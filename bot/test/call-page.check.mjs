// Checks radar-v47/call.html (the 15-min call page) with fake market data and a fake clock.
// Run: NODE_PATH="$(npm root -g)" node bot/test/call-page.check.mjs   (needs Playwright + Chrome; not part of the paper-bot Action)
// Passes when: support break -> "BUY DOWN", support bounce -> "BUY UP", steady climb with buyers -> "LONG",
// a rally after a slide -> "EMA 14 crossed above EMA 28",
// no script errors, and nothing is wider than a 360px phone.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright"); // set NODE_PATH="$(npm root -g)" if Playwright is installed globally
const PAGE = "file://" + path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../radar-v47/call.html");
const START = Date.parse("2026-12-04T01:31:00Z"); // 7:31 PM Central, 14 minutes left in the 7:30 window
const WIN_END = Math.floor(START / 900000) * 900000 + 900000;

// 90 one-minute candles: BTC swings between a floor near 95,000 and a ceiling near 95,300, ending at 95,100
function candles() {
  const out = [], n = 90, first = Math.floor(START / 60000) * 60000 - (n - 1) * 60000;
  let prev = 95100;
  for (let i = 0; i < n; i++) {
    const ph = (i % 20) / 20, tri = ph < 0.5 ? ph * 2 : 2 - ph * 2; // 0..1..0 every 20 minutes
    const c = i === n - 1 ? 95100 : 95000 + 300 * (1 - tri) * (i % 40 < 20 ? 1 : 0.98);
    out.push([(first + i * 60000) / 1000, Math.min(prev, c) - 3, Math.max(prev, c) + 3, prev, c, 10]);
    prev = c;
  }
  return out.reverse(); // Coinbase sends newest first
}

// a price path: [seconds, fromPrice, toPrice, buyShare, perpLeadDollars]
function events(legs) {
  const ev = [];
  for (const [sec, a, b, buy, lead = 0] of legs) {
    const n = Math.round(sec * 5);
    for (let i = 0; i < n; i++) {
      const p = a + ((b - a) * (i + 1)) / n + Math.sin(ev.length * 1.7) * 1.5;
      ev.push({ p: +p.toFixed(2), side: ev.length % 10 < buy * 10 ? "sell" : "buy", perp: +(p + lead).toFixed(2) }); // maker "sell" = taker buy
    }
  }
  return ev;
}

async function run(browser, name, legs, expect) {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error" && !/net::|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.route(/api\.exchange\.coinbase\.com/, (r) => r.fulfill({ json: candles(), headers: { "Access-Control-Allow-Origin": "*" } }));
  await page.route(/workers\.dev\/k$/, (r) => r.fulfill({ headers: { "Access-Control-Allow-Origin": "*" }, json: {
    ticker: "KXBTC15M-26DEC031945-45", floor_strike: 95080, close_time: new Date(WIN_END).toISOString(),
    yes_ask_dollars: "0.4500", yes_bid_dollars: "0.4300", no_ask_dollars: "0.5700", no_bid_dollars: "0.5500", price_source: "order book" } }));
  await page.route(/workers\.dev\/pm$/, (r) => r.fulfill({ json: { up: 0.46 }, headers: { "Access-Control-Allow-Origin": "*" } }));
  await page.route(/workers\.dev\/kr/, (r) => r.fulfill({ json: { result: null }, headers: { "Access-Control-Allow-Origin": "*" } }));
  await page.clock.install({ time: START });
  await page.addInitScript(() => {
    window.__ws = [];
    window.WebSocket = class { constructor(u) { this.url = u; __ws.push(this); setTimeout(() => this.onopen && this.onopen(), 0); } send() {} close() {} };
    window.__send = (m, o) => { for (const w of __ws) if (w.url.includes(m) && w.onmessage) w.onmessage({ data: JSON.stringify(o) }); };
    window.__play = (ev) => { const q = ev.slice(); const id = setInterval(() => { const e = q.shift(); if (!e) return clearInterval(id);
      __send("coinbase", { type: "match", price: String(e.p), size: "0.4", side: e.side });
      __send("okx", { arg: { channel: "trades" }, data: [{ px: String(e.perp) }] }); }, 200); };
  });
  await page.goto(PAGE);
  const ev = events(legs);
  await page.evaluate((e) => window.__play(e), ev);
  const seen = new Set();
  for (let s = 0; s < ev.length / 5 + 10; s++) {
    await page.clock.runFor(1000);
    await page.waitForTimeout(15); // let the fake fetches land
    const t = await page.evaluate(() => document.getElementById("call").textContent + " | " + document.getElementById("state").textContent);
    seen.add(t);
  }
  const all = [...seen].join("\n");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  const wideBy = await page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > 360.5).map((e) => `${e.tagName}${e.id ? "#" + e.id : ""} ${e.getAttribute("class") || ""} → ${Math.round(e.getBoundingClientRect().right)}px`).slice(0, 6).join(", ") + ` over:${[...document.querySelectorAll("body *")].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.tagName+"#"+e.id+"."+(e.getAttribute("class")||"")+":"+e.scrollWidth+"/"+e.clientWidth).slice(0,8).join(",")} text:${(()=>{let m=0,w="";const it=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=it.nextNode()){const r=document.createRange();r.selectNodeContents(n);const b=r.getBoundingClientRect();if(b.right>m){m=b.right;w=n.textContent.slice(0,30)}}return Math.round(m)+" "+w})()} body:${document.body.scrollWidth} client:${document.documentElement.clientWidth} svgW:${document.getElementById("ch").clientWidth} hero:${Math.round(document.getElementById("hero").scrollWidth)}/${document.getElementById("hero").clientWidth} why:${document.getElementById("why").scrollWidth}`);
  const lv = await page.evaluate(() => document.getElementById("lv").textContent);
  await page.screenshot({ path: `/tmp/call-${name}.png`, fullPage: true });
  await page.locator(".hero").screenshot({ path: `/tmp/hero-${name}.png` });
  await page.locator(".fig").screenshot({ path: `/tmp/fig-${name}.png` });
  await page.close();
  const ok = expect.every((re) => re.test(all)) && !errors.length && wide <= 360 && /Support \(floor\)|Resistance \(ceiling\)/.test(lv) && !/Support \(floor\)\$([\d,.]+).*Resistance \(ceiling\)\$\1/.test(lv);
  console.log(`${ok ? "✅" : "❌"} ${name}${ok ? "" : `\n  states seen:\n  ${all.replace(/\n/g, "\n  ")}\n  errors: ${errors.join(" / ") || "none"}\n  page width: ${wide}px ${wideBy}\n  levels: ${lv}`}`);
  return ok;
}

const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
const flat = [90, 95100, 95100, 0.5];
const results = [
  await run(browser, "support-break", [flat, [30, 95100, 95004, 0.3], [8, 95004, 94975, 0.2]], [/BUY DOWN ▼ \| Broke support/]),
  await run(browser, "support-bounce", [flat, [30, 95100, 95003, 0.35], [5, 95003, 95003, 0.5], [8, 95003, 95032, 0.8]], [/BUY UP ▲ \| Bounced off support/]),
  await run(browser, "flow-long", [flat, [70, 95100, 95190, 0.8, 6]], [/LONG ▲ \| Up setup building/, /LONG ▲ \| Confirmed Up/]),
  await run(browser, "ema-cross", [[60, 95100, 95100, 0.5], [300, 95100, 95285, 0.6]], [/LONG ▲ \| EMA 14 crossed above EMA 28/]),
];
await browser.close();
process.exit(results.every(Boolean) ? 0 : 1);
