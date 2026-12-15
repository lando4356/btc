// Checks the calls engine: radar-v47/engine-model.js (math), radar-v47/_worker.js (/engine/call, /engine/close, /engine/log)
// and radar-v47/engine.html (the page). Run: NODE_PATH="$(npm root -g)" node bot/test/engine.check.mjs
// Passes when:
//   math: fee matches Polymarket's formula; the real chance of Up rises with BTC above the beat, falls with time left,
//         is 50% at the beat, and locks in during the last 60 s; a call appears only with 8c+ of edge after the fee;
//         SELL when the bid catches up, CUT when the chance drops 8c under the entry
//   worker: a call is logged, closed with the net after fees, settled on Polymarket's result; junk is refused
//   page: LONG card with buy / target / cut from fake live data, scorecard, fits a 360px phone, no script errors
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import * as M from "../../radar-v47/engine-model.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? "✅" : "❌"} ${msg}`); if (!cond) fails++; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

// ---------- math ----------
ok(near(M.fee(0.5), 0.0125) && near(M.fee(0.9), 0.0045), "fee: 1.25¢ at 50¢, 0.45¢ at 90¢ (Polymarket's 0.05 × p × (1−p))");
const sig = 2.5; // $ per sqrt(second)
const f = (spot, secsLeft, extra = {}) => M.fairFromZ(M.settleZ({ spot, beat: 45000, secsLeft, sigUsd: sig, basisUsd: 7.4, ...extra }));
ok(near(f(45000, 600), 0.5, 0.01), "fair: 50% when BTC sits on the price to beat");
ok(f(45060, 600) > 0.7 && f(45060, 600) < 0.9 && f(45060, 120) > f(45060, 600), "fair: $60 above the beat is well over 50%, and more so with less time left");
ok(f(44940, 600) < 0.3, "fair: $60 below the beat is well under 50%");
const lockedUp = f(44990, 20, { lockedSum: 45100 * 40, lockedN: 40 });
ok(lockedUp > 0.9, `fair: last 20 s, average so far $100 over the beat, spot $10 under -> still ${Math.round(lockedUp * 100)}% Up (locked in)`);
ok(f(45030, 600, { sigUsd: 10 }) < f(45030, 600, { sigUsd: 1 }), "fair: a jumpier BTC means less certainty");
let s = M.entrySignal({ fairUpP: 0.66, upAsk: 0.55, downAsk: 0.46, margin: 0.08 });
ok(s && s.side === "Up" && near(s.edge, 0.66 - 0.55 - M.fee(0.55)), "call: Up worth 66% selling at 55¢ -> LONG (edge after fee)");
ok(M.entrySignal({ fairUpP: 0.6, upAsk: 0.55, downAsk: 0.46, margin: 0.08 }) === null, "no call: Up worth 60% at 55¢ is under the 8¢ bar");
s = M.entrySignal({ fairUpP: 0.3, upAsk: 0.4, downAsk: 0.6, margin: 0.08 });
ok(s && s.side === "Down", "call: Down worth 70% selling at 60¢ -> SHORT");
ok(M.entrySignal({ fairUpP: 0.99, upAsk: 0.97, downAsk: 0.04, margin: 0.01, maxPrice: 0.95 }) === null, "no call above the max price");
ok(M.exitSignal({ fairSide: 0.66, bid: 0.68, entry: 0.55 }) === "take", "SELL when the bid (after fee) has caught up with the real chance");
ok(M.exitSignal({ fairSide: 0.45, bid: 0.5, entry: 0.55, stop: 0.08 }) === "stop", "CUT when the real chance drops 8¢+ under the entry");
ok(M.exitSignal({ fairSide: 0.62, bid: 0.58, entry: 0.55, stop: 0.08 }) === null, "hold while the price is below the real chance and the chance is intact");
ok(near(M.varPerSec([100, 101, 100, 101, 100, 101], 30) * 60, 0.0000990, 0.00002), "volatility: EWMA of 1-min squared returns, per second");

// ---------- worker ----------
const W = (await import("../../radar-v47/_worker.js")).default;
const kv = new Map(); const env = { BUCKO_KV: { get: async (k) => (kv.has(k) ? JSON.parse(kv.get(k)) : null), put: async (k, v) => kv.set(k, v) }, ASSETS: { fetch: async () => new Response("asset") } };
const realFetch = globalThis.fetch, realNow = Date.now;
let T = Date.UTC(2026, 11, 15, 3, 2); Date.now = () => T;
const winStart = Math.floor(T / 900000) * 900000;
globalThis.fetch = async (u) => { // Polymarket: settled with Up as the winner for our window
  const start = Number(String(u).match(/btc-updown-15m-(\d+)/)?.[1]) * 1000;
  const settled = start <= winStart && T > start + 900000 + 30000;
  return new Response(JSON.stringify([{ eventMetadata: { priceToBeat: 45000, finalPrice: 45050 }, markets: [{ outcomes: '["Up","Down"]', outcomePrices: settled ? '["1","0"]' : '["0.55","0.45"]', bestBid: 0.54, bestAsk: 0.55, clobTokenIds: '["111","222"]', closed: settled, resolutionStatus: settled ? "resolved" : "" }] }]), { status: 200 });
};
const call = (p, init) => W.fetch(new Request("https://x.test" + p, init), env);
const post = (p, body) => call(p, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } });
let r = await (await post("/engine/call", { side: "Up", entry: 0.55, target: 0.66, cut: 0.47, fair: 0.66, kind: "swing", beat: 45000, btc: 45040, secsLeft: 500 })).json();
ok(r.ok && r.id === 1, "worker: a call is logged");
ok((await post("/engine/call", { side: "Sideways", entry: 0.55 })).status === 400, "worker: junk is refused");
r = await (await post("/engine/call", { side: "Down", entry: 0.6, target: 0.7, cut: 0.52, kind: "swing" })).json();
r = await (await post("/engine/close", { id: 1, exit: 0.67, why: "take" })).json();
let log = await (await call("/engine/log")).json();
let c1 = log.calls.find((x) => x.id === 1);
ok(r.ok && c1.why === "take" && c1.won === true && near(c1.pnl, 0.67 - M.fee(0.67) - 0.55 - M.fee(0.55), 1e-3), `worker: SELL at 67¢ nets ${Math.round(c1.pnl * 100)}¢ after both fees`);
ok(log.open === 1 && log.total.n === 1, "worker: the Down call is still open, totals count only scored calls");
T = winStart + 900000 + 60000; // the bell has rung
log = await (await call("/engine/log")).json();
const c2 = log.calls.find((x) => x.id === 2);
ok(c2.why === "settle" && c2.winner === "Up" && c2.won === false && near(c2.pnl, -0.6 - M.fee(0.6), 1e-3), "worker: the open Down call is settled on Polymarket's result (Up won -> lost 60¢ + fee)");
ok(log.total.n === 2 && log.byWhy.take.n === 1 && log.byWhy.settle.n === 1, "worker: totals by outcome");
const now = await (await call("/bucko/now")).json();
ok(now.upToken === "111" && now.beat === 45000, "worker: /bucko/now gives the Up token for the live book and the price to beat");
globalThis.fetch = realFetch; Date.now = realNow;

// ---------- page ----------
const require = createRequire(import.meta.url);
let pw = null; try { pw = require("playwright"); } catch {}
if (!pw) console.log("ℹ️  Playwright not found: page checks skipped");
else {
  const DIR = path.resolve(HERE, "../../radar-v47");
  const srv = http.createServer((req, res) => {
    const J = (o) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (req.url.startsWith("/bucko/now")) { const st = Math.floor(Date.now() / 900000) * 900000; return J({ start: st, end: st + 900000, beat: 45000, beatSource: "polymarket", upToken: "111", downToken: "222" }); }
    if (req.url.startsWith("/engine/log")) return J({ now: Date.now(), total: { n: 2, won: 1, cents: 3.5, dollars: 0.07 }, byKind: { swing: { n: 2, won: 1, cents: 3.5 } }, byWhy: { take: { n: 1 }, settle: { n: 1 } }, open: 0,
      calls: [{ id: 2, at: Date.now() - 600000, side: "Down", kind: "swing", entry: 0.6, target: 0.7, exit: 0.71, why: "take", pnl: 0.08 }, { id: 1, at: Date.now() - 1800000, side: "Up", kind: "swing", entry: 0.55, target: 0.66, exit: 0, why: "settle", pnl: -0.562 }] });
    if (req.url.startsWith("/engine/call")) return J({ ok: true, id: 9 });
    if (req.url.startsWith("/engine/close")) return J({ ok: true });
    const f = path.join(DIR, req.url === "/" ? "engine.html" : req.url.split("?")[0]);
    if (!f.startsWith(DIR) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": f.endsWith(".js") ? "text/javascript" : "text/html" }); fs.createReadStream(f).pipe(res);
  }).listen(0);
  const port = srv.address().port;
  const browser = await pw.chromium.launch({ executablePath: fs.existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  const errs = []; page.on("pageerror", (e) => errs.push(String(e)));
  // fake feeds: no real sockets; BTC history from Coinbase; the page's own WebSocket objects are replaced by stubs we drive
  const fakeNow = Math.floor(Date.now() / 900000) * 900000 + 420000; // 8 minutes left in the current window, whatever the real clock says
  await page.addInitScript((t0) => {
    const p0 = performance.now(); Date.now = () => t0 + (performance.now() - p0);
    const socks = []; window.__socks = socks;
    window.WebSocket = class { constructor(url) { this.url = url; this.readyState = 1; socks.push(this); setTimeout(() => this.onopen && this.onopen(), 10); } send() {} close() {} };
  }, fakeNow);
  const candles = []; for (let i = 200; i > 0; i--) candles.push([Math.floor(Date.now() / 60000) * 60 - i * 60, 0, 0, 0, 45000 + Math.sin(i) * 40, 1]);
  await page.route("https://api.exchange.coinbase.com/**", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(candles) }));
  await page.goto(`http://127.0.0.1:${port}/engine.html`);
  await page.waitForTimeout(500);
  // BTC $70 over the beat with 8 minutes left; Polymarket still sells Up at 55¢ -> LONG
  await page.evaluate(() => {
    for (const s of window.__socks) {
      if (s.url.includes("coinbase")) s.onmessage({ data: JSON.stringify({ type: "match", price: "45070" }) });
      if (s.url.includes("polymarket")) s.onmessage({ data: JSON.stringify({ event_type: "book", asset_id: "111", bids: [{ price: "0.53", size: "100" }], asks: [{ price: "0.55", size: "100" }] }) });
    }
  });
  await page.waitForFunction(() => document.getElementById("conn").textContent === "live", null, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const t = await page.evaluate(() => ({ conn: conn.textContent, side: side.textContent, buy: pBuy.textContent, target: pTarget.textContent, cut: pCut.textContent, fair: fair.textContent, beat: beat.textContent, btc: btc.textContent, diff: diff.textContent, why: why.textContent, left: left.textContent, sN: sN.textContent, sCents: sCents.textContent, rows: document.querySelectorAll("#tCalls tr").length, wide: document.documentElement.scrollWidth }));
  ok(t.conn === "live" && t.beat === "$45,000" && t.btc === "$45,070" && t.diff === "+$70", `page: live data (${t.conn}, beat ${t.beat}, BTC ${t.btc}, ${t.diff})`);
  ok(t.side === "LONG" && t.buy === "55¢" && parseInt(t.target) >= 63 && parseInt(t.target) <= 95 && t.cut === "47¢", `page: LONG · buy up to ${t.buy} · target ${t.target} · cut ${t.cut} (real chance ${t.fair})`);
  ok(/worth \d+¢/.test(t.why), `page: says why in one line (${t.why})`);
  ok(/^7:5\d$|^8:00$/.test(t.left), `page: countdown shows the time left (${t.left})`);
  ok(t.sN === "2" && t.sCents === "+3.5¢" && t.rows === 3, "page: scorecard totals and the call list");
  ok(t.wide <= 360, `page: fits a 360px phone (${t.wide}px)`);
  ok(errs.length === 0, "page: no script errors" + (errs.length ? ": " + errs.join(" | ") : ""));
  await browser.close(); srv.close();
}
console.log(fails ? `\n${fails} check(s) failed` : "\nAll engine checks pass");
process.exit(fails ? 1 : 0);
