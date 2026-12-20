// Check: the Python port (one-desktop/oracle_engine.py) makes exactly the same calls as the owner's own JS
// (one-desktop/kalshi_oracle.html) on the same Coinbase matches, Kraken tickers and 250 ms engine ticks.
// Runs his <script> in a stub browser (fake DOM, fake WebSocket, fake clock), the port in python3, and compares
// every tick: the call, all 6 gates (pass / fail), the timer and the markers.
import fs from "fs";
import vm from "vm";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";
import path from "path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const html = fs.readFileSync(path.join(root, "one-desktop/kalshi_oracle.html"), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

// ---- the same tape for both: rally with buyers + perp above spot, chop, dump with sellers + perp below, a round change
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const ev = [];
const t0 = Math.floor(1797735600 / 900) * 900 + 840; // 60 s before a round boundary
let px = 46600, t = t0;
const phases = [
  { secs: 90, drift: 0.0, buy: 0.5, rate: 3, lead: 0.5 },    // quiet, crosses into a new round
  { secs: 60, drift: 0.6, buy: 0.85, rate: 12, lead: 6 },    // rally: buyers, perp leads up
  { secs: 40, drift: 0.0, buy: 0.5, rate: 4, lead: 0 },      // chop
  { secs: 60, drift: -0.7, buy: 0.12, rate: 14, lead: -7 },  // dump: sellers, perp leads down
  { secs: 60, drift: 0.1, buy: 0.55, rate: 8, lead: 1 },
];
for (const ph of phases) {
  for (let s = 0; s < ph.secs; s++) {
    const n = Math.max(0, Math.round(ph.rate + (rnd() - 0.5) * ph.rate));
    for (let k = 0; k < n; k++) {
      const tt = t + (k + rnd() * 0.5) / (n + 1);
      px += ph.drift / Math.max(n, 1) + (rnd() - 0.5) * 0.8;
      const takerBuy = rnd() < ph.buy;
      ev.push({ k: "cb", t: tt, price: +px.toFixed(2), size: +(0.001 + rnd() * 0.2).toFixed(4), side: takerBuy ? "sell" : "buy" }); // maker side
    }
    if (s % 2 === 0) ev.push({ k: "kr", t: t + 0.9, last: +(px + ph.lead + (rnd() - 0.5)).toFixed(1) });
    for (let q = 0; q < 4; q++) ev.push({ k: "tick", t: t + q * 0.25 + 0.01 });
    t += 1;
  }
}
ev.sort((a, b) => a.t - b.t);

// ---- his JS in a stub browser
const els = {};
const el = (id) => (els[id] ||= { textContent: "", className: "", style: {}, classList: { add() {}, remove() {} }, prepend() {}, parentElement: { clientWidth: 800, clientHeight: 400 },
  getContext: () => new Proxy({}, { get: () => () => {} }) });
el("sig-call").textContent = "SCANNING"; el("m-timer").textContent = "15:00"; // his HTML's starting text
let NOW = t0 * 1000;
const sockets = [];
class FakeWS { constructor(url) { this.url = url; sockets.push(this); } send() {} }
const ctx = vm.createContext({
  document: { getElementById: el, createElement: () => ({ style: {} }) },
  window: { addEventListener() {} }, WebSocket: FakeWS, setTimeout() {}, setInterval() {}, console,
  Date: class extends Date { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } },
  Math, JSON, parseFloat, String, Number,
});
vm.runInContext(script + "\n;globalThis.__eng = { updateEngine, get markers(){ return markers; } };", ctx);
const cbWS = sockets.find((s) => s.url.includes("coinbase")), krWS = sockets.find((s) => s.url.includes("kraken"));
const js = [];
for (const e of ev) {
  NOW = e.t * 1000;
  if (e.k === "cb") cbWS.onmessage({ data: JSON.stringify({ type: "match", price: String(e.price), size: String(e.size), side: e.side }) });
  else if (e.k === "kr") krWS.onmessage({ data: JSON.stringify({ feed: "ticker", last: e.last }) });
  else {
    ctx.__eng.updateEngine();
    js.push({ call: el("sig-call").textContent, gates: ["g1", "g2", "g3", "g4", "g5", "g6"].map((g) => el(g).className === "pass"), timer: el("m-timer").textContent, markers: ctx.__eng.markers.length });
  }
}

// ---- the Python port on the same tape
const py = JSON.parse(execFileSync("python3", ["-c", `
import json, sys
sys.path.insert(0, ${JSON.stringify(path.join(root, "one-desktop"))})
from oracle_engine import KalshiOracle
ev = json.load(sys.stdin); o = KalshiOracle(); out = []
for e in ev:
    if e["k"] == "cb": o.on_coinbase({"type": "match", "price": str(e["price"]), "size": str(e["size"]), "side": e["side"]}, now=e["t"])
    elif e["k"] == "kr": o.on_kraken({"feed": "ticker", "last": e["last"]})
    else:
        o.updateEngine(now=e["t"])
        out.append({"call": o.call, "gates": [o.gates[g][0] for g in ("g1","g2","g3","g4","g5","g6")], "timer": o.cards.get("timer", ""), "markers": len(o.markers)})
print(json.dumps(out))
`], { input: JSON.stringify(ev), maxBuffer: 64 << 20 }).toString());

let bad = 0, calls = 0;
for (let i = 0; i < js.length; i++) {
  const a = js[i], b = py[i];
  const same = a.call === b.call && a.markers === b.markers && (a.timer === b.timer || (a.timer === "15:00" && b.timer === "")) && a.gates.every((g, k) => g === b.gates[k]);
  if (!same && bad++ < 5) console.log("tick", i, "JS", JSON.stringify(a), "PY", JSON.stringify(b));
  if (a.call !== "SCANNING") calls++;
}
const longs = js.filter((x) => x.call.startsWith("LONG")).length, shorts = js.filter((x) => x.call.startsWith("SHORT")).length;
console.log(`${js.length} ticks · his JS called LONG on ${longs} ticks, SHORT on ${shorts} · markers ${js.at(-1).markers}`);
if (bad || !longs || !shorts) { console.log(`❌ ${bad} ticks differ${!longs || !shorts ? " (the tape didn't make both calls)" : ""}`); process.exit(1); }
console.log("✅ the Python port matches his JS on every tick (call, 6 gates, timer, markers)");
