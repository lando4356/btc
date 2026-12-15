// Flip finder: in real Polymarket BTC 15-min trades, how often does a side that was cheap
// (<= LOW) later trade at HIGH or more inside the same window? When, and what was BTC doing?
// Usage: node engine/flips.mjs <dataDir> [LOW=0.15] [HIGH=0.5]
import { readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const dir = process.argv[2] || "engine-data";
const LOW = Number(process.argv[3] || 0.15), HIGH = Number(process.argv[4] || 0.5);
const load = (f) => JSON.parse(gunzipSync(readFileSync(`${dir}/${f}`)).toString());
const windows = load("windows.json.gz").filter((w) => !w.missing && w.beat && w.winner && w.trades?.length).sort((a, b) => a.start - b.start);
const ticks = existsSync(`${dir}/ticks.json.gz`) ? new Map(load("ticks.json.gz")) : new Map();
const btcAt = (T) => { for (let s = Math.floor(T / 5) * 5, n = 0; n < 24; s -= 5, n++) { const p = ticks.get(s); if (p) return p; } return null; };

// bucket row: [k, upBuyMin, upBuyVwap, upSellMax, upSellVwap, downBuyMin, downBuyVwap, downSellMax, downSellVwap, upBuyVol, upSellVol, downBuyVol, downSellVol]
const flips = [];
let nWin = 0;
for (const w of windows) {
  nWin++;
  for (const side of ["Up", "Down"]) {
    const buyV = side === "Up" ? 2 : 6, sellV = side === "Up" ? 4 : 8; // what you'd pay / what you'd get
    let cheap = null; // first time the side could be bought at <= LOW
    for (const r of w.trades) {
      const buy = r[buyV], sell = r[sellV];
      if (!cheap && buy != null && buy <= LOW && r[0] >= 30 && r[0] <= 780) cheap = { k: r[0], px: buy, btc: btcAt(w.start + r[0]) };
      else if (cheap && sell != null && sell >= HIGH) {
        flips.push({ start: w.start, side, inK: cheap.k, inPx: cheap.px, outK: r[0], outPx: sell, won: w.winner === side,
          btcIn: cheap.btc, btcOut: btcAt(w.start + r[0]), beat: w.beat, hourCT: new Date(w.start * 1000).toLocaleString("en-US", { timeZone: "America/Chicago", hour: "numeric", hour12: false }) });
        break;
      }
    }
  }
}
console.log(`windows ${nWin}; flips (side bought <= ${LOW * 100}c, later sold >= ${HIGH * 100}c): ${flips.length} = ${(flips.length / nWin * 100).toFixed(1)}% of windows`);
const avg = (a, f) => a.length ? a.reduce((x, y) => x + f(y), 0) / a.length : 0;
console.log(`  avg buy ${(avg(flips, (f) => f.inPx) * 100).toFixed(1)}c -> sell ${(avg(flips, (f) => f.outPx) * 100).toFixed(1)}c; minutes from buy to sell ${avg(flips, (f) => (f.outK - f.inK) / 60).toFixed(1)}; held to the end would have won ${(avg(flips, (f) => f.won) * 100).toFixed(0)}%`);
const by = (key) => { const g = {}; for (const f of flips) (g[key(f)] ||= []).push(f); return Object.entries(g).sort().map(([k, v]) => `${k}: ${v.length}`).join(", "); };
console.log("  by side:", by((f) => f.side));
console.log("  by minute bought:", by((f) => `min ${Math.floor(f.inK / 180) * 3}-${Math.floor(f.inK / 180) * 3 + 3}`));
console.log("  by hour (CT):", by((f) => f.hourCT.padStart(2, "0") + "h"));
console.log("  BTC move from buy to sell ($):", by((f) => { const d = (f.btcOut ?? 0) - (f.btcIn ?? 0); return d > 100 ? ">100" : d > 30 ? "30-100" : d > -30 ? "-30..30" : d > -100 ? "-100..-30" : "<-100"; }));
// how much money per window: the cost of buying every cheap side that never flips
let cheapTries = 0;
for (const w of windows) for (const side of ["Up", "Down"]) { const v = side === "Up" ? 2 : 6; if (w.trades.some((r) => r[v] != null && r[v] <= LOW && r[0] >= 30 && r[0] <= 780)) cheapTries++; }
console.log(`  cheap sides seen: ${cheapTries}; flipped: ${flips.length} (${(flips.length / cheapTries * 100).toFixed(1)}%). Blind buying every cheap side at ~${LOW * 100}c needs ${(LOW / HIGH * 100).toFixed(0)}%+ to flip to break even on flips alone.`);
console.log("\nsample flips:");
for (const f of flips.slice(0, 8)) console.log(" ", new Date(f.start * 1000).toISOString().slice(5, 16), f.side, `buy ${(f.inPx * 100).toFixed(0)}c @min${(f.inK / 60).toFixed(1)} -> sell ${(f.outPx * 100).toFixed(0)}c @min${(f.outK / 60).toFixed(1)}`, "BTC", f.btcIn?.toFixed(0), "->", f.btcOut?.toFixed(0), "beat", f.beat?.toFixed(0), f.won ? "won" : "lost at end");
