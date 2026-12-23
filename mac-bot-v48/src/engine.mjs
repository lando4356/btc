// GREEN FIRST: the engine that runs v48 since Dec 22 2026. Fake money only; there is no code path from here to a real order.
// Owner, Dec 22: "if you really want to know a trade will profit from the move you can do a paper trade and if it turns green you buy" and
// "Build it on that just delete the engine it runs now or it's brain whatever" (the old brain: 440 fake trades, 39% won, $100 -> $49.79; it's in git history).
//
//   1. Seven signals lean up or down. Every 5 s each one is checked against where BTC really went; only one that beats a coin flip gets a vote.
//   2. The trusted signals move BTC's price a little; fair.mjs turns that into the real chance of Up (target, time left, speed, 60-second average).
//   3. A side 3c+ too cheap after the fee opens a TEST trade (account "straight" = buying right away).
//   4. When that test is green after both fees, the GREEN account buys at that moment's price.
//   5. Both hold while BTC keeps moving their way and sell once it gives back $8, at 95c, or 20 s before the end.
// Both accounts pay the real asks and get the real bids from Kalshi's live book, a quarter second late, with real fees. So the two are a fair race.
import { fairUp, GapTracker } from "./fair.mjs";
import { meanSd, percentile, clamp } from "./stats.mjs";
import { takerFeeDollars } from "./fees.mjs";
import { round } from "./util.mjs";
import { backdrop, read, cash, TOOLS } from "./chart.mjs";
import { createFlow, call } from "./flow.mjs";
import { createBlend, B as BL } from "./blend.mjs";
import { H, trust, grade, shift, exit } from "../../engines-src/logic.js";

export const SIGNALS = ["Volume", "Volume, 1 minute", "Futures", "Momentum", "Order book", "Kalshi's book", "Kalshi's move"];
const feeC = (cents) => 7 * (cents / 100) * (1 - cents / 100);

export function createEngine({ cfg, platform, kalshi, index, brokers, logger, notifier, flowGet, ai = null }) {
  const L = cfg.limits, S = cfg.strategy;
  const first = platform.loadState() || {}, old = first.engine !== "green-first";
  if (old && first.closed && platform.put) platform.put("state-old-brain", first); // the old bot's record is kept, just not used
  const newBet = !old && first.bet !== S.betDollars; // the bet size changed: keep what the signals learned, put the old trades aside, start both accounts even
  if (newBet) { if (platform.put) platform.put("state-old-bet", first); for (const b of Object.values(brokers)) { b.cash = b.start = cfg.paperStartBalance; b.open = {}; } }
  const saved = old ? { gap: first.gap } : newBet ? { gap: first.gap, votes: first.votes } : first;
  const st = { open: saved.open || {}, closed: { straight: [], green: [], chart: [], flow: [], blend: [], ...saved.closed }, votes: saved.votes || SIGNALS.map(() => ({ n: 0, h: 0 })), since: saved.since || Date.now(), missed: saved.missed || 0, tests: saved.tests || 0,
    pending: null, busy: false, wait: 0, cheapAt: 0, stopFile: false, lastDecision: null, lastCtx: null, settling: {}, gapOpenDone: {} };
  const gap = new GapTracker(saved.gap, { priorSd: S.gapPriorSd ?? 3 }), ev = (o) => logger.write("events", o), lat = { eventToDecisionMs: [] };
  let evalCount = 0;
  const save = () => { try { platform.saveState(JSON.parse(JSON.stringify({ engine: "green-first", mode: "paper", bet: S.betDollars, open: st.open, closed: { straight: st.closed.straight.slice(-1500), green: st.closed.green.slice(-1500), chart: st.closed.chart.slice(-1500), flow: st.closed.flow.slice(-1500), blend: st.closed.blend.slice(-1500) }, flowRound: st.flowRound, blend, votes: st.votes, since: st.since, missed: st.missed, tests: st.tests, gap, brokers: { straight: brokers.straight, green: brokers.green, chart: brokers.chart, flow: brokers.flow, blend: brokers.blend } }))); } catch (e) { ev({ event: "STATE_SAVE_FAILED", error: e.message }); } };

  const unit = (name) => (name === "blend" ? BL.start : cfg.paperStartBalance); // the fake money an account starts with, and gets again if it runs out

  // ---- the signals ----
  const mids = []; let bookEma = null;
  function leans(price, sig$, nowSec, b, mid, now) {
    const p5 = index.at(nowSec - 5), p10 = index.at(nowSec - 10), perp = index.perpMove(10000, now);
    const q = index.fresh(now).map(([, e]) => (e.bidQty + e.askQty > 0 ? (e.bidQty - e.askQty) / (e.bidQty + e.askQty) : null)).filter((x) => x != null), bi = q.length ? q.reduce((s, x) => s + x, 0) / q.length : null;
    if (bi != null) bookEma = bookEma == null ? bi : bookEma + (bi - bookEma) * 0.15;
    if (mid != null) { const l = mids[mids.length - 1]; if (!l || now - l[0] >= 250) mids.push([now, mid]); while (mids.length > 2 && mids[1][0] < now - 5000) mids.shift(); }
    return [index.flow(5000, now), index.flow(60000, now), perp == null || !p10 ? null : clamp(((perp - Math.log(price / p10)) * price) / (sig$ * 3.2), -1, 1), p5 ? clamp((price - p5) / (sig$ * 4.5), -1, 1) : null, bi == null ? null : bookEma, b.imbalance(3), mid != null && mids.length > 2 ? clamp((mid - mids[0][1]) / 0.06, -1, 1) : null];
  }

  // ---- the chart reader: its own account, its own trades, never blocked by the other two ----
  const km = []; let bg = null; const cr = { busy: false, wait: 0, read: null, doing: "starting" };
  async function chart(ctx) {
    const { now, top, price, m } = ctx, sig = ctx.sigma * price, nowSec = Math.floor(now / 1000);
    if (ctx.pK != null) { if (km.length && km[km.length - 1][2] !== m.ticker) km.length = 0; const l = km[km.length - 1]; if (!l || now - l[0] >= 250) km.push([now, ctx.pK, m.ticker]); while (km.length > 2 && km[1][0] < now - 10000) km.shift(); }
    const t = st.open.chart;
    if (t) {
      if (t.ticker !== m.ticker) return "waiting for Kalshi's result"; const q = sideOf(top, t.side); if (q.bid == null || price == null) return "holding, no buyers"; const cost = t.entry + (t.entryFee * 100) / t.count, gain = (q.bid - feeC(q.bid)) / cost - 1, why = cash(t, { price, bid: q.bid, gain, sig, left: ctx.left });
      if (!why) return `holding, ${gain >= 0 ? "up" : "down"} ${Math.abs(gain * 100).toFixed(0)}%`;
      const r = await brokers.chart.sell({ ticker: t.ticker, side: t.side, count: t.count - (t.sold || 0), limitCents: Math.max(1, Math.floor(q.bid - S.maxSellSlip)) }); if (!r.filled) return "selling";
      t.got = (t.got || 0) + (r.avg * r.filled) / 100; t.outFee = (t.outFee || 0) + r.feeDollars; t.sold = (t.sold || 0) + r.filled; if (t.sold >= t.count) { close("chart", why, t.got, t.outFee, (t.got * 100) / t.count); cr.wait = Date.now() + 10000; } else save(); return "sold: " + why;
    }
    const p10 = index.at(nowSec - 10), old = p10 == null || !m.strike ? null : fairUp({ price: p10, leftSec: ctx.left, strike: m.strike, sigma: ctx.sigma, gapMean: gap.mean, gapSd: gap.sd }), full = km.length > 2 && now - km[0][0] >= 8000;
    const c = (cr.read = read({ price, p5: index.at(nowSec - 5), p10, p30: index.at(nowSec - 30), sig, bg, leans: ctx.leans, worth: old == null ? null : (ctx.p0 - old) * 100, moved: full ? (ctx.pK - km[0][1]) * 100 : null, top }));
    const no = st.stopFile ? "stopped from the dashboard" : !c ? "reading the chart" : ctx.left < 45 ? "too close to the end" : ctx.bookAgeMs > L.maxBookAgeMs ? "Kalshi's price is old" : ctx.nFeeds < 2 ? "too few BTC feeds" : now < cr.wait ? "resting after a trade" : !c.buy ? c.why : null; if (no) return no;
    cr.wait = Date.now() + 3000; const b = await buy("chart", ctx, c.side, c.ask, { from: round(p10, 2), saw: { move: round(c.move, 1), burst: round(c.burst, 2), lag: round(c.lag, 1), tools: TOOLS.filter((_, i) => c.ok[i]).join(", "), left: Math.round(ctx.left) } }); return b ? "bought the move" : "missed: price ran";
  }

  // ---- the money-flow account: one bet a round against a spent push, held to the end ----
  st.flowRound = saved.flowRound || null; const money = createFlow({ get: flowGet, log: ev }); let flowBusy = false, flowDoing = "starting";
  async function flow(ctx, now = Date.now()) {
    const t = st.open.flow; if (t) return t.ticker === ctx.m?.ticker ? "holding to the end" : "waiting for Kalshi's result"; if (!ctx.ok || !ctx.top) return ctx.why || "reading";
    if (st.stopFile) return "stopped from the dashboard"; if (st.flowRound === ctx.m.ticker) return "already bet this round"; if (ctx.bookAgeMs > L.maxBookAgeMs) return "Kalshi's price is old";
    const c = call(money.st.last, ctx.top, ctx.left, now); if (!c.buy) return money.st.error ? "can't read Binance: " + money.st.error : c.why;
    const b = await buy("flow", ctx, c.side, c.ask, { saw: { flow: round(money.st.last.value, 2), dollars: Math.round(money.st.last.net), very: c.very, left: Math.round(ctx.left) } }); if (b) { st.flowRound = ctx.m.ticker; save(); } return b ? "bought against the push" : "missed: price ran";
  }

  // ---- the numbers at this instant ----
  function compute(now = Date.now()) {
    const m = kalshi.state.market; if (!m) return { ok: false, now, why: "no market" };
    const b = kalshi.book(m.ticker), top = b.top(), left = (m.closeMs - now) / 1000, nowSec = Math.floor(now / 1000), price = index.value(now), v = index.vol(nowSec);
    const mid = top.yesAsk != null && top.yesBid != null ? (top.yesAsk + top.yesBid) / 200 : null, ctx = { ok: false, now, m, top, left, price, sigma: v.sigma, pK: mid, spread: mid == null ? null : top.yesAsk - top.yesBid, bookAgeMs: now - b.updated, nFeeds: index.fresh(now).length };
    if (price == null) return { ...ctx, why: "BTC feeds not ready" }; if (!v.sigma) return { ...ctx, why: "learning how fast BTC is moving" }; if (!m.strike) return { ...ctx, why: "no target yet" };
    const closeSec = Math.floor(m.closeMs / 1000); let knownAvg = null, knownSecs = 0;
    if (left < 60) { knownSecs = clamp(nowSec - (closeSec - 60), 0, 60); if (knownSecs > 0) knownAvg = index.avg(closeSec - 60, nowSec); if (knownAvg == null) knownSecs = 0; }
    const sig$ = Math.max(v.sigma * price, 0.3); ctx.leans = leans(price, sig$, nowSec, b, mid, now); ctx.shift = shift(ctx.leans, st.votes, sig$);
    const f = (px) => fairUp({ price: px, knownAvg, knownSecs, leftSec: left, strike: m.strike, sigma: v.sigma, gapMean: gap.mean, gapSd: gap.sd }); ctx.p0 = f(price); ctx.p = f(price + ctx.shift); ctx.ok = true;
    return ctx;
  }
  const sideOf = (top, side) => (side === "yes" ? { bid: top.yesBid, ask: top.yesAsk } : { bid: top.noBid, ask: top.noAsk });
  const cheap = (ctx) => { let best = null; for (const side of ["yes", "no"]) { const { ask } = sideOf(ctx.top, side), c = side === "yes" ? ctx.p : 1 - ctx.p; if (ask == null || ask < L.minPriceCents || ask > L.maxPriceCents) continue; const edge = c * 100 - ask - feeC(ask); if (!best || edge > best.edge) best = { side, ask, chance: c, edge }; } return best; };

  // ---- the two accounts ----
  async function buy(name, ctx, side, ask, extra = {}, dollars = S.betDollars, count = Math.max(1, Math.floor((dollars * 100) / ask))) {
    const b = brokers[name], more = unit(name); if (b.cash < dollars * 1.1) { b.cash += more; b.start += more; ev({ event: "REFILL", account: name, start: b.start }); } // out of fake money: top up so the test goes on; the score still counts every loss
    const r = await brokers[name].buy({ ticker: ctx.m.ticker, side, count, limitCents: Math.min(99, ask + L.maxSlipCents) });
    if (!r.filled) { ev({ event: "MISS", account: name, side, ask, why: r.why || "price ran" }); return null; }
    const t = { account: name, ticker: ctx.m.ticker, closeMs: ctx.m.closeMs, side, count: r.filled, entry: r.avg, entryFee: r.feeDollars, t: Date.now(), best: ctx.price * (side === "yes" ? 1 : -1), ...extra };
    st.open[name] = t; ev({ event: "BUY", account: name, ticker: t.ticker, side, count: t.count, entry: round(t.entry, 2), left: round(ctx.left, 0), ...extra }); save(); return t;
  }
  function close(name, how, gotDollars, feeDollars, outCents) {
    const t = st.open[name]; if (!t) return; const pnl = gotDollars - feeDollars - (t.entry * t.count) / 100 - t.entryFee;
    const rec = { t: Date.now(), ticker: t.ticker, side: t.side, count: t.count, in: round(t.entry, 2), out: round(outCents, 2), pnl: round(pnl, 4), secs: Math.round((Date.now() - t.t) / 1000), how, green: name === "straight" ? !!t.green : undefined, saw: t.saw };
    st.closed[name].push(rec); delete st.open[name]; if (name === "straight" || name === "green") st.wait = Date.now() + S.cooldownSec * 1000; ev({ event: "CLOSED", account: name, ...rec }); save();
    if (name === "green") notifier.notify(`[fake money] ${pnl >= 0 ? "Won" : "Lost"} $${Math.abs(pnl).toFixed(2)}`, `${t.side === "yes" ? "Up" : "Down"} ${round(t.entry, 1)}c to ${round(outCents, 1)}c. ${how}`, 3, pnl >= 0 ? "white_check_mark" : "x");
    return rec;
  }
  // ---- Blend with the AI watcher: src/blend.mjs decides, this only lends it buy and sell ----
  const blend = createBlend({ index, gap, kalshi, st, ai, save, log: ev, maxBookAgeMs: L.maxBookAgeMs, saved: saved.blend, buy: (ctx, side, ask, count, extra) => buy("blend", ctx, side, ask, extra, BL.dollars, count),
    sell: async (t, bid, how) => { const r = await brokers.blend.sell({ ticker: t.ticker, side: t.side, count: t.count - (t.sold || 0), limitCents: Math.max(1, Math.floor(bid - 2)) }); if (!r.filled) return null; t.got = (t.got || 0) + (r.avg * r.filled) / 100; t.outFee = (t.outFee || 0) + r.feeDollars; t.sold = (t.sold || 0) + r.filled; return t.sold >= t.count ? close("blend", how, t.got, t.outFee, (t.got * 100) / t.count) : (save(), null); } }); let blendBusy = false;

  async function manage(ctx) {
    let act = null;
    for (const name of ["straight", "green"]) {
      const t = st.open[name]; if (!t || t.ticker !== ctx.m.ticker || ctx.price == null) continue; const q = sideOf(ctx.top, t.side); if (q.bid == null) continue;
      if (name === "straight" && !t.green && ctx.left > 30 && q.bid - feeC(q.bid) - t.entry - (t.entryFee * 100) / t.count > 0 && q.ask != null) { // the test turned green: now buy
        t.green = true; t.greenAt = Date.now(); const g = q.ask <= S.maxGreenAsk ? await buy("green", ctx, t.side, q.ask, { test: round(t.entry, 2) }) : null; if (!g) st.missed++; act = g ? "test turned green: bought" : "test turned green, but the price ran"; if (g) notifier.notify("[fake money] Bought", `${t.side === "yes" ? "Up" : "Down"} at ${round(g.entry, 1)}c. The test turned green.`, 3, "moneybag"); save(); }
      const w = { side: t.side === "yes" ? "UP" : "DOWN", best: t.best }, why = exit(w, ctx.price, q.bid / 100, ctx.left); t.best = w.best; if (!why) continue;
      const r = await brokers[name].sell({ ticker: t.ticker, side: t.side, count: t.count, limitCents: Math.max(1, Math.floor(q.bid - S.maxSellSlip)) }); if (!r.filled) continue;
      t.got = (t.got || 0) + (r.avg * r.filled) / 100; t.outFee = (t.outFee || 0) + r.feeDollars; t.sold = (t.sold || 0) + r.filled; if (t.sold >= t.count) { close(name, why, t.got, t.outFee, (t.got * 100) / t.count); act = "sold: " + why; } else save();
    }
    return act;
  }
  async function decide(ctx) {
    if (!ctx.m || !ctx.top) return ctx.why; const act = await manage(ctx); if (act) return act;
    if (st.open.straight || st.open.green) return st.open.green ? "holding while it moves" : "test trade running"; const c = ctx.ok ? cheap(ctx) : null;
    const no = st.stopFile ? "stopped from the dashboard" : !ctx.ok ? ctx.why : ctx.left < L.minSecondsLeft ? "too close to the end" : ctx.left > S.maxSecondsLeft ? "too early in the round" : ctx.bookAgeMs > L.maxBookAgeMs ? "Kalshi's price is old" : ctx.nFeeds < 2 ? "too few BTC feeds" : ctx.now < st.wait ? "resting after a trade" : !c ? "no price in range" : c.edge < S.minEdgeCents ? `nothing cheap (best ${c.edge.toFixed(1)}¢)` : null;
    if (no) { st.cheapAt = 0; return no; } if (!st.cheapAt) { st.cheapAt = ctx.now; return "looks cheap, checking"; } if (ctx.now - st.cheapAt < S.confirmMs) return "looks cheap, checking"; // must stay cheap, not a flicker
    st.cheapAt = 0; const t = await buy("straight", ctx, c.side, c.ask, { chance: round(c.chance, 3), edge: round(c.edge, 1) }); if (t) st.tests++; else st.wait = Date.now() + 3000; return t ? "test trade started" : "missed: price ran";
  }
  let lastEval = 0, timer = null;
  function trigger(recv = Date.now()) {
    const w = S.minDecisionIntervalMs - (Date.now() - lastEval); if (w > 0) { if (!timer) timer = setTimeout(() => { timer = null; trigger(recv); }, w); return; } if (st.busy) return;
    lastEval = Date.now(); const ctx = compute(); st.lastCtx = ctx; evalCount++; lat.eventToDecisionMs.push(Date.now() - recv); if (lat.eventToDecisionMs.length > 1000) lat.eventToDecisionMs.shift();
    if (ctx.ok && ctx.top && !cr.busy) { cr.busy = true; chart(ctx).then((d) => { cr.doing = d; }).catch((e) => ev({ event: "CHART_ERROR", error: e.message, at: e.stack?.split("\n")[1] })).finally(() => { cr.busy = false; }); }
    st.busy = true; decide(ctx).then((why) => { st.lastDecision = { t: Date.now(), why }; }).catch((e) => ev({ event: "ENGINE_ERROR", error: e.message, at: e.stack?.split("\n")[1] })).finally(() => { st.busy = false; });
  }

  // ---- once a second: grade the signals, measure the gap to Kalshi's index, settle leftovers ----
  let snap = null;
  function onSecond(sec) {
    const now = Date.now(); st.stopFile = !!platform.stopActive(); const m = kalshi.state.market, px = index.at(sec), ctx = st.lastCtx;
    money.tick(now); if (ctx && now - ctx.now < 1500 && !flowBusy) { flowBusy = true; flow(ctx, now).then((d) => { flowDoing = d; }).catch((e) => ev({ event: "FLOW_BET_ERROR", error: e.message })).finally(() => { flowBusy = false; }); }
    if (ctx && now - ctx.now < 1500 && !blendBusy) { blendBusy = true; blend.step(ctx).catch((e) => ev({ event: "BLEND_ERROR", error: e.message, at: e.stack?.split("\n")[1] })).finally(() => { blendBusy = false; }); }
    bg = backdrop(index.at, sec); if (!ctx || now - ctx.now > 1500) trigger(now);
    if (snap && sec - snap.sec >= H) { if (px != null && sec - snap.sec <= H + 1) snap.l.forEach((l, i) => grade(st.votes[i], l, px - snap.px)); snap = null; }
    if (!snap && px != null && ctx?.leans && now - ctx.now < 1500) snap = { sec, px, l: [...ctx.leans] };
    if (m && m.strike && !st.gapOpenDone[m.ticker]) { const o = Math.floor(m.closeMs / 1000) - 900, ours = index.avg(o - 60, o); if (ours != null) { gap.add("open", m.strike, ours); st.gapOpenDone[m.ticker] = true; } else if (sec - o > 120) st.gapOpenDone[m.ticker] = true; const k = Object.keys(st.gapOpenDone); if (k.length > 6) delete st.gapOpenDone[k[0]]; }
    for (const t of Object.values(st.open)) if (now > t.closeMs) settle(t.ticker); if (sec % 60 === 0) save();
  }
  async function settle(ticker) { // only if a sale never found a buyer: use Kalshi's official result
    if (st.settling[ticker]) return; st.settling[ticker] = true;
    for (let i = 0; i < 200; i++) { await new Promise((r) => setTimeout(r, 3000)); let res; try { res = await kalshi.marketResult(ticker); } catch { continue; } if (res.result !== "yes" && res.result !== "no") continue;
      for (const n of ["straight", "green", "chart", "flow", "blend"]) { const t = st.open[n]; if (!t || t.ticker !== ticker) continue; const won = t.side === res.result, left = t.count - (t.sold || 0); brokers[n].settle(ticker, res.result); close(n, won ? "won at the end" : "lost at the end", (t.got || 0) + (won ? left : 0), t.outFee || 0, (((t.got || 0) + (won ? left : 0)) * 100) / t.count); } break; }
    delete st.settling[ticker];
  }
  function score(name) {
    const c = st.closed[name], cents = c.map((x) => (x.pnl / x.count) * 100), per = c.map((x) => (x.pnl / (x.in * x.count)) * 10000), m = meanSd(per), h = Math.floor(per.length / 2), av = (a) => (a.length ? round(meanSd(a).mean, 2) : null), b = brokers[name];
    return { trades: c.length, won: c.filter((x) => x.pnl > 0).length, total: round(c.reduce((s, x) => s + x.pnl, 0), 2), balance: round(b.balance(), 2), start: b.start, centsEach: av(cents), pctEach: av(per), refills: Math.round(b.start / unit(name)) - 1, plusMinus: m.n > 1 ? round(1.96 * m.se, 2) : null, firstHalf: av(per.slice(0, h)), secondHalf: av(per.slice(h)), recent: c.slice(-15).reverse() };
  }
  // proven = 100+ trades, ahead after fees in both halves, and by more than luck explains
  function verdict(name = "green") { const g = score(name); return g.trades < 100 ? { ok: false, text: `${g.trades} of 100 trades so far` } : g.pctEach - g.plusMinus > 0 && g.firstHalf > 0 && g.secondHalf > 0 ? { ok: true, text: "ahead after fees, in both halves, by more than luck explains" } : { ok: false, text: g.pctEach > 0 ? "ahead, but it could still be luck" : "behind after fees" }; }
  return { st, gap, compute, trigger, onSecond, save, score, verdict, chart, flow, blend, money, flowState: () => ({ doing: flowDoing, value: round(money.st.last?.value ?? null, 2), net: money.st.last ? Math.round(money.st.last.net) : null, error: money.st.error }), chartState: () => ({ doing: cr.doing, tools: TOOLS.map((n, i) => ({ name: n, agrees: !!cr.read?.ok[i] })), side: cr.read?.side ?? null, move: round(cr.read?.move, 1), lag: round(cr.read?.lag, 1) }), decide, manage, settle, signals: () => SIGNALS.map((name, i) => ({ name, lean: round(st.lastCtx?.leans?.[i] ?? null, 2), checked: Math.round(st.votes[i].n), right: Math.round(st.votes[i].h), trust: round(trust(st.votes[i]), 2) })), latency: () => ({ eventToDecisionMsP50: percentile(lat.eventToDecisionMs, 0.5), decisions: evalCount, ...kalshi.latency() }) };
}
