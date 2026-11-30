#!/usr/bin/env node
// Checks the published defaults and the per-type pick/exit/missed-move rules.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { settleProxyFrom, rollingMedianBasis, pullbackSetup, zigzagSwings, swingLegTiming, traderNote, oppSignal, hedgeDecision, FEE, lateWindowCall, strikeChartConf, heavyBarCrossingStrike, lateBandConf, lateGapPracticeEntry, practiceGapHitRate, practiceFeeCents, LAG_CATCH, lagCatchEntry, lagCatchExit, lagHtfTrend, setPracticeEntriesEnabled, CHART_DIV, chartDivEntry, strikeReachable, pickFlowSource, sumFlow, flowPlainLabel, windowFlowSnapshot, sma, applyTradeToBars, carryForwardTo, build1sFromTrades, priceVsMa, bybitMaPanel, pickCandles1m, pickAggFlowNames, aggFlowSnapshot, sumBigPrints, sumLiqs, pushSignal, chartOnlyEntry, chartOnlyExit, lineRideTpBid, tfMaRead, chartRideState, CHART_ONLY, AGGR_MARKETS, marketOf, tradeNotionalUsd, sumFlowUsd, applyAggTradeTo5s, applyAggTradeTo1s, markLiqOn5s, markLiqOn1s, carryForward5s, carryForward1s, cvdSlopeFromBars, venueLead, leadVenueMove, BIG_PRINT_USD, BIG_IMBALANCE_USD, LIQ_MIN_USD } from "../pro-chart-reader.mjs";

const dir = path.dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(fs.readFileSync(path.join(dir, "..", "config.example.json"), "utf8"));
const T = cfg.betTypes;
setPracticeEntriesEnabled(true);
let fail = 0;
function ok(c, msg) { if (!c) { console.error("FAIL", msg); fail++; } else console.log("ok", msg); }

ok(!!T, "betTypes present");
ok(JSON.stringify(T.takeoff.require) === JSON.stringify(["futures", "momentum"]), "takeoff require futures+momentum");
ok(T.takeoff.chartHold === true, "takeoff chart hold");
ok(T.takeoff.exit && T.takeoff.exit.futuresReverse === true && T.takeoff.exit.futuresExitMove === 20, "takeoff exit: futures reverse $20");
ok(T.takeoff.exit.momentumFlip === true, "takeoff exit: momentum flip");
ok(JSON.stringify(T.ride.require) === JSON.stringify(["chartShape", "momentum", "futures"]), "ride require shape+momentum+futures");
ok(T.ride.maxAsk === 75, "ride maxAsk 75");
ok(T.ride.exit && T.ride.exit.chartShapeBreak && T.ride.exit.momentumFlip, "ride exit: shape break or momentum flip");
ok(T.ride.exit.flow5AndChartTurn && T.ride.exit.sellAt90NearExpiry, "ride also exits on 5s flow+chart turn, or 90c near expiry");
ok(JSON.stringify(T.swing.require) === JSON.stringify(["strikeBox", "momentum", "futures"]), "swing require box+momentum+futures");
ok(JSON.stringify(T.swing.advisory) === JSON.stringify(["flow", "pattern", "pro"]), "swing flow is advisory; pattern and pro are advisory too");
ok(T.swing.strikeMinConf === 0.9, "swing box floor 90%");
ok(T.swing.exit && T.swing.exit.boxBelowFloor && T.swing.exit.boxAgainst, "swing exit: box floor or against");
ok(JSON.stringify(T.flip.require) === JSON.stringify(["flipLearner", "momentum"]), "flip require learner+momentum");
ok(T.flip.flipMinConf === 0.85, "flip learner 85%");
ok(T.flip.exit && T.flip.exit.learnerBelow === 0.85 && T.flip.exit.learnerFlip, "flip exit: learner drops or flips");
ok(JSON.stringify(T.chartLag.require) === JSON.stringify(["chartLead"]), "chartLag is chart-lead only");
ok(T.chartLag.exit && T.chartLag.exit.kalshiCatchUp === true && T.chartLag.exit.bybitReverse === true, "chartLag exits when Kalshi catches up or Bybit reverses");
ok(cfg.chartSource === "bybit", "paper default chartSource is bybit");
ok(cfg.chartRevMove === 15, "chartRevMove default $15");
ok(JSON.stringify(T.turn.require) === JSON.stringify(["momFlip", "chartTurn"]), "turn require momFlip+chartTurn");
ok(JSON.stringify(T.turn.advisory) === JSON.stringify(["flow5", "divergence", "flowConfirm", "pattern", "pro"]), "turn advisory includes pattern and pro reader");
ok(cfg.turnSkipWait === true, "turnSkipWait skips the 60s rebuy wait");
ok(cfg.turnCooldownSec === 15 && cfg.turnMaxPerWindow === 2, "turn cooldown 15s and max 2 per window");
ok(cfg.turnBigMove === 40, "BIG turn needs a $40+ sustained move");
ok(cfg.bigTurnTakeProfitPct === 80 && cfg.bigTurnScalePct === 50 && cfg.bigTurnScaleProfitPct === 40, "BIG scale 50% at +40%, target +80%");
ok(cfg.bigTurnNearStrike === 20 && cfg.bigTurnTrailGive === 0.18, "BIG near-strike $20 and trail give-back 18%");
ok(cfg.shortTakeProfitCents === 6, "SHORT take-profit default 6c after fees (clears ~2x fee)");
ok(cfg.minPayoffRatio === 1 && T.takeoff.minPayoffRatio === 1.5 && T.ride.minPayoffRatio === 1.5 && T.turn.bigMinPayoffRatio === 1.5, "payoff floor 1.0 default, 1.5 for takeoff/ride/BIG turn");
ok(JSON.stringify(T.takeoff.advisory) === JSON.stringify(["pattern", "pro"]), "takeoff advisory pattern+pro");
ok(cfg.patternVote === true && cfg.proVote === true, "pattern and pro votes are on in paper defaults");
ok(T.turn.exit && T.turn.exit.momentumFlip && T.turn.exit.chartTurnAgainst && T.turn.exit.divergenceAgainst, "turn type-exit: momentum flip, chart turn against, or confirmed divergence against");
ok(cfg.divTurnEnabled === true && cfg.divFuturesMin === 15 && cfg.divMomMax === 5, "divergence: futures $15+ vs 1-min mom under $5");
ok(cfg.flowHeavyPct === 60 && cfg.flowHeavyPct60 === 55, "heavy flow confirm is 60% over 5s, 55% over 60s advisory");

// advisory must not be treated as a missing required box
function missingOf(type, boxes) {
  const miss = [];
  for (const s of type.require || []) if (boxes[s] !== "agree") miss.push(s);
  return miss;
}
ok(missingOf(T.swing, { strikeBox: "agree", momentum: "agree", futures: "agree", flow: "disagree" }).length === 0, "swing not blocked by advisory flow disagree");
ok(missingOf(T.takeoff, { futures: "agree", momentum: "disagree" }).includes("momentum"), "takeoff blocked when momentum disagrees");

// best edge wins
function best(opens) { return opens.filter((o) => o.ok).sort((a, b) => b.edge - a.edge)[0] || null; }
const pick = best([
  { name: "ride", ok: true, edge: 4 },
  { name: "takeoff", ok: true, edge: 9 },
  { name: "swing", ok: false, edge: 20 }
]);
ok(pick && pick.name === "takeoff", "best edge among ready types is takeoff (9c), not the blocked 20c swing");

// missed-move: closest type is the one with fewest missing boxes
function closest(rows) {
  const w = rows.slice().sort((a, b) => (a.missing || []).length - (b.missing || []).length);
  return w[0];
}
const c = closest([
  { name: "takeoff", missing: ["hold guard: only held 0.8s"] },
  { name: "swing", missing: ["strike box 30%", "futures held 0/10s"] },
  { name: "flip", missing: ["learner 5%", "momentum"] }
]);
ok(c.name === "takeoff", "missed-move closest type is takeoff (one missing box)");

// exit reasons (pure)
function exitWhy(type, st) {
  const ex = type.exit || {};
  if (ex.existing) return null;
  if (ex.futuresReverse && st.leadAgainst >= (ex.futuresExitMove || 20) && st.held >= (ex.futuresReverseHoldSec || 3)) return "futures reversed";
  if (ex.momentumFlip && st.momFlipped) return "momentum flipped";
  if (ex.chartShapeBreak && st.shapeAgainst) return "shape broke";
  if (ex.boxAgainst && st.boxAgainst) return "box crossed against";
  if (ex.boxBelowFloor && st.boxBelow) return "box below floor";
  if (ex.learnerFlip && st.learnerFlipped) return "learner flipped";
  if (ex.learnerBelow != null && st.learner < ex.learnerBelow) return "learner dropped";
  if (ex.kalshiCatchUp && st.caughtUp) return "Kalshi caught up";
  if (ex.bybitReverse && st.bybitRev) return "Bybit reversed";
  return null;
}
ok(exitWhy(T.takeoff, { leadAgainst: 22, held: 3.2, momFlipped: false }) === "futures reversed", "takeoff exits on $20 futures reverse held 3s");
ok(exitWhy(T.takeoff, { leadAgainst: 22, held: 1, momFlipped: true }) === "momentum flipped", "takeoff exits on momentum flip");
ok(exitWhy(T.ride, { shapeAgainst: true }) === "shape broke", "ride exits when shape breaks");
ok(exitWhy(T.swing, { boxBelow: true }) === "box below floor", "swing exits when box drops under 90%");
ok(exitWhy(T.flip, { learner: 0.6, learnerFlipped: false }) === "learner dropped", "flip exits when learner is under 85%");
ok(exitWhy(T.chartLag, { momFlipped: true, shapeAgainst: true }) === null, "chartLag does not cash out on shape/momentum alone");
ok(exitWhy(T.chartLag, { caughtUp: true }) === "Kalshi caught up", "chartLag exits when Kalshi converges to fair");
ok(exitWhy(T.chartLag, { bybitRev: true }) === "Bybit reversed", "chartLag exits when Bybit reverses");

ok(exitWhy(T.turn, { momFlipped: true }) === "momentum flipped", "turn type-exit on 1-min momentum flip (SHORT path)");

function isBigTurn(st) {
  return !!(st.net >= (st.need || 40) && st.agree && st.sustained && !st.choppy);
}
function scaleAction(st) {
  if (st.profitPct >= (st.tp || 80)) return "TP80";
  if (st.near && st.reverse) return "TRAIL_EXIT";
  if (!st.scaled && (st.profitPct >= (st.scaleNeed || 40) || (st.near && st.inProfit))) return st.count <= 2 ? "SCALE_OUT_FULL" : "SCALE_OUT";
  if (st.scaled && st.pnl != null && st.peakPnl > 0 && st.pnl <= Math.max(0, st.peakPnl * (1 - (st.trail || 0.18))) && st.pnl >= 0) return "TRAIL_EXIT";
  return null;
}
ok(isBigTurn({ net: 55, agree: true, sustained: true, choppy: false }), "BIG when $40+ move, signals agree, sustained, not choppy");
ok(!isBigTurn({ net: 20, agree: true, sustained: true, choppy: false }), "SHORT when the net move is small");
ok(!isBigTurn({ net: 55, agree: false, sustained: true, choppy: false }), "SHORT when futures/momentum/chart disagree");
ok(!isBigTurn({ net: 55, agree: true, sustained: true, choppy: true }), "SHORT when the tape is choppy");
ok(scaleAction({ profitPct: 85, count: 6 }) === "TP80", "BIG remaining cashes at +80%");
ok(scaleAction({ profitPct: 42, count: 6, scaled: false }) === "SCALE_OUT", "BIG scales 50% at +40% when size allows a split");
ok(scaleAction({ profitPct: 42, count: 2, scaled: false }) === "SCALE_OUT_FULL", "BIG 1-2 contracts cash fully at the scale trigger");
ok(scaleAction({ profitPct: 10, near: true, inProfit: true, count: 8, scaled: false }) === "SCALE_OUT", "BIG scales near the strike while in profit");
ok(scaleAction({ scaled: true, pnl: 0.5, peakPnl: 2, trail: 0.18 }) === "TRAIL_EXIT", "BIG trail exits after giving back ~18% of peak, still above breakeven");
ok(scaleAction({ scaled: true, pnl: -0.1, peakPnl: 2, trail: 0.18 }) === null, "BIG trail will not sell below breakeven after scale-out");
ok(scaleAction({ near: true, reverse: true, profitPct: 20, scaled: true }) === "TRAIL_EXIT", "BIG remaining exits if the turn reverses near the strike");

function divStrength(st) {
  const needF = st.needF || 15, maxM = st.maxM || 5, heavy = st.heavy || 60;
  const futDir = Math.abs(st.lead) >= needF ? Math.sign(st.lead) : 0;
  if (!futDir) return "none";
  const momSmall = Math.abs(st.mom) < maxM, opposite = !!(st.mom && Math.sign(st.mom) !== Math.sign(st.lead));
  if (!(momSmall || opposite)) return "none";
  const share = st.side === "down" ? st.sellPct : st.buyPct;
  if (share != null && (100 - share) >= heavy) return "veto";
  if (share != null && share >= heavy) return "strong";
  return "weak";
}
ok(divStrength({ lead: 22, mom: 2, buyPct: 66, side: "up" }) === "strong", "strong flip: big futures lead, small 1-min mom, heavy buy confirm");
ok(divStrength({ lead: -20, mom: 1, sellPct: 70, side: "down" }) === "strong", "strong flip the other way: heavy sell confirms down");
ok(divStrength({ lead: 22, mom: 2, buyPct: 51, side: "up" }) === "weak", "weak flip: divergence without heavy flow, needs a chart turn or smaller size");
ok(divStrength({ lead: 22, mom: 2, buyPct: 30, side: "up" }) === "veto", "veto: heavy flow is against the predicted flip");
ok(divStrength({ lead: 8, mom: 1, buyPct: 70, side: "up" }) === "none", "no divergence when futures lead is under $15");
ok(divStrength({ lead: 22, mom: 18, buyPct: 70, side: "up" }) === "none", "no divergence when 1-min momentum is already a large same-way number");
ok(divStrength({ lead: 22, mom: -8, buyPct: 62, side: "up" }) === "strong", "opposite-sign 1-min mom still counts as divergence");

function feeC(px){return Math.ceil(0.07*(px/100)*(1-px/100)*100-1e-9)}
function settlementPayoff(ask){
  const cost=ask+feeC(ask), win=100-cost, loss=cost;
  return {ratio: win/loss, win, loss, cost};
}
ok(settlementPayoff(40).ratio > 1, "40c contract held to settlement has reward/risk > 1");
ok(settlementPayoff(50).ratio < 1, "50c contract held to settlement has reward/risk < 1 (win is smaller than the loss after fees)");
ok(settlementPayoff(38).ratio >= 1.5, "ask around 38c is needed for a 1.5 payoff to settlement");

function expectancyOf(box){
  const n=box.n||0,w=box.w||0,l=box.l||0,winSum=box.winSum||0,lossSum=box.lossSum||0,pnl=box.pnl!=null?box.pnl:(winSum-lossSum);
  const avgWin=w?winSum/w:0,avgLoss=l?lossSum/l:0,exp=n?pnl/n:null,payoff=avgLoss>0?avgWin/avgLoss:null;
  return {n,w,l,wr:n?w/n:null,avgWin,avgLoss,exp,payoff,losing:n>=30&&exp!=null&&exp<0};
}
const ev=expectancyOf({n:40,w:16,l:24,winSum:160,lossSum:80,pnl:80});
ok(Math.abs(ev.exp-2)<1e-9 && Math.abs(ev.payoff-3)<1e-9 && ev.wr===0.4 && !ev.losing, "40% win rate with 3:1 payoff has +$2 expectancy (not a losing system)");
const ev2=expectancyOf({n:40,w:32,l:8,winSum:32,lossSum:80,pnl:-48});
ok(ev2.losing && ev2.payoff<1 && ev2.exp<0, "80% win rate with tiny wins and big losses is flagged losing (payoff < 1, negative expectancy)");


ok(!!T.pullback, "pullback type is in config.example");
ok(JSON.stringify(T.pullback.require) === JSON.stringify(["pullbackSetup"]), "pullback require pullbackSetup");
ok(T.pullback.minPayoffRatio === 1.5 && T.pullback.maxAsk === 45 && T.pullback.minAsk === 25, "pullback 1.5 payoff and 25-45c ask band");
ok(T.pullback.minLeft === 300 && T.pullback.pullbackMinTimeLeft === 300, "pullback needs 5 min left");
ok(T.pullback.pullbackMaxFrac === 0.5 && T.pullback.pullbackMinP === 0.4, "pullback depth 50% and P floor 40%");
ok(T.pullback.exit && T.pullback.exit.trendLineBreak && T.pullback.exit.proAgainst, "pullback exits on trend-line break or pro verdict against");
ok(cfg.basisWindowSec === 180, "basis window default 3 minutes (clamped 1-5)");

function exitWhy2(type, st) {
  const ex = type.exit || {};
  if (ex.trendLineBreak && st.lineBroke) return "trend line broke";
  if (ex.proAgainst && st.proAgainst) return "pro verdict flipped against";
  return exitWhy(type, st);
}
ok(exitWhy2(T.pullback, { lineBroke: true }) === "trend line broke", "pullback exits when the trend line breaks");
ok(exitWhy2(T.pullback, { proAgainst: true }) === "pro verdict flipped against", "pullback exits when the pro verdict flips against");
ok(exitWhy2(T.pullback, { momFlipped: true, shapeAgainst: true }) === null, "pullback does not cash out on momentum/shape alone");

ok(settleProxyFrom({ brti: 100, bybit: 180 }).px === 100, "official BRTI is the settle proxy when present");
ok(Math.abs(settleProxyFrom({ bybit: 180, usd: 100, basisMedian: 79 }).px - 101) < 1e-9, "proxy = Bybit minus smoothed basis");
ok(rollingMedianBasis([{ t: 0, b: 10 }, { t: 1, b: 80 }, { t: 2, b: 90 }], 2, 180000) === 80, "rolling median basis uses the middle sample");

const bars = [];
let t0 = 1_700_000_000;
for (let i = 0; i < 400; i++) {
  const s = Math.sin(i / 20) * 120;
  const o = 60000 + s, c = o + 2, h = Math.max(o, c) + 6, l = Math.min(o, c) - 6;
  bars.push({ t: t0, o, h, l, c, v: 1 }); t0 += 60;
}
const zz = zigzagSwings(bars);
ok(zz.legs.length >= 5, "zigzag finds multiple swing legs on a sine");
const st = swingLegTiming(bars, bars[bars.length - 1].t, { lookHours: 24 });
ok(st.current && st.typ && st.typ.same && st.typ.same.n >= 3, "swing-leg timing has a current leg and past same-direction stats");
ok(st.targets && (st.targets.fib50 != null), "swing-leg timing projects a 50% fib target");


ok(cfg.oppWhileHolding === true, "oppWhileHolding defaults on in config.example");
ok(cfg.oppMinConf === 70 && cfg.oppMaxTotalFraction === 0.045 && cfg.oppCooldownSec === 20 && cfg.oppMaxPerWindow === 1, "opposite-while-holding caps: conf 70, 4.5% total, 20s cooldown, 1 per window");
ok(cfg.nextWindowEnabled === true && cfg.nextWindowLeftSec === 150 && cfg.nextWindowMinConf === 65, "next-window defaults: on, 150s left, conf 65");

const note = traderNote({ candles1m: bars, now: bars[bars.length-1].t+60, closeTs: bars[bars.length-1].t+60+300, strike: 60000, price: bars[bars.length-1].c, yesAsk: 40, noAsk: 40, minPayoffRatio: 1 });
ok(note && note.text && /lean|50\/50|no lean/i.test(note.text), "trader note returns a short plain-English read");
ok(note.odds && note.call, "trader note has a structured call and odds");
ok(note.confirm && note.cancel, "trader note says what would confirm and cancel");

const hd = hedgeDecision({ oldSide: "up", oldCount: 10, oldEntry: 40, oldBid: 35, oldCost: 10*(0.40+FEE(0.40)), newAsk: 40, newCount: 8, pNew: 0.7 });
ok(hd && (hd.choice === "sell-and-reverse" || hd.choice === "hold-both") && hd.evA != null && hd.evB != null, "hedgeDecision returns a choice and both EVs");
const lock = hedgeDecision({ oldSide: "up", oldCount: 5, oldEntry: 40, oldBid: 40, oldCost: 5*(0.40+FEE(0.40)), newAsk: 40, newCount: 5, pNew: 0.5 });
ok(lock && lock.locked, "yes+no at 40c each locks a profit (cost under $1)");

const sig = oppSignal({ heldSide: "up", oppMinConf: 70, pro: { dir: -1, call: "below", conf: 80 }, extras: {} });
ok(sig.ok && sig.side === "down" && /pro reader/.test(sig.why), "oppSignal fires on a 80% pro flip against a held up");
ok(!oppSignal({ heldSide: "up", oppMinConf: 70, pro: { dir: -1, call: "below", conf: 60 } }).ok, "oppSignal does not fire under oppMinConf");


const sc = strikeChartConf(0.46);
ok(Math.abs(sc.touchHeuristic - 0.92) < 1e-9, "old touch heuristic doubled 46% to 92%");
ok(Math.abs(sc.tradeConf - 0.46) < 1e-9, "trade confidence stays at P(finish other side), not 92%");

const late20 = lateWindowCall({ left: 20, gap: 80, midUp: 0.54, paper: true, modelP: 0.20 });
ok(late20.active && late20.dir > 0 && late20.pUp > 0.5, "gap +$80 at 20s left must not produce Down");
ok(late20.pUp >= 0.80, "gap +$80 at 20s left is a high-confidence Up from the $80-150 band");
ok(late20.lockDir > 0, "gap +$80 late locks direction to Up");

const late300 = lateWindowCall({ left: 300, gap: 80, midUp: 0.54, paper: true, modelP: 0.20 });
ok(late300.active && late300.dir > 0 && late300.pUp > 0.5, "gap +$80 at 5 min left is still Up (Down only if the gap shrinks under $20)");
ok(late300.lockDir > 0, "direction lock is already on at 5 min for a $80 gap");

const late300small = lateWindowCall({ left: 300, gap: 10, midUp: 0.46, paper: true, modelP: 0.20 });
ok(late300small.active && late300small.lockDir === 0, "at 5 min, |gap| under $20 does not lock direction, so Down is allowed");
ok(late300small.pUp < 0.5, "gap +$10 at 5 min can stay Down when the model/market lean Down");

const stand = lateWindowCall({ left: 90, gap: 10, heavyCross: true, paper: true, modelP: 0.9, midUp: 0.55 });
ok(stand.standDown, "small gap + heavy 1m cross stands down");
ok(stand.conf != null && stand.conf <= 0.60 && !stand.lockDir, "stand-down is not a high-confidence call");

ok(!lateWindowCall({ left: 20, gap: 80, paper: false, modelP: 0.2 }).active, "late-window override is paper-only");

const hx = [];
for (let i = 0; i < 30; i++) hx.push({ t: 1000 + i * 60, o: 100, h: 110, l: 90, c: 105, v: 10 });
hx.push({ t: 1000 + 30 * 60, o: 100, h: 130, l: 80, c: 120, v: 30 });
ok(heavyBarCrossingStrike(hx, 100, 1000 + 30 * 60 + 10), "heavy 1m bar crossing the strike is detected");
ok(!heavyBarCrossingStrike(hx, 200, 1000 + 30 * 60 + 10), "a heavy bar that does not reach the strike is not a cross");
ok(lateBandConf(80).conf === 0.97, "$80 gap uses the $80-150 band (97%)");
ok(lateBandConf(79).conf === 0.87, "$79 gap uses the $40-80 band (87%)");



const lgEarly = lateGapPracticeEntry({ left: 400, gap: -112, ask: 50, paper: true });
ok(!lgEarly.ok, "no late-gap entry early (more than 5 min left)");

const lgOk = lateGapPracticeEntry({ left: 120, gap: -112, ask: 90, paper: true });
ok(lgOk.ok && lgOk.side === "down", "entry at -$112 with 2 min left and ask 90¢ (Down)");
ok(lgOk.edge >= 3, "that entry has at least 3¢ edge after fees");

const lgAsk99 = lateGapPracticeEntry({ left: 120, gap: -112, ask: 99, paper: true });
ok(!lgAsk99.ok, "no entry when ask 99¢");

const lgSmall = lateGapPracticeEntry({ left: 120, gap: 25, ask: 50, paper: true });
ok(!lgSmall.ok, "no entry with gap $25");

ok(!lateGapPracticeEntry({ left: 120, gap: -112, ask: 90, paper: false }).ok, "late-gap practice entry is paper-only");
ok(!lateGapPracticeEntry({ left: 120, gap: -112, ask: 90, paper: true, alreadyEntered: true }).ok, "one late-gap entry per window");
ok(!lateGapPracticeEntry({ left: 120, gap: -112, ask: 90, paper: true, quotesOk: false }).ok, "skip when Kalshi prices are missing/stale");
ok(!lateGapPracticeEntry({ left: 120, gap: -112, ask: 90, paper: true, standDown: true }).ok, "skip when stand-down is active");
ok(practiceGapHitRate(112, 120) === 0.969, "$80-150 band at 2 min uses the full 96.9% hit rate");
ok(practiceGapHitRate(112, 300) < 0.969, "hit rate is scaled conservatively at 5 min left");
ok(practiceFeeCents(90) === Math.ceil(0.07 * 0.9 * 0.1 * 100 - 1e-9), "taker fee 0.07·P·(1-P) in cents, rounded up");



const fl = [
  { t: 1000, sz: 2, buy: true, ex: "Bybit" },
  { t: 2000, sz: 0.5, buy: false, ex: "Bybit" },
  { t: 3000, sz: 10, buy: true, ex: "Coinbase" },
  { t: 4000, sz: 1, buy: false, ex: "Bybit spot" },
];
const s1 = sumFlow(fl, 0, 5000, ["Bybit"]);
ok(Math.abs(s1.buy - 2) < 1e-9 && Math.abs(s1.sell - 0.5) < 1e-9 && Math.abs(s1.cvd - 1.5) < 1e-9, "sumFlow CVD is buy minus sell on one source");
ok(sumFlow(fl, 0, 5000, ["Bybit"]).n === 2, "sumFlow does not mix Bybit and Bybit spot");
ok(pickFlowSource({ Bybit: 1000, "Bybit spot": 1000, Coinbase: 1000 }, 1000).key === "Bybit", "preferred source is Bybit spot when it is live");
ok(pickFlowSource({ "Bybit spot": 1000, Coinbase: 1000 }, 1000).key === "Bybit spot", "falls back to the Bybit spot chart stream if the other tag is stale");
ok(/Bybit unavailable/.test(pickFlowSource({ Coinbase: 1000 }, 1000).label) && pickFlowSource({ Coinbase: 1000 }, 1000).key === "Coinbase", "falls back to Coinbase and labels Bybit unavailable");
ok(pickFlowSource({ Bybit: 0 }, 20000).key == null, "no source when every feed is stale");
ok(flowPlainLabel({ cvd: -8, tot: 20, priceChg: -40 }) === "Sellers in control", "label: sellers in control when price and CVD fall together");
ok(flowPlainLabel({ cvd: 8, tot: 20, priceChg: 40 }) === "Buyers in control", "label: buyers in control when price and CVD rise together");
ok(flowPlainLabel({ cvd: 8, tot: 20, priceChg: -40 }) === "Price down but buyers absorbing (divergence)", "label: price down but buyers absorbing");
ok(flowPlainLabel({ cvd: 0.2, tot: 20, priceChg: -5 }) === "Balanced", "label: balanced when CVD is thin");
const snap = windowFlowSnapshot({
  trades: fl, liveAt: { Bybit: 5000 }, now: 5000, winStart: 0, priceStart: 60000, priceNow: 59900,
});
ok(snap.src.key === "Bybit" && Math.abs(snap.win.cvd - 1.5) < 1e-9, "window snapshot uses Bybit only and the window CVD");
const reset = sumFlow(fl, 3500, 5000, ["Bybit"]);
ok(reset.n === 0 && reset.cvd === 0, "flow resets: trades before the new window start are ignored");




const tA = { t: 10_000, p: 100, v: 1 }, tB = { t: 10_400, p: 102, v: 2 }, tC = { t: 13_000, p: 101, v: 0.5 };
const bars1s = build1sFromTrades([tA, tB, tC], 15_000);
ok(bars1s.length === 6 && bars1s[0].t === 10 && bars1s[5].t === 15, "1s builder makes a bar per second from 10s through now=15s");
ok(bars1s[0].o === 100 && bars1s[0].h === 102 && bars1s[0].l === 100 && bars1s[0].c === 102 && bars1s[0].v === 3, "two trades in the same second become one OHLCV bar");
ok(bars1s[1].c === 102 && bars1s[1].v === 0 && bars1s[1].carry === 1, "empty seconds carry the previous close with volume 0");
ok(bars1s[2].c === 102 && bars1s[2].carry === 1, "the gap before the next trade is carried, not skipped");
ok(bars1s[3].t === 13 && bars1s[3].o === 101 && bars1s[3].c === 101 && bars1s[3].v === 0.5 && !bars1s[3].carry, "a later trade opens a new 1s candle at the trade price");
ok(bars1s[4].carry === 1 && bars1s[5].carry === 1 && bars1s[5].c === 101, "carry-forward fills through the current second");

const live = [];
applyTradeToBars(live, { t: 20_000, p: 50, v: 1 }, 1, 100);
carryForwardTo(live, 22.4, 1, 100);
ok(live.length === 3 && live[2].t === 22 && live[2].c === 50 && live[2].carry === 1, "carryForwardTo fills completed and current empty seconds");
applyTradeToBars(live, { t: 22_100, p: 51, v: 2 }, 1, 100);
ok(live[2].o === 51 && live[2].c === 51 && live[2].v === 2 && !live[2].carry, "first trade in a carried second resets the open to that trade");

const closes = [1, 2, 3, 4, 5, 6];
ok(sma(closes, 5) === 4, "SMA5 of 1..6 is the mean of 2..6");
ok(sma(closes, 20) == null, "SMA20 is null until 20 closes exist (Bybit-style)");

const maBars = [];
for (let i = 0; i < 20; i++) maBars.push({ t: 100 + i, o: 10 + i, h: 10 + i, l: 10 + i, c: 10 + i, v: 1 });
const pan = bybitMaPanel(maBars, 119, { periodSec: 1, src: "Bybit publicTrade.BTCUSDT" });
ok(pan.ready && pan.ma5 === 27 && pan.ma10 === 24.5 && pan.ma20 === 19.5, "1s MA5/10/20 are simple averages of the last 5/10/20 closes");
ok(pan.vs5.diff === (29 - 27) && /above/.test(pan.vs5.text), "price vs MA5 is close minus MA5");
ok(pan.stack === 1 && pan.dir === 1, "MA5>MA10>MA20 is stacked up");
ok(bybitMaPanel(maBars.slice(-10), 119, { periodSec: 1 }).ma20 == null, "MA20 stays blank on a 10-bar seed");

const byb = [];
for (let i = 0; i < 8; i++) byb.push({ t: i * 60, o: 1, h: 1, l: 1, c: 1, v: 1 });
const cb = [];
for (let i = 0; i < 40; i++) cb.push({ t: i * 60, o: 9, h: 9, l: 9, c: 9, v: 1 });
const pick1m = pickCandles1m({ bybitKlines: byb, proBars: cb, proSrc: "coinbase spot", coinbase: cb });
ok(pick1m.src === "bybit spot" && pick1m.fallback === false && pick1m.bars === byb, "1m series prefers Bybit even when Coinbase has more bars");
const pickFb = pickCandles1m({ bybitKlines: [], proBars: cb, proSrc: "coinbase spot", coinbase: cb });
ok(pickFb.fallback && pickFb.src === "coinbase spot", "1m series falls back to Coinbase and labels it when Bybit is empty");

const vsDown = priceVsMa(90, 100);
ok(vsDown.diff === -10 && /below/.test(vsDown.text), "price vs MA reports below when the close is under the average");



ok(cfg.practiceOtherModes === false, "other modes default off in config.example");
ok(CHART_ONLY.maxAsk === 50 && CHART_ONLY.tpNetCents === 0 && CHART_ONLY.stopCents === 15 && CHART_ONLY.minHoldSec === 60 && CHART_ONLY.turnConfirmSec === 8 && CHART_ONLY.turnMinUsd === 0 && CHART_ONLY.entryMa[0] === 5 && CHART_ONLY.exitMa[0] === 5, "chart-only ride: 50c cap, no fixed TP, 15c hard stop, 60s min hold, 8s confirmed turn");

ok(AGGR_MARKETS.length === 16, "aggr.trade layout has 16 markets");
ok(marketOf("Binance futures") && marketOf("Binance futures").id === "BINANCE_FUTURES:btcusdt", "old 'Binance futures' alias maps to the linear perp id");
ok(marketOf("Bybit") == null, "Bybit spot is not an alias of Bybit linear, so it is not double-counted in agg CVD");
ok(Math.abs(tradeNotionalUsd({ ex: "BINANCE_FUTURES:btcusd_perp", sz: 10, px: 60000 }) - 1000) < 1e-9, "Binance COIN-M notional is contracts × $100, not × price");
ok(Math.abs(tradeNotionalUsd({ ex: "BYBIT:BTCUSD", sz: 5000, px: 60000 }) - 5000) < 1e-9, "Bybit inverse notional is already USD");
ok(Math.abs(tradeNotionalUsd({ ex: "OKEX:BTC-USD-SWAP", sz: 2, px: 60000 }) - 200) < 1e-9, "OKX USD-SWAP notional is contracts × $100");
ok(Math.abs(tradeNotionalUsd({ ex: "OKEX:BTC-USDT-SWAP", sz: 10, px: 60000 }) - 6000) < 1e-9, "OKX USDT-SWAP notional is contracts × 0.01 BTC × price");
ok(Math.abs(tradeNotionalUsd({ ex: "BITMEX:XBTUSD", sz: 100, px: 60000 }) - 100) < 1e-9, "BitMEX XBTUSD notional is $1 per contract");
ok(Math.abs(tradeNotionalUsd({ ex: "BITMEX:XBTUSDT", sz: 1_000_000, px: 60000 }) - 60000) < 1e-9, "BitMEX XBTUSDT notional is size × 0.000001 BTC × price");
ok(Math.abs(tradeNotionalUsd({ ex: "DERIBIT:BTC-PERPETUAL", sz: 1500, px: 60000 }) - 1500) < 1e-9, "Deribit inverse amount is already USD");
ok(Math.abs(tradeNotionalUsd({ ex: "BINANCE:btcusdt", sz: 0.5, px: 60000 }) - 30000) < 1e-9, "linear/spot notional is size × price");

const liveAll = {};
for (const m of AGGR_MARKETS) liveAll[m.id] = 1000;
liveAll["Bybit"] = 1000;
liveAll["Bybit spot"] = 1000;
liveAll["Bybit futures"] = 1000;
liveAll["Binance.US"] = 1000;
liveAll["OKX"] = 1000;
const aggNames = pickAggFlowNames(liveAll, 1000, 5000);
ok(aggNames.n === 16 && aggNames.total === 16, "all 16 layout markets are selected when live");
ok(aggNames.names.includes("BYBIT:BTCUSDT") && !aggNames.names.includes("Bybit") && !aggNames.names.includes("Bybit futures"), "aliases collapse to one id; Bybit spot is excluded");
ok(!aggNames.names.includes("Binance.US") && !aggNames.names.includes("OKX"), "Binance.US and OKX spot are not in the 16-market set");

const flAgg = [
  { t: 1000, sz: 2, buy: true, ex: "Bybit futures", px: 100, usd: 200 }, // alias of BYBIT:BTCUSDT
  { t: 1000, sz: 9, buy: true, ex: "Bybit", px: 100, usd: 900 }, // spot, must not count
  { t: 1100, sz: 1, buy: false, ex: "BINANCE:btcusdt", px: 100, usd: 100 },
  { t: 1200, sz: 2, buy: true, ex: "COINBASE:BTC-USD", px: 100, usd: 200 },
];
const liveFew = { "BYBIT:BTCUSDT": 1200, "Bybit futures": 1200, Bybit: 1200, "BINANCE:btcusdt": 1200, "COINBASE:BTC-USD": 1200 };
const ags = aggFlowSnapshot({ trades: flAgg, liveAt: liveFew, now: 1200, winStart: 0 });
ok(Math.abs(ags.win.cvd - 300) < 1e-9, "agg USD CVD counts Bybit linear (via alias) + Binance + Coinbase (200-100+200=300), not Bybit spot");
ok(ags.spot && Math.abs(ags.spot.cvd - 100) < 1e-9 && ags.perp && Math.abs(ags.perp.cvd - 200) < 1e-9, "spot vs perp CVD are split (Coinbase 200 + Binance spot -100, Bybit linear +200)");
ok(ags.slope5 && ags.slope30 && ags.unit === "usd", "snapshot includes 5s/30s USD CVD slopes");

const bigsBtc = sumBigPrints([
  { t: 1000, sz: 2, buy: true, ex: "Bybit" },
  { t: 1100, sz: 0.4, buy: true, ex: "Bybit" },
  { t: 1200, sz: 1.6, buy: false, ex: "Binance" },
], 0, 2000, ["Bybit", "Binance"], 1.5);
ok(bigsBtc.n === 2 && bigsBtc.nBuy === 1 && bigsBtc.nSell === 1 && Math.abs(bigsBtc.cvd - 0.4) < 1e-9, "legacy big prints still count only trades >= 1.5 BTC when minSz is in BTC");

const bigsUsd = sumBigPrints([
  { t: 1000, usd: 400000, buy: true, ex: "BYBIT:BTCUSDT" },
  { t: 1100, usd: 80000, buy: true, ex: "BYBIT:BTCUSDT" },
  { t: 1200, usd: 150000, buy: false, ex: "BINANCE:btcusdt" },
], 0, 2000, ["BYBIT:BTCUSDT", "BINANCE:btcusdt"], 100000);
ok(bigsUsd.n === 2 && bigsUsd.nBuy === 1 && bigsUsd.nSell === 1 && Math.abs(bigsUsd.cvd - 250000) < 1e-9 && bigsUsd.imbalance === true, "USD big prints count >= $100k and flag imbalance at $250k net");

const liqBtc = sumLiqs([
  { t: 1000, sz: 3, buy: false, ex: "Bybit futures" },
  { t: 1100, sz: 1, buy: true, ex: "Binance futures" },
], 0, 2000, 1);
ok(liqBtc.n === 2 && liqBtc.dir === -1 && Math.abs(liqBtc.cvd - (-2)) < 1e-9, "legacy liq spike: sell (long liq) minus buy (short squeeze) in BTC");

const liqUsd = sumLiqs([
  { t: 1000, usd: 200000, buy: false, ex: "BYBIT:BTCUSDT" },
  { t: 1100, usd: 40000, buy: true, ex: "BINANCE_FUTURES:btcusdt" },
  { t: 1200, usd: 80000, buy: true, ex: "BITMEX:XBTUSD" },
], 0, 2000, 50000);
ok(liqUsd.n === 2 && liqUsd.dir === -1 && Math.abs(liqUsd.cvd - (-120000)) < 1e-9, "USD liqs ignore prints under $50k; sell (longs liquidated) minus buy (shorts squeezed)");

const psOk = pushSignal({ side: "down", cvdWin: -4, cvd1m: -1, mom: { dir: -1, move: -8 } });
ok(psOk.ok, "push agrees when agg CVD and 1s momentum are both down (legacy window/1-min path)");
const psOpp = pushSignal({ side: "down", cvdWin: -4, cvd1m: -1, mom: { dir: -1, move: -8 }, big: { n: 2, dir: 1, cvd: 5 } });
ok(!psOpp.ok, "push is rejected when big prints oppose the side");
const psBoost = pushSignal({ side: "down", cvdWin: -4, cvd1m: -1, mom: { dir: -1, move: -8 }, liq: { n: 1, dir: -1, cvd: -3 } });
ok(psBoost.ok && psBoost.boost, "agreeing liquidation spike boosts the push, it does not replace CVD");
const psSlope = pushSignal({ side: "up", cvdSlope5: 80000, cvdSlope30: 400000, mom: { dir: 1, move: 6 } });
ok(psSlope.ok, "push agrees when 5s and 30s USD CVD slopes and 1s momentum are all up");
const psSlopeNo = pushSignal({ side: "up", cvdSlope5: 80000, cvdSlope30: -1000, mom: { dir: 1, move: 6 } });
ok(!psSlopeNo.ok, "push is rejected when 30s CVD slope disagrees");
const psImb = pushSignal({ side: "up", cvdSlope5: 1, cvdSlope30: 1, mom: { dir: 1, move: 6 }, big: { n: 3, dir: -1, cvd: 300000 } });
ok(!psImb.ok, "push is rejected when last-30s big-trade imbalance of $250k+ opposes the side");
const psLiqUp = pushSignal({ side: "up", cvdSlope5: 1, cvdSlope30: 1, mom: { dir: 1, move: 6 }, liq: { n: 1, dir: 1, cvd: 80000 } });
ok(psLiqUp.ok && /shorts liquidated/.test(psLiqUp.boostWhy), "shorts liquidated boost an Up push");

const bars5 = [];
applyAggTradeTo5s(bars5, { t: 10_000, p: 100, usd: 50, buy: true, ex: "BINANCE:btcusdt" }, 50);
applyAggTradeTo5s(bars5, { t: 12_000, p: 102, usd: 25, buy: false, ex: "BINANCE:btcusdt" }, 50);
ok(bars5.length === 1 && bars5[0].t === 10 && bars5[0].o === 100 && Math.abs(bars5[0].c - (100*50+102*25)/75) < 1e-9 && bars5[0].last === 102 && bars5[0].v === 75 && bars5[0].vBuy === 50 && bars5[0].vSell === 25, "5s agg bar buckets 10s and 12s into the t=10 bar; close is USD VWAP, last is the last print");
applyAggTradeTo5s(bars5, { t: 21_000, p: 101, usd: 10, buy: true, ex: "BINANCE:btcusdt" }, 50);
ok(bars5.length === 3 && bars5[1].carry === 1 && Math.abs(bars5[1].c - (100*50+102*25)/75) < 1e-9 && bars5[2].t === 20, "empty 5s buckets carry the prior VWAP close");
markLiqOn5s(bars5, { t: 21_000, usd: 80000, buy: true, px: 101, ex: "BYBIT:BTCUSDT" }, 50);
ok(bars5[2].liqUsd === 80000 && bars5[2].liqBuy === 80000, "liquidation markers attach to the 5s bar");
carryForward5s(bars5, 30, 50);
ok(bars5[bars5.length - 1].t === 30 && bars5[bars5.length - 1].carry === 1, "5s series carries forward to now");

const lead = venueLead({ Binance: { last: 40, t: 1000, n: 3 }, Coinbase: { last: 12, t: 1000, n: 3 }, stale: { last: 1, t: 0, n: 1 } }, 1000, 500);
ok(lead && lead.ex === "Coinbase" && lead.lag === 12, "venue lead is the fresh feed with the lowest lag");
const lvm = leadVenueMove({ lead, pxNow: 90100, pxThen: 90120, minMove: 5 });
ok(lvm.dir === -1 && lvm.ex === "Coinbase" && lvm.move === -20, "lead venue move is down when that venue dropped $20");

const agg1 = [];
applyAggTradeTo1s(agg1, { t: 1000, p: 100, usd: 50, buy: true, ex: "BINANCE:btcusdt" }, 1800);
applyAggTradeTo1s(agg1, { t: 1400, p: 106, usd: 50, buy: false, ex: "BINANCE:btcusdt" }, 1800);
ok(agg1.length === 1 && agg1[0].t === 1 && agg1[0].o === 100 && agg1[0].h === 106 && agg1[0].l === 100 && Math.abs(agg1[0].c - 103) < 1e-9 && agg1[0].last === 106 && agg1[0].v === 100, "1s agg close is the USD-notional VWAP; last print is kept separately");
applyAggTradeTo1s(agg1, { t: 3500, p: 104, usd: 20, buy: true, ex: "BINANCE:btcusdt" }, 1800);
ok(agg1.length === 3 && agg1[1].carry === 1 && agg1[1].c === 103 && agg1[2].t === 3, "empty 1s buckets carry the prior VWAP close");
markLiqOn1s(agg1, { t: 3500, usd: 80000, buy: true, px: 104, ex: "BYBIT:BTCUSDT" }, 1800);
ok(agg1[2].liqUsd === 80000 && agg1[2].liqBuy === 80000, "liquidation markers attach to the 1s bar");
carryForward1s(agg1, 6, 1800);
ok(agg1[agg1.length - 1].t === 6 && agg1[agg1.length - 1].carry === 1, "1s series carries forward to now");
ok(Math.abs(cvdSlopeFromBars(agg1, 5) - 20) < 1e-9, "CVD slope over last 5 one-second bars is sum of vBuy-vSell");

// Build a clean down aggregated 1s stack + slope + price below, USD CVD on the bars, patterns
function barsDown(n, start, step, period, usdEach) {
  const out = [];
  let c = start;
  const u = usdEach == null ? 1 : usdEach;
  for (let i = 0; i < n; i++) {
    c -= step;
    const t = 1_000_000 + i * period;
    out.push({ t, o: c + step * 0.4, h: c + step * 0.5, l: c - step * 0.2, c, v: u, vBuy: 0, vSell: u });
  }
  return out;
}
const b1s = barsDown(150, 60000, 8, 1, 25000); // 150s falling $8/s — strong down trend for 30/60/120 MAs
const askDown = 45;
const co = chartOnlyEntry({
  paper: true, barsAgg1s: b1s,
  askUp: 40, askDown, quotesOk: true,
});
ok(co.ok && co.side === "down" && co.ask === 45 && co.source === "aggr", "chart-only enters Down from aggregated 1s MAs, 1s-bar CVD slopes, and patterns — no Bybit 1m/higher TF required");
ok(/source=aggr/.test(co.why), "entry reason notes source=aggr");
ok(!chartOnlyEntry({ paper: true, barsAgg1s: b1s, askUp: 40, askDown: 51, quotesOk: true }).ok, "ask 51c is rejected (50c low-ask cap; strike gap is not used to pick a side)");
ok(!chartOnlyEntry({ paper: false, barsAgg1s: b1s, askDown: 45, quotesOk: true }).ok, "chart-only is paper-only");
ok(!chartOnlyEntry({ paper: true, barsAgg1s: b1s, askDown: 45, quotesOk: true, lead: { dir: 1, move: 20, ex: "Coinbase" } }).ok, "lead venue moving strongly against the signal rejects the entry");
const coLead = chartOnlyEntry({ paper: true, barsAgg1s: b1s, askDown: 45, quotesOk: true, lead: { dir: -1, move: -12, ex: "Coinbase" } });
ok(coLead.ok && /lead venue/.test(coLead.why), "agreeing lead venue is noted, it does not replace the aggregated signal");
const upHigher = barsDown(20, 50000, -15, 60, 1);
const coIgnore = chartOnlyEntry({ paper: true, barsAgg1s: b1s, bars1m: upHigher, bars5m: upHigher, bars15m: upHigher, bars30m: upHigher, askDown: 45, quotesOk: true });
ok(coIgnore.ok, "Bybit 1m/5m/15m/30m bars are ignored — they cannot block an aggregated 1s signal");

const stillDown = barsDown(150, 60000, 8, 1, 25000);
const now = 1_000_000_000;
const justIn = { side: "down", entry: 40, peak: 50, t: now - 20_000, entryPx: 59000 };
const longIn = { side: "down", entry: 40, peak: 70, t: now - 120_000, entryPx: 59000 };
const exStop = chartOnlyExit({ pos: { side: "down", entry: 50, peak: 50, t: now - 5_000 }, bid: 35, barsAgg1s: stillDown, now });
ok(exStop.exit && exStop.ev === "STOP", "hard disaster stop fires at entry - 15c even before the minimum hold");
const exNoScratch = chartOnlyExit({ pos: justIn, bid: 39, barsAgg1s: stillDown, now });
ok(!exNoScratch.exit, "no fixed small take-profit — a small bid pop does not force an exit");
const upTrend = barsDown(150, 50000, -8, 1, 25000); // rising $8/s
const upBarsSellCvd = upTrend; // still vSell, CVD with a down position
const exMaOnly = chartOnlyExit({ pos: { ...longIn, peak: 50 }, bid: 48, barsAgg1s: upBarsSellCvd, now });
ok(!exMaOnly.exit, "MA flip alone does not exit a ride while CVD is still with the position");
const upBarsBuy = upTrend.map((b) => Object.assign({}, b, { vBuy: b.v, vSell: 0 }));
const exEarlyTurn = chartOnlyExit({ pos: { ...longIn, t: now - 20_000, entryPx: 50000 }, bid: 48, barsAgg1s: upBarsBuy, now });
ok(!exEarlyTurn.exit, "chart-turn is blocked until the minimum hold (60s+) even if the short-term chart has flipped");
const exNoMove = chartOnlyExit({ pos: { ...longIn, peak: 50, entryPx: upBarsBuy[upBarsBuy.length-1].c - 2 }, bid: 48, barsAgg1s: upBarsBuy, now, cfg: { turnMinUsd: 15 } });
ok(!exNoMove.exit, "chart-turn requires a meaningful price move against the entry, not a $2 wiggle");
const exBoth = chartOnlyExit({ pos: { ...longIn, peak: 50, entryPx: 50000 }, bid: 48, barsAgg1s: upBarsBuy, now });
ok(exBoth.exit && exBoth.ev === "EXIT" && /turned/.test(exBoth.why), "exit after min hold when slower MAs+CVD stay flipped and price has moved against entry");
const exTrailEarly = chartOnlyExit({ pos: { ...longIn, t: now - 20_000 }, bid: 60, barsAgg1s: stillDown, now });
ok(!exTrailEarly.exit, "trail is also blocked until the minimum hold; only the 15c hard stop can exit early");
const exTrail = chartOnlyExit({ pos: longIn, bid: 60, barsAgg1s: stillDown, now });
ok(exTrail.exit && exTrail.ev === "TRAIL", "trail exit after the minimum hold when bid gives back 10c from peak");
const exHold = chartOnlyExit({ pos: longIn, bid: 68, left: 20, barsAgg1s: stillDown, now });
ok(!exHold.exit && exHold.holdToSettle, "still pushing in the last 30s: hold to settlement instead of trailing out");
const exTrailArmed = chartOnlyExit({ pos: { side: "up", entry: 40, peak: 43, t: now - 120_000, entryPx: upBarsBuy[upBarsBuy.length-1].c }, bid: 41, barsAgg1s: upBarsBuy, now });
ok(!exTrailArmed.exit, "trail does not arm until peak is at least 4c above entry");


const lgTooEarly = lateGapPracticeEntry({ left: 240, gap: -112, ask: 90, paper: true });
ok(!lgTooEarly.ok && /3 minutes/.test(lgTooEarly.why||''), "late-gap does not enter before the last 3 minutes (5-min window lost money on the recorder)");

ok(LAG_CATCH.moveUsd === 30 && LAG_CATCH.winSec === 3 && LAG_CATCH.stopCents === 0 && LAG_CATCH.htfMa[0] === 30 && LAG_CATCH.htfMa[2] === 120 && LAG_CATCH.htfConfirmSec === 20 && !LAG_CATCH.tpCents, "lag catch-up: $30 in 3s, no price stop, exit only on a sustained 30/60/120s trend reversal, otherwise hold to settlement");
function jumpBars(n, start, step, buyUsd) {
  const out = [];
  let t = 1_700_000_000, px = start;
  for (let i = 0; i < n; i++) {
    const buy = step > 0;
    out.push({ t, o: px, h: px + Math.abs(step), l: px - 1, c: px + step, v: buyUsd, vBuy: buy ? buyUsd : 0, vSell: buy ? 0 : buyUsd });
    px += step; t += 1;
  }
  return out;
}
const upJump = jumpBars(10, 58000, 12, 30000); // $12/s → $36 in 3s, buy burst $90k
const lagOk = lagCatchEntry({ paper: true, barsAgg1s: upJump, askUp: 40, askDown: 60, midNow: 40, midPrev: 40, left: 400 });
ok(lagOk.ok && lagOk.side === "up" && /lag catch-up/.test(lagOk.why), "lag catch-up buys Up when BTC jumps $30+ in 3s with a buy burst and Kalshi has not moved");
ok(!lagCatchEntry({ paper: true, barsAgg1s: upJump, askUp: 40, askDown: 60, midNow: 48, midPrev: 40, left: 400 }).ok, "lag catch-up stands down when Kalshi already repriced");
const noBurst = jumpBars(10, 58000, 12, 1000);
ok(!lagCatchEntry({ paper: true, barsAgg1s: noBurst, askUp: 40, askDown: 60, midNow: 40, midPrev: 40, left: 400 }).ok, "lag catch-up requires a CVD burst, not a thin spike");
ok(!lagCatchEntry({ paper: false, barsAgg1s: upJump, askUp: 40, askDown: 60, midNow: 40, midPrev: 40, left: 400 }).ok, "lag catch-up is paper-only");
const nowL = 2_000_000_000;
const lagPosEarly = { side: "up", entry: 40, t: nowL - 8_000, entryPx: 58000 };
ok(!lagCatchExit({ pos: lagPosEarly, bid: 48, now: nowL, barsAgg1s: upJump }).exit, "lag catch-up does not take a quick +8c — it holds the push");
ok(!lagCatchExit({ pos: lagPosEarly, bid: 24, now: nowL, barsAgg1s: upJump }).exit, "no price stop: a −16c dip is not an exit if the trend is still up");
ok(!lagCatchExit({ pos: lagPosEarly, bid: 1, now: nowL, barsAgg1s: upJump, cfg: { holdToSettleOnly: true } }).exit, "pure hold-to-settle never exits early, even at a 1c bid");
// Long uptrend, then a short pullback that makes a new low but does not flip 30/60/120
const htfUpTrend = jumpBars(150, 58000, 2, 30000); // +$2/s for 150s
const pullback = htfUpTrend.concat(jumpBars(15, 58000+150*2, -3, 20000)); // new lows, MAs still up
const lagPosHeld = { side: "up", entry: 40, t: nowL - 200_000, entryPx: 58000 };
ok(!lagCatchExit({ pos: lagPosHeld, bid: 20, now: nowL, barsAgg1s: pullback }).exit, "a pullback / new low is held while the 30/60/120s trend is still up");
// Genuine reversal: long uptrend then a long downtrend that flips the 30/60/120 stack for 20s
const upThenRev = jumpBars(80, 58000, 3, 30000).concat(jumpBars(90, 58000+80*3, -3, 40000));
const exRev = lagCatchExit({ pos: lagPosHeld, bid: 20, now: nowL, barsAgg1s: upThenRev });
ok(exRev.exit && exRev.ev === "EXIT" && /trend reversed/.test(exRev.why), "exit only when the 30/60/120s aggregated trend has reversed and stayed reversed for 20s");
ok(!lagCatchExit({ pos: lagPosHeld, bid: 20, now: nowL, barsAgg1s: upThenRev, cfg: { holdToSettleOnly: true } }).exit, "pure hold-to-settle does not take the trend-reversal exit either");
ok(!lagCatchExit({ pos: lagPosHeld, bid: 55, now: nowL, left: 20, barsAgg1s: htfUpTrend }).exit && lagCatchExit({ pos: lagPosHeld, bid: 55, now: nowL, left: 20, barsAgg1s: htfUpTrend }).holdToSettle, "if the higher-timeframe trend is intact, hold to settlement");

ok(CHART_DIV.pushUsd === 20 && CHART_DIV.pushSec === 30 && CHART_DIV.maxAsk === 50 && CHART_DIV.needMa === true && CHART_DIV.hardGap === 400, "chart divergence: $20/30s sustained push, cheap ask ≤50c, MAs required, never fade a $400 late gap");
ok(strikeReachable({ px: 60000, strike: 59900, side: "up", left: 120, vel: 1, vol1s: 2 }).ok, "already above the strike is reachable for Up");
ok(!strikeReachable({ px: 59600, strike: 60000, side: "up", left: 120, vel: 0.2, vol1s: 1 }).ok, "a $400 Up gap with 2 minutes left is rejected");
ok(!strikeReachable({ px: 60400, strike: 60000, side: "down", left: 90, vel: 0.5, vol1s: 2 }).ok, "a $400 Down gap late is rejected");
const easy = strikeReachable({ px: 59950, strike: 60000, side: "up", left: 180, vel: 1, vol1s: 2 });
ok(easy.ok && easy.needed === 50, "a $50 gap with ~$1/s push and 3 minutes left is within reach");
// clear up-push bars ($1.2/s for 40s, buy burst, stacked MAs) ending well below strike would be rejected; above/near strike + cheap Up ask should pass
function trendBars(n, start, step, buyUsd) {
  const out = [];
  let t = 1_700_000_000, px = start;
  for (let i = 0; i < n; i++) {
    const buy = step > 0;
    out.push({ t, o: px, h: px + Math.abs(step), l: px - 1, c: px + step, v: buyUsd, vBuy: buy ? buyUsd : 0, vSell: buy ? 0 : buyUsd });
    px += step; t += 1;
  }
  return out;
}
const upClear = trendBars(50, 59900, 1.2, 20000); // $1.2/s, $36/30s, CVD $600k
const divOk = chartDivEntry({ paper: true, barsAgg1s: upClear, askUp: 28, askDown: 73, left: 400, px: 59900 + 50*1.2, strike: 59980 });
ok(divOk.ok && divOk.side === "up" && /divergence/.test(divOk.why), "divergence buys cheap Up when the 1s chart+CVD are clearly pushing up and the strike is in reach");
ok(!chartDivEntry({ paper: true, barsAgg1s: upClear, askUp: 28, askDown: 73, left: 120, px: 59600, strike: 60000 }).ok, "divergence will not buy Up into a $400 gap with 2 minutes left");
ok(!chartDivEntry({ paper: true, barsAgg1s: upClear, askUp: 70, askDown: 31, left: 400, px: 59960, strike: 59980 }).ok, "divergence stands down when Kalshi has already priced the chart side (ask 70c)");
ok(!chartDivEntry({ paper: false, barsAgg1s: upClear, askUp: 28, askDown: 73, left: 400, px: 59960, strike: 59980 }).ok, "chart divergence is paper-only");

if (fail) { console.error(fail + " failed"); process.exit(1); }

console.log("All bet-type default and rule checks passed.");
