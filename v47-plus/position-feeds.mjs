// Display-only BTC perp positioning (OI, funding, long/short ratio, order-book walls).
// Never places orders or changes trading rules. Failures become "n/a", not throws.

import { getLiqPositionSnapshot } from "./aggr-feeds.mjs";

const UA = "v47-plus-position-panel/1";
const BAND = 300;
const BUCKET = 10;
const OI_POLL_MS = 10000;
const RATIO_POLL_MS = 60000;
const BOOK_POLL_MS = 2000;
const HIST_KEEP_MS = 20 * 60 * 1000;

const state = {
  started: false,
  oi: {
    bybit: { ok: false, usd: null, coin: null, px: null, funding: null, nextFunding: null, t: 0, err: "connecting…" },
    okx: { ok: false, usd: null, coin: null, px: null, funding: null, nextFunding: null, t: 0, err: "connecting…" },
  },
  oiHist: { bybit: [], okx: [] },
  ratio: {
    bybit: { ok: false, longPct: null, shortPct: null, period: "5min", t: 0, err: "connecting…" },
    okx: { ok: false, longPct: null, shortPct: null, period: "5m", t: 0, err: "connecting…" },
  },
  walls: {
    bybit: { ok: false, mid: null, bid: null, ask: null, t: 0, err: "connecting…" },
    okx: { ok: false, mid: null, bid: null, ask: null, t: 0, err: "connecting…" },
  },
};

async function fetchJson(url, ms = 8000) {
  const r = await fetch(url, { headers: { Accept: "application/json", "User-Agent": UA }, signal: AbortSignal.timeout(ms), cache: "no-store" });
  const text = await r.text();
  let j = null;
  try { j = JSON.parse(text); } catch { j = { raw: text.slice(0, 200) }; }
  if (!r.ok) {
    const err = new Error((j && (j.msg || j.statusMsg || j.error)) || ("HTTP " + r.status));
    err.status = r.status;
    throw err;
  }
  return j;
}

function pushHist(name, rec) {
  const arr = state.oiHist[name];
  if (!arr || !(rec.usd > 0)) return;
  const last = arr.length ? arr[arr.length - 1] : null;
  if (last && rec.t - last.t < 2000) {
    arr[arr.length - 1] = rec;
  } else {
    arr.push(rec);
  }
  const cut = rec.t - HIST_KEEP_MS;
  while (arr.length && arr[0].t < cut) arr.shift();
}

function valueAgo(arr, now, ms) {
  if (!arr || !arr.length) return null;
  const target = now - ms;
  let best = null;
  for (const s of arr) {
    if (s.t <= target) best = s;
  }
  if (best) return best;
  // not enough history yet
  const oldest = arr[0];
  if (oldest && now - oldest.t >= ms * 0.8) return oldest;
  return null;
}

function chg(arr, now, ms, key) {
  if (!arr || !arr.length) return null;
  const cur = arr[arr.length - 1];
  const prev = valueAgo(arr, now, ms);
  if (!cur || !prev || cur[key] == null || prev[key] == null) return null;
  if (cur.t - prev.t < ms * 0.5) return null;
  return cur[key] - prev[key];
}

function oiRead(pxChg, oiChg) {
  if (pxChg == null || oiChg == null) return null;
  const pxFlat = Math.abs(pxChg) < 1; // under $1 is noise
  const oiFlat = Math.abs(oiChg) < 250000; // under $250k is noise on a multi-billion book
  if (pxFlat && oiFlat) return "price and OI little changed";
  if (pxFlat) return oiChg > 0 ? "price flat + OI up = two-sided positioning" : "price flat + OI down = positions closing";
  if (oiFlat) return pxChg > 0 ? "price up, OI little changed" : "price down, OI little changed";
  if (pxChg > 0 && oiChg > 0) return "price up + OI up = new longs";
  if (pxChg > 0 && oiChg < 0) return "price up + OI down = shorts closing";
  if (pxChg < 0 && oiChg > 0) return "price down + OI up = new shorts";
  return "price down + OI down = longs closing";
}

function clusterWalls(bids, asks, mid, band = BAND, bucket = BUCKET) {
  if (!(mid > 0)) return { bid: null, ask: null, mid };
  const acc = (rows, lo, hi) => {
    const map = new Map();
    for (const row of rows || []) {
      const px = +row[0], sz = +row[1];
      if (!(px > 0) || !(sz > 0)) continue;
      if (px < lo || px > hi) continue;
      const k = Math.round(px / bucket) * bucket;
      map.set(k, (map.get(k) || 0) + sz * px);
    }
    let best = null;
    for (const [px, usd] of map) {
      if (!best || usd > best.usd) best = { px, usd, dist: +(px - mid).toFixed(1) };
    }
    return best;
  };
  return {
    mid,
    bid: acc(bids, mid - band, mid),
    ask: acc(asks, mid, mid + band),
  };
}

function failReason(e) {
  if (!e) return "n/a";
  if (e.status === 451) return "geoblocked (HTTP 451)";
  if (e.name === "TimeoutError" || /timeout|aborted/i.test(String(e.message || e))) return "timeout";
  return String(e.message || e).slice(0, 80);
}

async function pollBybitTicker() {
  const j = await fetchJson("https://api.bybit.com/v5/market/tickers?category=linear&symbol=BTCUSDT");
  const row = j && j.result && Array.isArray(j.result.list) ? j.result.list[0] : null;
  if (!row) throw new Error("empty ticker");
  const px = +row.markPrice || +row.lastPrice || 0;
  const coin = +row.openInterest || 0;
  const usd = +row.openInterestValue || (coin > 0 && px > 0 ? coin * px : 0);
  if (!(usd > 0)) throw new Error("no open interest");
  const rec = {
    ok: true, usd, coin, px, t: Date.now(), err: null,
    funding: row.fundingRate != null && row.fundingRate !== "" ? +row.fundingRate : null,
    nextFunding: row.nextFundingTime ? +row.nextFundingTime : null,
  };
  state.oi.bybit = rec;
  pushHist("bybit", { t: rec.t, usd: rec.usd, px: rec.px, coin: rec.coin });
}

async function pollOkxTicker() {
  const [oiJ, pxJ, frJ] = await Promise.all([
    fetchJson("https://www.okx.com/api/v5/public/open-interest?instType=SWAP&instId=BTC-USDT-SWAP"),
    fetchJson("https://www.okx.com/api/v5/market/ticker?instId=BTC-USDT-SWAP"),
    fetchJson("https://www.okx.com/api/v5/public/funding-rate?instId=BTC-USDT-SWAP").catch(() => null),
  ]);
  const oi = oiJ && Array.isArray(oiJ.data) ? oiJ.data[0] : null;
  const tk = pxJ && Array.isArray(pxJ.data) ? pxJ.data[0] : null;
  const fr = frJ && Array.isArray(frJ.data) ? frJ.data[0] : null;
  const px = +(tk && (tk.markPx || tk.last)) || 0;
  const coin = +(oi && (oi.oiCcy || oi.oi)) || 0;
  const usd = coin > 0 && px > 0 ? coin * px : 0;
  if (!(usd > 0)) throw new Error("no open interest");
  const rec = {
    ok: true, usd, coin, px, t: Date.now(), err: null,
    funding: fr && fr.fundingRate != null && fr.fundingRate !== "" ? +fr.fundingRate : null,
    nextFunding: fr && fr.nextFundingTime ? +fr.nextFundingTime : null,
  };
  state.oi.okx = rec;
  pushHist("okx", { t: rec.t, usd: rec.usd, px: rec.px, coin: rec.coin });
}

async function seedBybitOiHistory() {
  const j = await fetchJson("https://api.bybit.com/v5/market/open-interest?category=linear&symbol=BTCUSDT&intervalTime=5min&limit=30");
  const list = j && j.result && Array.isArray(j.result.list) ? j.result.list.slice() : [];
  // Bybit returns newest first
  list.sort((a, b) => +a.timestamp - +b.timestamp);
  const px = (state.oi.bybit && state.oi.bybit.px) || 0;
  const now = Date.now();
  for (const row of list) {
    const coin = +row.openInterest || 0;
    const ts = +row.timestamp || 0;
    if (!(coin > 0) || !(ts > 0)) continue;
    const usd = px > 0 ? coin * px : coin;
    pushHist("bybit", { t: ts, usd, px, coin, seeded: true });
  }
  // keep a now point if we already have a live ticker
  if (state.oi.bybit && state.oi.bybit.ok) pushHist("bybit", { t: now, usd: state.oi.bybit.usd, px: state.oi.bybit.px, coin: state.oi.bybit.coin });
}

async function seedOkxOiHistory() {
  const j = await fetchJson("https://www.okx.com/api/v5/rubik/stat/contracts/open-interest-history?instId=BTC-USDT-SWAP&period=5m");
  const list = j && Array.isArray(j.data) ? j.data.slice() : [];
  // OKX rows are typically [ts, oi, oiCcy] newest first — be defensive
  const px = (state.oi.okx && state.oi.okx.px) || 0;
  const parsed = [];
  for (const row of list) {
    if (Array.isArray(row)) {
      const ts = +row[0] || 0;
      const coin = +row[2] || +row[1] || 0;
      if (ts > 0 && coin > 0) parsed.push({ t: ts, coin });
    } else if (row && typeof row === "object") {
      const ts = +row.ts || +row.timestamp || 0;
      const coin = +row.oiCcy || +row.oi || 0;
      if (ts > 0 && coin > 0) parsed.push({ t: ts, coin });
    }
  }
  parsed.sort((a, b) => a.t - b.t);
  for (const r of parsed) pushHist("okx", { t: r.t, usd: px > 0 ? r.coin * px : r.coin, px, coin: r.coin, seeded: true });
}

async function pollBybitRatio() {
  const j = await fetchJson("https://api.bybit.com/v5/market/account-ratio?category=linear&symbol=BTCUSDT&period=5min&limit=1");
  const row = j && j.result && Array.isArray(j.result.list) ? j.result.list[0] : null;
  if (!row) throw new Error("empty ratio");
  const buy = +row.buyRatio;
  const sell = +row.sellRatio;
  if (!(buy >= 0) || !(sell >= 0) || buy + sell <= 0) throw new Error("bad ratio");
  const tot = buy + sell;
  state.ratio.bybit = { ok: true, longPct: (buy / tot) * 100, shortPct: (sell / tot) * 100, period: "5min", t: Date.now(), err: null };
}

function parseOkxRatioRow(row) {
  if (!row) return null;
  if (Array.isArray(row)) return +row[1];
  return +(row.ratio || row.longShortRatio || row.longShortAcctRatio);
}
async function pollOkxRatio() {
  // Global BTC account ratio needs ccy= (instId returns "ccy can't be empty").
  const [gJ, cJ] = await Promise.all([
    fetchJson("https://www.okx.com/api/v5/rubik/stat/contracts/long-short-account-ratio?ccy=BTC&period=5m"),
    fetchJson("https://www.okx.com/api/v5/rubik/stat/contracts/long-short-account-ratio-contract?instId=BTC-USDT-SWAP&period=5m").catch(() => null),
  ]);
  const grow = gJ && Array.isArray(gJ.data) ? gJ.data[0] : null;
  const ratio = parseOkxRatioRow(grow);
  if (!(ratio > 0)) throw new Error("empty ratio");
  const longPct = (ratio / (1 + ratio)) * 100;
  const crow = cJ && Array.isArray(cJ.data) ? cJ.data[0] : null;
  const cr = parseOkxRatioRow(crow);
  const contract = (cr > 0) ? { longPct: (cr / (1 + cr)) * 100, shortPct: (1 - cr / (1 + cr)) * 100, raw: cr } : null;
  state.ratio.okx = { ok: true, longPct, shortPct: 100 - longPct, period: "5m", t: Date.now(), err: null, raw: ratio, contract };
}

async function pollBybitBook() {
  const j = await fetchJson("https://api.bybit.com/v5/market/orderbook?category=linear&symbol=BTCUSDT&limit=200");
  const r = j && j.result;
  if (!r || !Array.isArray(r.b) || !Array.isArray(r.a) || !r.b.length || !r.a.length) throw new Error("empty book");
  const bestBid = +r.b[0][0], bestAsk = +r.a[0][0];
  const mid = (bestBid + bestAsk) / 2;
  const w = clusterWalls(r.b, r.a, mid);
  state.walls.bybit = { ok: true, mid, bid: w.bid, ask: w.ask, t: Date.now(), err: null };
}

async function pollOkxBook() {
  const j = await fetchJson("https://www.okx.com/api/v5/market/books?instId=BTC-USDT-SWAP&sz=50");
  const r = j && Array.isArray(j.data) ? j.data[0] : null;
  if (!r || !Array.isArray(r.bids) || !Array.isArray(r.asks) || !r.bids.length || !r.asks.length) throw new Error("empty book");
  const bestBid = +r.bids[0][0], bestAsk = +r.asks[0][0];
  const mid = (bestBid + bestAsk) / 2;
  // OKX books: [px, sz, liq, num] — sz is contracts; BTC-USDT-SWAP ctVal is 0.01 BTC
  const CT = 0.01;
  const bids = r.bids.map((x) => [+x[0], +x[1] * CT]);
  const asks = r.asks.map((x) => [+x[0], +x[1] * CT]);
  const w = clusterWalls(bids, asks, mid);
  state.walls.okx = { ok: true, mid, bid: w.bid, ask: w.ask, t: Date.now(), err: null };
}

function wrapPoll(name, fn) {
  return fn().catch((e) => {
    const err = failReason(e);
    if (name === "bybitTicker") state.oi.bybit = { ...(state.oi.bybit || {}), ok: false, err, t: Date.now() };
    if (name === "okxTicker") state.oi.okx = { ...(state.oi.okx || {}), ok: false, err, t: Date.now() };
    if (name === "bybitRatio") state.ratio.bybit = { ...(state.ratio.bybit || {}), ok: false, err, t: Date.now() };
    if (name === "okxRatio") state.ratio.okx = { ...(state.ratio.okx || {}), ok: false, err, t: Date.now() };
    if (name === "bybitBook") state.walls.bybit = { ...(state.walls.bybit || {}), ok: false, err, t: Date.now() };
    if (name === "okxBook") state.walls.okx = { ...(state.walls.okx || {}), ok: false, err, t: Date.now() };
  });
}

function loop(fn, ms, immediate) {
  const run = () => { Promise.resolve().then(fn).catch(() => {}); };
  if (immediate) run();
  return setInterval(run, ms);
}

export function startPositionFeeds() {
  if (state.started) return;
  state.started = true;
  const tickers = async () => {
    await Promise.all([wrapPoll("bybitTicker", pollBybitTicker), wrapPoll("okxTicker", pollOkxTicker)]);
  };
  const ratios = async () => {
    await Promise.all([wrapPoll("bybitRatio", pollBybitRatio), wrapPoll("okxRatio", pollOkxRatio)]);
  };
  const books = async () => {
    await Promise.all([wrapPoll("bybitBook", pollBybitBook), wrapPoll("okxBook", pollOkxBook)]);
  };
  tickers().then(() => Promise.all([seedBybitOiHistory().catch(() => {}), seedOkxOiHistory().catch(() => {})])).catch(() => {});
  ratios().catch(() => {});
  books().catch(() => {});
  loop(tickers, OI_POLL_MS, false);
  loop(ratios, RATIO_POLL_MS, false);
  loop(books, BOOK_POLL_MS, false);
}

function venueLine(ok, label, extra, err) {
  return { ok: !!ok, label, extra: extra || null, err: ok ? null : (err || "n/a") };
}

export function getPositionSnapshot(now = Date.now()) {
  let liq = { m1: { longUsd: 0, shortUsd: 0, n: 0 }, m5: { longUsd: 0, shortUsd: 0, n: 0 }, burst30: { usd: 0, n: 0, flag: false }, tape: [], venues: [], src: null, err: "n/a" };
  try { liq = getLiqPositionSnapshot(now) || liq; } catch (e) { liq = { ...liq, err: failReason(e) }; }

  const by = state.oi.bybit;
  const ox = state.oi.okx;
  const primary = (by && by.ok) ? "bybit" : ((ox && ox.ok) ? "okx" : null);
  const hist = primary ? state.oiHist[primary] : [];
  const usd = primary === "bybit" ? by.usd : (primary === "okx" ? ox.usd : null);
  const px = primary === "bybit" ? by.px : (primary === "okx" ? ox.px : null);
  const chg1m = chg(hist, now, 60 * 1000, "usd");
  const chg5m = chg(hist, now, 5 * 60 * 1000, "usd");
  const chg15m = chg(hist, now, 15 * 60 * 1000, "usd");
  const px1 = chg(hist, now, 60 * 1000, "px");
  const px5 = chg(hist, now, 5 * 60 * 1000, "px");
  const px15 = chg(hist, now, 15 * 60 * 1000, "px");
  // Prefer the 5m window for the English read; fall back to 1m then 15m
  const read = oiRead(px5 != null ? px5 : (px1 != null ? px1 : px15), chg5m != null ? chg5m : (chg1m != null ? chg1m : chg15m));

  const oiVenues = [
    venueLine(by && by.ok, "Bybit BTCUSDT", by && by.ok ? by.usd : null, by && by.err),
    venueLine(ox && ox.ok, "OKX BTC-USDT-SWAP", ox && ox.ok ? ox.usd : null, ox && ox.err),
  ];

  const rb = state.ratio.bybit;
  const ro = state.ratio.okx;
  const fb = by && by.ok ? by : null;
  const fo = ox && ox.ok ? ox : null;

  const wb = state.walls.bybit;
  const wo = state.walls.okx;
  const wallSrc = (wb && wb.ok) ? "bybit" : ((wo && wo.ok) ? "okx" : null);
  const w = wallSrc === "bybit" ? wb : (wallSrc === "okx" ? wo : null);

  return {
    ok: true,
    t: now,
    liq,
    oi: {
      usd: usd != null ? usd : null,
      px: px != null ? px : null,
      src: primary ? (primary === "bybit" ? "Bybit" : "OKX") : null,
      chg1m, chg5m, chg15m, pxChg1m: px1, pxChg5m: px5, pxChg15m: px15,
      read,
      venues: oiVenues,
      err: primary ? null : ((by && by.err) || (ox && ox.err) || "n/a"),
    },
    ratio: {
      bybit: rb && rb.ok ? { longPct: rb.longPct, shortPct: rb.shortPct, period: rb.period, ok: true } : { ok: false, err: (rb && rb.err) || "n/a" },
      okx: ro && ro.ok ? { longPct: ro.longPct, shortPct: ro.shortPct, period: ro.period, ok: true, raw: ro.raw, contract: ro.contract || null } : { ok: false, err: (ro && ro.err) || "n/a" },
      funding: {
        bybit: fb && fb.funding != null ? { ok: true, rate: fb.funding, next: fb.nextFunding } : { ok: false, err: (by && by.err) || "n/a" },
        okx: fo && fo.funding != null ? { ok: true, rate: fo.funding, next: fo.nextFunding } : { ok: false, err: (ox && ox.err) || "n/a" },
      },
    },
    walls: w && w.ok ? {
      ok: true,
      mid: w.mid,
      band: BAND,
      bid: w.bid,
      ask: w.ask,
      src: wallSrc === "bybit" ? "Bybit" : "OKX",
      venues: [
        venueLine(wb && wb.ok, "Bybit book", null, wb && wb.err),
        venueLine(wo && wo.ok, "OKX book", null, wo && wo.err),
      ],
    } : {
      ok: false,
      mid: null,
      band: BAND,
      bid: null,
      ask: null,
      src: null,
      err: (wb && wb.err) || (wo && wo.err) || "n/a",
      venues: [
        venueLine(wb && wb.ok, "Bybit book", null, wb && wb.err),
        venueLine(wo && wo.ok, "OKX book", null, wo && wo.err),
      ],
    },
  };
}
