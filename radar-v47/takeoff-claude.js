// CLAUDE box on /takeoff: sends everything on the chart to /takeoff/claude and shows BUY / HOLD / SELL / WAIT. TAKEOFF's own engine and calls are untouched.
// Every BUY is checked against the odds first: if the side costs more than its real chance, it never shows as a buy.
const CB = { r: null, at: 0, busy: false, err: "", sig: "", last: "", end: null, log: [] };
try { CB.log = JSON.parse(localStorage.getItem("takeoff-claude") || "[]"); } catch (e) {}
{ const s = document.createElement("style"); s.textContent = "#cb{background:#0e1420;border:2px solid var(--line);border-radius:12px;padding:8px 10px;margin:8px 0}#cb b.a{display:block;font:800 21px -apple-system,sans-serif;margin:2px 0}#cb p{margin:0;font-size:13.5px;line-height:1.35}#cb small{display:block;margin-top:5px;font-size:11px;color:var(--mut)}#cb.up{border-color:var(--up)}#cb.up b.a{color:var(--up)}#cb.dn{border-color:var(--dn)}#cb.dn b.a{color:var(--dn)}#cb.sell{border-color:var(--ylw)}#cb.sell b.a{color:var(--ylw)}"; document.head.append(s);
  const d = document.createElement("div"); d.id = "cb"; d.innerHTML = '<span class="lbl" id="cbN">AI</span><b class="a" id="cbA">Reading the chart…</b><p id="cbW"></p><small id="cbS"></small>'; $("fair").before(d); }
const cbPos = () => (POS && POS.slug === curId() ? POS : trOn() ? { side: TR.side, entry: TR.cents == null ? null : TR.cents / 100, at: TR.at } : null) /* the call he is in counts as his position: HOLD / SELL, not BUY again */, c1 = (v) => (v == null ? null : Math.round(v * 1000) / 10), k0 = (v) => (v == null || !isFinite(v) ? null : Math.round(v));
function cbChance() { const E = S.last, px = S.lead ?? S.px; if (px == null || E.K == null || !(sigma() > 0)) return null; return Math.min(0.98, Math.max(0.02, Phi((px - E.K) / (sigma() * Math.sqrt(Math.max(E.left - 40, 15)))))); }
const cbEdge = (side) => { const p = cbChance(), a = (side === "UP" ? S.last.up : S.last.dn)?.ask; return p == null || !(a > 0) ? null : (side === "UP" ? p : 1 - p) - a - fee(a); };
function cbSnap() {
  const E = S.last, px = S.lead ?? S.px, t = now(), q = liq30(), v5 = aggrVol(5), v15 = aggrVol(15), v60 = aggrVol(60), W = WH.filter((x) => x.t > t - 60000), sum = (b) => k0(W.filter((x) => x.buy === b && x.kind === "whale").reduce((a, x) => a + x.usd, 0)), ago = (s) => { const o = S.secs.find((x) => x.t >= t / 1000 - s); return o && o.t < t / 1000 - s + 5 ? k0(px - o.p) : null; }, vw = vwapPts(), p = cbPos(), pb = p && (p.side === "UP" ? E.up : E.dn)?.bid;
  return { market: MKT === "kalshi" ? "Kalshi" : "Polymarket", secondsLeft: k0(E.left), btc: k0(px), priceToBeat: k0(E.K), gapUsd: k0(px - E.K), chanceUpPct: k0(cbChance() * 100), upBidAsk: [c1(E.up?.bid), c1(E.up?.ask)], downBidAsk: [c1(E.dn?.bid), c1(E.dn?.ask)], edgeUp: c1(cbEdge("UP")), edgeDown: c1(cbEdge("DOWN")),
    moveUsd: { "10s": ago(10), "30s": ago(30), "1m": ago(60), "3m": ago(180) }, momentumPerSec: +TK.momentum_usd_s.toFixed(2), consensusUpPct: k0(TK.consensus_up_pct), buyVolumePct: { "5s": k0(v5.ratio * 100), "15s": k0(v15.ratio * 100), "60s": k0(v60.ratio * 100) }, cvdUsd: { "15s": k0(v15.cvd), "60s": k0(v60.cvd) }, whales60s: { boughtUsd: sum(true), soldUsd: sum(false) }, sweeps60s: W.filter((x) => x.kind === "cluster").map((x) => (x.buy ? "BUY " : "SELL ") + k0(x.usd)).slice(-3),
    liquidations30s: { longsUsd: k0(q.L), shortsUsd: k0(q.S) }, futuresMinusSpot: k0(basisNow()), vwap: vw.length ? k0(vw[vw.length - 1][1]) : null, zones: ZN.zones.filter((z) => z.end == null).slice(-4).map((z) => `${z.dir > 0 ? "demand" : "supply"} ${k0(z.bot)}-${k0(z.top)}`), engineCall: S.active ? `BUY ${S.active.side} ${S.active.cents}c` : "WAIT",
    position: p ? { side: p.side, boughtAt: c1(p.entry), sellsNowAt: c1(pb), gainPct: pb && p.entry ? k0(((pb - fee(pb)) / (p.entry + fee(p.entry)) - 1) * 100) : null, secondsHeld: k0((t - p.at) / 1000) } : null };
}
// what is allowed on screen: the odds and the clock beat the AI
// the position is the bot's own fake-money trade, not one he marked: the box and the voice call it practice
const cbPractice = () => trOn() && !TR.mine && !(POS && POS.slug === curId());
function cbCheck(r) {
  const p = cbPos(), left = S.last.left; if (p) return { a: r.action === "SELL" ? "SELL" : "HOLD", side: p.side, practice: cbPractice(), w: r.action.startsWith("BUY") || r.action === "WAIT" ? "Nothing says get out yet. " + r.say : r.say };
  if (r.action.startsWith("BUY") && early()) return { a: "WAIT", w: "First minute of the round. Watching, no buys yet." };
  if (!r.action.startsWith("BUY")) return { a: "WAIT", w: r.action === "WAIT" ? r.say : "No position, nothing to do yet." };
  const side = r.action === "BUY_UP" ? "UP" : "DOWN", e = cbEdge(side), a = (side === "UP" ? S.last.up : S.last.dn)?.ask, ch = cbChance(); if (left < 45) return { a: "WAIT", w: "Too close to the end to buy." };
  if (e == null || e <= 0 || a > 0.93 || a < 0.05) return { a: "WAIT", w: a > 0 && ch != null ? `${side} looks good, but it costs ${Math.round(a * 100)}¢ and its real chance is about ${Math.round((side === "UP" ? ch : 1 - ch) * 100)}%.` : "Waiting for a price." };
  return { a: "BUY", side, ask: a, w: r.say };
}
async function cbAsk() {
  if (CB.busy || document.hidden || S.last?.K == null || cbChance() == null) return; CB.busy = true; CB.at = Date.now(); const id = curId(), had = cbPos()?.side;
  try { const j = await (await fetch("/takeoff/claude", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ snap: cbSnap() }), signal: AbortSignal.timeout(12000) })).json(); if (!j.action) CB.err = j.error || "no answer"; else if (id === curId() && had === cbPos()?.side) { CB.err = ""; CB.r = { ...j, id, had, t: Date.now() }; } } catch (e) { CB.err = "no connection"; }
  CB.busy = false; cbShow();
}
function cbScore() { // its first BUY of each round, as if held to the end; the end price is our own 60-second average, so it is an estimate
  const E = S.last, r = roundOf(now()); if (CB.end && CB.end.r !== r) { const o = CB.log.find((x) => x.r === CB.end.r && x.won == null); if (o && CB.end.left < 5) { o.won = CB.end.tw >= CB.end.K === (o.side === "UP") ? 1 : 0; } CB.log = CB.log.filter((x) => x.won != null || x.r === r).slice(-300); try { localStorage.setItem("takeoff-claude", JSON.stringify(CB.log)); } catch (e) {} }
  if (E.tw != null && E.K != null) CB.end = { r, tw: E.tw, K: E.K, left: E.left };
}
function cbShow() {
  if (!S.last) return; const r = CB.r && CB.r.id === curId() && CB.r.had === cbPos()?.side && Date.now() - CB.r.t < 60000 ? CB.r : null, x = r ? cbCheck(r) : null; $("cbN").textContent = CB.r ? (CB.r.claude ? "CLAUDE" : "AI · NOT CLAUDE YET, NEEDS A KEY") : "AI";
  const txt = !x ? "Reading the chart…" : x.a === "BUY" ? `BUY ${x.side} @ ${Math.round(x.ask * 100)}¢` : x.a === "SELL" ? `${x.practice ? "PRACTICE " : ""}SELL ${x.side} NOW` : x.a === "HOLD" ? `${x.practice ? "PRACTICE " : ""}HOLD ${x.side}` : "WAIT"; $("cbA").textContent = txt; $("cbW").textContent = x ? x.w : CB.err ? "Can't reach the AI: " + CB.err : ""; $("cb").className = !x ? "" : x.a === "SELL" ? "sell" : x.a === "BUY" ? (x.side === "UP" ? "up" : "dn") : "";
  const k = x ? x.a + (x.side || "") + r.id : ""; if (x && k !== CB.last) { CB.last = k; if (x.a === "BUY" || x.a === "SELL") { say(x.a === "BUY" ? `Buy ${x.side} at ${Math.round(x.ask * 100)} cents` : `${x.practice ? "Practice trade: sell" : "Sell"} ${x.side} now`); navigator.vibrate?.([120, 60, 120]); } const rd = roundOf(now()); if (x.a === "BUY" && !CB.log.some((q) => q.r === rd)) { CB.log.push({ r: rd, side: x.side, ask: x.ask, won: null }); try { localStorage.setItem("takeoff-claude", JSON.stringify(CB.log)); } catch (e) {} } }
  const d = CB.log.filter((q) => q.won != null), w = d.filter((q) => q.won).length, usd50 = d.reduce((s, q) => { const c = q.ask + fee(q.ask); return s + (50 / c) * (q.won - c); }, 0); $("cbS").textContent = (r ? `${Math.round((Date.now() - r.t) / 1000)}s ago · ` : "") + (d.length ? `its buys if held to the end: ${w} won, ${d.length - w} lost, ${usd50 >= 0 ? "+" : "−"}$${Math.abs(usd50).toFixed(0)} at $50 each (estimate)` : "not proven yet, keeping score");
}
setInterval(() => { if (!S.last) return; cbScore(); cbShow(); const big = WH.filter((x) => x.t > now() - 5000 && x.usd >= 250000).pop(), sig = [curId(), cbPos()?.side, S.active?.at, big?.t].join(); const gap = Date.now() - CB.at; if (gap > 20000 || (sig !== CB.sig && gap > 7000)) { CB.sig = sig; cbAsk(); } }, 1000);
