import { read } from "../radar-v47/candle5-core.js";
import { makeReactor } from "./scene.js";
import { H, trust, grade, shift, pick, exit, profit, clamp, crossed, median } from "./logic.js";
const el = (i) => document.getElementById(i), set = (i, t) => { const e = el(i); if (e.textContent !== t) e.textContent = t; }, ct = (v) => Math.round(v * 100) + "¢", pct = (v) => Math.round(v * 100) + "%", dead = (n) => Date.now() - (S.feeds[n] || 0) > 15000;
const Tn = () => now() / 1000, sig = () => sigma(), ago = (h, ms) => { const t = now() - ms; for (let i = h.length - 1; i >= 0; i--) if (h[i][0] <= t) return h[i][1]; return null; };
// ---- the order-book front (not in TAKEOFF's feeds): size waiting at the best bid vs the best ask, from each exchange itself ----
const Q = {}, book1 = (n, b, a) => { b = +b; a = +a; if (b > 0 && a > 0) Q[n] = { v: (b - a) / (b + a), at: Date.now() }; };
function books() {
  vfeed("q-coinbase", "wss://ws-feed.exchange.coinbase.com", [{ type: "subscribe", product_ids: ["BTC-USD"], channels: ["ticker"] }], (m) => { if (m.type === "ticker") book1("Coinbase", m.best_bid_size, m.best_ask_size); });
  vfeed("q-okx", "wss://ws.okx.com:8443/ws/v5/public", [{ op: "subscribe", args: [{ channel: "bbo-tbt", instId: "BTC-USDT-SWAP" }] }], (m) => { const d = m.data && m.data[0]; if (d && d.bids && d.asks && d.bids[0] && d.asks[0]) book1("OKX", d.bids[0][1], d.asks[0][1]); }, ["ping", 25000]);
  const by = {}; vfeed("q-bybit", "wss://stream.bybit.com/v5/public/linear", [{ op: "subscribe", args: ["orderbook.1.BTCUSDT"] }], (m) => { if (m.topic !== "orderbook.1.BTCUSDT" || !m.data) return; for (const k of ["b", "a"]) for (const r of m.data[k] || []) if (+r[1] > 0) by[k] = r[1]; book1("Bybit", by.b, by.a); }, [{ op: "ping" }, 20000]);
  vfeed("q-binance", "wss://fstream.binance.com/ws/btcusdt@bookTicker", null, (m) => { if (m.B) book1("Binance", m.B, m.A); });
  vfeed("q-kraken", "wss://ws.kraken.com/v2", [{ method: "subscribe", params: { channel: "ticker", symbol: ["BTC/USD"], event_trigger: "bbo" } }], (m) => { const d = m.channel === "ticker" && m.data && m.data[0]; if (d) book1("Kraken", d.bid_qty, d.ask_qty); }, [{ method: "ping" }, 30000]);
}
let qs = null; const bookLean = () => { const W = { Binance: 3, OKX: 2, Bybit: 2, Coinbase: 1.5, Kraken: 0.5 }; let s = 0, w = 0; for (const n in Q) if (Date.now() - Q[n].at < 5000) { s += Q[n].v * W[n]; w += W[n]; } if (!w) return (qs = null); const v = s / w; return (qs = qs == null ? v : qs + (v - qs) * 0.25); };
// ---- histories ----
const lead = [], mids = [], keep = (h, v, ms = 30000) => { const L = h[h.length - 1]; if (!L || L[1] !== v || now() - L[0] > 250) h.push([now(), v]); while (h.length > 2 && h[1][0] < now() - ms) h.shift(); };
const perp = () => { const a = [[S.okx, "OKX futures"], [S.by, "Bybit futures"]].filter(([v, n]) => v != null && !dead(n)).map(([v]) => v); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; }, gaps = [];
// ---- the eight engines ----
const net = (ms, big) => { const t = now() - ms; let s = 0; for (const x of WH) if (x.t >= t && x.kind === "whale") s += (x.buy ? 1 : -1) * x.usd * Math.exp(-(now() - x.t) / (ms / 2)); return s / big; };
const ENG = [
  ["Whales", "Orders of $100k or more in the last 20 seconds, newest counting most.", () => (Object.keys(LAST).length ? clamp(net(20000, 700000)) : null)],
  ["Volume", "Buying against selling on every exchange over 10 seconds.", () => { const v = aggrVol(10); return v.vol > 0 ? clamp((v.ratio - 0.5) * 2.4) * Math.min(1, v.vol / 250000) : null; }],
  ["Futures", "Futures pulling ahead of or behind the spot price. Futures often move first.", () => { const p = perp(); if (p == null || S.cb == null || dead("Coinbase")) return null; const g = p - S.cb; gaps.push([now(), g]); while (gaps.length && gaps[0][0] < now() - 60000) gaps.shift(); if (gaps.length < 40) return 0; return clamp((g - median(gaps.map((q) => q[1]))) / Math.max(2.5, sig() * 2.4)); }],
  ["Momentum", "How fast the fast lead moved over 5 seconds, against normal.", () => { const a = ago(lead, 5000); return a == null || S.lead == null ? null : clamp((S.lead - a) / (sig() * Math.sqrt(5) * 2)); }],
  ["Liquidations", "Traders being forced out in the last 30 seconds. Forced buying pushes up, forced selling pushes down.", () => { const q = liq30(); return Object.keys(LAST).length ? clamp((q.S - q.L) / 250000) : null; }],
  ["Takeoff", "Your TAKEOFF engine: its last call for 20 seconds, otherwise its votes and momentum.", () => { if (!TK.candles_1m.length) return null; const c = S.calls[S.calls.length - 1]; if (c && now() - c.at < 20000) return c.side === "UP" ? 1 : -1; return clamp(((TK.consensus_up_pct - 50) / 50) * Math.min(1, Math.abs(TK.momentum_usd_s) / 1.2) * 0.6); }],
  ["Order book", "Size waiting at the front of the order book on up to 5 exchanges. The best 5-second signal in the research.", bookLean],
  ["Kalshi", "Where Kalshi's own price moved over the last 5 seconds.", () => { const m = mid(), a = ago(mids, 5000); return m == null || a == null ? null : clamp((m - a) / 0.06); }],
];
const mid = () => { const u = S.last.up; return u && u.bid != null && u.ask != null ? (u.bid + u.ask) / 2 : null; };
const KEY = "engines-v2"; let mem; try { mem = JSON.parse(localStorage.getItem(KEY)); } catch {} if (!mem || !mem.e || mem.e.length !== 8) mem = { e: ENG.map(() => ({ n: 0, h: 0 })), core: { n: 0, h: 0 }, tr: [], hs: [] }; const save = () => { try { mem.tr = mem.tr.slice(-300); mem.hs = mem.hs.slice(-60); localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
let L = ENG.map(() => null), P = null, base = null, sh = 0, A = null, why = "Connecting to the exchanges", since = 0, pos = null, done = null, pend = null, wait = 0;
// ---- Coinbase candles for the real chance ----
const c5 = new Map(), c1 = new Map(), rows = (m) => [...m.values()].sort((a, b) => a[0] - b[0]);
async function hist(g, m) { const at = Math.floor(Tn()), iso = (t) => new Date(t * 1000).toISOString(), cur = Math.floor(at / g) * g, r = await fetch(`https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=${g}&start=${iso(cur - 298 * g)}&end=${iso(at)}`, { cache: "no-store" }); if (!r.ok) return; for (const [t, l, h, o, c] of await r.json()) if (t < cur || !m.has(t)) m.set(t, [t, o, h, l, c]); for (const t of m.keys()) if (t < cur - 300 * g) m.delete(t); }
const history = () => Promise.allSettled([hist(300, c5), hist(60, c1)]);
function live(p, t) { for (const [g, m] of [[300, c5], [60, c1]]) { const k = Math.floor(t / g) * g, b = m.get(k); if (!b) m.set(k, [k, p, p, p, p]); else { b[2] = Math.max(b[2], p); b[3] = Math.min(b[3], p); b[4] = p; } } }
// ---- think, 10 times a second ----
let R5 = null, R1 = null, rAt = 0;
function think() {
  if (S.px == null || !S.last.t) return; const t = Tn(), left = roundOf(now()) + 900 - t; if (S.lead != null) keep(lead, S.lead); const m0 = mid(); if (m0 != null) keep(mids, m0);
  L = ENG.map(([, , f]) => { try { const v = f(); return v == null || !isFinite(v) ? null : v; } catch { return null; } });
  sh = shift(L, mem.e, sig()); const exact = S.ptb.src === "kalshi" || S.ptb.src === "polymarket", p = S.cb; if (p != null) live(p, t);
  if (now() - rAt > 1000) { rAt = now(); R5 = rows(c5); R1 = rows(c1); }
  if (!exact) { P = null; why = "Waiting for the target"; } else if (p == null || dead("Coinbase")) { P = null; why = "Waiting for Coinbase"; } else { const lp = ago(lead, 2000), fast = lp == null || S.lead == null ? 0 : (S.lead - lp) - (S.cb - (cbAgo(2000) ?? S.cb)), r = read(R5, R1, Math.floor(t), left, p, S.ptb.v), q = r.ok ? read(R5, R1, Math.floor(t), left, p + sh + clamp(fast, -25, 25), S.ptb.v) : r; base = r.ok ? r.p : null; P = q.ok ? q.p : null; why = r.ok ? "" : r.why[0].toUpperCase() + r.why.slice(1); }
  trade(left); start3(m0, left);
}
// ---- fake money, two ways. The owner's rule (Dec 22): "do a paper trade and if it turns green you buy". Every call opens a test trade at the price 1 second
// later (k 0 = buying right away); once it's green after fees the real call goes out, also filled 1 second later (k 1 = green first). Both hold while it moves. ----
let real = null, gp = null;
function trade(left) {
  const u = S.last.up || {}, d = S.last.dn || {}, q = (s) => (s === "UP" ? u : d); A = P == null ? null : pick(P, u, d); const px = S.lead ?? S.px, r = roundOf(now());
  for (const t of [pos, real]) if (t && t.round !== r) { t.sold = t.lastBid ?? 0; close(t, "round ended"); } if (gp && gp.round !== r) gp = null;
  if (pend && now() >= pend.at) { const a = q(pend.side).ask; if (a > 0 && a < 1 && a <= pend.ask + 0.03) pos = { k: 0, side: pend.side, entry: a, at: now(), round: r, chance: pend.chance }; else wait = now() + 3000; pend = null; }
  if (gp && now() >= gp.at) { const a = q(gp.side).ask; if (a > 0 && a <= 0.93 && a <= gp.ask + 0.03) real = { k: 1, side: gp.side, entry: a, at: now(), round: r }; gp = null; }
  for (const t of [pos, real]) { if (!t) continue; const b = q(t.side).bid; if (b == null) continue; t.lastBid = b; if (t === pos && !t.g && !t.out && left > 30 && profit(t.entry, b) > 0 && q(t.side).ask) { t.g = 1; gp = { side: t.side, ask: q(t.side).ask, at: now() + 1000, round: r }; say(`Buy ${t.side} at ${Math.round(gp.ask * 100)} cents`); navigator.vibrate?.([110, 60, 110]); }
    const w = !t.out ? exit(t, px, b, left) : null; if (w) { t.out = now() + 1000; t.why = w; if (t.k) { say(`Cash out ${t.side}`); navigator.vibrate?.([250, 80, 250]); } } if (t.out && now() >= t.out) { t.sold = b; close(t, t.why); } }
  if (pos || real || gp || pend) return;
  if (A && A.buy && left > 45 && left < 890 && now() > wait) { if (!since) since = now(); if (now() - since > 500) { pend = { ...A, at: now() + 1000 }; since = 0; done = null; } } else if (!A || !A.buy) since = 0;
}
function close(t, w) { mem.tr.push({ k: t.k, t: Math.round(now() / 1000), s: t.side, a: t.entry, b: t.sold, d: Math.round((now() - t.at) / 1000) }); if (t.k || !t.g) done = { ...t, why: w, at: now() }; if (t === pos) pos = null; else real = null; wait = now() + 5000; save(); }
// ---- every 5 s: were the engines right? ----
let snap = null; function check() { const px = S.lead ?? S.px; if (px == null) return; if (snap && now() - snap.t > H * 1000 - 400 && now() - snap.t < H * 1000 + 1500) { const mv = px - snap.px; snap.L.forEach((l, i) => grade(mem.e[i], l, mv)); grade(mem.core, snap.sh, mv); save(); } snap = { t: now(), px, L: [...L], sh: clamp(sh / (sig() * 0.6)) }; }
// ---- the head start: our jump vs Kalshi's ----
let jl = 0; const jq = []; function start3(m0, left) {
  const a = ago(lead, 1000), K = S.ptb.v; if (a != null && S.lead != null && m0 != null && K != null && left > 60 && left < 885 && now() - jl > 6000 && m0 > 0.12 && m0 < 0.88) { const s = sig() * 1.25 * Math.sqrt(Math.max(left - 40, 15)), w = Phi((S.lead - K) / s) - Phi((a - K) / s); if (Math.abs(w) >= 0.04) { jl = now(); const d = Math.sign(w), t0 = crossed(lead, a, d, Math.abs(S.lead - a) / 2, now() - 1100, now()) ?? now(), m3 = ago(mids, 4000); if (m3 != null) jq.push({ t0, d, w: Math.abs(w), m: m3, r: roundOf(now()) }); } }
  while (jq.length && now() - jq[0].t0 > 8000) { const j = jq.shift(), c = j.r === roundOf(now()) ? crossed(mids, j.m, j.d, j.w / 2, j.t0 - 3000, j.t0 + 8000) : null; if (c != null) { mem.hs.push(+((c - j.t0) / 1000).toFixed(2)); save(); } }
}
// ---- screen ----
const tags = [...document.querySelectorAll("#tags button")]; let R3 = null; try { R3 = makeReactor(el("cv"), tags, open); } catch (e) { el("no3d").hidden = false; document.body.classList.add("flat"); }
window.T3 = { frame() {} }; tags.forEach((b, i) => { b.innerHTML = `<b>${ENG[i][0]}</b><span>–</span>`; b.onclick = () => open(i); });
const word = (l) => (l == null ? "No data" : Math.abs(l) < 0.1 ? "Even" : `${l > 0 ? "Up" : "Down"} ${Math.round(Math.abs(l) * 100)}`), rate = (e) => (e.n >= 5 ? `${Math.round((e.h / e.n) * 100)}% right` : "learning"); let cur = 0;
function open(i) { cur = i; card(); if (!el("one").open) el("one").showModal(); }
function card() { const e = mem.e[cur]; set("oN", ENG[cur][0]); set("oW", ENG[cur][1]); set("oL", word(L[cur])); set("oH", e.n >= 1 ? `${Math.round(e.h)} of ${Math.round(e.n)} right (${Math.round((e.h / e.n) * 100)}%)` : "Not checked yet"); set("oT", trust(e) < 0.01 ? "None yet. It has to beat a coin flip first." : `${Math.round(trust(e) * 100)}%`); }
for (const [b, s] of [["bAll", "all"], ["bScore", "score"], ["bHs", "score"]]) el(b).onclick = () => { board(); el(s).showModal(); }; for (const d of document.querySelectorAll("dialog")) d.addEventListener("click", (e) => { if (e.target === d || e.target.closest(".x")) d.close(); });
el("bVo").onclick = () => { S.voice = !S.voice; set("bVo", S.voice ? "Voice on" : "Voice"); el("bVo").setAttribute("aria-pressed", S.voice); if (S.voice) say("Voice on"); };
el("list").replaceChildren(...ENG.map((q, i) => { const li = document.createElement("li"); li.innerHTML = `<button><b>${q[0]}</b><span></span><em></em><i></i></button>`; li.firstChild.onclick = () => open(i); return li; }));
function hs() { const n = mem.hs.length, m = median(mem.hs); return n < 5 ? null : m; }
function board() {
  [...el("list").children].forEach((li, i) => { const b = li.firstChild, e = mem.e[i], l = L[i]; b.children[1].textContent = word(l); b.children[1].className = l == null || Math.abs(l) < 0.1 ? "" : l > 0 ? "u" : "d"; b.children[2].textContent = rate(e); b.children[3].style.setProperty("--p", trust(e) / 0.6); });
  const sum = (k) => { const v = mem.tr.filter((x) => x.k === k).map((x) => profit(x.a, x.b)), t = v.reduce((a, b) => a + b, 0) * 100; return { n: v.length, w: v.filter((x) => x > 0).length, t, s: v.length ? `${t >= 0 ? "+" : "−"}${Math.abs(t).toFixed(0)}¢ in total, ${t >= 0 ? "+" : "−"}${Math.abs(t / v.length).toFixed(1)}¢ a trade.` : "No trades yet." }; }, G = sum(1), Z = sum(0);
  set("sW", String(G.w)); set("sL", String(G.n - G.w)); set("sT", G.s); set("sZ", Z.n ? `${Z.w} won, ${Z.n - Z.w} lost. ${Z.s}` : Z.s);
  el("sR").replaceChildren(...mem.tr.filter((x) => x.k === 1).slice(-12).reverse().map((x) => { const li = document.createElement("li"), p = profit(x.a, x.b) * 100, a = document.createElement("span"), b = document.createElement("b"); a.textContent = `${new Date(x.t * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}  ${x.s} ${ct(x.a)} to ${ct(x.b)}, ${x.d}s`; b.textContent = (p >= 0 ? "+" : "−") + Math.abs(p).toFixed(1) + "¢"; b.className = p >= 0 ? "u" : "d"; li.append(a, b); return li; }));
  const h = hs(), k = typeof KL !== "undefined" && KL.fresh() ? KL.mode : ""; set("hN", h == null ? "Measuring" : `${Math.abs(h).toFixed(1)}s ${h >= 0 ? "ahead" : "behind"}`); set("hD", (h == null ? `${mem.hs.length} of 5 jumps timed so far.` : `Middle of the last ${mem.hs.length} jumps.`) + (k === "push" || k === "bot" ? " Using Kalshi's instant feed." : " Using the once-a-second relay, so it reads up to 1 second too high.") + " In the past test, quick trades needed about 2 seconds, with 1 of those to place the bet.");
}
function show() {
  const E = S.last; if (!E.t) return; const left = Math.max(0, E.left), tot = L.reduce((s, l, i) => s + (l ?? 0) * trust(mem.e[i]), 0); set("clock", `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")}`); el("bar").style.setProperty("--f", left / 900); const g = S.lead != null && E.K != null ? S.lead - E.K : null; set("gap", g == null ? "–" : (g >= 0 ? "▲ $" : "▼ $") + Math.abs(g).toFixed(0)); el("gap").className = g == null ? "" : g >= 0 ? "u" : "d"; set("beat", E.K == null ? "–" : "$" + f2(E.K));
  let w = "Wait", s = why || "", c = "", an = ""; const u = E.up || {}, d = E.dn || {}, q = (x) => (x === "UP" ? u : d);
  if (P != null) { const sd = P >= 0.5 ? "UP" : "DOWN"; s = q(sd).ask == null ? `Engines say ${sd} ${pct(Math.max(P, 1 - P))}. Waiting for Kalshi's price.` : `Engines say ${sd} ${pct(Math.max(P, 1 - P))}. It costs ${ct(q(sd).ask)}, so there's nothing cheap.`; }
  if (gp) { w = `Buy ${gp.side}`; s = `${ct(gp.ask)}. The test trade turned green.`; c = gp.side === "UP" ? "u" : "d"; an = gp.side; }
  else if (!real && (pend || pos)) { const t = pend || pos, b = q(t.side).bid; w = `Testing ${t.side}`; c = "t"; s = pend ? `Engines say ${pct(t.chance)}. Starting a test trade at ${ct(t.ask)}.` : pos.g ? "It turned green, but the price ran before the buy." : `Test trade in at ${ct(t.entry)}${b == null ? "" : `, now ${ct(b)}`}. Buy only if it turns green.`; }
  else if (real) { const pos = real; const b = q(pos.side).bid, k = b == null ? null : Math.round((b - pos.entry) * 100); if (pos.out) { w = "Cash out"; s = `${pos.why[0].toUpperCase() + pos.why.slice(1)}.`; c = "g"; an = "OUT"; } else { const fresh = now() - pos.at < 4000; w = fresh ? `Buy ${pos.side}` : `Hold ${pos.side}`; s = `In at ${ct(pos.entry)}${k == null ? "" : `, ${k >= 0 ? "up" : "down"} ${Math.abs(k)}¢`}. Holding while it moves.`; c = pos.side === "UP" ? "u" : "d"; an = pos.side; } }
  else if (done && now() - done.at < 6000) { const p = Math.round(profit(done.entry, done.sold) * 100); w = done.k ? "Sold" : "No buy"; s = done.k ? `${done.side} ${ct(done.entry)} to ${ct(done.sold)}: ${p >= 0 ? "+" : "−"}${Math.abs(p)}¢ after fees.` : `The ${done.side} test never turned green.`; c = done.k ? "g" : ""; }
  set("word", w); set("say", s); if (document.body.dataset.c !== c) document.body.dataset.c = c; R3?.set({ eng: L.map((l, i) => ({ lean: l, trust: trust(mem.e[i]) / 0.6 })), ans: an, pull: clamp(tot || L.reduce((a, l) => a + (l ?? 0), 0) / 8) });
  tags.forEach((b, i) => { const x = L[i], sp = b.lastChild, t = word(x); if (sp.textContent !== t) sp.textContent = t; const k = x == null || Math.abs(x) < 0.1 ? "" : x > 0 ? "u" : "d"; if (sp.className !== k) sp.className = k; });
  for (const [i, x, p] of [["U", u, P], ["D", d, P == null ? null : 1 - P]]) { set("p" + i, x.ask == null ? "–" : ct(x.ask)); set("c" + i, p == null ? "–" : pct(p)); } const v = mem.tr.filter((x) => x.k === 1).map((x) => profit(x.a, x.b)), tt = v.reduce((a, b) => a + b, 0) * 100; set("bScore", v.length ? `Score ${tt >= 0 ? "+" : "−"}${Math.abs(tt).toFixed(0)}¢` : "Score"); const h = hs(); set("bHs", h == null ? "Head start: measuring" : `Head start ${h.toFixed(1)}s`); if (el("one").open) card(); if (el("all").open || el("score").open) board();
}
// the v48 bot runs the same green-first rule all day on Cloudflare, also when this page is closed: show its score
async function bot48() { if (document.hidden || !el("score").open) return; try { const s = await (await fetch(KL.v48.replace("/api/kalshi", "/api/state"), { cache: "no-store" })).json(), g = s.green, r = s.straight, f = (a) => (a.trades ? `${a.trades} trades, ${a.won} won, ${a.centsEach >= 0 ? "+" : "−"}${Math.abs(a.centsEach).toFixed(1)}¢ each` : "no trades yet"); set("sB", `Green first: ${f(g)}. Buying right away: ${f(r)}. ${s.verdict.ok ? "Looks real: " : "Not proven: "}${s.verdict.text}.`); } catch { set("sB", "Can't reach the bot right now."); } }
el("bScore").addEventListener("click", () => setTimeout(bot48, 50)); el("bHs").addEventListener("click", () => setTimeout(bot48, 50)); setInterval(bot48, 5000);
if (!window.ENG_TEST) books(); history(); setInterval(history, 20000); setInterval(think, 100); setInterval(show, 120); setInterval(check, H * 1000); window.onCall = () => {};
window.__eng = { get L() { return L; }, mem, get P() { return P; }, get base() { return base; }, get pos() { return pos; }, get real() { return real; }, get pend() { return pend; }, Q, R3, ENG: ENG.map((e) => e[0]) };
