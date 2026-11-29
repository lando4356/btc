// Can we replay the paper "confluence" rule (1-min momentum + futures $10+ held 10s + strike box)
// on saved ticks? This script only answers that question honestly, and will run the rule
// once the recorder has been writing `lead` / `futHeld` / `boxSide` / `chartMom` columns.
//
//   node tools/confluence-replay.mjs
//
// Older bot/live/ticks-*.csv files are Coinbase + Kalshi book only — no futures lead, no
// hold timer, no box read — so the rule cannot be tested on that history.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const argv = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const DIRS = [
  path.resolve(HERE, argv("ticks", "../data")),
  path.resolve(HERE, "../../bot/live"),
];
const needed = ["lead", "futHeld", "mom60", "boxSide", "boxConf", "chartMom", "chartDir", "chartHeld", "shDir", "shTrend", "shVsVwap", "shEff"];
const flowCols = ["buyPct60", "buyPct5", "imb60"];
const usefulAlt = ["perp", "lead"]; // even raw perp+spot could rebuild lead, but not the 10s hold already elapsed at record time unless we have a dense series

const files = [];
for (const dir of DIRS) {
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter((x) => /^ticks-.*\.csv$/.test(x)).sort()) {
    const p = path.join(dir, f);
    const head = fs.readFileSync(p, "utf8").split("\n")[0].trim().split(",");
    files.push({ file: p, head, has: Object.fromEntries(needed.concat(usefulAlt).map((k) => [k, head.includes(k)])) });
  }
}

const ready = files.filter((f) => needed.every((k) => f.has[k]));
const hasLead = files.filter((f) => f.has.lead || f.has.perp);
const out = {
  generatedAt: new Date().toISOString(),
  neededColumns: needed,
  filesChecked: files.map((f) => ({ file: path.relative(path.resolve(HERE, "../.."), f.file) || f.file, header: f.head, ready: needed.every((k) => f.has[k]) })),
  readyFiles: ready.length,
  verdict: ready.length
    ? "ready"
    : hasLead.length
      ? "partial"
      : "cannot-test",
};

if (!files.length) {
  console.log("No ticks-*.csv files found in v47-plus/data or bot/live.");
  out.verdict = "cannot-test";
  out.reason = "No tick recordings found.";
} else if (!ready.length) {
  const heads = [...new Set(files.map((f) => f.head.join(",")))];
  console.log("Cannot replay confluence on the recorded windows yet.");
  console.log("The rule needs 1-min momentum (mom60), futures lead, how long that lead has been held, the strike-box read,");
  console.log("and the short-horizon chart hold (a separate guard). With lead + mom60 we can later score both $10 and $20 futures thresholds.");
  console.log("columns: " + needed.join(", ") + ".");
  console.log("Headers actually present:");
  for (const h of heads) console.log("  " + h);
  const hasFlow = files.filter((f) => f.head.includes("buyPct60") || f.head.includes("imb60"));
  if (!hasLead.length) {
    console.log("None of the existing files have a futures price or a lead column, so the futures vote ($10 or $20 held 10s) cannot be reconstructed.");
  }
  if (hasFlow.length) {
    console.log("Flow/imbalance is present on some files (imb60 and/or buyPct60), but that is not enough to replay the full confluence rule.");
  } else {
    console.log("Some files have perp/lead, but they still lack the hold timer and/or box/chart columns needed for an honest test.");
  }
  console.log("The Mac bot now records those fields. Test again after START.command has been running with the page open and a new data/ticks-YYYY-MM-DD.csv (or ticks-YYYY-MM-DD-plus.csv) has been written.");
  out.reason = "Existing tick CSVs do not include futures lead + hold + box + chart columns.";
} else {
  console.log(`Found ${ready.length} tick file(s) with confluence columns. A full P&L replay is not wired in this first drop; the data is now recordable.`);
  out.reason = "Columns present. Re-run after enough windows are recorded to score P&L.";
}

const OUT = path.join(HERE, "../data/confluence-replay-results.json");
fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log("Wrote " + OUT);
process.exit(0);
