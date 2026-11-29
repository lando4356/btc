// Replay of the v47 "flip watch" (strike box) + "flip learner" on the saved live ticks, with confirmation entry rules.
//
//   node mac-bot-v48/tools/strike-box-confirm.mjs            (reads bot/live/ticks-*.csv + data/results-cache.json, no network)
//
// WHAT IS REPLAYED (ported line by line from radar-v47/index.html: settleFlip(), flipWatch(), feats()/learner(), flipGate()):
//   * flip watch: touch chance = min(1, 2 * settleFlip()), fires when touch >= 40% and (short momentum turn OR flow turn)
//   * flip learner: 9-feature online logistic regression, starts from W0=[0,3,0..], lr .03, L2 .01 toward W0, a sample every 5 s,
//     label = "price touches the strike within min(2 min, time left)", ok-flag after 150 scored samples AND beating both
//     the plain formula and the base rate (last 200), reading capped by what the clock allows when <=150 s left
//   * v47 gate: BOTH readings >= 70% and pointing the same way
// DIFFERENCES FROM THE LIVE PAGE (the tick files do not have them):
//   * price is Coinbase only, ~1 tick per 1.3 s (the page used a 4-exchange composite at ~5 Hz); a measured +4.7 BRTI-vs-Coinbase
//     gap is added to price (--gap 0 to disable)
//   * the learner's "big trades" feature is 0 (no trade sizes in the files); flow features use the logged imb5 / imb60
//   * volatility = v47.5 recipe (70% 1-minute moves over the last hour (stands in for the candle vol) + 30% 10-second moves over the last 10 min)
//
// TRADE MODEL: one trade per window max, 10 contracts. The signal is read on tick k, the order fills on tick k+1 at that tick's
// ASK (one tick late). Taker fee = ceil-to-cent(0.07*C*P*(1-P)) on every buy and every early sell. Resting (maker) orders pay
// no fee on this market. Exits: hold to settlement | edge exit (sell when the bid after fee >= our own win chance) | cross-back stop.
// Overfitting guard: rules are chosen on the FIRST half of windows (in time order); the second half is reported separately.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const argv = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const GAP = +argv("gap", 4.7), CONTRACTS = +argv("contracts", 10), MINLEFT = +argv("minleft", 45), MINPX = +argv("minpx", 10), MAXPX = +argv("maxpx", 90);
const TICKDIR = path.resolve(HERE, argv("ticks", "../../bot/live")), CACHE = path.join(HERE, "../data/results-cache.json");
const OUT = path.join(HERE, "../data/strike-box-confirm-results.json");

// ---------- load ----------
const ticks = [];
for (const f of fs.readdirSync(TICKDIR).filter((x) => /^ticks-.*\.csv$/.test(x)).sort()) {
  const lines = fs.readFileSync(path.join(TICKDIR, f), "utf8").trim().split("\n"); const head = lines.shift().split(",");
  for (const ln of lines) { const v = ln.split(","), o = {}; head.forEach((h, i) => (o[h] = h === "ticker" ? v[i] : +v[i])); if (o.ticker && Number.isFinite(o.yesBid) && Number.isFinite(o.noBid) && o.btc > 0) ticks.push(o); }
}
ticks.sort((a, b) => a.t - b.t);
const cache = JSON.parse(fs.readFileSync(CACHE, "utf8"));
const byWin = new Map(); for (const t of ticks) { const a = byWin.get(t.ticker) || []; a.push(t); byWin.set(t.ticker, a); }
const windows = [...byWin.entries()].map(([tk, ts]) => ({ tk, ts, r: cache[tk] })).filter((w) => (w.r?.result === "yes" || w.r?.result === "no") && w.ts.length >= 300).sort((a, b) => a.ts[0].closeTs - b.ts[0].closeTs);
const allTicks = windows.flatMap((w) => w.ts); // chronological, settled windows only
const GT = allTicks.map((t) => t.t), GP = allTicks.map((t) => t.btc + GAP);
const pre = [0]; for (const p of GP) pre.push(pre[pre.length - 1] + p);
const lowerBound = (x) => { let lo = 0, hi = GT.length; while (lo < hi) { const m = (lo + hi) >> 1; if (GT[m] < x) lo = m + 1; else hi = m; } return lo; };
const upperBound = (x) => { let lo = 0, hi = GT.length; while (lo < hi) { const m = (lo + hi) >> 1; if (GT[m] <= x) lo = m + 1; else hi = m; } return lo; };

// ---------- v47 math ----------
const clp = (v, a, b) => Math.max(a, Math.min(b, v)), sgm = (z) => 1 / (1 + Math.exp(-z));
const tcdf4 = (z) => { const t = z * Math.SQRT2, q = 1 + t * t / 4, x = t / Math.sqrt(q); return 0.5 + 0.375 * x * (1 - (t * t / q) / 12); };
const priceAtSec = (sec) => { const i = upperBound(sec * 1000 + 999) - 1; if (i < 0) return null; return GT[i] >= (sec - 10) * 1000 ? GP[i] : null; };
const volCache = new Map();
function vol(now) {
  const key = Math.floor(now / 10000); if (volCache.has(key)) return volCache.get(key);
  // own: last price in each 10 s bucket over 10 minutes (the page's `b`), per-sqrt-second log moves
  const b = new Map(), lo = lowerBound(now - 600000), hi = upperBound(now);
  for (let i = lo; i < hi; i++) b.set(Math.floor(GT[i] / 10000), GP[i]);
  const k = [...b.keys()].sort((a, c) => a - c), rs = [];
  for (let i = 1; i < k.length; i++) rs.push(Math.log(b.get(k[i]) / b.get(k[i - 1])) / Math.sqrt(10 * (k[i] - k[i - 1])));
  const rms = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
  const own = rs.length >= 12 ? rms(rs) : 0;
  // candle stand-in: 1-minute moves over the last hour
  const nowSec = Math.floor(now / 1000), r60 = [];
  for (let s = nowSec - 3600; s + 60 <= nowSec; s += 60) { const a = priceAtSec(s), c = priceAtSec(s + 60); if (a && c) r60.push(Math.log(c / a) / Math.sqrt(60)); }
  const candle = r60.length >= 30 ? rms(r60) : null;
  const v = candle && own ? Math.max(Math.sqrt(0.7 * candle * candle + 0.3 * own * own), 2e-5) : Math.max(candle || own || 0, 2e-5);
  volCache.set(key, v); return v;
}
// chance the SETTLEMENT (60 s average) ends on the other side of the strike (v47 settleFlip, ported)
function settleFlip(price, S, left, now) {
  const sig = vol(now) * price, T = Math.max(0, left); let mean, sd;
  if (T > 60) { mean = price; sd = sig * Math.sqrt(T - 40); }
  else {
    const a = lowerBound(now - (60 - T) * 1000), b = upperBound(now), Ak = b > a ? (pre[b] - pre[a]) / (b - a) : price;
    mean = ((60 - T) * Ak + T * price) / 60; sd = (T / 60) * sig * Math.sqrt(Math.max(T, 0.001) / 3);
  }
  if (!(sd > 0)) return (mean > S) === (price > S) ? 0 : 1;
  const pAbove = 1 - tcdf4((S - mean) / sd);
  return price < S ? pAbove : 1 - pAbove;
}

// ---------- learner state (persists across windows, like localStorage in the page) ----------
const NF = 9, HZ = 120000, MINN = 150, W0 = [0, 3, 0, 0, 0, 0, 0, 0, 0];
let MW = W0.slice(), PEND = [], RES = [], lastS = 0;
const dotp = (w, x) => w.reduce((a, b, i) => a + b * x[i], 0);
function feats(price, S, left, now, t) {
  const d0 = price - S, dir = d0 < 0 ? 1 : -1, h = Math.min(left, HZ / 1000);
  const sdh = vol(now) * price * Math.sqrt(Math.max(h, 1));
  const pb = clp(2 * (1 - tcdf4(Math.abs(d0) / sdh)), 0.001, 0.999);
  const i10 = lowerBound(now - 10000), i45 = lowerBound(now - 45000), u = price * 0.0001;
  const m10 = (price - GP[i10]) * dir / u, m45 = (price - GP[i45]) * dir / u;
  const x = [1, clp(Math.log(pb / (1 - pb)), -5, 5) / 3, clp(Math.abs(d0) / sdh, 0, 4) / 2, left / 900, clp(m10, -3, 3) / 3, clp(m45, -3, 3) / 3, t.imb5 * dir, t.imb60 * dir, 0];
  return { x, pb, dir, h };
}
function learnerScore(now) {
  for (let i = PEND.length - 1; i >= 0; i--) {
    const q = PEND[i], qh = q.h * 1000; if (now - q.t < qh) continue;
    const a = lowerBound(q.t), b = upperBound(q.t + qh);
    if (b - a >= Math.min(20, Math.max(5, qh / 3000)) / 1.5) { // ticks here are ~1/1.3 s, the page's ~5/s: scale the sample-count floor
      let hit = 0; for (let k = a; k < b; k++) if (q.dir > 0 ? GP[k] >= q.strike : GP[k] <= q.strike) { hit = 1; break; }
      RES.push({ pl: q.pl, pb: q.pb, y: hit });
      const g = sgm(dotp(MW, q.x)) - hit; for (let k = 0; k < NF; k++) MW[k] -= 0.03 * (g * q.x[k] + 0.01 * (MW[k] - W0[k]));
    }
    PEND.splice(i, 1);
  }
}
function learnerOk() {
  const R = RES.slice(-200), n = R.length; if (n < MINN) return false;
  const bl = R.reduce((a, r) => a + (r.pl - r.y) ** 2, 0) / n, bb = R.reduce((a, r) => a + (r.pb - r.y) ** 2, 0) / n, br = R.reduce((a, r) => a + r.y, 0) / n;
  return bl < Math.min(bb, br * (1 - br));
}

// ---------- pass 1: readings on every tick (chronological over all windows) ----------
let gi = 0;
for (const w of windows) {
  const S = w.r.strike || w.ts[0].strike, closeMs = w.ts[0].closeTs; w.S = S; w.up = w.r.result === "yes" ? 1 : 0; w.rd = [];
  let lastT = 0, lastFW = null;
  for (const t of w.ts) {
    const now = t.t, price = GP[gi], left = (closeMs - now) / 1000; gi++;
    const R = { left, price, d: price - S, fwTp: null, fwSide: null, fwFire: false, pl: null, dir: null, ok: false, pb: null, fair: null };
    learnerScore(now);
    const gapStale = lastT && now - lastT > 15000; lastT = now;
    if (left >= 45 && price !== S) {
      // flip watch
      const d0 = price - S, touch = Math.min(1, 2 * settleFlip(price, S, left, now)), side = d0 < 0 ? "up" : "down", dir = side === "up" ? 1 : -1;
      R.fwTp = Math.round(touch * 100); R.fwSide = side;
      const i10 = lowerBound(now - 10000), i45 = lowerBound(now - 45000), m10 = price - GP[i10], m45 = price - GP[i45], th = price * 0.00002;
      const a = m10 * dir > th && m45 * dir <= th * 2, b = t.imb5 * dir > 0.2 && t.imb60 * dir < 0.1;
      R.fwFire = touch >= 0.4 && (a || b);
    }
    if (left >= 30 && !gapStale && price !== S) {
      const f = feats(price, S, left, now, t); let pl = sgm(dotp(MW, f.x));
      const tcap = left <= 150 ? Math.min(1, 2 * settleFlip(price, S, left, now)) : 1; if (pl > tcap) pl = tcap;
      if (now - lastS >= 5000 && left >= 35) { lastS = now; PEND.push({ t: now, x: f.x, pl, pb: f.pb, dir: f.dir, strike: S, h: f.h }); if (PEND.length > 60) PEND.shift(); }
      R.pl = pl; R.dir = f.dir; R.pb = f.pb; R.ok = learnerOk();
    }
    if (left > 1 && price !== S) R.fair = 1 - settleFlip(price, S, left, now); // chance the side the price is on now wins settlement
    w.rd.push(R);
  }
}

// ---------- signal accuracy (the "strike box" claim: does price touch the strike) ----------
const brier = (a) => a.length ? a.reduce((s, r) => s + (r.p - r.y) ** 2, 0) / a.length : null;
const half = Math.floor(windows.length / 2), trainWin = windows.slice(0, half), testWin = windows.slice(half);
const touchAcc = (res) => { const n = res.length; if (!n) return null; const br = res.reduce((s, r) => s + r.y, 0) / n;
  const hi = (th) => { const h = res.filter((r) => r.pl >= th); return { n: h.length, hit: h.length ? +(h.filter((r) => r.y).length / h.length).toFixed(3) : null }; };
  return { samples: n, baseRate: +br.toFixed(3), brierLearner: +brier(res.map((r) => ({ p: r.pl, y: r.y }))).toFixed(4), brierPlainFormula: +brier(res.map((r) => ({ p: r.pb, y: r.y }))).toFixed(4), brierBaseRate: +(br * (1 - br)).toFixed(4), ge60: hi(0.6), ge70: hi(0.7), ge80: hi(0.8) }; };
// RES only holds the last 200 in the page; here keep the full log: re-derive from PEND scoring by replaying cheaply
// (we log every scored sample through learnerScore -> RES; RES grew without truncation in this script)
const touchAll = touchAcc(RES), touchFirst = touchAcc(RES.slice(0, Math.floor(RES.length / 2))), touchSecond = touchAcc(RES.slice(Math.floor(RES.length / 2)));

// ---------- fees / fills ----------
const feeD = (px, c) => Math.ceil(0.07 * c * (px / 100) * (1 - px / 100) - 1e-9 + 1e-12) * 0 + Math.ceil(0.07 * c * (px / 100) * (1 - px / 100) * 100 - 1e-9) / 100; // dollars, rounded up to the cent
const askOf = (t, side) => (side === "up" ? t.yesAsk : t.noAsk), bidOf = (t, side) => (side === "up" ? t.yesBid : t.noBid);

// ---------- rules ----------
// minEdge: our own after-fee edge (fair value - ask - fee) at the real fill price | minAsk: skip near-50c prices
// armMode: none | learner (learner >=70% pointing at the side that then crossed, read in the 60 s before the cross) | both (v47 gate: watch>=70 AND learner>=70, same side, same tick) | learnerOk (learner70 + proven flag)
// hold: price must stay across for N seconds | clearX: $ beyond strike | clearZ: distance in vol-widths of the remaining time | noBack: learner's chance of flipping BACK <= 30%
function findEntry(w, rule) {
  const rd = w.rd, ts = w.ts, n = ts.length, sign = (d) => (d > 0 ? 1 : d < 0 ? -1 : 0);
  for (let c = 1; c < n - 1; c++) {
    const s0 = sign(rd[c - 1].d), s1 = sign(rd[c].d); if (!s0 || !s1 || s0 === s1) continue;
    const side = s1 > 0 ? "up" : "down", want = s1 > 0 ? 1 : -1;
    if (rule.arm !== "none") { // was the signal pointing at this crossing in the last 60 s?
      let armed = false;
      for (let j = c - 1; j >= 0 && ts[c].t - ts[j].t <= 60000; j--) { const q = rd[j];
        const lOk = q.pl != null && q.dir === want && q.pl >= 0.7, wOk = q.fwSide === side && q.fwTp != null && q.fwTp >= 70;
        if (rule.arm === "learner" && lOk) armed = true; else if (rule.arm === "learnerOk" && lOk && q.ok) armed = true; else if (rule.arm === "both" && lOk && wOk) armed = true; if (armed) break; }
      if (!armed) continue;
    }
    for (let k = c; k < n - 1; k++) {
      const q = rd[k]; if (sign(q.d) !== s1) break; // flipped back: this crossing is dead
      if (q.left < MINLEFT) break;
      if ((ts[k].t - ts[c].t) / 1000 < rule.holdN) continue;
      if (Math.abs(q.d) < rule.clearX) continue;
      if (rule.clearZ > 0) { const sdh = vol(ts[k].t) * q.price * Math.sqrt(Math.max(Math.min(q.left, 120), 1)); if (Math.abs(q.d) / sdh < rule.clearZ) continue; }
      if (rule.noBack && !(q.pl != null && q.pl <= 0.3)) continue;
      if (rule.minEdge > -50 || rule.minAsk > 0) { const ak = askOf(ts[k + 1], side); if (!(ak > 0)) continue; if (ak < rule.minAsk) continue;
        if (rule.minEdge > -50 && !(q.fair != null && q.fair * 100 - ak - feeD(ak, 1) * 100 >= rule.minEdge)) continue; } // fee-aware edge vs OUR OWN fair value, at the price we would really pay
      return { k, side };
    }
  }
  return null;
}
function simulate(w, rule, exit, e) { // taker: fill at tick k+1 ask
  const f = w.ts[e.k + 1], ask = askOf(f, e.side); if (!(ask >= MINPX && ask <= MAXPX)) return null;
  const buyCost = ask * CONTRACTS / 100 + feeD(ask, CONTRACTS), won = (w.up ? "up" : "down") === e.side;
  let pnl = (won ? CONTRACTS : 0) - buyCost, exited = false, exitPx = null;
  if (exit !== "hold") for (let k = e.k + 2; k < w.ts.length - 1; k++) {
    const q = w.rd[k], t = w.ts[k], bid = bidOf(t, e.side); if (q.left < 20 || !(bid > 0)) continue;
    let go = false;
    if ((exit === "edge" || exit === "edge+stop") && q.fair != null && (w.rd[k].d > 0) === (e.side === "up")) { const fairHeld = q.fair; go = bid - feeD(bid, 1) * 100 >= fairHeld * 100; }
    if ((exit === "stop" || exit === "edge+stop") && (q.d > 0) !== (e.side === "up")) go = true; // crossed back over the strike
    if (go) { const nf = w.ts[k + 1], sb = bidOf(nf, e.side); if (!(sb > 0)) continue; pnl = sb * CONTRACTS / 100 - feeD(sb, CONTRACTS) - buyCost; exited = true; exitPx = sb; break; }
  }
  return { tk: w.tk, side: e.side, ask, won, pnl, exited, exitPx, left: w.rd[e.k].left, mid: (bidOf(w.ts[e.k], e.side) + askOf(w.ts[e.k], e.side)) / 200, fair: w.rd[e.k].fair };
}
function simulateMaker(w, rule, e, mode) { // rest a buy at the current bid for up to 30 s; cancelled if price flips back
  const t0 = w.ts[e.k], lim = bidOf(t0, e.side); if (!(lim >= MINPX - 1 && lim <= MAXPX)) return null;
  for (let m = e.k + 1; m < w.ts.length; m++) {
    const t = w.ts[m]; if (t.t - t0.t > 30000) return { filled: false };
    if ((w.rd[m].d > 0) !== (e.side === "up")) return { filled: false };
    const fill = mode === "cons" ? askOf(t, e.side) <= lim : bidOf(t, e.side) < lim;
    if (fill) { const won = (w.up ? "up" : "down") === e.side; return { filled: true, tk: w.tk, side: e.side, ask: lim, won, pnl: (won ? CONTRACTS : 0) - lim * CONTRACTS / 100, mid: (bidOf(t0, e.side) + askOf(t0, e.side)) / 200, fair: w.rd[e.k].fair, exited: false }; }
  }
  return { filled: false };
}
const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1), sdOf = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
function summarize(trs, priorWin) {
  const n = trs.length; if (!n) return { trades: 0 };
  const p = trs.map((t) => t.pnl), m = mean(p), sd = sdOf(p), wr = trs.filter((t) => t.won).length / n;
  const bk = trs.map((t) => (t.mid - (t.won ? 1 : 0)) ** 2), bs = trs.map((t) => (priorWin - (t.won ? 1 : 0)) ** 2), bf = trs.filter((t) => t.fair != null).map((t) => (t.fair - (t.won ? 1 : 0)) ** 2);
  return { trades: n, wins: trs.filter((t) => t.won).length, winRate: +wr.toFixed(3), avgAsk: +mean(trs.map((t) => t.ask)).toFixed(1), pnl: +p.reduce((s, x) => s + x, 0).toFixed(2), perTrade: +m.toFixed(3), tStat: n > 1 && sd > 0 ? +(m / (sd / Math.sqrt(n))).toFixed(2) : null,
    brierKalshiMid: +mean(bk).toFixed(4), brierOwnFair: bf.length ? +mean(bf).toFixed(4) : null, brierSignalConstant: +mean(bs).toFixed(4), earlyExits: trs.filter((t) => t.exited).length };
}

const grid = []; for (const arm of ["none", "learner", "both", "learnerOk"]) for (const holdN of [0, 3, 5, 10, 20]) for (const clearX of [0, 5, 10, 20, 30]) for (const clearZ of [0, 0.5, 1, 1.5]) for (const noBack of [false, true]) for (const minEdge of [-100, 0, 3, 6]) for (const minAsk of [0, 58]) grid.push({ arm, holdN, clearX, clearZ, noBack, minEdge, minAsk });
const rname = (r) => `arm=${r.arm} hold=${r.holdN}s clear=$${r.clearX} z>=${r.clearZ}${r.noBack ? " noflipback<=30%" : ""}${r.minEdge > -50 ? ` edge>=${r.minEdge}c` : ""}${r.minAsk ? ` ask>=${r.minAsk}c` : ""}`;
const EXITS = ["hold", "edge", "stop", "edge+stop"];
const entriesFor = (ws, rule) => ws.map((w) => ({ w, e: findEntry(w, rule) })).filter((x) => x.e);
const results = [];
for (const rule of grid) {
  const per = {}; // exit -> half -> trades
  const ents = { train: entriesFor(trainWin, rule), test: entriesFor(testWin, rule) };
  for (const ex of EXITS) { per[ex] = {}; for (const h of ["train", "test"]) per[ex][h] = ents[h].map((x) => simulate(x.w, rule, ex, x.e)).filter(Boolean); }
  const mk = {}; for (const mode of ["cons", "opt"]) { mk[mode] = {}; for (const h of ["train", "test"]) { const r = ents[h].map((x) => simulateMaker(x.w, rule, x.e, mode)).filter(Boolean); mk[mode][h] = { signals: r.length, filled: r.filter((x) => x.filled).length, trades: r.filter((x) => x.filled) }; } }
  results.push({ rule, name: rname(rule), per, mk });
}
const priorTrain = (rr, ex) => { const t = rr.per[ex].train; return t.length ? t.filter((x) => x.won).length / t.length : 0.5; };
const out = { generated: new Date().toISOString(), windows: windows.length, ticks: allTicks.length, train: { windows: trainWin.length, from: new Date(trainWin[0].ts[0].t).toISOString(), to: new Date(trainWin.at(-1).ts.at(-1).t).toISOString() }, test: { windows: testWin.length, from: new Date(testWin[0].ts[0].t).toISOString(), to: new Date(testWin.at(-1).ts.at(-1).t).toISOString() },
  settings: { gapAddedToCoinbase: GAP, contracts: CONTRACTS, minLeftSec: MINLEFT, priceBand: [MINPX, MAXPX], fills: "next tick ask (taker), fee 0.07*C*P*(1-P) rounded up to the cent per order", rulesTested: grid.length, exits: EXITS },
  signalTouchAccuracy: { all: touchAll, firstHalf: touchFirst, secondHalf: touchSecond, note: "touch = price reaches the strike within min(2 min, time left); this is the thing the strike box / flip learner predicts" } };
const rows = results.map((rr) => { const o = { name: rr.name, rule: rr.rule }; for (const ex of EXITS) { const pw = priorTrain(rr, ex); o[ex] = { train: summarize(rr.per[ex].train, pw), test: summarize(rr.per[ex].test, pw) }; }
  o.maker = {}; for (const mode of ["cons", "opt"]) { const pw = priorTrain(rr, "hold"); o.maker[mode] = {}; for (const h of ["train", "test"]) { const m = rr.mk[mode][h]; o.maker[mode][h] = { signals: m.signals, filled: m.filled, fillRate: m.signals ? +(m.filled / m.signals).toFixed(3) : null, ...summarize(m.trades, pw) }; } } return o; });
out.rulesStoredNote = 'the 400 rules with the best first-half hold P&L (>=20 first-half trades) are stored here, all 6400 were tested and counted in the selection/ingredient tables'; out.rules = rows.filter((r) => r.hold.train.trades >= 20).sort((a, b) => b.hold.train.perTrade - a.hold.train.perTrade).slice(0, 400).map((r) => ({ name: r.name, hold: r.hold, edge: r.edge, makerCons: r.maker.cons }));
// baseline + selection on the FIRST half only
const base = rows.find((r) => r.rule.arm === "none" && r.rule.holdN === 0 && r.rule.clearX === 0 && r.rule.clearZ === 0 && !r.rule.noBack && r.rule.minEdge < -50 && !r.rule.minAsk);
out.baselineNaiveCross = base;
const MINTR = 20, sel = {};
for (const ex of EXITS) {
  const cand = rows.filter((r) => r[ex].train.trades >= MINTR).sort((a, b) => b[ex].train.perTrade - a[ex].train.perTrade);
  sel[ex] = { chosenOnFirstHalf: cand.slice(0, 5).map((r) => ({ name: r.name, train: r[ex].train, test: r[ex].test })),
    allRulesWithEnoughTrades: cand.length, testPerTradeOfAllThose: { mean: +mean(cand.filter((r) => r[ex].test.trades >= 5).map((r) => r[ex].test.perTrade)).toFixed(3), positiveShare: +(cand.filter((r) => r[ex].test.trades >= 5 && r[ex].test.perTrade > 0).length / Math.max(1, cand.filter((r) => r[ex].test.trades >= 5).length)).toFixed(3) } };
}
for (const mode of ["cons", "opt"]) { const cand = rows.filter((r) => r.maker[mode].train.filled >= 15).sort((a, b) => b.maker[mode].train.perTrade - a.maker[mode].train.perTrade); sel["maker-" + mode] = { chosenOnFirstHalf: cand.slice(0, 5).map((r) => ({ name: r.name, train: r.maker[mode].train, test: r.maker[mode].test })), allRulesWithEnoughFills: cand.length }; }

// ---------- which ingredient matters? (average over ALL rules that hold the ingredient fixed; second half, hold-to-settlement) ----------
const factor = {};
for (const key of ["arm", "holdN", "clearX", "clearZ", "noBack", "minEdge", "minAsk"]) { factor[key] = {}; for (const v of [...new Set(rows.map((r) => String(r.rule[key])))]) {
  const rs = rows.filter((r) => String(r.rule[key]) === v && r.hold.test.trades >= 5), tt = rs.reduce((a, r) => a + r.hold.test.trades, 0);
  factor[key][v] = { rules: rs.length, avgTestTrades: +(tt / Math.max(1, rs.length)).toFixed(1), avgTestWinRate: +mean(rs.map((r) => r.hold.test.winRate)).toFixed(3), avgTestPerTrade: +mean(rs.map((r) => r.hold.test.perTrade)).toFixed(3), avgTrainPerTrade: +mean(rows.filter((r) => String(r.rule[key]) === v && r.hold.train.trades >= 5).map((r) => r.hold.train.perTrade)).toFixed(3) }; } }
out.ingredientEffect = factor;
// price band: all windows, naive cross entries, hold to settlement (no selection at all)
const band = {}; { const rule = { arm: "none", holdN: 0, clearX: 0, clearZ: 0, noBack: false };
  for (const w of windows) { const e = findEntry(w, rule); if (!e) continue; const tr = simulate(w, rule, "hold", e); if (!tr) continue; const b = tr.ask < 40 ? "10-39c" : tr.ask < 50 ? "40-49c" : tr.ask < 60 ? "50-59c" : tr.ask < 75 ? "60-74c" : "75-90c"; (band[b] ||= []).push(tr); }
  for (const b of Object.keys(band)) { const t = band[b]; band[b] = { trades: t.length, winRate: +(t.filter((x) => x.won).length / t.length).toFixed(3), avgAsk: +mean(t.map((x) => x.ask)).toFixed(1), perTrade: +mean(t.map((x) => x.pnl)).toFixed(3) }; } }
out.naiveCrossByPriceBand = band;

// ---------- claim check: "BRTI gap" rule (bet when Kalshi lags our own estimate by G cents on a side priced 10-40c, bets >= 1 min apart) ----------
// our estimate = the model's win chance for each side (settleFlip, Coinbase + measured BRTI gap; the tick files have no multi-exchange BRTI).
// gap = our chance in cents - the ask we would pay (before fees). exits: hold | catch-up (sell when the bid after fee reaches our own fair value - 1c, same as the edge exit) | +4c (sell when bid >= entry+4c)
function brtiGap(ws, G, exit, band = [10, 40], spacingMs = 60000) {
  const trs = [];
  for (const w of ws) { let lastBet = -1e12;
    for (let k = 1; k < w.ts.length - 1; k++) { const q = w.rd[k], t = w.ts[k]; if (q.fair == null || q.left < MINLEFT) continue; if (t.t - lastBet < spacingMs) continue;
      for (const side of ["up", "down"]) { const pSide = (q.d > 0) === (side === "up") ? q.fair : 1 - q.fair, f = w.ts[k + 1], ask = askOf(f, side);
        if (!(ask >= band[0] && ask <= band[1])) continue; if (pSide * 100 - askOf(t, side) < G) continue; // decided on this tick's ask, filled on the next tick's ask
        lastBet = t.t; const won = (w.up ? "up" : "down") === side, cost = ask * CONTRACTS / 100 + feeD(ask, CONTRACTS); let pnl = (won ? CONTRACTS : 0) - cost, exited = false;
        if (exit !== "hold") for (let m = k + 2; m < w.ts.length - 1; m++) { const r2 = w.rd[m], b = bidOf(w.ts[m], side); if (r2.left < 20 || !(b > 0) || r2.fair == null) continue;
          const pS2 = (r2.d > 0) === (side === "up") ? r2.fair : 1 - r2.fair;
          const go = exit === "catchup" ? b - feeD(b, 1) * 100 >= pS2 * 100 - 1 : b >= ask + 4;
          if (go) { const sb = bidOf(w.ts[m + 1], side); if (!(sb > 0)) continue; pnl = sb * CONTRACTS / 100 - feeD(sb, CONTRACTS) - cost; exited = true; break; } }
        trs.push({ tk: w.tk, side, ask, won, pnl, exited, mid: 0, fair: pSide }); break; } } }
  return trs;
}
const gapRes = {};
for (const exit of ["hold", "catchup", "+4c"]) { gapRes[exit] = {}; for (const G of [2, 4, 6, 8]) { gapRes[exit]["gap>=" + G + "c"] = {}; for (const [nm, ws] of [["firstHalf", trainWin], ["secondHalf", testWin]]) {
  const tr = brtiGap(ws, G, exit), n = tr.length, perC = n ? tr.map((x) => x.pnl / CONTRACTS * 100) : [];
  gapRes[exit]["gap>=" + G + "c"][nm] = n ? { bets: n, wins: tr.filter((x) => x.won).length, winRate: +(tr.filter((x) => x.won).length / n).toFixed(3), avgAsk: +mean(tr.map((x) => x.ask)).toFixed(1), closedInProfit: tr.filter((x) => x.pnl > 0).length, earlyExits: tr.filter((x) => x.exited).length, netCentsPerContract: +mean(perC).toFixed(2), totalNetDollars: +tr.reduce((a, x) => a + x.pnl, 0).toFixed(2), tStat: n > 1 && sdOf(perC) > 0 ? +(mean(perC) / (sdOf(perC) / Math.sqrt(n))).toFixed(2) : null, avgOwnFairMinusKalshiGross: +mean(tr.map((x) => x.fair * 100 - x.ask)).toFixed(1) } : { bets: 0 }; } } }
out.brtiGapClaim = { rule: "bet the side priced 10-40c when our own win chance exceeds its ask by >= G cents, bets >= 60 s apart (several per window allowed), fill next tick at the ask, fees included", results: gapRes };

// how good is our own estimate vs Kalshi's price itself? (one reading per window at each time-left, all 162 windows)
out.ownEstimateVsKalshi = {}; for (const L of [600, 300, 120]) { let bk = 0, bf = 0, n = 0, bkh = [0, 0, 0, 0], nh = [0, 0];
  for (const [wi, w] of windows.entries()) { const k = w.rd.findIndex((r) => r.left <= L); if (k < 0 || w.rd[k].fair == null) continue; const t = w.ts[k], mid = (t.yesBid + t.yesAsk) / 200, pu = w.rd[k].d > 0 ? w.rd[k].fair : 1 - w.rd[k].fair;
    bk += (mid - w.up) ** 2; bf += (pu - w.up) ** 2; n++; const h = wi < half ? 0 : 1; bkh[h * 2] += (mid - w.up) ** 2; bkh[h * 2 + 1] += (pu - w.up) ** 2; nh[h]++; }
  out.ownEstimateVsKalshi[L + "s left"] = { windows: n, brierKalshiMid: +(bk / n).toFixed(4), brierOurEstimate: +(bf / n).toFixed(4), firstHalf: { kalshi: +(bkh[0] / nh[0]).toFixed(4), ours: +(bkh[1] / nh[0]).toFixed(4) }, secondHalf: { kalshi: +(bkh[2] / nh[1]).toFixed(4), ours: +(bkh[3] / nh[1]).toFixed(4) } }; }

// ---------- claim check: v47 "chart-lag" entry (buy the side Kalshi still sells >= edge cents under what the fast chart says it is worth) ----------
// Ported from radar-v47 (practice-bot-same-rules, 8a336f2): every 0.5 s, left 90..840 s, >= 15 s since the last chart-lag bet,
//   vel = chart now - chart 3 s ago; ahead = |vel| >= $10 ? vel : 0; proj = level + ahead; fairUp = tcdf4((proj - strike)/(price*vol*sqrt(max(left,10))))*100
//   buy the side with the biggest (fair - ask - fee) when that is >= edge.
// PROXY WARNING: the page's "fast chart" is an 11-exchange index running ahead of its 4-exchange price. The tick files only have Coinbase
// (~1 tick / 1.3 s), so the replay uses Coinbase as the fast chart. If the real fast chart leads by more than Coinbase does, the real edge is larger than this shows.
// Fills: decided on tick k, filled on tick k+1 at that tick's ASK, skipped if that ask is more than `chase` cents above the ask the signal saw (the bot's own 2c chase limit).
// The tick files have NO order-book sizes, so partial fills cannot be modelled; every bet is assumed to fill in full (an optimistic assumption).
function chartLag(ws, edgeMin, chase, useAhead, exit) {
  const trs = []; let lastBet = -1e12;
  for (const w of ws) for (let k = 1; k < w.ts.length - 2; k++) { const q = w.rd[k], t = w.ts[k]; if (q.left < 90 || q.left > 840 || t.t - lastBet < 15000) continue;
    const i3 = lowerBound(t.t - 3000); const vel = q.price - GP[i3], ahead = useAhead && Math.abs(vel) >= 10 ? vel : 0, proj = q.price + ahead; if (useAhead === "only" && !ahead) continue;
    const v = vol(t.t); if (!v) continue; const sd = q.price * v * Math.sqrt(Math.max(q.left, 10)), fairUp = tcdf4((proj - w.S) / sd) * 100;
    let best = null; for (const side of ["up", "down"]) { const ask = askOf(t, side); if (!(ask > 0)) continue; const fair = side === "up" ? fairUp : 100 - fairUp, edge = fair - ask - feeD(ask, 1) * 100; if (edge >= edgeMin && (!best || edge > best.edge)) best = { side, ask, edge, fair }; }
    if (!best) continue; lastBet = t.t;
    const f = w.ts[k + 1], ask = askOf(f, best.side); if (!(ask >= 10 && ask <= 85) || ask > best.ask + chase) continue; // the bot's box rule: 10-85c
    const won = (w.up ? "up" : "down") === best.side, cost = ask * CONTRACTS / 100 + feeD(ask, CONTRACTS); let pnl = (won ? CONTRACTS : 0) - cost, how = "settle", peak = 0;
    // markout: bid 30 s after the fill, after the sell fee (what "closed in profit 30 s later" means)
    let m30 = null; for (let m = k + 2; m < w.ts.length; m++) if (w.ts[m].t - f.t >= 30000) { const b = bidOf(w.ts[m], best.side); if (b > 0) m30 = b * CONTRACTS / 100 - feeD(b, CONTRACTS) - cost; break; }
    let g30 = null; for (let m = k + 2; m < w.ts.length; m++) if (w.ts[m].t - f.t >= 30000) { const b = bidOf(w.ts[m], best.side); if (b > 0) g30 = b - ask; break; }
    if (exit === "v47") for (let m = k + 2; m < w.ts.length - 1; m++) { const b = bidOf(w.ts[m], best.side); if (!(b > 0)) continue; if (b > peak) peak = b;
      const doubled = peak >= Math.min(89, ask * 2), why = b >= 90 ? "90c" : doubled && b <= peak - 8 ? "double-up exit" : null; // v47 practice/Mac rules: sell at 90c, double-up exit
      if (why) { const sb = bidOf(w.ts[m + 1], best.side); if (sb > 0) { pnl = sb * CONTRACTS / 100 - feeD(sb, CONTRACTS) - cost; how = why; break; } } }
    trs.push({ tk: w.tk, side: best.side, ask, won, pnl, m30, g30, how, exited: how !== "settle", edge: best.edge, fair: best.fair / 100, mid: 0 }); }
  return trs;
}
const clSum = (tr) => { const n = tr.length; if (!n) return { bets: 0 }; const has = tr.filter((x) => x.m30 != null), c = (x) => x.pnl / CONTRACTS * 100;
  return { bets: n, winRateAtSettlement: +(tr.filter((x) => x.won).length / n).toFixed(3), avgAsk: +mean(tr.map((x) => x.ask)).toFixed(1),
    markout30s: { n: has.length, shareProfitableNetOfFees: +(has.filter((x) => x.m30 > 0).length / has.length).toFixed(3), netCentsPerContract: +mean(has.map((x) => x.m30 / CONTRACTS * 100)).toFixed(2), grossCentsPerContract_bidMinusAsk: +mean(tr.filter((x) => x.g30 != null).map((x) => x.g30)).toFixed(2) },
    exitPnl: { totalNetDollars: +tr.reduce((a, x) => a + x.pnl, 0).toFixed(2), netCentsPerContract: +mean(tr.map(c)).toFixed(2), tStat: n > 1 && sdOf(tr.map(c)) > 0 ? +(mean(tr.map(c)) / (sdOf(tr.map(c)) / Math.sqrt(n))).toFixed(2) : null, shareProfitable: +(tr.filter((x) => x.pnl > 0).length / n).toFixed(3), early: tr.filter((x) => x.exited).length } }; };
const clRes = {};
for (const exit of ["settle", "v47"]) for (const edgeMin of [4, 6, 8, 10]) for (const useAhead of [true, false, "only"]) for (const chase of [0, 2]) {
  const key = `${exit} | edge>=${edgeMin}c | ${useAhead === "only" ? "only when $10+/3s jump" : useAhead ? "3s-velocity projection" : "no projection"} | chase ${chase}c`;
  clRes[key] = { firstHalf: clSum(chartLag(trainWin, edgeMin, chase, useAhead, exit)), secondHalf: clSum(chartLag(testWin, edgeMin, chase, useAhead, exit)) }; }
// the loser the user named: "big-move" = buy the direction of a $40+ jump in 10 s without checking the price (proxy)
function bigMove(ws, jump) { const trs = []; let last = -1e12;
  for (const w of ws) for (let k = 1; k < w.ts.length - 2; k++) { const q = w.rd[k], t = w.ts[k]; if (q.left < 60 || t.t - last < 30000) continue; const mv = q.price - GP[lowerBound(t.t - 10000)]; if (Math.abs(mv) < jump) continue;
    const side = mv > 0 ? "up" : "down", f = w.ts[k + 1], ask = askOf(f, side); if (!(ask >= 10 && ask <= 85)) continue; last = t.t;
    const won = (w.up ? "up" : "down") === side, cost = ask * CONTRACTS / 100 + feeD(ask, CONTRACTS); trs.push({ tk: w.tk, side, ask, won, pnl: (won ? CONTRACTS : 0) - cost, m30: null, g30: null, exited: false }); } return trs; }
const bmRes = {}; for (const j of [20, 30, 40]) bmRes["jump>=$" + j] = { firstHalf: clSum(bigMove(trainWin, j)), secondHalf: clSum(bigMove(testWin, j)) };
out.chartLagClaim = { proxyNote: "Coinbase stands in for the fast 11-exchange chart; no order-book sizes in the ticks, so partial fills are not modelled", results: clRes, bigMoveProxy: bmRes };
out.selection = sel;
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out, null, 1));

// ---------- print ----------
const f = (s) => (s.trades ? `${String(s.trades).padStart(3)} tr  win ${(s.winRate * 100).toFixed(0)}%  ask ${s.avgAsk}c  pnl $${s.pnl}  ${s.perTrade >= 0 ? "+" : ""}${s.perTrade}/trade  t=${s.tStat}  Brier kalshi ${s.brierKalshiMid} signal ${s.brierSignalConstant}` : "  0 trades");
console.log(`windows ${windows.length} (train ${trainWin.length} / test ${testWin.length}), ticks ${allTicks.length}, rules ${grid.length}`);
console.log("TOUCH accuracy all:", JSON.stringify(touchAll));
console.log("TOUCH first half:", JSON.stringify(touchFirst)); console.log("TOUCH second half:", JSON.stringify(touchSecond));
console.log("\nBASELINE naive cross (bet the new side at once):"); for (const ex of EXITS) console.log(" ", ex.padEnd(10), "train", f(base[ex].train), "\n", " ".repeat(10), "test ", f(base[ex].test));
for (const ex of EXITS) { console.log(`\nTOP 5 on first half, exit=${ex} (then second half):`); for (const c of sel[ex].chosenOnFirstHalf) console.log(" ", c.name, "\n    train", f(c.train), "\n    TEST ", f(c.test)); console.log("  all rules second-half mean/trade:", JSON.stringify(sel[ex].testPerTradeOfAllThose)); }
for (const m of ["maker-cons", "maker-opt"]) { console.log(`\n${m} top on first half:`); for (const c of sel[m].chosenOnFirstHalf.slice(0, 3)) console.log(" ", c.name, "\n    train", f(c.train), "fillrate", c.train.fillRate, "\n    TEST ", f(c.test), "fillrate", c.test.fillRate); }

console.log("\nINGREDIENT EFFECT (avg over rules, second half, hold):"); for (const [k, v] of Object.entries(out.ingredientEffect)) console.log(" ", k, JSON.stringify(v));
console.log("NAIVE CROSS BY PRICE BAND:", JSON.stringify(out.naiveCrossByPriceBand));

console.log("\nBRTI-GAP CLAIM CHECK:"); for (const [ex, g] of Object.entries(out.brtiGapClaim.results)) for (const [k, v] of Object.entries(g)) console.log(" ", ex.padEnd(8), k.padEnd(8), "first:", JSON.stringify(v.firstHalf), "\n" + " ".repeat(20), "SECOND:", JSON.stringify(v.secondHalf));
console.log("\nOWN ESTIMATE vs KALSHI (Brier, lower is better):", JSON.stringify(out.ownEstimateVsKalshi));

console.log("\nCHART-LAG CLAIM CHECK (edge>=6c, with projection, chase 2c):"); for (const k of Object.keys(out.chartLagClaim.results).filter((k) => /edge>=6c \| 3s/.test(k) && /chase 2c/.test(k))) console.log(" ", k, "\n    first :", JSON.stringify(out.chartLagClaim.results[k].firstHalf), "\n    SECOND:", JSON.stringify(out.chartLagClaim.results[k].secondHalf));
console.log("BIG-MOVE proxy:", JSON.stringify(out.chartLagClaim.bigMoveProxy));

console.log("\nCHART-LAG TABLE (second half | first half): bets, 30s-share-profitable, 30s net c/contract, hold-to-settle net c/contract");
for (const [k, v] of Object.entries(out.chartLagClaim.results)) { if (!/^settle/.test(k) || !/chase 2c/.test(k)) continue; const f = (h) => h.bets ? `${h.bets} bets, ${(h.markout30s.shareProfitableNetOfFees * 100).toFixed(0)}% prof@30s, ${h.markout30s.netCentsPerContract}c@30s, settle ${h.exitPnl.netCentsPerContract}c (t=${h.exitPnl.tStat})` : "0 bets"; console.log(" ", k.replace("settle | ", ""), "\n     2nd:", f(v.secondHalf), "\n     1st:", f(v.firstHalf)); }
