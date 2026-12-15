// Checks the Bucko call tracker: worker/bucko.js (logic), radar-v47/_worker.js (/bucko/hook + /bucko/log) and radar-v47/bucko.html.
// Run: NODE_PATH="$(npm root -g)" node bot/test/bucko.check.mjs        (page part needs Playwright + Chrome)
// Optional: BUCKO_KEY=<the webhook key> also checks that the real key is accepted.
// Passes when:
//   alerts: Bucko's own message and our JSON message are read (LONG / SHORT / REV, price); junk and "LONG SHORT" are refused; TEST is flagged
//   polymarket: a live window gives the Up/Down asks; a settled window gives the winner, price to beat and final price
//   scoring: LONG = Up, SHORT = Down; $1 at 40¢ that wins makes +$1.50, a loss is −$1; no result yet = not scored
//   worker: wrong key -> 403; a real alert is logged with the Polymarket price at that moment; once the window settles,
//           /bucko/log scores it; test alerts are kept out of the totals
//   page: shows the totals, the splits and the call list, no script errors, nothing wider than a 360px phone
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import * as B from "../../worker/bucko.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? "✅" : "❌"} ${msg}`); if (!cond) fails++; };

// ---------- alerts ----------
let a = B.parseAlert("Bucko LONG | BTCUSD 1 | Price: 45650.3");
ok(a && a.side === "LONG" && !a.rev && a.price === 45650.3 && a.ticker === "BTCUSD", "reads Bucko's own LONG message");
a = B.parseAlert("Bucko REV SHORT | CRYPTO:BTCUSD 1 | Price: 45,701.02");
ok(a && a.side === "SHORT" && a.rev && a.price === 45701.02, "reads a REV SHORT with a comma in the price");
a = B.parseAlert(JSON.stringify({ bucko: "REV LONG", t: "BTCUSD", i: "1", p: 45600.5, bt: "2026-12-15T01:02:00Z" }));
ok(a && a.side === "LONG" && a.rev && a.price === 45600.5 && a.tf === "1" && a.barTime.startsWith("2026-12-15"), "reads our JSON alert message");
ok(B.parseAlert("hello") === null && B.parseAlert("LONG and SHORT") === null && B.parseAlert("") === null, "refuses junk and messages that say both");
ok(B.parseAlert("TEST Bucko SHORT | BTCUSD 1 | Price: 1").test === true && B.parseAlert("Bucko SHORT").test === false, "flags TEST alerts");

// ---------- polymarket ----------
const ev = (o) => [{ eventMetadata: o.meta || {}, markets: [{ outcomes: JSON.stringify(o.outs || ["Up", "Down"]), outcomePrices: JSON.stringify(o.prices || ["0.5", "0.5"]),
  bestBid: o.bid, bestAsk: o.ask, closed: !!o.closed, resolutionStatus: o.res }] }];
let p = B.readPolymarket(ev({ bid: 0.27, ask: 0.28, meta: { priceToBeat: 45722.35 } }));
ok(p && p.upAsk === 0.28 && p.downAsk === 0.73 && p.beat === 45722.35 && !p.resolved && p.winner === null, "live window: Up ask 28¢, Down ask 73¢, price to beat");
p = B.readPolymarket(ev({ outs: ["Down", "Up"], bid: 0.6, ask: 0.62 }));
ok(p && p.downAsk === 0.62 && p.upAsk === 0.4, "works when Polymarket lists Down first");
p = B.readPolymarket(ev({ prices: ["0", "1"], closed: true, res: "resolved", meta: { priceToBeat: 45710.27, finalPrice: 45677.48 } }));
ok(p && p.resolved && p.winner === "Down" && p.final === 45677.48 && p.beat === 45710.27, "settled window: Down won, final price");
ok(B.readPolymarket([]) === null && B.readPolymarket({ markets: [] }) === null, "no market -> nothing");

// ---------- scoring ----------
ok(JSON.stringify(B.scoreCall({ side: "LONG", entry: 0.4 }, "Up")) === JSON.stringify({ won: true, pnl: 1.5 }), "LONG at 40¢, Up wins -> +$1.50 per $1");
ok(JSON.stringify(B.scoreCall({ side: "SHORT", entry: 0.73 }, "Up")) === JSON.stringify({ won: false, pnl: -1 }), "SHORT at 73¢, Up wins -> −$1");
ok(B.scoreCall({ side: "SHORT", entry: null }, "Down").won === true && B.scoreCall({ side: "SHORT", entry: null }, "Down").pnl === null, "no price -> win/loss only");
ok(B.scoreCall({ side: "LONG", entry: 0.5 }, null) === null, "no result yet -> not scored");
ok(B.sessionOf(Date.UTC(2026, 11, 15, 1, 0)) === "Asia" && B.sessionOf(Date.UTC(2026, 11, 15, 16, 0)) === "New York" &&
   B.sessionOf(Date.UTC(2026, 11, 15, 11, 0)) === "London" && B.sessionOf(Date.UTC(2026, 11, 15, 23, 0)) === "After hours", "sessions in Central time");
const sum = B.summarize([
  { side: "LONG", rev: false, at: Date.UTC(2026, 11, 15, 16), entry: 0.4, won: true, pnl: 1.5 },
  { side: "SHORT", rev: true, at: Date.UTC(2026, 11, 15, 2), entry: 0.7, won: false, pnl: -1 },
  { side: "SHORT", rev: false, at: Date.UTC(2026, 11, 15, 2), entry: 0.5, won: null, pnl: null },
  { side: "LONG", rev: false, test: true, at: Date.UTC(2026, 11, 15, 2), entry: 0.5, won: true, pnl: 1 },
]);
ok(sum.all.n === 2 && sum.all.won === 1 && sum.all.pnl === 0.5 && sum.pending === 1 && sum.type["REV SHORT"].n === 1 && sum.band["cheap (under 40¢)"] === undefined &&
   sum.band["middle (40–60¢)"].n === 1 && sum.band["pricey (over 60¢)"].n === 1, "totals and splits (tests and open calls left out)");
ok(!(await B.keyOk("wrong-key-wrong-key")) && !(await B.keyOk(undefined)), "a wrong webhook key is refused");
if (process.env.BUCKO_KEY) ok(await B.keyOk(process.env.BUCKO_KEY), "the real webhook key is accepted");

// ---------- worker, end to end (fake Polymarket, fake Workers KV) ----------
const W = await import("../../radar-v47/_worker.js");
const kv = new Map();
const env = { BUCKO_KV: { get: async (k, type) => (kv.has(k) ? (type === "json" ? JSON.parse(kv.get(k)) : kv.get(k)) : null), put: async (k, v) => { kv.set(k, v); } },
  ASSETS: { fetch: () => new Response("asset") } };
let clock = Date.UTC(2026, 11, 15, 1, 3, 0); // inside the 01:00-01:15 UTC window
const realNow = Date.now; Date.now = () => clock;
const settled = new Set();
globalThis.fetch = async (u) => {
  const slug = new URL(u).searchParams.get("slug");
  const start = Number(slug.split("-").pop()) * 1000;
  if (settled.has(start)) return Response.json(ev({ prices: ["1", "0"], closed: true, res: "resolved", meta: { priceToBeat: 45700, finalPrice: 45750 } }));
  return Response.json(ev({ bid: 0.39, ask: 0.4, meta: { priceToBeat: 45700 } }));
};
const KEY = process.env.BUCKO_KEY;
const keyQ = KEY ? "?k=" + encodeURIComponent(KEY) : "";
const call = (p, init) => W.default.fetch(new Request("https://btc.test" + p, init), env);
let r = await call("/bucko/hook?k=nope-nope-nope-nope", { method: "POST", body: "Bucko LONG | BTCUSD 1 | Price: 45690" });
ok(r.status === 403, "worker: wrong key -> 403");
if (KEY) {
  r = await call("/bucko/hook" + keyQ, { method: "POST", body: "Bucko LONG | BTCUSD 1 | Price: 45690" });
  const j = await r.json();
  ok(r.status === 200 && j.ok && j.entry === 0.4, "worker: a LONG is logged with the Up ask at that moment (40¢)");
  await call("/bucko/hook" + keyQ, { method: "POST", body: "TEST Bucko SHORT | BTCUSD 1 | Price: 45690" });
  r = await call("/bucko/hook" + keyQ, { method: "POST", body: "nothing here" });
  ok(r.status === 400, "worker: a message that isn't a Bucko call -> 400");
  let log = await (await call("/bucko/log")).json();
  ok(log.calls.length === 2 && log.summary.all.n === 0 && log.summary.pending === 1, "worker: before the window ends nothing is scored");
  clock = Date.UTC(2026, 11, 15, 1, 16, 0); settled.add(Date.UTC(2026, 11, 15, 1, 0));
  log = await (await call("/bucko/log")).json();
  const c = log.calls.find((x) => !x.test);
  ok(c.won === true && c.pnl === 1.5 && c.winner === "Up" && c.final === 45750 && c.beat === 45700, "worker: after the window settles, LONG at 40¢ scored as a win, +$1.50");
  ok(log.summary.all.n === 1 && log.summary.all.won === 1, "worker: the test alert stays out of the totals");
  r = await call("/bucko/clear-tests" + keyQ, { method: "POST" });
  log = await (await call("/bucko/log")).json();
  ok(log.calls.length === 1 && !log.calls[0].test, "worker: clear-tests removes only test alerts");
} else console.log("ℹ️  set BUCKO_KEY to run the logged-alert checks");
const nowJ = await (await call("/bucko/now")).json();
ok(nowJ.beat === 45700 && nowJ.beatSource === "polymarket" && nowJ.upAsk === 0.4 && nowJ.end - nowJ.start === 900000, "worker: /bucko/now gives Polymarket's exact price to beat and the Up/Down asks for this window");
ok((await (await call("/calls")).text()) === "asset", "worker: other pages still come from the site files");
Date.now = realNow;

// ---------- page ----------
const require = createRequire(import.meta.url);
let pw = null; try { pw = require("playwright"); } catch {}
if (!pw) { console.log("ℹ️  Playwright not found: page checks skipped"); }
else {
  const DIR = path.resolve(HERE, "../../radar-v47");
  const now = Date.UTC(2026, 11, 15, 2, 0);
  const calls = [
    { id: 3, at: now - 60000, winStart: now - 60000 - ((now - 60000) % 900000), side: "SHORT", rev: true, test: false, price: 45600, beat: 45650, entry: 0.62, won: null, pnl: null },
    { id: 2, at: now - 3.6e6, winStart: now - 3.6e6, side: "LONG", rev: false, test: false, price: 45500, beat: 45480, entry: 0.4, winner: "Up", won: true, pnl: 1.5 },
    { id: 1, at: now - 7.2e6, winStart: now - 7.2e6, side: "SHORT", rev: false, test: true, price: 45400, beat: 45410, entry: 0.55, winner: "Up", won: false, pnl: -1 },
  ];
  const body = JSON.stringify({ now, summary: B.summarize(calls), calls });
  const srv = http.createServer((req, res) => {
    if (req.url.startsWith("/bucko/log")) { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(body); }
    if (req.url.startsWith("/bucko/now")) { res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ start: Date.now() - 300000, end: Date.now() + 600000, beat: 45517.65, beatSource: "polymarket", upAsk: 0.79, downAsk: 0.22,
        prev: { beat: 45632.32, final: 45517.65, winner: "Down" } })); }
    const f = path.join(DIR, req.url === "/" ? "bucko.html" : req.url.split("?")[0]);
    if (!f.startsWith(DIR) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": "text/html" }); fs.createReadStream(f).pipe(res);
  }).listen(0);
  const port = srv.address().port;
  const browser = await pw.chromium.launch({ executablePath: fs.existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  const errs = []; page.on("pageerror", (e) => errs.push(String(e)));
  await page.route("https://api.exchange.coinbase.com/**", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({ price: "45540.00" }) }));
  await page.goto(`http://127.0.0.1:${port}/bucko.html`);
  await page.waitForFunction(() => document.getElementById("conn").textContent.startsWith("updated"), null, { timeout: 5000 }).catch(() => {});
  const t = await page.evaluate(() => ({ n: n.textContent, rate: rate.textContent, pnl: pnl.textContent, rows: document.querySelectorAll("#tCalls tr").length,
    type: tType.textContent, empty: getComputedStyle(empty).display, pending: pending.textContent, wide: document.documentElement.scrollWidth }));
  ok(t.n === "1" && t.rate === "100%" && t.pnl === "+$1.50", "page: totals (1 scored, 100%, +$1.50; the test call is left out)");
  ok(t.rows === 4 && /REV SHORT|LONG/.test(t.type) && /1 call still waiting/.test(t.pending), "page: call list, splits and the open call");
  ok(t.empty === "none", "page: no 'waiting for first call' box once calls exist");
  await page.waitForFunction(() => document.getElementById("pmPx").textContent.includes("45,540"), null, { timeout: 6000 }).catch(() => {});
  const pm = await page.evaluate(() => ({ beat: pmBeat.textContent, src: pmBeatSrc.textContent, up: pmUp.textContent, dn: pmDn.textContent, px: pmPx.textContent,
    gap: pmGap.textContent, left: pmLeft.textContent, prev: pmPrev.textContent }));
  ok(pm.beat === "$45,517.65" && pm.src === "from Polymarket" && pm.up === "79¢" && pm.dn === "22¢", "page: Polymarket card shows the exact price to beat and Up/Down");
  ok(pm.px === "$45,540.00" && /^\+\$22\.35 vs beat/.test(pm.gap) && /^\d+:\d\d left$/.test(pm.left), `page: BTC now, gap to the beat and the countdown (${pm.gap}, ${pm.left})`);
  ok(/beat \$45,632\.32 → final \$45,517\.65 · Down won/.test(pm.prev), "page: last window's beat, final and winner");
  ok(t.wide <= 360, `page: fits a 360px phone (${t.wide}px)`);
  ok(errs.length === 0, "page: no script errors" + (errs.length ? ": " + errs.join(" | ") : ""));
  await browser.close(); srv.close();
}

console.log(fails ? `\n${fails} check(s) failed` : "\nAll Bucko tracker checks pass");
process.exit(fails ? 1 : 0);
