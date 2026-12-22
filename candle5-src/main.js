// CANDLE 5 page logic: feeds (Coinbase, Kalshi through this site's /k), the scan rule (radar-v47/candle5-core.js), the calls, the 3D scene.
import { read, decide, checks, pattern, ema, fee, SCANS, FILL_SECONDS, EDGE } from "../radar-v47/candle5-core.js";
import { makeScene } from "./scene.js";
const $ = (i) => document.getElementById(i), now = () => Date.now() / 1000, SITE = location.protocol.startsWith("http") && !window.C5_SITE ? "" : window.C5_SITE || "https://btc.landomando-2020.workers.dev";
const usd = (x) => "$" + x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), c = (x) => Math.round(x * 100) + "¢", pc = (x) => Math.round(x * 100) + "%", mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const time = (t) => new Date(t * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
let scene = null; try { scene = makeScene($("sea")); } catch (e) { document.body.classList.add("flat"); $("no3d").hidden = false; }
window.__scene = scene;
let c5 = new Map(), c1 = new Map(), btc = null, btcAt = 0, mk = null, mkAt = 0, lastScan = null, flow = [], sweep = { t: 0, b: 0, s: 0 };
const KEY = "candle5-calls-v1"; let calls = []; try { calls = JSON.parse(localStorage.getItem(KEY)) || []; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(calls.slice(0, 500))); } catch {} }, rows = (m) => [...m.values()].sort((a, b) => a[0] - b[0]);

// ---- feeds ----
async function hist(g, map) {
  const iso = (t) => new Date(t * 1000).toISOString(), at = Math.floor(now()); // an exact range: without one Coinbase serves a copy up to 5 minutes old
  const r = await fetch(`https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=${g}&start=${iso(Math.floor(at / g) * g - 298 * g)}&end=${iso(at)}`, { cache: "no-store", signal: AbortSignal.timeout(8000) }); if (!r.ok) throw 0;
  const cur = Math.floor(now() / g) * g;
  for (const [t, l, h, o, cl] of await r.json()) if (t < cur || !map.has(t)) map.set(t, [t, o, h, l, cl]); else { const b = map.get(t); b[1] = o; b[2] = Math.max(b[2], h); b[3] = Math.min(b[3], l); }
  for (const t of map.keys()) if (t < cur - 300 * g) map.delete(t);
}
const history = () => Promise.allSettled([hist(300, c5), hist(60, c1)]);
function trade(p, at, size, buy) {
  btc = p; btcAt = now(); scene?.tick(btcAt, p);
  for (const [g, m] of [[300, c5], [60, c1]]) { const t = Math.floor(at / g) * g, b = m.get(t); if (!b) m.set(t, [t, p, p, p, p]); else { b[2] = Math.max(b[2], p); b[3] = Math.min(b[3], p); b[4] = p; } }
  if (!(size > 0)) return; const v = p * size; flow.push([btcAt, buy ? v : -v]);
  if (btcAt - sweep.t > 1) sweep = { t: btcAt, b: 0, s: 0 }; sweep[buy ? "b" : "s"] += v; for (const k of ["b", "s"]) if (sweep[k] >= 1e5) { scene?.whale(k === "b", sweep[k]); sweep[k] = 0; } // $100k+ one way in a second on Coinbase = a ring on the water
}
let ws, wsAt = 0;
function socket() {
  try { if (ws) { ws.onclose = null; ws.close(); } } catch {}
  wsAt = now(); ws = new WebSocket("wss://ws-feed.exchange.coinbase.com");
  ws.onopen = () => ws.send(JSON.stringify({ type: "subscribe", product_ids: ["BTC-USD"], channels: ["matches", "heartbeat"] }));
  ws.onmessage = (e) => { const d = JSON.parse(e.data); wsAt = now(); if (d.type === "match") trade(+d.price, Date.parse(d.time) / 1000 || now(), +d.size, d.side === "sell"); else if (d.type === "heartbeat" && btc) btcAt = now(); };
  ws.onclose = () => setTimeout(socket, 1500);
}
let busy = false;
async function kalshi() {
  if (busy) return; busy = true;
  try {
    const k = await (await fetch(SITE + "/k", { cache: "no-store", signal: AbortSignal.timeout(6000) })).json();
    if (k.ticker) { mk = { ticker: k.ticker, strike: +k.floor_strike || null, end: Date.parse(k.close_time) / 1000, yes: +k.yes_ask_dollars || null, no: +k.no_ask_dollars || null, yb: +k.yes_bid_dollars || null, nb: +k.no_bid_dollars || null, live: k.price_source === "order book" }; mkAt = now(); }
  } catch {} busy = false;
}
async function settle() {
  for (const x of calls.filter((q) => q.won == null && now() > q.end + 20).slice(0, 3)) try {
    const r = await (await fetch(SITE + "/kr?ticker=" + x.ticker, { cache: "no-store" })).json();
    if (r.result === "yes" || r.result === "no") { x.won = r.result.toUpperCase() === x.side; save(); drawLog(); }
  } catch {}
}

// ---- controls ----
let ask4 = false, ac = null; $("scan").onclick = () => { ask4 = true; $("scan").classList.remove("go"); void $("scan").offsetWidth; $("scan").classList.add("go"); tick(); };
$("snd").onclick = () => { const on = !ac; if (on) { ac = new (window.AudioContext || window.webkitAudioContext)(); beep(1); } else { ac.close(); ac = null; } $("snd").textContent = on ? "Sound on" : "Sound"; $("snd").setAttribute("aria-pressed", on); };
function beep(n = 3) { if (!ac) return; for (let i = 0; i < n; i++) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.22; o.frequency.value = 880; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.2); } }
for (const [b, s] of [["bStrat", "strat"], ["bChart", "chartS"], ["bRec", "rec"]]) $(b).onclick = () => { const d = $(s); d.showModal(); if (s === "chartS") flat(true); };
for (const d of document.querySelectorAll("dialog")) d.addEventListener("click", (e) => { if (e.target === d || e.target.closest(".x")) d.close(); });

// ---- flat chart (opened on demand) ----
let fc = null;
async function flat(full) {
  if (!window.LightweightCharts) await new Promise((r, j) => { const s = document.createElement("script"); s.src = "lightweight-charts.js"; s.onload = r; s.onerror = j; document.head.append(s); });
  const L = window.LightweightCharts, r = rows(c5); if (r.length < 30) return;
  if (!fc) { const ch = L.createChart($("flat"), { autoSize: true, layout: { background: { color: "transparent" }, textColor: "#a9bccb" }, grid: { vertLines: { visible: false }, horzLines: { color: "rgba(160,200,225,.1)" } }, rightPriceScale: { borderVisible: false }, timeScale: { borderVisible: false, timeVisible: true, rightOffset: 4, barSpacing: 11, tickMarkFormatter: time }, localization: { timeFormatter: time } }), ln = (color) => ch.addSeries(L.LineSeries, { color, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }); fc = { ch, s: ch.addSeries(L.CandlestickSeries, { upColor: "#35e0a1", downColor: "#ff6a55", wickUpColor: "#35e0a1", wickDownColor: "#ff6a55", borderVisible: false }), a: ln("#7cc4ff"), b: ln("#c3a9f5"), k: null }; full = true; }
  const bar = (b) => ({ time: b[0], open: b[1], high: b[2], low: b[3], close: b[4] }), cl = r.map((b) => b[4]), a = ema(cl, 9), z = ema(cl, 21), n = r.length - 1;
  if (full) { fc.s.setData(r.map(bar)); fc.a.setData(r.map((b, i) => ({ time: b[0], value: a[i] }))); fc.b.setData(r.map((b, i) => ({ time: b[0], value: z[i] }))); } else { fc.s.update(bar(r[n])); fc.a.update({ time: r[n][0], value: a[n] }); fc.b.update({ time: r[n][0], value: z[n] }); }
  if (mk?.strike && fc.k?.options().price !== mk.strike) { if (fc.k) fc.s.removePriceLine(fc.k); fc.k = fc.s.createPriceLine({ price: mk.strike, color: "#ffb95e", lineWidth: 2, lineStyle: 2, axisLabelVisible: true, title: "target" }); }
}

// ---- the published strategies, tested on 1,814 recorded rounds with frozen prices removed; [name, what it does, cents per contract after fees, trades, live lean] ----
const near = (r1, k) => r1.at(-1 - k)?.[4];
const STRATS = [
  ["Final-minute average", "Kalshi settles on the last minute's average, so part of it is known early", 7.9, 113, null, "All of that profit came from the oldest third"],
  ["RSI bounce", "Buy the bounce past 30 / 70", -0.1, 123, (x) => (x.r.rsi <= 30 ? 1 : x.r.rsi >= 70 ? -1 : 0)],
  ["Final-minute leader", "Buy the leader at 80–99¢ in the last minute", -0.2, 575, (x) => (x.left < 62 && x.ya ? Math.sign(x.ya - 0.5) : 0)],
  ["Leader at 8 minutes", "Buy whichever side Kalshi favors", -0.6, 1471, (x) => (x.ya && x.na ? Math.sign(x.ya - x.na) : 0)],
  ["Order flow", "Follow heavy buying or selling", -0.9, 809, (x) => (Math.abs(x.flow) >= 0.5 ? Math.sign(x.flow) : 0)],
  ["Fade the last 15 min", "Bet the last move reverses", -2.1, 407, (x) => (Math.abs(x.d15) > x.r.atr ? -Math.sign(x.d15) : 0)],
  ["1 / 3 / 5-min trends", "Buy when all three agree", -2.2, 891, (x) => (x.d1 > 0 && x.d3 > 0 && x.d5 > 0 ? 1 : x.d1 < 0 && x.d3 < 0 && x.d5 < 0 ? -1 : 0)],
  ["Bollinger bounce", "Bet on a return from 2 sigma", -2.4, 143, (x) => (Math.abs(x.bz) >= 2 ? -Math.sign(x.bz) : 0)],
  ["Follow the last 15 min", "Bet the last move goes on", -2.9, 407, (x) => (Math.abs(x.d15) > x.r.atr ? Math.sign(x.d15) : 0)],
  ["Late favorite 90–97¢", "Buy a safe favorite near the end", -3.3, 99, (x) => (x.left < 121 && Math.max(x.ya || 0, x.na || 0) >= 0.9 ? Math.sign((x.ya || 0) - (x.na || 0)) : 0)],
  ["5-min-left momentum", "Follow the last 3 minutes", -3.8, 445, (x) => (Math.abs(x.d3) >= x.btc * 0.00036 ? Math.sign(x.d3) : 0)],
];
$("strats").replaceChildren(...STRATS.map((s) => { const e = document.createElement("li"), n = (s[2] >= 0 ? "+" : "−") + Math.abs(s[2]).toFixed(1) + "¢"; e.innerHTML = `<div><b></b><span></span></div><em class="${s[2] >= 0 ? "up" : "down"}">${n}</em><i>–</i>`; e.querySelector("b").textContent = s[0]; e.querySelector("span").textContent = `${s[1]}. ${s[3].toLocaleString()} trades.${s[5] ? " " + s[5] + "." : ""}`; return e; }));
function lean(x) { [...$("strats").children].forEach((e, i) => { const f = STRATS[i][4], v = f ? f(x) : 0, t = e.lastChild; t.textContent = v > 0 ? "Up" : v < 0 ? "Down" : "–"; t.className = v > 0 ? "up" : v < 0 ? "down" : ""; }); }

function drawLog() {
  const d = calls.filter((x) => x.won != null), w = d.filter((x) => x.won).length, pnl = d.reduce((s, x) => s + (x.won ? 1 : 0) - x.ask - x.fee, 0);
  $("wins").textContent = w; $("loss").textContent = d.length - w; $("bRec").textContent = d.length ? `Record ${w}–${d.length - w}` : "Record";
  if (calls.length) $("score").textContent = d.length ? `${pnl >= 0 ? "+" : "−"}$${Math.abs(pnl).toFixed(2)} buying 1 contract per call, after fees.` : "First call is waiting for its result.";
  $("log").replaceChildren(...calls.slice(0, 12).map((x) => { const e = document.createElement("li"), s = document.createElement("span"), b = document.createElement("b"); s.textContent = `${time(x.at)}  ${x.side} at ${c(x.ask)}${x.votes == null ? "" : x.votes >= 4 ? ", strong" : ", weak"}`; b.textContent = x.won == null ? "open" : x.won ? "won" : "lost"; b.className = x.won == null ? "" : x.won ? "up" : "down"; e.append(s, b); return e; }));
}
function show(cls, w, s) { $("scan").disabled = w === "Wait"; if (document.body.dataset.call !== cls) document.body.dataset.call = cls; if ($("word").textContent !== w) $("word").textContent = w; if ($("sub").textContent !== s) $("sub").textContent = s; document.title = w + " · Candle 5"; scene?.mode(cls === "yes" || cls === "no" ? cls : "wait"); }

function tick() {
  const t = now(), fresh = mk && t - mkAt < 6 && mk.end > t, left = fresh ? mk.end - t : null, sk = fresh ? mk.strike : null;
  $("btc").textContent = btc ? usd(btc) : "–"; $("left").textContent = left != null ? mmss(left) : "–:––"; $("target").textContent = sk ? usd(sk) : "–";
  $("clock").style.setProperty("--f", left != null ? left / 900 : 0);
  if ($("chartS").open) flat(false);
  if (!fresh) return show("", "Wait", mk ? "Waiting for Kalshi's next round" : "Connecting to Kalshi");
  if (!sk) return show("", "Wait", "Kalshi hasn't posted the target yet");
  if (t - btcAt > 6) return show("", "Wait", btc ? "BTC price feed is reconnecting" : "Connecting to the BTC price");
  const a5 = rows(c5), a1 = rows(c1), r = read(a5, a1, Math.floor(t), left, btc, sk);
  if (!r.ok) return show("", "Wait", r.why[0].toUpperCase() + r.why.slice(1));
  const start = mk.end - 900; scene?.set({ btc, strike: sk, start, left, p: r.p, sigT: r.sigT, c5: a5, trail: a1.filter((b) => b[0] >= start - 60 && b[0] + 60 <= t).map((b) => [b[0] + 60, b[4]]) });
  const quote = mk.live && mk.yes && mk.no, d = quote ? decide(r.p, mk.yes, mk.no) : null;
  $("yv").textContent = pc(r.p); $("nv").textContent = pc(1 - r.p); $("ya").textContent = mk.yes ? c(mk.yes) : "–"; $("na").textContent = mk.no ? c(mk.no) : "–";
  for (const [id, p, ask] of [["cy", r.p, mk.yes], ["cn", 1 - r.p, mk.no]]) { $(id).style.setProperty("--p", p); $(id).style.setProperty("--a", ask || 0); }
  while (flow.length && t - flow[0][0] > 60) flow.shift(); const tot = flow.reduce((q, z) => q + Math.abs(z[1]), 0), fl = tot ? flow.reduce((q, z) => q + z[1], 0) / tot : 0;
  const ck = checks(a5, a1, Math.floor(t), btc, r.rsi, fl), agree = (side) => ck.filter((q) => q[1] === (side === "YES" ? 1 : -1)).length, votes = d ? agree(d.side) : 0;
  [...$("st").children].forEach((e, i) => (e.className = i < (d ? (d.buy ? (votes >= 4 ? 3 : 2) : d.edge >= EDGE / 2 ? 1 : 0) : 0) ? "on" : ""));
  if ($("strat").open) { $("checks").replaceChildren(...ck.map(([n, v]) => { const e = document.createElement("span"); e.className = v > 0 ? "up" : v < 0 ? "down" : ""; e.textContent = `${n} ${v > 0 ? "▲" : v < 0 ? "▼" : "–"}`; return e; })); const cl = a5.filter((b) => b[0] + 300 <= t).slice(-20).map((b) => b[4]), av = cl.reduce((x, y) => x + y, 0) / 20, sd = Math.sqrt(cl.reduce((x, y) => x + (y - av) ** 2, 0) / 19) || 1, m = a1.filter((b) => b[0] + 60 <= t); lean({ r, left, btc, ya: mk.yes, na: mk.no, flow: fl, d1: btc - near(m, 1), d3: btc - near(m, 3), d5: btc - near(m, 5), d15: btc - near(m, 15), bz: (btc - av) / sd }); const pt = pattern(a5, Math.floor(t)); $("read").textContent = `Last candle ${pt ? pt.candle.toLowerCase() : "–"}. Pattern ${pt ? pt.name.toLowerCase() : "–"}. RSI ${r.rsi.toFixed(0)}. Trend ${r.e9 >= r.e21 ? "up" : "down"}.`; }
  const next = SCANS.find((q) => q < left - 0.001), nx = next ? Math.ceil(left - next) : null; $("scanT").textContent = nx ? `Auto scan in ${mmss(nx)}` : "Scans done this round";
  // a scan: at each checkpoint (within 5 s of it) or when tapped, on a fresh order-book price; one buy a round
  const at = SCANS.find((q) => left <= q && left > q - 5), id = at && mk.ticker + at, tap = ask4; ask4 = false;
  let call = calls.find((x) => x.ticker === mk.ticker);
  if (d && left > 58 && (tap || (id && lastScan?.id !== id))) {
    lastScan = { id: id || lastScan?.id, ticker: mk.ticker, why: d.why };
    if (d.buy && !call) { call = { ticker: mk.ticker, side: d.side, ask: d.ask, chance: d.chance, max: d.max, fee: fee(d.ask), votes, at: t, tap: !id, end: mk.end, won: null }; calls.unshift(call); save(); drawLog(); beep(); navigator.vibrate?.([200, 100, 200]); }
  }
  if (call) {
    const s = call.side, ask = s === "YES" ? mk.yes : mk.no;
    if (t - call.at < FILL_SECONDS && ask) return ask <= call.max + 1e-9 ? show(s.toLowerCase(), `Buy ${s}`, `${c(ask)} now. Pay ${c(call.max)} at most. ${call.votes >= 4 ? "Strong" : "Weak"}: ${call.votes} of 5 checks agree.`) : show("", "Too late", `${s} ran to ${c(ask)}. Most worth paying was ${c(call.max)}.`);
    const bid = s === "YES" ? mk.yb : mk.nb, g = bid ? Math.round((bid - call.ask) * 100) : null;
    return show("held", "Don't buy now", `${s} was called at ${c(call.ask)}.` + (g == null ? "" : ` It sells for ${c(bid)} now, ${g >= 0 ? "up" : "down"} ${Math.abs(g)}¢.`));
  }
  if (!quote) return r.p > 0.95 || r.p < 0.05 ? show("", "Don't buy", "This round looks decided.") : show("", "Wait", "No live Kalshi price right now");
  if (lastScan?.ticker === mk.ticker) return show("", "Don't buy", `Last scan: ${lastScan.why}.`);
  show("", "Don't buy", nx ? "Waiting for the next scan." : "Too close to the end. Wait for the next round.");
}
drawLog(); socket(); history(); kalshi();
setInterval(kalshi, 1500); setInterval(history, 20000); setInterval(settle, 10000); setInterval(tick, 250); setInterval(() => { if (now() - wsAt > 12) socket(); }, 4000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { history(); kalshi(); if (now() - wsAt > 5) socket(); } });
