// /books for the bot page: buy and sell books on every BTC Up/Down prediction market we can read, 5 minutes to 4 hours.
//   Polymarket: Bitcoin Up or Down 5m / 15m / 1h / 4h (gamma event by slug + CLOB book for the Up token; Down mirrors it)
//   Kalshi:     KXBTC15M (15-min up/down) + KXBTCD (hourly "above $X", the strike closest to 50/50)
// Money numbers are dollars sitting in the book within 10c of the best price, plus traded volume and (Kalshi) open
// interest = contracts that pay $1 each at the end. Display only.

export const SPANS = [["5m", 300], ["15m", 900], ["1h", 3600], ["4h", 14400]];
const num = (x) => (x == null || x === "" || isNaN(Number(x)) ? null : Number(x));
const r0 = (x) => (x == null ? null : Math.round(x));
const pj = (x) => { try { return typeof x === "string" ? JSON.parse(x) : x; } catch { return null; } };

// the window a span is in right now (Polymarket slugs use the window's start, unix seconds)
export function spanStart(span, nowMs = Date.now()) {
  const sec = Object.fromEntries(SPANS)[span];
  return Math.floor(nowMs / 1000 / sec) * sec;
}
export const pmSlugFor = (span, nowMs) => `btc-updown-${span}-${spanStart(span, nowMs)}`;

// CLOB book -> best bid/ask (0..1) and $ within 10c of each
export function readBook(book) {
  const lv = (a) => (Array.isArray(a) ? a : []).map((x) => [num(x.price), num(x.size)]).filter(([p, s]) => p > 0 && p < 1 && s > 0);
  const bids = lv(book && book.bids), asks = lv(book && book.asks);
  const bb = bids.length ? Math.max(...bids.map((x) => x[0])) : null, ba = asks.length ? Math.min(...asks.map((x) => x[0])) : null;
  const bidUsd = bb == null ? 0 : bids.filter(([p]) => p >= bb - 0.1 + 1e-9).reduce((a, [p, s]) => a + p * s, 0);
  const askUsd = ba == null ? 0 : asks.filter(([p]) => p <= ba + 0.1 - 1e-9).reduce((a, [p, s]) => a + p * s, 0);
  return { bid: bb, ask: ba, bidUsd: r0(bidUsd), askUsd: r0(askUsd) };
}

// Polymarket event + the Up token's book -> one row. Buying Down = selling Up, so Down's book is Up's flipped.
export function pmRow(span, event, upBook) {
  const ev = Array.isArray(event) ? event[0] : event, m = ev && Array.isArray(ev.markets) ? ev.markets[0] : null;
  if (!m) return null;
  const outs = (pj(m.outcomes) || []).map(String), iUp = outs.findIndex((o) => /^up$/i.test(o));
  const b = readBook(upBook);
  return {
    venue: "Polymarket", span, title: String(ev.title || m.question || "").replace(/^Bitcoin Up or Down - /, ""),
    end: Date.parse(m.endDate || ev.endDate) || null, upFirst: iUp === 0,
    upBid: b.bid, upAsk: b.ask, downBid: b.ask == null ? null : Math.round((1 - b.ask) * 1000) / 1000, downAsk: b.bid == null ? null : Math.round((1 - b.bid) * 1000) / 1000,
    toBuyUp: b.bidUsd,            // $ resting to buy Up within 10c
    toBuyDown: b.askUsd,          // $ resting to sell Up = to buy Down, within 10c
    volume: r0(num(m.volumeNum ?? m.volume)), liquidity: r0(num(m.liquidityNum ?? m.liquidity)), last: num(m.lastTradePrice),
  };
}

// Kalshi order book (yes/no bids) -> row fields. Asks come from the other side: yes ask = 100 - best no bid.
export function kalshiBook(j) {
  const fp = (j && (j.orderbook_fp || j.orderbook)) || {};
  const rows = (a, dollars) => (Array.isArray(a) ? a : []).map((x) => [dollars ? Math.round(Number(x[0]) * 100) : Number(x[0]), Number(x[1])]).filter(([c, n]) => c > 0 && c < 100 && n > 0);
  const yes = rows(fp.yes_dollars || fp.yes, !!fp.yes_dollars), no = rows(fp.no_dollars || fp.no, !!fp.no_dollars);
  const yb = yes.length ? Math.max(...yes.map((x) => x[0])) : null, nb = no.length ? Math.max(...no.map((x) => x[0])) : null;
  const usd = (a, best) => (best == null ? 0 : a.filter(([c]) => c >= best - 10).reduce((s, [c, n]) => s + (c / 100) * n, 0));
  return { yesBid: yb, yesAsk: nb == null ? null : 100 - nb, noBid: nb, noAsk: yb == null ? null : 100 - yb, toBuyYes: r0(usd(yes, yb)), toBuyNo: r0(usd(no, nb)) };
}

// pick the hourly KXBTCD market to show: the soonest-closing event, strike whose price is closest to 50/50
export function pickHourly(markets, nowMs = Date.now()) {
  const open = (markets || []).filter((m) => Date.parse(m.close_time) > nowMs);
  if (!open.length) return null;
  const soon = Math.min(...open.map((m) => Date.parse(m.close_time)));
  const mid = (m) => { const b = num(m.yes_bid_dollars) ?? (num(m.yes_bid) != null ? m.yes_bid / 100 : null), a = num(m.yes_ask_dollars) ?? (num(m.yes_ask) != null ? m.yes_ask / 100 : null); return b != null && a != null ? (a + b) / 2 : b ?? a; };
  return open.filter((m) => Date.parse(m.close_time) === soon && mid(m) != null).sort((x, y) => Math.abs(mid(x) - 0.5) - Math.abs(mid(y) - 0.5))[0] || null;
}

export function kalshiRow(span, m, book) {
  const k = kalshiBook(book), strike = num(m.floor_strike ?? m.cap_strike);
  return {
    venue: "Kalshi", span, ticker: m.ticker, title: span === "15m" ? "Up or down, 15 min" : `BTC above $${strike != null ? Math.round(strike).toLocaleString("en-US") : "?"}`,
    end: Date.parse(m.close_time) || null, strike,
    upBid: k.yesBid == null ? null : k.yesBid / 100, upAsk: k.yesAsk == null ? null : k.yesAsk / 100,
    downBid: k.noBid == null ? null : k.noBid / 100, downAsk: k.noAsk == null ? null : k.noAsk / 100,
    toBuyUp: k.toBuyYes, toBuyDown: k.toBuyNo,
    volume: r0(num(m.volume_fp ?? m.volume)), openInterest: r0(num(m.open_interest_fp ?? m.open_interest)), // contracts, $1 each at the end
  };
}

// everything, each piece allowed to fail on its own
export async function allBooks({ fetchJson, kalshiApi, nowMs = Date.now() }) {
  const out = [], errors = [];
  await Promise.all([
    ...SPANS.map(async ([span]) => {
      try {
        const ev = await fetchJson("https://gamma-api.polymarket.com/events?slug=" + pmSlugFor(span, nowMs));
        const e0 = Array.isArray(ev) ? ev[0] : ev, m = e0 && e0.markets && e0.markets[0];
        if (!m) throw new Error("no market");
        const ids = pj(m.clobTokenIds) || [], outs = (pj(m.outcomes) || []).map(String), iUp = Math.max(0, outs.findIndex((o) => /^up$/i.test(o)));
        const book = await fetchJson("https://clob.polymarket.com/book?token_id=" + ids[iUp]);
        const row = pmRow(span, ev, book); if (row) out.push(row);
      } catch (e) { errors.push(`Polymarket ${span}: ${e.message}`); }
    }),
    (async () => {
      try {
        const list = (await fetchJson(`${kalshiApi}/markets?series_ticker=KXBTC15M&status=open&limit=10`)).markets || [];
        const m = list.filter((x) => Date.parse(x.close_time) > nowMs).sort((a, b) => Date.parse(a.close_time) - Date.parse(b.close_time))[0];
        if (!m) throw new Error("no open market");
        out.push(kalshiRow("15m", m, await fetchJson(`${kalshiApi}/markets/${m.ticker}/orderbook?depth=30`)));
      } catch (e) { errors.push(`Kalshi 15m: ${e.message}`); }
    })(),
    (async () => {
      try {
        const m = pickHourly((await fetchJson(`${kalshiApi}/markets?series_ticker=KXBTCD&status=open&limit=200`)).markets || [], nowMs);
        if (!m) throw new Error("no open market");
        out.push(kalshiRow("1h", m, await fetchJson(`${kalshiApi}/markets/${m.ticker}/orderbook?depth=30`)));
      } catch (e) { errors.push(`Kalshi hourly: ${e.message}`); }
    })(),
  ]);
  const order = { "5m": 0, "15m": 1, "1h": 2, "4h": 3 };
  out.sort((a, b) => order[a.span] - order[b.span] || (a.venue < b.venue ? -1 : 1));
  return { asOf: nowMs, markets: out, errors };
}
