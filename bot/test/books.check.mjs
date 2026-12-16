// Checks worker/books.js (prediction-market books for the bot page) with fake Polymarket + Kalshi answers.
// Run: node bot/test/books.check.mjs
// Passes when: the right Polymarket slugs are built for 5m/15m/1h/4h; a CLOB book gives best bid/ask and $ within 10c;
// Down's prices mirror Up's book; Kalshi yes/no books give bids, asks (100 - other side's bid) and $; the hourly picks the
// soonest-closing, closest-to-50/50 strike; one market failing doesn't hide the others; the /books route answers.
import { spanStart, pmSlugFor, readBook, pmRow, kalshiBook, pickHourly, allBooks } from "../../worker/books.js";

let fails = 0;
const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };

const NOW = Date.UTC(2026, 11, 16, 20, 7, 30); // 3:07:30 PM ET
ok(pmSlugFor("5m", NOW) === `btc-updown-5m-${Date.UTC(2026, 11, 16, 20, 5) / 1000}` && pmSlugFor("15m", NOW) === `btc-updown-15m-${Date.UTC(2026, 11, 16, 20, 0) / 1000}`, "5m and 15m slugs use the window start");
ok(spanStart("1h", NOW) === Date.UTC(2026, 11, 16, 20) / 1000 && spanStart("4h", NOW) === Date.UTC(2026, 11, 16, 20) / 1000, "1h and 4h windows start on the hour (4h at 0/4/8/12/16/20 UTC)");

const book = { bids: [{ price: "0.40", size: "100" }, { price: "0.53", size: "1000" }, { price: "0.55", size: "200" }], asks: [{ price: "0.90", size: "50" }, { price: "0.58", size: "300" }, { price: "0.57", size: "100" }] };
const b = readBook(book);
ok(b.bid === 0.55 && b.ask === 0.57, `best bid 55c, best ask 57c (${b.bid}, ${b.ask})`);
ok(b.bidUsd === 640 && b.askUsd === 231, `$ within 10c: bids $${b.bidUsd} (530 + 110, not the 40c bid), asks $${b.askUsd} (57 + 174, not the 90c ask)`);
const row = pmRow("15m", [{ title: "Bitcoin Up or Down - December 16, 3:00PM-3:15PM ET", markets: [{ outcomes: '["Up","Down"]', endDate: "2026-12-16T20:15:00Z", volumeNum: 9613.4, liquidityNum: 5000 }] }], book);
ok(row.title === "December 16, 3:00PM-3:15PM ET" && row.upBid === 0.55 && row.downBid === 0.43 && row.downAsk === 0.45 && row.toBuyUp === 640 && row.toBuyDown === 231 && row.volume === 9613,
  `Polymarket row: Up 55/57c, Down 43/45c (mirrored), $640 waiting to buy Up, $231 to buy Down, volume $9,613`);

const kb = kalshiBook({ orderbook_fp: { yes_dollars: [["0.50", "100"], ["0.62", "10"]], no_dollars: [["0.35", "200"], ["0.20", "5"]] } });
ok(kb.yesBid === 62 && kb.yesAsk === 65 && kb.noBid === 35 && kb.noAsk === 38, `Kalshi: yes 62/65, no 35/38 (${JSON.stringify(kb)})`);
ok(kb.toBuyYes === 6 && kb.toBuyNo === 70, `Kalshi $ within 10c: yes $${kb.toBuyYes} (the 50c bid is 12c away), no $${kb.toBuyNo} (the 20c bid is 15c away)`);

const H = (strike, close, b, a) => ({ ticker: `KXBTCD-X-T${strike}`, floor_strike: strike, close_time: close, yes_bid_dollars: b, yes_ask_dollars: a });
const pick = pickHourly([H(43000, "2026-12-16T21:00:00Z", "0.90", "0.92"), H(43700, "2026-12-16T21:00:00Z", "0.47", "0.51"), H(44000, "2026-12-16T21:00:00Z", "0.20", "0.22"), H(43700, "2026-12-16T22:00:00Z", "0.50", "0.50"), H(43500, "2026-12-16T20:00:00Z", "0.5", "0.5")], NOW);
ok(pick && pick.floor_strike === 43700 && pick.close_time === "2026-12-16T21:00:00Z", "hourly: soonest open hour, strike nearest 50/50 (not a closed hour, not a later one)");

// the whole thing with fakes; Polymarket 4h and Kalshi hourly fail on purpose
const asked = [];
const fetchJson = async (u) => {
  asked.push(u);
  if (u.includes("btc-updown-4h")) throw new Error("answered 500");
  if (u.includes("gamma-api")) return [{ title: "Bitcoin Up or Down - x", markets: [{ outcomes: '["Up","Down"]', clobTokenIds: '["111","222"]', endDate: "2026-12-16T21:00:00Z", volumeNum: 100 }] }];
  if (u.includes("clob.polymarket.com/book")) { ok(u.endsWith("token_id=111"), "the Up token's book is asked for"); return book; }
  if (u.includes("series_ticker=KXBTC15M")) return { markets: [{ ticker: "KXBTC15M-A", close_time: "2026-12-16T20:15:00Z", volume: 500, open_interest: 300 }] };
  if (u.includes("series_ticker=KXBTCD")) throw new Error("answered 503");
  if (u.includes("/orderbook")) return { orderbook_fp: { yes_dollars: [["0.62", "10"]], no_dollars: [["0.35", "200"]] } };
  throw new Error("unexpected " + u);
};
const all = await allBooks({ fetchJson, kalshiApi: "https://k", nowMs: NOW });
ok(all.markets.map((m) => `${m.venue} ${m.span}`).join(", ") === "Polymarket 5m, Kalshi 15m, Polymarket 15m, Polymarket 1h", `rows in order, failures left out (${all.markets.map((m) => m.venue + " " + m.span).join(", ")})`);
ok(all.errors.length === 2 && all.errors.some((e) => /Polymarket 4h/.test(e)) && all.errors.some((e) => /Kalshi hourly/.test(e)), `errors listed: ${all.errors.join(" | ")}`);
const k15 = all.markets.find((m) => m.venue === "Kalshi");
ok(k15.openInterest === 300 && k15.upAsk === 0.65 && k15.toBuyDown === 70, "Kalshi 15m row: open interest 300 contracts, yes ask 65c, $70 waiting to buy No");

// the route
const realFetch = globalThis.fetch;
globalThis.fetch = async (u) => { try { return new Response(JSON.stringify(await fetchJson(String(u).replace("https://api.elections.kalshi.com/trade-api/v2", "https://k"))), { status: 200 }); } catch (e) { return new Response("x", { status: 500 }); } };
const W = (await import("../../radar-v47/_worker.js")).default;
const res = await W.fetch(new Request("https://x/books"), { ASSETS: { fetch: () => new Response("page") } }), j = await res.json();
ok(res.status === 200 && Array.isArray(j.markets) && j.markets.length >= 3 && Array.isArray(j.errors), `/books answers (${j.markets.length} markets, ${j.errors.length} errors)`);
globalThis.fetch = realFetch;

console.log(fails ? `\n${fails} check(s) failed` : "\nall checks passed");
process.exit(fails ? 1 : 0);
