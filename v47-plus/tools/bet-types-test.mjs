#!/usr/bin/env node
// Checks the published defaults and the per-type pick/exit/missed-move rules.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(fs.readFileSync(path.join(dir, "..", "config.example.json"), "utf8"));
const T = cfg.betTypes;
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

if (fail) { console.error(fail + " failed"); process.exit(1); }
console.log("All bet-type default and rule checks passed.");
