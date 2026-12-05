// Server-side 16-venue aggr.trade tape for the phone lite view.
// Zero extra installs: uses global WebSocket on Node 21+, or a small TLS client on Node 18.
// Paper display only — this module never places orders.

import tls from "node:tls";
import net from "node:net";
import { randomBytes } from "node:crypto";
import {
  AGGR_MARKETS, marketSocketStatus, marketOf, tradeNotionalUsd,
  applyAggTradeTo1s, markLiqOn1s, carryForward1s, cvdSlopeFromBars,
  aggFlowSnapshot, sumBigPrints, sumLiqs, tfMaRead, venueLead, tapeTier,
  BIG_PRINT_TIERS, LIQ_TIERS, CHART_ONLY,
} from "./pro-chart-reader.mjs";

const bars1s = [];
const flowHist = [];
const liqHist = [];
const flowLive = {};
const feedLag = {};
const venuePx = {};
const aggrConn = {};
const bigTape = [];
const liqTape = [];
let lastTradeT = 0;
let lastDesktop = null;
let started = false;

function markConn(id, ok, why) {
  const e = aggrConn[id] || (aggrConn[id] = { ok: false, t: 0, why: "" });
  e.ok = !!ok; e.t = Date.now(); e.why = why != null ? String(why) : (ok ? "live" : e.why);
}

function noteLag(ex, exchTs) {
  let ts = exchTs;
  if (typeof ts === "string") { const n = Date.parse(ts); ts = n > 0 ? n : 0; }
  ts = +ts || 0;
  if (ts > 0 && ts < 1e11) ts *= 1000;
  if (!(ts > 0)) return;
  const lag = Date.now() - ts;
  const e = feedLag[ex] || (feedLag[ex] = { last: lag, t: Date.now(), n: 0, sum: 0 });
  e.last = lag; e.t = Date.now(); e.n++; e.sum += lag;
}

function sendFrame(sock, opcode, payload) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
  const mask = randomBytes(4);
  const len = data.length;
  let hdr;
  if (len < 126) {
    hdr = Buffer.alloc(6);
    hdr[0] = 0x80 | opcode;
    hdr[1] = 0x80 | len;
    mask.copy(hdr, 2);
  } else if (len < 65536) {
    hdr = Buffer.alloc(8);
    hdr[0] = 0x80 | opcode;
    hdr[1] = 0x80 | 126;
    hdr.writeUInt16BE(len, 2);
    mask.copy(hdr, 4);
  } else {
    hdr = Buffer.alloc(14);
    hdr[0] = 0x80 | opcode;
    hdr[1] = 0x80 | 127;
    hdr.writeUInt32BE(0, 2);
    hdr.writeUInt32BE(len, 6);
    mask.copy(hdr, 10);
  }
  const masked = Buffer.from(data);
  const off = hdr.length - 4;
  for (let i = 0; i < masked.length; i++) masked[i] ^= mask[i & 3];
  sock.write(Buffer.concat([hdr, masked]));
}

function readFrame(buf) {
  if (buf.length < 2) return null;
  const b0 = buf[0], b1 = buf[1];
  const opcode = b0 & 0x0f;
  const masked = !!(b1 & 0x80);
  let len = b1 & 0x7f, off = 2;
  if (len === 126) {
    if (buf.length < 4) return null;
    len = buf.readUInt16BE(2); off = 4;
  } else if (len === 127) {
    if (buf.length < 10) return null;
    const hi = buf.readUInt32BE(2), lo = buf.readUInt32BE(6);
    if (hi !== 0 || lo > 0x7fffffff) return { opcode: 8, payload: Buffer.alloc(0), rest: Buffer.alloc(0), err: "frame too large" };
    len = lo; off = 10;
  }
  if (masked) off += 4;
  if (buf.length < off + len) return null;
  let payload = buf.slice(off, off + len);
  if (masked) {
    const mask = buf.slice(off - 4, off);
    payload = Buffer.from(payload);
    for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
  }
  return { opcode, fin: !!(b0 & 0x80), payload, rest: buf.slice(off + len) };
}

function openWsLite(url, handlers) {
  const u = new URL(url);
  const isTls = u.protocol === "wss:";
  const port = +(u.port || (isTls ? 443 : 80));
  const key = randomBytes(16).toString("base64");
  const reqPath = (u.pathname || "/") + (u.search || "");
  let sock, buf = Buffer.alloc(0), opened = false, closed = false, frag = null;
  const api = {
    send(obj) {
      if (closed || !sock || !opened) return;
      try { sendFrame(sock, 1, typeof obj === "string" ? obj : JSON.stringify(obj)); } catch (e) {}
    },
    close() {
      if (closed) return;
      closed = true;
      try { if (opened) sendFrame(sock, 8, ""); } catch (e) {}
      try { sock.destroy(); } catch (e) {}
    },
  };
  const onConnect = () => {
    sock.write(
      `GET ${reqPath} HTTP/1.1\r\nHost: ${u.host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${key}\r\n\r\n`
    );
  };
  const opts = { host: u.hostname, port, servername: u.hostname, rejectUnauthorized: true };
  sock = isTls ? tls.connect(opts, onConnect) : net.connect({ host: u.hostname, port }, onConnect);
  sock.setTimeout(90000);
  sock.on("timeout", () => { try { sock.destroy(); } catch (e) {} });
  sock.on("data", (chunk) => {
    try { sock.setTimeout(90000); } catch (e) {}
    if (closed) return;
    buf = Buffer.concat([buf, chunk]);
    if (!opened) {
      const idx = buf.indexOf("\r\n\r\n");
      if (idx < 0) return;
      const head = buf.slice(0, idx).toString("utf8");
      buf = buf.slice(idx + 4);
      if (!/^HTTP\/1\.\d 101/i.test(head)) {
        if (handlers.onerror) handlers.onerror(new Error("handshake " + (head.split("\r\n")[0] || "")));
        sock.destroy();
        return;
      }
      opened = true;
      if (handlers.onopen) handlers.onopen(api);
    }
    while (!closed) {
      const frame = readFrame(buf);
      if (!frame) break;
      buf = frame.rest;
      if (frame.err) { api.close(); break; }
      if (frame.opcode === 8) { api.close(); break; }
      if (frame.opcode === 9) { try { sendFrame(sock, 10, frame.payload); } catch (e) {} continue; }
      if (frame.opcode === 10) continue;
      if (frame.opcode === 0 || frame.opcode === 1 || frame.opcode === 2) {
        frag = frag ? Buffer.concat([frag, frame.payload]) : frame.payload;
        if (frame.fin) {
          const text = frag.toString("utf8");
          frag = null;
          if (handlers.onmessage) handlers.onmessage(text, api);
        }
      }
    }
  });
  sock.on("error", (e) => { if (handlers.onerror) handlers.onerror(e); });
  sock.on("close", () => {
    const was = closed;
    closed = true;
    if (!was && handlers.onclose) handlers.onclose();
  });
  return api;
}

function openWs(url, handlers) {
  if (typeof WebSocket === "function") {
    let ws;
    try { ws = new WebSocket(url); } catch (e) { if (handlers.onerror) handlers.onerror(e); return { send() {}, close() {} }; }
    const api = {
      send(obj) { try { if (ws.readyState === 1) ws.send(typeof obj === "string" ? obj : JSON.stringify(obj)); } catch (e) {} },
      close() { try { ws.close(); } catch (e) {} },
    };
    ws.addEventListener("open", () => handlers.onopen && handlers.onopen(api));
    ws.addEventListener("message", (e) => {
      const d = e.data;
      const text = typeof d === "string" ? d : (d && d.toString ? d.toString() : "");
      if (handlers.onmessage) handlers.onmessage(text, api);
    });
    ws.addEventListener("close", () => handlers.onclose && handlers.onclose());
    ws.addEventListener("error", (e) => handlers.onerror && handlers.onerror(e));
    return api;
  }
  return openWsLite(url, handlers);
}

function connectFeed(name, url, sub, onmsg, opts) {
  opts = opts || {};
  const urls = Array.isArray(url) ? url.slice() : [url];
  let urlIx = 0;
  let pingTimer = null;
  const boot = () => {
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    const u = urls[Math.min(urlIx, urls.length - 1)];
    const api = openWs(u, {
      onopen(ws) {
        markConn(name, true, urlIx > 0 ? (opts.fallbackWhy || "fallback live") : "live");
        if (Array.isArray(sub)) sub.forEach((s) => { try { ws.send(s); } catch (e) {} });
        else if (sub) { try { ws.send(sub); } catch (e) {} }
        if (opts.onopen) { try { opts.onopen(ws); } catch (e) {} }
        if (opts.ping) {
          pingTimer = setInterval(() => {
            try {
              if (typeof opts.ping === "function") opts.ping(ws);
              else ws.send(opts.ping);
            } catch (e) {}
          }, opts.pingMs || 15000);
        }
      },
      onmessage(text, ws) {
        let m;
        try { m = JSON.parse(text); } catch (e) { return; }
        if (opts.onraw && opts.onraw(m, ws)) return;
        try { onmsg(m, ws); } catch (e) {}
      },
      onclose() {
        if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
        const traded = !!flowLive[name];
        markConn(name, false, (!traded && opts.failWhy) ? opts.failWhy : "closed");
        if (urlIx < urls.length - 1 && !traded) { urlIx++; setTimeout(boot, 800); return; }
        setTimeout(boot, 10000);
      },
      onerror() { markConn(name, false, opts.failWhy || "error"); },
    });
    return api;
  };
  boot();
}

function ingest(id, sz, buy, px, exchTs, usdOpt) {
  if (!(sz > 0) && !(usdOpt > 0)) return;
  const rec = { t: Date.now(), sz: +sz || 0, buy: !!buy, ex: id, px: +px || 0, p: +px || 0, usd: +usdOpt || 0 };
  if (!(rec.usd > 0)) rec.usd = tradeNotionalUsd(rec) || 0;
  if (!(rec.usd > 0) && rec.px > 0 && rec.sz > 0) rec.usd = rec.sz * rec.px;
  if (!(rec.usd > 0) && !(rec.sz > 0)) return;
  const m = marketOf(id);
  flowLive[id] = rec.t;
  if (m) flowLive[m.id] = rec.t;
  lastTradeT = rec.t;
  flowHist.push(rec);
  const cut = rec.t - 20 * 60000;
  while (flowHist.length && flowHist[0].t < cut) flowHist.shift();
  if (rec.px > 0) {
    const e = venuePx[id] || (venuePx[id] = { p: rec.px, t: rec.t, thenP: rec.px, thenT: rec.t });
    if (rec.t - e.thenT >= 1500) { e.thenP = e.p; e.thenT = e.t; }
    e.p = rec.px; e.t = rec.t;
  }
  if (m) applyAggTradeTo1s(bars1s, rec, 1800);
  if (rec.usd >= 100000) {
    rec.tier = tapeTier(rec.usd, BIG_PRINT_TIERS);
    bigTape.unshift(rec);
    if (bigTape.length > 40) bigTape.length = 40;
  }
  if (exchTs) noteLag(id, exchTs);
}

function recordLiq(ex, sz, buy, px, exchTs, usdOpt) {
  if (!(sz > 0) && !(usdOpt > 0)) return;
  const rec = { t: Date.now(), sz: +sz || 0, buy: !!buy, ex, px: +px || 0, p: +px || 0, usd: +usdOpt || 0 };
  if (!(rec.usd > 0)) rec.usd = tradeNotionalUsd(rec) || 0;
  if (!(rec.usd > 0) && rec.px > 0 && rec.sz > 0) rec.usd = rec.sz * rec.px;
  if (!(rec.usd > 0) && !(rec.sz > 0)) return;
  liqHist.push(rec);
  const cut = rec.t - 20 * 60000;
  while (liqHist.length && liqHist[0].t < cut) liqHist.shift();
  markLiqOn1s(bars1s, rec, 1800);
  if (rec.usd >= 50000) {
    rec.tier = tapeTier(rec.usd, LIQ_TIERS);
    liqTape.unshift(rec);
    if (liqTape.length > 40) liqTape.length = 40;
  }
  if (exchTs) noteLag(ex + " liq", exchTs);
}

function compactBar(b) {
  if (!b) return null;
  return [b.t, b.o, b.h, b.l, b.c, b.v || 0, b.vBuy || 0, b.vSell || 0, b.liqUsd || 0, b.liqBuy || 0, b.liqSell || 0, b.carry ? 1 : 0, b.last != null ? b.last : b.c];
}
function expandBar(a) {
  if (!a || !a.length) return null;
  return { t: a[0], o: a[1], h: a[2], l: a[3], c: a[4], v: a[5], vBuy: a[6], vSell: a[7], liqUsd: a[8], liqBuy: a[9], liqSell: a[10], carry: a[11] ? 1 : 0, last: a[12] != null ? a[12] : a[4] };
}
function tapeRow(r) {
  return { t: r.t, ex: r.ex, usd: r.usd, buy: !!r.buy, px: r.px || r.p, tier: r.tier || 0 };
}

function buildServerSnapshot() {
  const now = Date.now();
  carryForward1s(bars1s, now / 1000, 1800);
  const win = Math.floor(now / 900000) * 900000;
  const liveAt = { ...flowLive };
  const agg = aggFlowSnapshot({ trades: flowHist, liveAt, now, winStart: win });
  const names = (agg.src && agg.src.names) || [];
  const look = ((CHART_ONLY && CHART_ONLY.bigLookSec) || 30) * 1000;
  const big = sumBigPrints(flowHist, now - look, now, names, (CHART_ONLY && CHART_ONLY.bigMinUsd) || 100000);
  const liq = sumLiqs(liqHist, now - look, now, (CHART_ONLY && CHART_ONLY.liqMinUsd) || 50000);
  const r1s = tfMaRead(bars1s, 3);
  const last = bars1s.length ? bars1s[bars1s.length - 1] : null;
  const slope5 = cvdSlopeFromBars(bars1s, 5);
  const slope30 = cvdSlopeFromBars(bars1s, 30);
  const lead = venueLead(feedLag, now, 5000);
  let leadMove = null;
  if (lead && venuePx[lead.ex]) {
    const e = venuePx[lead.ex];
    if (e.thenP != null) leadMove = e.p - e.thenP;
  }
  const markets = AGGR_MARKETS || [];
  let n = 0;
  const live = [];
  for (const m of markets) {
    const st = marketSocketStatus(m.id, aggrConn, liveAt, now);
    if (st.up) n++;
    let label = m.label;
    if (m.id === "BINANCE:btcusdt" && /Binance\.US/.test(st.why || st.note || "")) label = "Binance.US spot";
    live.push({ id: m.id, label, ok: st.up, state: st.state, note: st.note });
  }
  return {
    ok: true,
    t: now,
    source: "server",
    lastTrade: lastTradeT || 0,
    venues: { n, total: markets.length || 16, live },
    bar: last ? { t: last.t, o: last.o, h: last.h, l: last.l, c: last.c, last: last.last, v: last.v, vBuy: last.vBuy, vSell: last.vSell, carry: last.carry, liqUsd: last.liqUsd } : null,
    bars: bars1s.slice(-90).map(compactBar),
    mas: { ma5: r1s.ma5, ma10: r1s.ma10, ma20: r1s.ma20, stack: r1s.stack, slope: r1s.slope, vsAll: r1s.vsAll, ready: !!r1s.ready },
    cvd: {
      combined: agg.combined || agg.m1 || null,
      spot: agg.spot || null,
      perp: agg.perp || null,
      win: agg.win || null,
      slope5,
      slope30,
    },
    big,
    liq,
    tape: bigTape.slice(0, 30).map(tapeRow),
    liqs: liqTape.slice(0, 30).map(tapeRow),
    lag: { fastest: lead, leadMove, map: feedLag },
    chartOnly: lastDesktop && lastDesktop.chartOnly || null,
  };
}

const LIQ_FEED_VENUES = [
  ["Binance liq", "Binance USDT-M"],
  ["Binance coin-m liq", "Binance COIN-M"],
  ["Bybit liq", "Bybit linear"],
  ["Bybit inverse liq", "Bybit inverse"],
  ["OKX liq", "OKX"],
  ["BitMEX liq", "BitMEX"],
  ["Deribit perp", "Deribit"],
];
const LIQ_EX_LABEL = {
  "BINANCE_FUTURES:btcusdt": "Binance USDT-M",
  "BINANCE_FUTURES:btcusd_perp": "Binance COIN-M",
  "BYBIT:BTCUSDT": "Bybit linear",
  "BYBIT:BTCUSD": "Bybit inverse",
  "OKEX:BTC-USDT-SWAP": "OKX USDT",
  "OKEX:BTC-USD-SWAP": "OKX USD",
  "BITMEX:XBTUSD": "BitMEX XBTUSD",
  "BITMEX:XBTUSDT": "BitMEX XBTUSDT",
  "DERIBIT:BTC-PERPETUAL": "Deribit",
};

export function getLiqPositionSnapshot(now = Date.now()) {
  const sum = (from) => {
    let longUsd = 0, shortUsd = 0, n = 0;
    for (const r of liqHist) {
      if (r.t < from || r.t > now) continue;
      n++;
      if (r.buy) shortUsd += r.usd || 0; // buy-side liq = shorts liquidated
      else longUsd += r.usd || 0; // sell-side liq = longs liquidated
    }
    return { longUsd, shortUsd, n };
  };
  const m1 = sum(now - 60 * 1000);
  const m5 = sum(now - 5 * 60 * 1000);
  const burst = sum(now - 30 * 1000);
  const burstUsd = (burst.longUsd || 0) + (burst.shortUsd || 0);
  const tape = liqHist.slice(-15).reverse().map((r) => ({
    t: r.t,
    ex: r.ex,
    label: LIQ_EX_LABEL[r.ex] || r.ex,
    usd: r.usd,
    buy: !!r.buy,
    side: r.buy ? "shorts" : "longs",
    px: r.px || r.p,
  }));
  const venues = LIQ_FEED_VENUES.map(([id, label]) => {
    const c = aggrConn[id];
    const ok = !!(c && c.ok);
    let state = "n/a";
    if (c && c.ok) state = "live";
    else if (c && !c.ok) state = "down";
    return { id, label, ok, state, note: (c && c.why) || null };
  });
  const live = venues.filter((v) => v.ok).map((v) => v.label);
  return {
    m1, m5,
    burst30: { usd: burstUsd, n: burst.n, flag: burstUsd >= 250000, longUsd: burst.longUsd, shortUsd: burst.shortUsd },
    tape,
    venues,
    src: live.length ? live.join(", ") : null,
    err: live.length ? null : "waiting for liquidation sockets",
  };
}

export function getBars1s() {
  carryForward1s(bars1s, Date.now() / 1000, 1800);
  return bars1s;
}
export function getProxyPx(now = Date.now()) {
  const fresh = (id, maxAge = 8000) => {
    const e = venuePx[id];
    return e && e.p > 0 && now - e.t <= maxAge ? e.p : null;
  };
  const vals = [fresh("COINBASE:BTC-USD"), fresh("BITSTAMP:btcusd")].filter((x) => x > 0);
  if (vals.length) return vals.reduce((a, b) => a + b, 0) / vals.length;
  const last = bars1s.length ? bars1s[bars1s.length - 1] : null;
  return last && last.c > 0 ? last.c : null;
}
export function getAggrLiteSnapshot() {

  const server = buildServerSnapshot();
  const desk = lastDesktop;
  const now = Date.now();
  const sAge = server.lastTrade ? now - server.lastTrade : 1e12;
  const dAge = desk && desk.t ? now - desk.t : 1e12;
  if (sAge <= 3000) return server;
  if (dAge <= 3000) return { ...desk, source: "desktop", ok: true };
  if (sAge <= dAge) return server;
  return desk ? { ...desk, source: "desktop", ok: true } : server;
}

export function applyDesktopAggrSnapshot(snap) {
  if (!snap || typeof snap !== "object") return false;
  lastDesktop = { ...snap, t: snap.t || Date.now(), source: "desktop" };
  return true;
}

export function startAggrFeeds() {
  if (started) return;
  started = true;
  const bitfinexChan = {};
  const bitfinexSym = { "tBTCUSD": "BITFINEX:BTCUSD", "tBTCUST": "BITFINEX:BTCUST", "tBTCF0:USTF0": "BITFINEX:BTCF0:USTF0" };

  connectFeed("BINANCE:btcusdt", [
    "wss://stream.binance.com:9443/ws/btcusdt@aggTrade",
    "wss://stream.binance.us:9443/ws/btcusdt@aggTrade",
  ], null, (m) => {
    if (m.e === "aggTrade") ingest("BINANCE:btcusdt", +m.q, !m.m, +m.p, m.T || m.E);
  }, { fallbackWhy: "Binance.US (binance.com blocked)", failWhy: "binance.com often geo-blocked in the US" });
  connectFeed("BINANCE_FUTURES:btcusdt", "wss://fstream.binance.com/ws/btcusdt@aggTrade", null, (m) => {
    if (m.e === "aggTrade") ingest("BINANCE_FUTURES:btcusdt", +m.q, !m.m, +m.p, m.T || m.E);
  }, { failWhy: "binance.com USDT-M often geo-blocked in the US (no Binance.US futures)" });
  connectFeed("BINANCE_FUTURES:btcusd_perp", "wss://dstream.binance.com/ws/btcusd_perp@aggTrade", null, (m) => {
    if (m.e === "aggTrade") ingest("BINANCE_FUTURES:btcusd_perp", +m.q, !m.m, +m.p, m.T || m.E);
  }, { failWhy: "binance.com COIN-M often geo-blocked in the US (no Binance.US futures)" });
  connectFeed("BYBIT:BTCUSDT", "wss://stream.bybit.com/v5/public/linear", { op: "subscribe", args: ["publicTrade.BTCUSDT"] }, (m) => {
    if (m.data && String(m.topic).startsWith("publicTrade")) m.data.forEach((d) => ingest("BYBIT:BTCUSDT", +d.v, d.S === "Buy", +d.p, d.T));
  });
  connectFeed("BYBIT:BTCUSD", "wss://stream.bybit.com/v5/public/inverse", { op: "subscribe", args: ["publicTrade.BTCUSD"] }, (m) => {
    if (m.data && String(m.topic).startsWith("publicTrade")) m.data.forEach((d) => ingest("BYBIT:BTCUSD", +d.v, d.S === "Buy", +d.p, d.T));
  });
  connectFeed("OKEX swaps", "wss://ws.okx.com:8443/ws/v5/public", { op: "subscribe", args: [{ channel: "trades", instId: "BTC-USDT-SWAP" }, { channel: "trades", instId: "BTC-USD-SWAP" }] }, (m) => {
    if (!(m.data && m.arg && m.arg.channel === "trades")) return;
    const inst = String(m.arg.instId || "");
    const id = inst === "BTC-USD-SWAP" ? "OKEX:BTC-USD-SWAP" : inst === "BTC-USDT-SWAP" ? "OKEX:BTC-USDT-SWAP" : null;
    if (!id) return;
    m.data.forEach((d) => ingest(id, +d.sz, d.side === "buy", +d.px, d.ts));
  }, { ping: { op: "ping" }, pingMs: 15000 });
  connectFeed("BitMEX", "wss://ws.bitmex.com/realtime", { op: "subscribe", args: ["trade:XBTUSD", "trade:XBTUSDT"] }, (m) => {
    if (!(m && m.table === "trade" && Array.isArray(m.data))) return;
    m.data.forEach((d) => {
      const id = d.symbol === "XBTUSDT" ? "BITMEX:XBTUSDT" : d.symbol === "XBTUSD" ? "BITMEX:XBTUSD" : null; if (!id) return;
      ingest(id, +d.size, String(d.side) === "Buy", +d.price, d.timestamp, +(d.foreignNotional || 0));
    });
  }, { ping: { op: "ping" }, pingMs: 15000 });
  connectFeed("Deribit perp", "wss://www.deribit.com/ws/api/v2", { jsonrpc: "2.0", id: 2, method: "public/subscribe", params: { channels: ["trades.BTC-PERPETUAL.raw"] } }, (m) => {
    const rows = m && m.params && m.params.data; if (!Array.isArray(rows)) return;
    rows.forEach((d) => {
      const usd = +d.amount || 0; const buy = d.direction === "buy";
      ingest("DERIBIT:BTC-PERPETUAL", usd, buy, +d.price, d.timestamp || d.date, usd);
      if (d.liquidation) recordLiq("DERIBIT:BTC-PERPETUAL", usd, buy, +d.price, d.timestamp || d.date, usd);
    });
  }, {
    onopen(ws) { try { ws.send({ jsonrpc: "2.0", id: 1, method: "public/set_heartbeat", params: { interval: 30 } }); } catch (e) {} },
    onraw(m, ws) {
      if (m && m.method === "heartbeat" && m.params && m.params.type === "test_request") {
        try { ws.send({ jsonrpc: "2.0", id: m.id || 0, method: "public/test", params: {} }); } catch (e) {}
        return true;
      }
      return false;
    },
  });
  connectFeed("COINBASE", "wss://ws-feed.exchange.coinbase.com", { type: "subscribe", product_ids: ["BTC-USD", "BTC-USDT"], channels: ["matches"] }, (m) => {
    if (m.type !== "match") return;
    const id = m.product_id === "BTC-USDT" ? "COINBASE:BTC-USDT" : m.product_id === "BTC-USD" ? "COINBASE:BTC-USD" : null;
    if (id) ingest(id, +m.size, m.side === "sell", +m.price, m.time);
  });
  connectFeed("BITSTAMP:btcusd", "wss://ws.bitstamp.net", { event: "bts:subscribe", data: { channel: "live_trades_btcusd" } }, (m) => {
    if (m.event !== "trade") return;
    const d = typeof m.data === "string" ? JSON.parse(m.data) : m.data;
    ingest("BITSTAMP:btcusd", +d.amount, +d.type === 0, +d.price, d.timestamp || d.microtimestamp);
  });

  connectFeed("Binance liq", "wss://fstream.binance.com/ws/btcusdt@forceOrder", null, (m) => {
    if (m && m.e === "forceOrder" && m.o) { const o = m.o; const px = +(o.p || o.ap || 0); recordLiq("BINANCE_FUTURES:btcusdt", +o.q, String(o.S) === "BUY", px, o.T || m.E, (+o.q || 0) * px); }
  });
  connectFeed("Binance coin-m liq", "wss://dstream.binance.com/ws/btcusd_perp@forceOrder", null, (m) => {
    if (m && m.e === "forceOrder" && m.o) { const o = m.o; recordLiq("BINANCE_FUTURES:btcusd_perp", +o.q, String(o.S) === "BUY", +(o.p || o.ap || 0), o.T || m.E, (+o.q || 0) * 100); }
  });
  connectFeed("Bybit liq", "wss://stream.bybit.com/v5/public/linear", { op: "subscribe", args: ["allLiquidation.BTCUSDT"] }, (m) => {
    if (m && m.data && String(m.topic || "").startsWith("allLiquidation")) {
      const rows = Array.isArray(m.data) ? m.data : [m.data];
      rows.forEach((d) => { const px = +d.p || 0; recordLiq("BYBIT:BTCUSDT", +d.v, String(d.S) === "Buy", px, d.T, (+d.v || 0) * px); });
    }
  });
  connectFeed("Bybit inverse liq", "wss://stream.bybit.com/v5/public/inverse", { op: "subscribe", args: ["allLiquidation.BTCUSD"] }, (m) => {
    if (m && m.data && String(m.topic || "").startsWith("allLiquidation")) {
      const rows = Array.isArray(m.data) ? m.data : [m.data];
      rows.forEach((d) => recordLiq("BYBIT:BTCUSD", +d.v, String(d.S) === "Buy", +d.p, d.T, +d.v));
    }
  });
  connectFeed("OKX liq", "wss://ws.okx.com:8443/ws/v5/public", { op: "subscribe", args: [{ channel: "liquidation-orders", instType: "SWAP" }] }, (m) => {
    if (!(m && m.arg && m.arg.channel === "liquidation-orders" && m.data)) return;
    m.data.forEach((d) => {
      const inst = String(d.instId || "");
      const id = inst.indexOf("BTC-USD-SWAP") >= 0 ? "OKEX:BTC-USD-SWAP" : inst.indexOf("BTC-USDT-SWAP") >= 0 ? "OKEX:BTC-USDT-SWAP" : null;
      if (!id) return;
      const details = Array.isArray(d.details) && d.details.length ? d.details : [d];
      details.forEach((x) => {
        const raw = +(x.sz || x.bkSz || d.sz || 0);
        const px = +(x.bkPx || x.px || d.bkPx || 0);
        const side = String(x.side || d.side || "");
        const usd = id === "OKEX:BTC-USD-SWAP" ? raw * 100 : raw * 0.01 * px;
        recordLiq(id, raw, side.toLowerCase() === "buy", px, x.ts || d.ts, usd);
      });
    });
  });
  connectFeed("BitMEX liq", "wss://ws.bitmex.com/realtime", { op: "subscribe", args: ["liquidation:XBTUSD", "liquidation:XBTUSDT"] }, (m) => {
    if (!(m && m.table === "liquidation" && Array.isArray(m.data))) return;
    if (m.action !== "insert" && m.action !== "partial") return;
    m.data.forEach((d) => {
      const id = d.symbol === "XBTUSDT" ? "BITMEX:XBTUSDT" : d.symbol === "XBTUSD" ? "BITMEX:XBTUSD" : null; if (!id) return;
      const qty = +(d.leavesQty || d.size || 0); const px = +d.price || 0;
      const usd = id === "BITMEX:XBTUSD" ? qty : qty * 0.000001 * px;
      recordLiq(id, qty, String(d.side) === "Buy", px, d.timestamp, usd);
    });
  });

  startBitfinex(bitfinexChan, bitfinexSym);
}

function startBitfinex(bitfinexChan, bitfinexSym) {
  let pingTimer = null;
  const boot = () => {
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    openWs("wss://api-pub.bitfinex.com/ws/2", {
      onopen(ws) {
        markConn("Bitfinex", true, "live");
        ["tBTCUSD", "tBTCUST", "tBTCF0:USTF0"].forEach((s) => ws.send({ event: "subscribe", channel: "trades", symbol: s }));
        pingTimer = setInterval(() => { try { ws.send({ event: "ping" }); } catch (e) {} }, 15000);
      },
      onmessage(text) {
        let m; try { m = JSON.parse(text); } catch (e) { return; }
        if (m && m.event === "subscribed" && m.channel === "trades") { bitfinexChan[m.chanId] = m.symbol; return; }
        if (Array.isArray(m) && (m[1] === "te" || m[1] === "tu") && Array.isArray(m[2])) {
          const id = bitfinexSym[bitfinexChan[m[0]]]; if (!id) return;
          const a = +m[2][2]; ingest(id, Math.abs(a), a > 0, +m[2][3], m[2][1]);
        }
      },
      onclose() { if (pingTimer) { clearInterval(pingTimer); pingTimer = null; } markConn("Bitfinex", false, "closed"); setTimeout(boot, 10000); },
      onerror() { markConn("Bitfinex", false, "error"); },
    });
  };
  boot();
}
