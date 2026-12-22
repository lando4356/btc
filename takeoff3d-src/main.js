import { read } from "../radar-v47/candle5-core.js";
import { makeChart } from "./scene.js";
import { edgeOf, cashOut, net, MIN_EDGE } from "./watch.js";
const el = (i) => document.getElementById(i), cents = (v) => Math.round(v * 100) + "¢", pct = (v) => Math.round(v * 100) + "%", set = (i, t) => { const e = el(i); if (e.textContent !== t) e.textContent = t; };
let chart = null; try { chart = makeChart(el("cv"), { beat: el("tBeat"), price: el("tPrice"), calls: [...document.querySelectorAll("#tCalls i")] }); } catch (e) { el("no3d").hidden = false; }
window.T3 = { frame: () => chart?.frame({ entryPx: P?.px }), chart };
// ---- Coinbase candles for the real chance (closed ones from Coinbase, the open one from TAKEOFF's live Coinbase trades) ----
const c5 = new Map(), c1 = new Map(), rows = (m) => [...m.values()].sort((a, b) => a[0] - b[0]);
async function hist(g, m) { const at = Math.floor(now() / 1000), iso = (t) => new Date(t * 1000).toISOString(), cur = Math.floor(at / g) * g, r = await fetch(`https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=${g}&start=${iso(cur - 298 * g)}&end=${iso(at)}`, { cache: "no-store" }); if (!r.ok) return; for (const [t, l, h, o, c] of await r.json()) if (t < cur || !m.has(t)) m.set(t, [t, o, h, l, c]); for (const t of m.keys()) if (t < cur - 300 * g) m.delete(t); }
const history = () => Promise.allSettled([hist(300, c5), hist(60, c1)]);
function live(p, t) { for (const [g, m] of [[300, c5], [60, c1]]) { const k = Math.floor(t / g) * g, b = m.get(k); if (!b) m.set(k, [k, p, p, p, p]); else { b[2] = Math.max(b[2], p); b[3] = Math.min(b[3], p); b[4] = p; } } }
let chance = null, why = "loading candles"; // P(UP) now
function think() {
  const t = now() / 1000, p = S.cb, r0 = roundOf(now()), left = r0 + 900 - t; if (p != null) live(p, t);
  const exact = S.ptb.src === "kalshi" || S.ptb.src === "polymarket"; if (!exact) { chance = null; why = "waiting for the target"; return; }
  if (p == null || Date.now() - (S.feeds.Coinbase || 0) > 15000) { chance = null; why = "waiting for Coinbase"; return; }
  const r = read(rows(c5), rows(c1), Math.floor(t), left, p, S.ptb.v); chance = r.ok ? r.p : null; why = r.ok ? "" : r.why;
}
const of = (side) => (chance == null ? null : side === "UP" ? chance : 1 - chance), quote = (side) => (S.last.t ? (side === "UP" ? S.last.up : S.last.dn) : {}), mom = (side) => { const a = cbAgo(10000); return S.cb == null || a == null ? 0 : ((S.cb - a) / 10) * (side === "UP" ? 1 : -1); };
// ---- record (this device) ----
const KEY = "takeoff3d-v1"; let rec = []; try { rec = JSON.parse(localStorage.getItem(KEY)) || []; } catch {} const save = () => { try { localStorage.setItem(KEY, JSON.stringify(rec.slice(-400))); } catch {} };
let P = null, cash = null; // the bet being watched: yours (tapped UP / DOWN) or, until you tap, the last BUY call
window.onCall = (c) => { // his engine just called
  think(); const p = of(c.side), e = p == null ? null : edgeOf(p, c.ask); c.chance = p; c.good = e == null ? null : e >= MIN_EDGE;
  if (p != null && MKT === "kalshi" && K.ticker) { rec.push({ at: c.at, tk: K.ticker, end: c.round + 900, side: c.side, ask: c.ask, p: +p.toFixed(3), good: c.good, tag: c.tag }); save(); }
  if (c.good !== false) { say(`Buy ${c.side} at ${c.cents} cents.${p == null ? "" : ` Real chance ${Math.round(p * 100)} percent`}`); navigator.vibrate?.([120, 60, 120]); if (!POS) { P = { side: c.side, entry: c.ask, px: c.px, round: c.round, mine: false }; cash = null; } }
};
function watch() {
  const r0 = roundOf(now()), left = r0 + 900 - now() / 1000;
  if (POS) { if (!P || !P.mine || P.at !== POS.at) { P = { side: POS.side, entry: POS.entry, px: S.lead ?? S.px, round: roundOf(POS.at), mine: true, at: POS.at }; cash = null; } } else if (P?.mine) { P = null; cash = null; }
  if (P && P.round !== r0) { if (!P.mine) P = null; cash = null; }
  for (const x of rec) if (x.out == null && x.end === r0 + 900 && left > 5) { const b = quote(x.side).bid, w = cashOut({ entry: x.ask, bid: b, chance: of(x.side) ?? 1, mom: mom(x.side) }); if (w) { x.out = b; save(); } }
  if (P && P.round === r0 && P.entry && left > 5) { const b = quote(P.side).bid, w = cashOut({ entry: P.entry, bid: b, chance: of(P.side) ?? 1, mom: mom(P.side) }); if (w && !cash) { cash = { why: w, at: now(), bid: b }; say(`Cash out ${P.side} now. Up ${Math.round((b - P.entry) * 100)} cents`); navigator.vibrate?.([300, 100, 300]); } else if (cash && !w && now() - cash.at > 12000) cash = null; }
}
async function settle() { const t = now() / 1000; for (const x of rec.filter((q) => q.won == null && t > q.end + 25).slice(0, 3)) try { const r = (await (await fetch("/kr?ticker=" + x.tk, { cache: "no-store" })).json()).result; if (r === "yes" || r === "no") { x.won = (r === "yes") === (x.side === "UP"); save(); } } catch {} score(); }
function score() { for (const [i, g] of [["rGood", true], ["rSkip", false]]) { const d = rec.filter((x) => x.good === g && x.won != null), v = d.map((x) => net(x.ask, x.out ?? (x.won ? 1 : 0))), h = d.map((x) => net(x.ask, x.won ? 1 : 0)), av = (a) => a.reduce((p, q) => p + q, 0) / a.length, f = (a) => (av(a) >= 0 ? "+" : "−") + Math.abs(av(a) * 100).toFixed(1) + "¢"; set(i, d.length ? `${d.length} call${d.length > 1 ? "s" : ""}, ${v.filter((q) => q > 0).length} made money. ${f(v)} each with the cash-out watcher, ${f(h)} held to the end.` : "None finished yet."); } }
// ---- screen ----
function show() {
  const E = S.last; if (!E.t) return; const left = Math.max(0, E.left), m = Math.floor(left / 60), A = S.active, u = E.up || {}, d = E.dn || {}; set("clock", `${m}:${String(Math.floor(left % 60)).padStart(2, "0")}`); el("clockB").style.setProperty("--f", left / 900);
  const g = S.lead != null && E.K != null ? S.lead - E.K : null; set("hGap", g == null ? "–" : (g >= 0 ? "▲ $" : "▼ $") + Math.abs(g).toFixed(0)); el("hGap").className = g == null ? "" : g >= 0 ? "u" : "d"; set("hBeat", E.K == null ? "–" : "$" + f2(E.K) + (S.ptb.src === "kalshi" || S.ptb.src === "polymarket" ? "" : " est."));
  let w = "Wait", s = chance == null && why ? why[0].toUpperCase() + why.slice(1) + "." : "Watching for whales, sweeps and takeoffs.", c = "";
  if (A) { const age = Math.round((E.t - A.at) / 1000); if (A.good === false) { w = `Skip ${A.side}`; c = "s"; s = `At ${A.cents}¢ it needs a ${pct(A.ask + 0.07 * A.ask * (1 - A.ask) + MIN_EDGE)} chance. Real chance is ${pct(A.chance)}. ${A.tag}, ${age}s ago.`; } else { const ask = quote(A.side).ask, late = A.chance != null && ask > A.ask + 0.001 && edgeOf(Math.max(A.chance, of(A.side) ?? 0), ask) < 0; w = late ? "Too late" : `Buy ${A.side}`; c = late ? "s" : A.side === "UP" ? "u" : "d"; s = late ? `${A.side} ran from ${A.cents}¢ to ${cents(ask)}.` : `${A.cents}¢${A.chance == null ? "" : `, real chance ${pct(A.chance)}`}. ${A.tag}, ${age}s ago.`; } }
  const fresh = cash && now() - cash.at < 12000; if (fresh) { w = "Cash out"; c = "c"; s = `${P.side} is up ${Math.round((cash.bid - P.entry) * 100)}¢: ${cash.why}.`; }
  set("word", w); set("say", s); if (document.body.dataset.c !== c) document.body.dataset.c = c;
  for (const [i, side, q] of [["bU", "UP", u], ["bD", "DOWN", d]]) { set(i + "a", q.ask == null ? "–" : cents(q.ask)); const p = of(side); set(i + "c", p == null ? "–" : pct(p)); el(i).style.setProperty("--p", p ?? 0); }
  const up = Math.round(TK.consensus_up_pct); set("cU", `Up ${up}%`); set("cD", `${100 - up}% Down`); el("cB").style.setProperty("--p", up / 100);
  const W = el("watch"); W.hidden = !P; el("bX").hidden = !POS; if (P) { const b = quote(P.side).bid, k = b == null || !P.entry ? null : Math.round((b - P.entry) * 100), over = P.round !== roundOf(now()); set("wS", `${P.mine ? "Your" : "Last call:"} ${P.side} from ${P.entry ? cents(P.entry) : "–"}`); set("wG", over ? "Round over" : k == null ? "–" : `${k >= 0 ? "+" : "−"}${Math.abs(k)}¢`); el("wG").className = k == null || over ? "" : k >= 0 ? "u" : "d"; set("wD", over ? "Tap Close" : fresh ? "Cash out" : "Hold"); W.dataset.o = !over && fresh ? "1" : ""; }
}
el("bU").onclick = () => el("bUp").click(); el("bD").onclick = () => el("bDn").click(); el("bX").onclick = () => el("bCl").click();
let hasKey = null; KL.key().then((k) => { hasKey = !!k; });
function relay() { const on = KL.on(), f = MKT === "kalshi" && KL.fresh(), push = f && (KL.mode === "push" || KL.mode === "bot"); set("klS", MKT !== "kalshi" ? "You're on Polymarket's price." : (push ? (KL.mode === "bot" ? "Instant: your v48 bot sends every change as it happens." : "Instant: Kalshi sends every change as it happens.") : f ? "Relay bot: checked every second." : "Backup: checked every 2 seconds.") + (push ? "" : hasKey === false ? " For instant prices, save your Kalshi key on the NOVA page first." : on && !push ? (KL.err === "refused" ? " Kalshi didn't accept the login for instant prices, so it's using the relay bot." : " Connecting instant prices.") : !on && hasKey ? " Instant prices use the Kalshi key NOVA saved on this phone. The key stays on the phone, and this can't place bets." : "")); el("klB").hidden = !hasKey || KL.mode === "bot" || MKT !== "kalshi"; set("klB", on ? "Turn off instant prices" : "Turn on instant prices"); }
el("klB").onclick = () => { try { localStorage.setItem("kalshi-push", KL.on() ? "0" : "1"); } catch {} KL.err = ""; KL.next = KL.tries = 0; KL.tick(); relay(); }; setInterval(relay, 500);
el("more").onclick = () => { score(); el("sheet").showModal(); }; el("sheet").addEventListener("click", (e) => { if (e.target === el("sheet") || e.target.closest(".x")) el("sheet").close(); });
el("tfB").onclick = () => { el(TF === 5 ? "tf1" : "tf5").click(); set("tfB", TF === 5 ? "5s candles" : "1s candles"); }; set("tfB", TF === 5 ? "5s candles" : "1s candles");
el("mkB").onclick = () => { el("mkt").click(); set("mkB", MKT === "kalshi" ? "Kalshi" : "Polymarket"); chance = null; P = null; }; set("mkB", MKT === "kalshi" ? "Kalshi" : "Polymarket");
el("voB").onclick = () => { el("snd").click(); set("voB", S.voice ? "Voice on" : "Voice off"); el("voB").setAttribute("aria-pressed", S.voice); };
// fill the chart at once with Coinbase's last 1,000 trades (chart only: older than anything live, never sent to the engine)
(async () => { try { const j = (await (await fetch("https://api.exchange.coinbase.com/products/BTC-USD/trades?limit=1000", { cache: "no-store" })).json()).reverse(), first = Math.min(...OB1.keys(), now()), pre = []; const put = (m, k, p) => { const c = m.get(k); if (!c) m.set(k, { o: p, h: p, l: p, c: p }); else { c.h = Math.max(c.h, p); c.l = Math.min(c.l, p); c.c = p; } }, a = new Map(), b = new Map(); for (const x of j) { const t = Date.parse(x.time), p = +x.price; if (!(t < first)) break; put(a, Math.floor(t / 1000) * 1000, p); put(b, Math.floor(t / 5000) * 5000, p); if (!pre.length || t - pre.at(-1).t > 200) pre.push({ t, v: p }); } for (const [m, q] of [[OB1, a], [OB, b]]) for (const [k, c] of q) if (!m.has(k)) m.set(k, c); window.T3PRE = pre; } catch {} })();
history(); setInterval(history, 20000); setInterval(think, 200); setInterval(watch, 100); setInterval(show, 100); setInterval(settle, 10000);
window.__t3 = { get chance() { return chance; }, get P() { return P; }, get cash() { return cash; }, rec, think };
