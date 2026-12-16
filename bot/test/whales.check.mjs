// Checks worker/whales.js (whale calls for /calls) and the worker's /pm/whales route, with fake Polymarket trades.
// Run: node bot/test/whales.check.mjs
// Passes when:
//   direction: BUY Up and SELL Down back Up; BUY Down and SELL Up back Down; the price is the price of the side it backs;
//   calls:     $2,000+ on one side inside one 5-second slice, more than 3x the other side, at 10-90c, with a minute+ left -> a call;
//              $1,999 -> none; 3x or less the other side -> none; 95c -> none; in the last minute -> none; trades outside
//              the window are ignored; two trades in the same slice add up; whale list is newest first and only $500+;
//   route:     /pm/whales answers with this window's calls, tally and the last window's calls + result, keeps the min/burst
//              settings inside safe limits, and serves repeat requests from a short cache (no new Polymarket calls).
import { readTrade, whaleReport, readCondition } from "../../worker/whales.js";

let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? "✅" : "❌"} ${msg}`); if (!cond) fails++; };

const START = Date.UTC(2026, 11, 16, 15, 0, 0); // a window start (ms)
const T = (sec) => Math.floor((START + sec * 1000) / 1000); // Polymarket timestamps are seconds
const tr = (sec, outcome, side, price, size, name = "w") => ({ timestamp: T(sec), outcome, side, price, size, name, proxy_wallet: "0xabc0000000000000000000000000000000000def" });

// direction + price of the side it backs
const a = readTrade(tr(10, "Up", "BUY", 0.6, 100)), b = readTrade(tr(10, "Down", "SELL", 0.35, 100));
const c = readTrade(tr(10, "Down", "BUY", 0.4, 100)), d = readTrade(tr(10, "Up", "SELL", 0.62, 100));
ok(a.dir === "Up" && a.px === 0.6 && a.usd === 60, `BUY Up 60c backs Up at 60c ($${a.usd})`);
ok(b.dir === "Up" && b.px === 0.65 && b.usd === 35, `SELL Down 35c backs Up at 65c ($${b.usd})`);
ok(c.dir === "Down" && c.px === 0.4, "BUY Down backs Down");
ok(d.dir === "Down" && d.px === 0.38, `SELL Up 62c backs Down at 38c`);
ok(readTrade({ ...tr(1, "Up", "BUY", 0.5, 1), name: "", pseudonym: "" }).who === "0xabc0…0def", "no name: short wallet shown");
ok(readTrade(tr(1, "Up", "BUY", 1.2, 1)) === null && readTrade(tr(1, "Up", "BUY", 0.5, 0)) === null, "bad price or size is dropped");

const calls = (rows, opt) => whaleReport(rows, START, opt).calls;
let r = calls([tr(100, "Up", "BUY", 0.58, 4000)]); // $2,320 on Up
ok(r.length === 1 && r[0].dir === "Up" && r[0].px === 0.58 && r[0].usd === 2320 && r[0].sec === 100 && r[0].t === START + 105000, `$2,320 on Up at 58c -> WHALE CALL UP (${JSON.stringify(r[0])})`);
ok(calls([tr(100, "Up", "BUY", 0.5, 3998)]).length === 0, "$1,999 -> no call");
ok(calls([tr(100, "Up", "BUY", 0.5, 3000), tr(101, "Up", "BUY", 0.5, 1000)]).length === 1, "two bets in the same 5 seconds add up ($1,500 + $500)");
ok(calls([tr(99, "Up", "BUY", 0.5, 3000), tr(101, "Up", "BUY", 0.5, 1000)]).length === 0, "the same bets split across two 5-second slices -> no call");
ok(calls([tr(100, "Up", "BUY", 0.5, 5000), tr(102, "Down", "BUY", 0.5, 1700)]).length === 0, "$2,500 Up vs $850 Down in the slice (not more than 3x) -> no call");
r = calls([tr(200, "Up", "SELL", 0.7, 4000), tr(201, "Down", "BUY", 0.3, 1000)]);
ok(r.length === 1 && r[0].dir === "Down" && r[0].usd === 3100 && r[0].px === 0.3, `selling Up + buying Down add up on Down ($${r[0] && r[0].usd} at ${r[0] && r[0].px})`);
ok(calls([tr(100, "Up", "BUY", 0.95, 4000)]).length === 0, "Up at 95c -> no call (price filter 10-90c)");
ok(calls([tr(100, "Down", "BUY", 0.05, 60000)]).length === 0, "Down at 5c -> no call");
ok(calls([tr(846, "Up", "BUY", 0.5, 6000)]).length === 0 && calls([tr(842, "Up", "BUY", 0.5, 6000)]).length === 1, "under a minute left (slice from 845s) -> no call; slice from 840s (a minute left) -> call");
ok(calls([tr(-5, "Up", "BUY", 0.5, 6000), tr(905, "Up", "BUY", 0.5, 6000)]).length === 0, "trades outside the window are ignored");
ok(calls([tr(100, "Up", "BUY", 0.5, 3000)], { burst: 1000 }).length === 1, "the call size setting works ($1,500 with a $1,000 setting)");

const rep = whaleReport([tr(10, "Up", "BUY", 0.5, 800, "a"), tr(20, "Down", "BUY", 0.5, 1400, "b"), tr(30, "Up", "BUY", 0.5, 100, "c"), tr(40, "Up", "SELL", 0.5, 1200, "d")], START);
ok(rep.whales.map((w) => w.who).join(",") === "d,b" && rep.whales.every((w) => w.usd >= 500), `whale list: $500+ only, newest first (${rep.whales.map((w) => w.who + " $" + w.usd).join(", ")})`);
ok(rep.tally.upUsd === 0 && rep.tally.downUsd === 1300 && rep.tally.nDown === 2 && rep.flow.upUsd === 450 && rep.flow.trades === 4, `tally: whales Up $${rep.tally.upUsd} / Down $${rep.tally.downUsd}, all bets Up $${rep.flow.upUsd} / Down $${rep.flow.downUsd}`);

const ev = (closed, prices) => [{ markets: [{ conditionId: "0xc1", outcomes: '["Up","Down"]', outcomePrices: JSON.stringify(prices), closed }] }];
ok(readCondition(ev(false, ["0.6", "0.4"])).winner === null && readCondition(ev(true, ["1", "0"])).winner === "Up" && readCondition(ev(true, ["0", "1"])).winner === "Down", "market id and result read from Polymarket's event data");

// ---- the worker route, with Polymarket faked ----
const realFetch = globalThis.fetch, asked = [];
const nowStart = Math.floor(Date.now() / 900000) * 900000, prevStart = nowStart - 900000;
globalThis.fetch = async (u) => {
  u = String(u); asked.push(u);
  const J = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "Content-Type": "application/json" } });
  const slug = /slug=btc-updown-15m-(\d+)/.exec(u);
  if (slug) { const s = +slug[1] * 1000; return J(s === nowStart ? [{ markets: [{ conditionId: "0xnow", outcomes: '["Up","Down"]', outcomePrices: '["0.6","0.4"]', closed: false }] }] : [{ markets: [{ conditionId: "0xprev", outcomes: '["Up","Down"]', outcomePrices: '["0","1"]', closed: true }] }]); }
  if (/condition=0xnow/.test(u)) return J({ data: [{ timestamp: Math.floor(nowStart / 1000) + 3, outcome: "Up", side: "BUY", price: 0.55, size: 5000, name: "bigfish" }], pagination: {} });
  if (/condition=0xprev/.test(u)) return J({ data: [{ timestamp: Math.floor(prevStart / 1000) + 300, outcome: "Down", side: "BUY", price: 0.45, size: 6000, name: "orca" }], pagination: {} });
  return new Response("nope", { status: 404 });
};
const W = (await import("../../radar-v47/_worker.js")).default;
const env = { ASSETS: { fetch: () => new Response("page") } };
let res = await W.fetch(new Request("https://x/pm/whales?min=500&burst=2000"), env), j = await res.json();
ok(res.status === 200 && j.start === nowStart && j.calls.length === 1 && j.calls[0].dir === "Up" && j.calls[0].usd === 2750, `/pm/whales: this window's call (${j.calls.map((x) => x.dir + " $" + x.usd).join(", ")})`);
ok(j.whales.length === 1 && j.whales[0].who === "bigfish" && j.tally.upUsd === 2750, "/pm/whales: whale list + tally");
ok(j.prev && j.prev.winner === "Down" && j.prev.calls.length === 1 && j.prev.calls[0].dir === "Down", `/pm/whales: last window's call + result (Down call, Down won)`);
const n1 = asked.length;
await W.fetch(new Request("https://x/pm/whales?min=500&burst=2000"), env);
ok(asked.length === n1, `a second request within a few seconds is served from the cache (${asked.length - n1} new Polymarket calls)`);
res = await W.fetch(new Request("https://x/pm/whales?min=1&burst=99999999"), env); j = await res.json();
ok(j.opt.minTrade === 500 && j.opt.burst === 2000, `silly settings fall back to the defaults (min ${j.opt.minTrade}, burst ${j.opt.burst})`);
globalThis.fetch = realFetch;

console.log(fails ? `\n${fails} check(s) failed` : "\nall checks passed");
process.exit(fails ? 1 : 0);
