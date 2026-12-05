// Checks radar-v47/call.html (the 15-min call page) with fake market data and a fake clock.
// Run: NODE_PATH="$(npm root -g)" node bot/test/call-page.check.mjs   (needs Playwright + Chrome; not part of the paper-bot Action)
// Passes when: support break -> SHORT then a SELL when it reverses, support bounce -> LONG, momentum / jumps / volume / Poly lag make no calls,
// and in every run the page never flips LONG <-> SHORT without a SELL in between,
// a rally after a slide -> "EMA 14 crossed above EMA 28", a $50 futures spike in 2s -> "Futures jumped",
// Polymarket trailing futures by 1.4s -> lag measured ~1.x s and "Poly is N¢ behind futures",
// BTC sweeping the last window's high without ETH, then closing back down -> SMT + CISD SHORT, and a SELL after,
// 7x normal volume with buyers and a strong push up -> "Extremely high volume … leaning high: buy Up now" + the buddy says LONG,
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
function events(legs, walk = false) {
  const ev = [];
  let rw = 0, seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [sec, a, b, buy, lead = 0, vol = 1] of legs) {
    const n = Math.round(sec * 5);
    for (let i = 0; i < n; i++) {
      if (walk) rw = Math.max(-8, Math.min(8, rw + (rnd() - 0.5) * 3)); // random-walk wiggle (real BTC doesn't repeat on a rhythm)
      const p = a + ((b - a) * (i + 1)) / n + (walk ? rw : Math.sin(ev.length * 1.7) * 1.5);
      ev.push({ p: +p.toFixed(2), side: ev.length % 10 < buy * 10 ? "sell" : "buy", perp: +(p + lead).toFixed(2), v: vol }); // maker "sell" = taker buy
    }
  }
  return ev;
}

async function run(browser, name, legs, expect, polyLag = 0, expectLag = null, ethCap = 0, opts = {}) {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error" && !/net::|Failed to load resource/.test(m.text())) errors.push(m.text()); });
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
    yes_ask_dollars: "0.4500", yes_bid_dollars: "0.4300", no_ask_dollars: "0.5700", no_bid_dollars: "0.5500", price_source: "order book" } }));
  await page.route(/workers\.dev\/pm$/, (r) => r.fulfill({ json: { up: 0.46, outcomes: ["Up", "Down"], tokens: ["111", "222"], slug: "btc-updown-15m-test" }, headers: { "Access-Control-Allow-Origin": "*" } }));
  await page.route(/workers\.dev\/kr/, (r) => r.fulfill({ json: { result: null }, headers: { "Access-Control-Allow-Origin": "*" } }));
  await page.clock.install({ time: START });
  await page.addInitScript(() => {
    window.__ws = [];
    window.WebSocket = class { constructor(u) { this.url = u; this.readyState = 0; __ws.push(this); setTimeout(() => { this.readyState = 1; this.onopen && this.onopen(); }, 0); } send() {} close() { this.readyState = 3; } };
    window.__send = (m, o) => { for (const w of __ws) if (w.url.includes(m) && w.onmessage) w.onmessage({ data: JSON.stringify(o) }); };
    window.__play = (ev, lag, ethCap) => { const q = ev.slice(), seen = []; const id = setInterval(() => { const e = q.shift(); if (!e) return clearInterval(id);
      seen.push(e.p); const d = seen[Math.max(0, seen.length - 1 - lag)], up = Math.min(0.97, Math.max(0.03, 0.5 + (d - 95080) / 150)), bid = (Math.round(up * 100) - 1) / 100;
      if (lag) __send("polymarket", { event_type: "price_change", price_changes: [{ asset_id: "111", price: String(bid), size: "50", side: "BUY", best_bid: String(bid), best_ask: (bid + 0.02).toFixed(2) }] });
      __send("coinbase", { type: "match", product_id: "BTC-USD", price: String(e.p), size: String(0.4 * (e.v || 1)), side: e.side });
      if (ethCap) __send("coinbase", { type: "match", product_id: "ETH-USD", price: String(Math.min(e.p / 30, ethCap).toFixed(2)), size: "3", side: e.side });
      __send("okx", { arg: { channel: "trades" }, data: [{ px: String(e.perp), sz: String(5 * (e.v || 1)), side: e.side === "sell" ? "buy" : "sell" }] }); }, 200); };
  });
  if (opts.more) await page.addInitScript(() => { try { localStorage.setItem("callOpt", JSON.stringify({ more: true })); } catch (e) {} });
  else await page.addInitScript(() => { try { localStorage.removeItem("callOpt"); } catch (e) {} });
  await page.goto(PAGE);
  const ev = events(legs, polyLag > 0);
  await page.evaluate(([e, l, c]) => window.__play(e, l, c), [ev, polyLag, ethCap]);
  const seen = new Set(), seq = [];
  for (let s = 0; s < ev.length / 5 + 10; s++) {
    await page.clock.runFor(1000);
    await page.waitForTimeout(15); // let the fake fetches land
    const t = await page.evaluate(() => document.getElementById("call").textContent + " | " + document.getElementById("state").textContent);
    seen.add(t);
    if (seq[seq.length - 1] !== t) seq.push(t);
    const extra = await page.evaluate(() => ["EMA: " + document.getElementById("emaPos").textContent, "TALK: " + document.getElementById("talk").textContent, "SMTCARD: " + document.getElementById("smtT").textContent]);
    extra.forEach((x) => seen.add(x));
    const bub = await page.evaluate(() => document.getElementById("bot").classList.contains("say") ? "BUDDY: " + document.getElementById("botBub").textContent : "");
    if (bub) seen.add(bub);
  }
  const all = [...seen].join("\n");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  const wideBy = await page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > 360.5).map((e) => `${e.tagName}${e.id ? "#" + e.id : ""} ${e.getAttribute("class") || ""} → ${Math.round(e.getBoundingClientRect().right)}px`).slice(0, 6).join(", ") + ` over:${[...document.querySelectorAll("body *")].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.tagName+"#"+e.id+"."+(e.getAttribute("class")||"")+":"+e.scrollWidth+"/"+e.clientWidth).slice(0,8).join(",")} text:${(()=>{let m=0,w="";const it=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=it.nextNode()){const r=document.createRange();r.selectNodeContents(n);const b=r.getBoundingClientRect();if(b.right>m){m=b.right;w=n.textContent.slice(0,30)}}return Math.round(m)+" "+w})()} body:${document.body.scrollWidth} client:${document.documentElement.clientWidth} svgW:${document.getElementById("ch").clientWidth} hero:${Math.round(document.getElementById("hero").scrollWidth)}/${document.getElementById("hero").clientWidth} why:${document.getElementById("why").scrollWidth}`);
  const lv = await page.evaluate(() => document.getElementById("lv").textContent);
  const lagTxt = await page.evaluate(() => document.getElementById("lagv").textContent);
  await page.screenshot({ path: `/tmp/call-${name}.png`, fullPage: true });
  await page.locator(".hero").screenshot({ path: `/tmp/hero-${name}.png` });
  await page.locator(".fig").screenshot({ path: `/tmp/fig-${name}.png` });
  await page.locator("#lagch").evaluate((e) => e.closest(".tile").scrollIntoView());
  await page.locator("#lagch").evaluate((e) => e.closest(".tile")).then(() => page.locator(".tile:has(#lagch)").screenshot({ path: `/tmp/lag-${name}.png` }));
  await page.close();
  let cur = null, flip = "";
  for (const line of seq) { if (/^SELL/.test(line)) cur = null; const d = /^LONG ▲/.test(line) ? "up" : /^SHORT ▼/.test(line) ? "down" : null; if (d && cur && d !== cur && !flip) flip = line; if (d) cur = d; }
  const called = seq.some((l) => /^(LONG ▲|SHORT ▼)/.test(l));
  const ok = !flip && !(opts.noCall && called) && expect.every((re) => re.test(all)) && !errors.length && wide <= 360 && /Support \(floor\)|Resistance \(ceiling\)/.test(lv) && !/Support \(floor\)\$([\d,.]+).*Resistance \(ceiling\)\$\1/.test(lv) && (!expectLag || expectLag.test(lagTxt));
  console.log(`${ok ? "✅" : "❌"} ${name}${ok ? "" : `\n  states seen:\n  ${all.replace(/\n/g, "\n  ")}\n  flipped without a sell: ${flip || "no"}${opts.noCall ? "\n  made a call (it shouldn't here): " + called : ""}\n  errors: ${errors.join(" / ") || "none"}\n  page width: ${wide}px ${wideBy}\n  levels: ${lv}\n  poly lag: ${lagTxt}`}`);
  return ok;
}

const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
const flat = [90, 95100, 95100, 0.5];
const win0 = Math.floor(START / 900000) * 900000, prevBars = candles().filter((c) => c[0] * 1000 >= win0 - 900000 && c[0] * 1000 < win0);
const pH = Math.max(...prevBars.map((c) => c[2])), pL = Math.min(...prevBars.map((c) => c[1])); // last window's high / low
const results = [
  // calls come only from support/resistance: a break through, or a bounce off
  await run(browser, "support-break", [flat, [30, 95100, 95004, 0.3], [8, 95004, 94975, 0.2], [12, 94975, 95085, 0.85]], [/WAIT \| Testing support at/, /SHORT ▼ \| Broke support at \$[\d,]+: buy Down now/, /SELL ✗ \|/]),
  await run(browser, "support-bounce", [flat, [30, 95100, 95058, 0.35], [5, 95058, 95058, 0.5], [8, 95058, 95092, 0.8]], [/LONG ▲ \| Bounced off support at \$[\d,]+: buy Up/]),
  // everything else is information only: no calls from momentum, jumps, volume, Poly lag, SMT or EMA
  await run(browser, "momentum-no-call", [flat, [70, 95100, 95190, 0.8, 6]], [/TALK: Leaning high/, /WAIT \| Watching the lines/], 0, null, 0, { noCall: true }),
  await run(browser, "jump-no-call", [flat, [2, 95100, 95150, 0.8, 0]], [/BUDDY: Futures jumped \d+ dollars up/], 0, null, 0, { noCall: true }),
  await run(browser, "poly-lag", [flat, [3, 95100, 95160, 0.8, 0]], [/WAIT \|/], 7, /Poly lags ~1\.[0-9]+s|Poly lags ~1s/, 0, { noCall: true }),
  await run(browser, "smt-cisd", [[60, 95100, 95100, 0.5], [120, 95100, pH + 12, 0.6], [100, pH + 12, pL + 2, 0.4], [25, pL + 2, pL - 75, 0.3]], [/SMTCARD: SMT ▼ BTC took the last window's high, ETH didn't/], 0, null, pH / 30 - 0.5),
  await run(browser, "volume-surge", [[200, 95100, 95100, 0.5], [12, 95100, 95150, 0.9, 0, 7]], [/TALK: .*Extremely high volume/], 0, null, 0, { noCall: true }),
  await run(browser, "ema-cross", [[60, 95100, 95100, 0.5], [300, 95100, 95285, 0.6]], [/EMA: LONG ▲ fast above slow/]),
];
await browser.close();
process.exit(results.every(Boolean) ? 0 : 1);
