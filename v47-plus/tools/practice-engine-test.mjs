import assert from "assert";
import fs from "fs";
import os from "os";
import path from "path";
import { practiceReset, practiceSeed, practiceUnstop, getUiSnapshot, getPracticeState, _setTestDeps, _testState } from "../practice-engine.mjs";
import { setPracticeEntriesEnabled } from "../pro-chart-reader.mjs";
setPracticeEntriesEnabled(true);

import { strikeReachable, chartDivEntry, CHART_DIV } from "../pro-chart-reader.mjs";

let fail = 0;
function ok(c, m) { if (c) console.log("ok", m); else { fail++; console.error("FAIL", m); } }

// Engine module loads and snapshot is a plain object (feeds may be empty before startAggrFeeds)
const snap = getUiSnapshot();
ok(snap && typeof snap === "object" && snap.paper && snap.paper.serverDriven === true, "ui snapshot includes server-driven paper block");
ok(snap.paper.score && typeof snap.paper.score.bank === "number", "snapshot has a paper bank");
ok(!snap.tape || snap.tape.length <= 30, "tape in snapshot is capped at 30");
ok(!snap.liqs || snap.liqs.length <= 30, "liq tape in snapshot is capped at 30");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "prac-"));
// reset in memory
const r = practiceReset();
ok(r.ok && r.bank === 20, "reset starts at $20");
ok(!getPracticeState().open, "reset has no open position");
ok(getPracticeState().trades.length === 0, "reset clears trades");

const seedNo = practiceSeed({ bank: 19.36, trades: [{ t: Date.now(), setup: "lagCatch", side: "down", entry: 26, exit: 10, pnl: -0.19 }] });
ok(seedNo.ok, "seed is accepted on a fresh empty book");
ok(Math.abs(getPracticeState().bank - 19.36) < 1e-9, "seed keeps the earlier bank");
const seed2 = practiceSeed({ bank: 1, trades: [{ t: 1, setup: "lagCatch", side: "up", entry: 20, exit: 0, pnl: -0.2 }] });
ok(!seed2.ok, "seed will not overwrite a book that already has trades");

practiceReset();
getPracticeState().stopped = "5 losses in a row";
getPracticeState().streak = 5;
ok(practiceUnstop().ok && !getPracticeState().stopped && getPracticeState().streak === 0, "unstop clears the loss streak");

ok(CHART_DIV.hardGap === 400, "reachability hard gap is still $400");
ok(!strikeReachable({ px: 59600, strike: 60000, side: "up", left: 120, vel: 0.2, vol1s: 1 }).ok, "engine still rejects a $400 late fade");

if (fail) { console.error(fail + " failed"); process.exit(1); }
console.log("All practice-engine snapshot and state checks passed.");
