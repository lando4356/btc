// Nonstop flip learner (owner, Dec 20 2026, 9:11-9:12 PM CT: "make it learn what it does now with live volume momentum
// and futures and stuff" / "Let it run nonstop and learn every second of the input and output and directions with all of it").
// Runs on GitHub next to the model runner (.github/workflows/model-runner.yml), ~5h40m a run, back to back. Every second:
// reads the live market (4 spot exchanges' trades = the page's price, OKX BTC futures, $ volume from all of them, Kalshi's
// strike and clock), asks the page's flip question, scores the questions whose 2 minutes are up and learns from each.
// Every 60 s it posts its brain (weights, count, last 3,000 scored seconds, how it's doing) to /model/post?name=flip,
// signed with GitHub's own token; the radar page loads that brain so every phone shows the same learner.
// It starts from the last posted brain, so the learning carries over from run to run. Display only: it never trades.
import { newBrain, step, stats, NF } from "./core.mjs";

const SITE = process.env.SITE || "https://btc.landomando-2020.workers.dev";
const KALSHI = "https://api.elections.kalshi.com/trade-api/v2";
const RUN_SECS = Number(process.env.RUN_SECS) || 0, T0 = Date.now();
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), "[flip]", ...a);

// ---- live state (same shape as the page's) ----
const S = { hist: [], trades: [], szs: [], VB: [], perp: [], perpOk: false, candleVol: null };
const ex = {}; let lastPush = 0;
function addVol(name, usd, buy) {
  if (!(usd > 0) || !isFinite(usd)) return;
  const sec = Math.floor(Date.now() / 1000); let b = S.VB[S.VB.length - 1];
  if (!b || b.s !== sec) { b = { s: sec, d: {} }; S.VB.push(b); if (S.VB.length > 320) S.VB.splice(0, S.VB.length - 300); }
  const x = b.d[name] || (b.d[name] = [0, 0]); x[buy ? 0 : 1] += usd;
}
function composite() { const now = Date.now(), v = Object.values(ex).filter((e) => now - e.t < 30000).map((e) => e.p); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }
function addTrade(name, price, sz, buy, isTrade) {
  if (!(price > 0)) return;
  const now = Date.now(); ex[name] = { p: price, t: now };
  if (isTrade) { S.szs.push(sz); if (S.szs.length > 400) S.szs.shift(); S.trades.push({ t: now, sz, buy, ex: name }); addVol(name, sz * price, buy); }
  const c = composite(); if (c != null && now - lastPush > 200) { S.hist.push({ t: now, p: c }); lastPush = now; }
}
setInterval(() => { const now = Date.now(); // keep memory flat: 20 min of prices, 2 min of trades, 2 min of futures
  while (S.hist.length && S.hist[0].t < now - 1200000) S.hist.shift();
  while (S.trades.length && S.trades[0].t < now - 120000) S.trades.shift();
  while (S.perp.length && S.perp[0].t < now - 120000) S.perp.shift();
}, 5000);

const status = {};
function feed(name, url, subs, onmsg, pingMs) {
  let ws, pi = null;
  try { ws = new WebSocket(url); } catch (e) { status[name] = "can't open"; setTimeout(() => feed(name, url, subs, onmsg, pingMs), 5000); return; }
  ws.onopen = () => { status[name] = "open"; for (const m of subs || []) ws.send(typeof m === "string" ? m : JSON.stringify(m)); if (pingMs) pi = setInterval(() => { try { ws.send("ping"); } catch {} }, pingMs); };
  ws.onmessage = (e) => { if (e.data === "pong") return; let m; try { m = JSON.parse(e.data); } catch { return; } try { onmsg(m); } catch {} };
  ws.onclose = () => { status[name] = "closed"; clearInterval(pi); setTimeout(() => feed(name, url, subs, onmsg, pingMs), 3000); };
  ws.onerror = () => { try { ws.close(); } catch {} };
}
// the page's 4 price feeds, as on the page
feed("Coinbase", "wss://ws-feed.exchange.coinbase.com", [{ type: "subscribe", product_ids: ["BTC-USD"], channels: ["matches"] }], (m) => {
  if (m.type === "match") addTrade("Coinbase", +m.price, +m.size, m.side === "sell", true); // maker sold => taker bought
  else if (m.type === "last_match") addTrade("Coinbase", +m.price, 0, false, false);
});
feed("Kraken", "wss://ws.kraken.com/v2", [{ method: "subscribe", params: { channel: "trade", symbol: ["BTC/USD"] } }], (m) => {
  if (m.channel !== "trade" || !m.data) return; m.data.forEach((d) => addTrade("Kraken", +d.price, +d.qty, d.side === "buy", m.type === "update"));
});
feed("Bitstamp", "wss://ws.bitstamp.net", [{ event: "bts:subscribe", data: { channel: "live_trades_btcusd" } }], (m) => {
  if (m.event !== "trade") return; const d = typeof m.data === "string" ? JSON.parse(m.data) : m.data; addTrade("Bitstamp", +d.price, +d.amount, +d.type === 0, true);
});
feed("Gemini", "wss://api.gemini.com/v1/marketdata/btcusd?trades=true&bids=false&offers=false&heartbeat=false", null, (m) => {
  if (m.type !== "update" || !m.events) return; m.events.forEach((e) => { if (e.type === "trade") addTrade("Gemini", +e.price, +e.amount, e.makerSide === "ask", true); });
});
// OKX BTC futures (the page's futures feed): price for the futures lead, and its $ volume (1 contract = 0.01 BTC)
feed("OKX futures", "wss://ws.okx.com:8443/ws/v5/public", [{ op: "subscribe", args: [{ channel: "trades", instId: "BTC-USDT-SWAP" }] }], (m) => {
  if (!(m.data && m.arg && m.arg.channel === "trades")) return; S.perpOk = true; lastOkx = Date.now();
  for (const d of m.data) { S.perp.push({ t: Date.now(), p: +d.px }); addVol("OKX futures", +d.sz * 0.01 * +d.px, d.side === "buy"); }
}, 20000);
// backup futures feed if OKX won't connect from GitHub's servers: Kraken's BTC perpetual (PF_XBTUSD, quantity in BTC)
let lastOkx = 0;
feed("Kraken futures", "wss://futures.kraken.com/ws/v1", [{ event: "subscribe", feed: "trade", product_ids: ["PF_XBTUSD"] }], (m) => {
  if (m.feed !== "trade" || !(m.price > 0)) return;
  addVol("Kraken futures", +m.qty * +m.price, m.side === "buy");
  if (Date.now() - lastOkx > 10000) { S.perpOk = true; S.perp.push({ t: Date.now(), p: +m.price }); }
});

// ---- the page's volatility seed: Coinbase 1-minute candles, every minute ----
async function backfill() {
  try {
    const k = (await (await fetch("https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60", { headers: { "User-Agent": "flip-learner" } })).json()).slice(1, 61).reverse();
    const cl = k.map((c) => c[4]), rs = []; for (let i = 1; i < cl.length; i++) rs.push(Math.log(cl[i] / cl[i - 1]));
    const mu = rs.reduce((a, b) => a + b, 0) / rs.length; S.candleVol = Math.sqrt(rs.reduce((a, b) => a + (b - mu) ** 2, 0) / rs.length) / Math.sqrt(60);
  } catch (e) { log("candles:", e.message); }
}
backfill(); setInterval(backfill, 60000);

// ---- Kalshi's strike and clock for the current KXBTC15M round, every 5 s ----
let K = null;
async function kalshi() {
  try {
    const j = await (await fetch(`${KALSHI}/markets?series_ticker=KXBTC15M&status=open&limit=20`, { headers: { Accept: "application/json" } })).json();
    const now = Date.now(), m = (j.markets || []).filter((x) => Date.parse(x.open_time) <= now && Date.parse(x.close_time) > now).sort((a, b) => Date.parse(a.close_time) - Date.parse(b.close_time))[0];
    if (m && Number(m.floor_strike) > 0) K = { ticker: m.ticker, strike: Number(m.floor_strike), close: Date.parse(m.close_time) };
  } catch (e) { log("kalshi:", e.message); }
}
kalshi(); setInterval(kalshi, 5000);

// ---- GitHub's sign-in token for the posts (no password) ----
let TOK = null;
async function token() {
  if (TOK && Date.now() - TOK.at < 240000) return TOK.v;
  const url = process.env.ACTIONS_ID_TOKEN_REQUEST_URL, rt = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN; if (!url || !rt) return null;
  const j = await (await fetch(url + "&audience=btc-model", { headers: { Authorization: "bearer " + rt } })).json();
  TOK = { v: j.value, at: Date.now() }; return j.value;
}

// ---- the brain: carry on from the last posted one ----
let B = newBrain(null), lastNow = null, lastPost = 0, learnedTotal = 0;
async function restore() {
  try {
    const j = await (await fetch(`${SITE}/model/latest?name=flip`, { headers: { Accept: "application/json" } })).json();
    const f = j && j.latest && j.latest.flip;
    if (f && Array.isArray(f.w) && f.w.length === NF) { B = newBrain({ w: f.w, n: f.n, res: f.res }); log(`brain restored: ${B.n} answers learned, ${B.res.length} scored seconds`); }
    else log("no brain posted yet: starting from the page's starting belief");
  } catch (e) { log("restore:", e.message); }
}
async function post() {
  const st = stats(B), q = lastNow, tok = await token().catch(() => null);
  const body = { at: Date.now(), ok: true, flip: {
    w: B.w.map((x) => +x.toFixed(5)), n: B.n, res: B.res, ...st, started: T0, learnedThisRun: learnedTotal,
    feeds: Object.values(status).filter((s) => s === "open").length, perp: S.perpOk,
    now: q ? { dir: q.dir, pl: +q.pl.toFixed(4), pb: +q.pb.toFixed(4), price: +q.price.toFixed(2), strike: q.strike, left: Math.round(q.left), f15: +q.L.f15.toFixed(3), f60: +q.L.f60.toFixed(3), surge: +q.L.surge.toFixed(3), lead: q.L.lead == null ? null : +q.L.lead.toFixed(2), pm: q.L.pm == null ? null : +q.L.pm.toFixed(2) } : null,
  } };
  if (!tok) { log("no GitHub token (not on GitHub?): not posting", JSON.stringify({ n: B.n, ...st }).slice(0, 200)); return; }
  try { const r = await fetch(`${SITE}/model/post?name=flip`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok }, body: JSON.stringify(body) }); if (!r.ok) log("post:", r.status, (await r.text()).slice(0, 160)); }
  catch (e) { log("post:", e.message); }
}

// ---- every second: score, learn, ask ----
async function main() {
  await restore();
  log("learning every second:", NF, "readings");
  setInterval(() => {
    const now = Date.now(), price = composite(), useS = K && K.close > now ? K.strike : null, left = K ? (K.close - now) / 1000 : null;
    const r = step(B, S, { price, useS, left, now }); learnedTotal += r.learned; if (r.now) lastNow = r.now;
    if (now - lastPost > 60000) { lastPost = now; const st = stats(B);
      log(`${B.n} learned (${learnedTotal} this run) · last ${st.n}: flips ${st.flips != null ? Math.round(st.flips * 100) : "-"}%, error ${st.bl?.toFixed(3)} vs formula ${st.bb?.toFixed(3)}${st.trusted ? " · TRUSTED" : ""} · feeds ${Object.entries(status).map(([k, v]) => k + ":" + v).join(" ")}`);
      post(); }
    if (RUN_SECS && now - T0 > RUN_SECS * 1000) { post().finally(() => process.exit(0)); }
  }, 1000);
}
main();
