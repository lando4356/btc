// Checks the "4 CHARTS" box on /takeoff (radar-v47/takeoff-combo.js): votes on made-up trades, the order-flow score
// against the Python port (orderflow/of_pressure.py), and that the box shows on the page. No network.
// Run: NODE_PATH="$(npm root -g)" node bot/test/takeoff-combo.check.mjs
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (f) => (fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), "utf8") : "");
const JS = read("radar-v47/takeoff-combo.js"), HTML = read("radar-v47/takeoff.html");
let fails = 0; const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };
ok(HTML.includes('<script src="takeoff-combo.js"></script>'), "/takeoff loads the 4 CHARTS box");
const COMBO = new Function(JS + "\nreturn COMBO;")();

// the same made-up trades for both languages
let seed = 1; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const T0 = 1_800_000_000, trades = []; let p = 60000, drift = 0;
for (let i = 0; i < 12000; i++) { if (i % 1200 === 0) drift = rnd() * 0.5 - 0.25; const buy = rnd() < 0.5 + drift; p = Math.round((p + (buy ? 1 : -1) * rnd() * 2) * 100) / 100; trades.push([i + 1, T0 + i * 0.5, p, Math.round((0.001 + rnd() * 0.1) * 1e6) / 1e6, buy]); }
const feed = new COMBO.Feed(new COMBO.Engine()), outs = [], close = feed.e.close.bind(feed.e);
feed.e.close = (b) => { const o = close(b); outs.push(o); return o; };
for (const t of trades) feed.trade(...t);
const py = JSON.parse(execFileSync("python3", ["-c", `
import sys,json; sys.path.insert(0,${JSON.stringify(path.join(ROOT, "orderflow"))}); import of_pressure as o
out=[]; f=o.Feed(60,lambda x,tf: out.append(x["score"]))
for t in json.load(sys.stdin): f.trade(*t)
print(json.dumps(out))`], { input: JSON.stringify(trades) }).toString());
ok(py.length === outs.length && py.every((s, i) => Math.abs(s - outs[i].score) < 1e-6), `order-flow score matches the Python version on ${py.length} candles`);
ok(outs.some((o) => o.call === 1) && outs.some((o) => o.call === -1) && outs.some((o) => o.call === 0), "UP, DOWN and NO BET all happen");
ok(outs.every((o) => !o.call || ([o.flow, o.ut, o.zones].filter((v) => v === o.call).length >= 2 && ![o.flow, o.ut, o.zones].includes(-o.call))), "a call always has 2+ charts for it and none against");
ok(outs.slice(0, 10).every((o) => o.call === 0 && o.why === "still loading"), "no call while loading");

const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const now = Math.floor(Date.now() / 1000), minute = now - (now % 60);
const hist = Array.from({ length: 2400 }, (_, i) => ({ trade_id: 2400 - i, time: new Date((now - i * 0.5) * 1000).toISOString(), price: String(60000 - i * 0.3), size: "0.05", side: i % 4 ? "sell" : "buy" }));
const candles = Array.from({ length: 300 }, (_, i) => { const c = 59000 + (300 - i) * 2; return [minute - i * 60, c - 6, c + 6, c - 2, c, 3]; });
await page.addInitScript(() => { window.ONE_TEST = true; window.WebSocket = function () { const w = { send() {}, close() {} }; setTimeout(() => { w.onopen?.(); w.onmessage?.({ data: '{"type":"heartbeat"}' }); }, 50); return w; }; });
await page.route("**/*", (r) => {
  const u = new URL(r.request().url()), json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) });
  if (u.host === "t.test") return u.pathname === "/takeoff" ? r.fulfill({ status: 200, contentType: "text/html", body: HTML }) : r.fulfill({ status: 200, contentType: "text/javascript", body: u.pathname === "/takeoff-combo.js" ? JS : "" });
  if (u.pathname.endsWith("/trades")) return json(u.searchParams.get("after") ? [] : hist);
  if (u.pathname.endsWith("/candles")) return json(candles);
  return json({});
});
await page.goto("http://t.test/takeoff");
await page.waitForFunction(() => /^(UP|DOWN|NO BET)$/.test(document.getElementById("cmbA")?.textContent), null, { timeout: 8000 }).catch(() => {});
const shown = await page.evaluate(() => [document.getElementById("cmbA")?.textContent, document.getElementById("cmbW")?.textContent]);
ok(shown[0] === "UP", `box on the page with rising prices and buying: ${shown[0]} · ${shown[1]}`);
ok(!errors.length, "no page errors " + errors.join("; "));
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
await browser.close();
process.exit(fails ? 1 : 0);
