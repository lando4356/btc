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
ok(JSON.stringify(T.swing.require) === JSON.stringify(["strikeBox", "momentum", "futures"]), "swing require box+momentum+futures");
ok(JSON.stringify(T.swing.advisory) === JSON.stringify(["flow"]), "swing flow is advisory");
ok(T.swing.strikeMinConf === 0.9, "swing box floor 90%");
ok(T.swing.exit && T.swing.exit.boxBelowFloor && T.swing.exit.boxAgainst, "swing exit: box floor or against");
ok(JSON.stringify(T.flip.require) === JSON.stringify(["flipLearner", "momentum"]), "flip require learner+momentum");
ok(T.flip.flipMinConf === 0.85, "flip learner 85%");
ok(T.flip.exit && T.flip.exit.learnerBelow === 0.85 && T.flip.exit.learnerFlip, "flip exit: learner drops or flips");
ok(JSON.stringify(T.chartLag.require) === JSON.stringify(["chartLead"]), "chartLag is chart-lead only");
ok(T.chartLag.exit && T.chartLag.exit.kalshiCatchUp === true && T.chartLag.exit.bybitReverse === true, "chartLag exits when Kalshi catches up or Bybit reverses");
ok(cfg.chartSource === "bybit", "paper default chartSource is bybit");
ok(cfg.chartRevMove === 15, "chartRevMove default $15");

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

if (fail) { console.error(fail + " failed"); process.exit(1); }
console.log("All bet-type default and rule checks passed.");
