// Checks CANDLE 5 (/candle5): the page's math matches the tested Python rule, and the page calls BUY / DON'T BUY / TOO LATE / holds.
// Run: NODE_PATH="$(npm root -g)" node bot/test/candle5.check.mjs [screenshot-folder]
import { createRequire } from "node:module"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { read, decide, fee, pattern, checks } from "../../radar-v47/candle5-core.js";
const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.resolve(HERE, "../../radar-v47"), OUT = process.argv[2];
let fails = 0; const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };
const fx = JSON.parse(fs.readFileSync(HERE + "/candle5-fixture.json"));
for (const f of fx) { const r = read(f.c5, f.c1, f.s, f.left, f.btc, f.strike); ok(r.ok && Math.abs(r.p - f.p) < 0.002, `math matches the tested rule: ${r.p?.toFixed(4)} vs ${f.p.toFixed(4)}`); }
ok(fee(0.5) === 0.02 && fee(0.9) === 0.01, "Kalshi fee");
ok(decide(0.85, 0.7, 0.31).buy && decide(0.85, 0.7, 0.31).side === "YES", "cheap YES = buy"); ok(decide(0.15, 0.31, 0.7).side === "NO" && decide(0.15, 0.31, 0.7).buy, "cheap NO = buy");
ok(!decide(0.75, 0.73, 0.28).buy, "fair price = no buy"); ok(!decide(0.4, 0.2, 0.81).buy, "long shot = no buy");
const pc = (a, b) => pattern([[0, ...a], [300, ...b]], 600);
ok(pc([10, 11, 4, 5], [4, 13, 3, 12]).name === "Bullish engulfing" && pc([5, 11, 4, 10], [11, 12, 2, 3]).name === "Bearish engulfing" && pc([5, 9, 4, 8], [8, 12, 4, 8.1]).name === "Doji", "candle patterns");
ok(checks(fx[0].c5, fx[0].c1, fx[0].s, 1e9, 60, 0.4).every((q) => q[1] === 1) && checks(fx[0].c5, fx[0].c1, fx[0].s, 1, 40, -0.4).every((q) => q[1] === -1), "five checks lean the right way");
const { chromium } = createRequire(import.meta.url)("playwright"), b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ["--use-gl=disabled", "--disable-gpu", "--disable-software-rasterizer"] }) /* no 3D here: this also checks the page still works on a device without it */;
for (const [name, viewport] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1440, height: 900 }]]) {
  const page = await b.newPage({ viewport }), errs = []; page.on("pageerror", (e) => errs.push(e.message));
  let ya = "0.6800", result = "yes", shift = 0; const R = Math.floor(Date.now() / 900000) * 900000, OFF = R + 291000 - Date.now(), T = () => Date.now() + OFF + shift; // 9 s before the 10-min-left scan
  await page.addInitScript((off) => { const real = Date.now.bind(Date); window.__s = 0; Date.now = () => real() + off + window.__s; window.WebSocket = function () { this.send = () => {}; this.close = () => {}; window.__ws = this; setTimeout(() => this.onopen?.(), 5); }; }, OFF);
  const px = (t) => 45000 + 60 * Math.sin(t / 2600) + 25 * Math.sin(t / 700) + 9 * Math.sin(t / 61);
  await page.route("**/*", (r) => { const u = new URL(r.request().url()), j = (o) => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) });
    if (u.pathname.endsWith("/candles")) { const g = +u.searchParams.get("granularity"), s = Math.floor(T() / 1000 / g) * g; return j(Array.from({ length: 300 }, (_, i) => { const t = s - i * g, o = px(t), c = px(t + g); return [t, Math.min(o, c) - 6, Math.max(o, c) + 6, o, c, 1]; })); }
    if (u.pathname === "/k") { const w = Math.floor(T() / 900000) * 900000; return j({ ticker: "KXBTC15M-T" + w, floor_strike: 45000, close_time: new Date(w + 900000).toISOString(), yes_ask_dollars: ya, yes_bid_dollars: "0.9200", no_ask_dollars: "0.3300", price_source: "order book" }); }
    if (u.pathname === "/kr") return j({ result }); if (u.pathname === "/favicon.ico") return r.fulfill({ status: 204 });
    const f = path.join(DIR, u.pathname === "/candle5" ? "candle5.html" : u.pathname); return r.fulfill({ contentType: f.endsWith(".js") ? "text/javascript" : f.endsWith(".woff2") ? "font/woff2" : "text/html", body: fs.readFileSync(f) }); });
  await page.goto("http://t.test/candle5"); const push = () => page.evaluate(() => window.__ws.onmessage({ data: JSON.stringify({ type: "match", price: "45062", time: new Date(Date.now()).toISOString() }) }));
  const iv = setInterval(() => push().catch(() => {}), 400), word = () => page.textContent("#word");
  await page.waitForTimeout(2200); ok((await word()) === "Don't buy", name + ": before the scan it says Don't buy (" + (await word()) + ", " + (await page.textContent("#sub")) + ")");
  if (OUT) await page.screenshot({ path: `${OUT}/${name}-wait.png` });
  const keep = ya; ya = "0.9700"; await page.waitForTimeout(1700); await page.click("#scan"); ok((await page.textContent("#sub")).startsWith("Last scan:"), name + ": SCAN button scans at once (" + (await page.textContent("#sub")) + ")"); ya = keep;
  await page.waitForTimeout(7000); ok((await word()) === "Buy YES", name + ": cheap YES at the scan = BUY (" + (await page.textContent("#sub")) + ")"); ok(/(Strong|Weak): \d of 5 checks agree/.test(await page.textContent("#sub")), name + ": says strong or weak"); await page.click("#bStrat"); ok((await page.locator("#strats li").count()) === 11, name + ": strategies list opens"); await page.click("#strat .x"); await page.click("#bChart"); await page.waitForTimeout(700); ok((await page.locator("#flat canvas").count()) > 0, name + ": flat chart opens"); await page.click("#chartS .x"); if (OUT) await page.screenshot({ path: `${OUT}/${name}-buy.png`, fullPage: true });
  ya = "0.9300"; await page.waitForTimeout(2300); ok((await word()) === "Too late", name + ": price ran = Too late");
  await page.evaluate(() => { window.__s = 35000; }); shift = 35000; await page.waitForTimeout(2500); ok((await word()) === "Don't buy now", name + ": after 30 s it stops saying buy, shows the gain (" + (await page.textContent("#sub")) + ")"); ok((await page.textContent("#sub")).includes("up 24¢"), name + ": live gain");
  await page.evaluate(() => { window.__s = 640000; }); shift = 640000; await page.waitForTimeout(11500); ok((await page.textContent("#score")).startsWith("+$0.30"), name + ": scored on Kalshi's result (" + (await page.textContent("#score")) + ")"); ok((await page.textContent("#wins")) === "1", name + ": win counter");
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ": no sideways scroll"); ok(!errs.length, name + ": no script errors " + errs.join("; ")); clearInterval(iv); await page.close();
}
await b.close(); console.log(fails ? `${fails} FAILED` : "ALL OK"); process.exit(fails ? 1 : 0);
