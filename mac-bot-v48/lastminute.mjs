// LAST MINUTE long-shot bot (owner, Dec 20 2026, 8:19-8:22 PM CT). It makes ONE kind of bet and nothing else:
//   in the last minute of a Kalshi BTC 15-minute round, when one side costs 0.1-1¢ (pays 100x-1000x) and NOVA's
//   finishing-average box (src/lastminute-rule.mjs) shows THAT side finishing as the winner, it buys $5 of it.
//   One bet per round, held to the result. No other bets, no selling, no other rules.
//
//   node lastminute.mjs          PAPER: no real orders; fills simulated on Kalshi's real order book (default)
//   node lastminute.mjs ask      asks: press Enter for PAPER, type REAL for real money (what the double-click launcher runs)
//   node lastminute.mjs real     REAL MONEY: you type REAL first
//   node lastminute.mjs check    connect for ~20 s, print what it sees, place nothing, exit
//
// Uses this folder's config.json for the Kalshi key (keyId + privateKeyPath, same as the v48 bot) and lastminute.json for
// the rule's numbers (made on first run). Kill switch: Ctrl+C, or a file named STOP in this folder (no new bets).
// Logs: logs-lastminute/<day>/events.jsonl (every decision change, order, fill, result) and ticks.jsonl (final minute,
// once a second). Record: lastminute-state.json.
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { buildConfig } from "./src/config.mjs";
import { managedSocket } from "./src/ws.mjs";
import { nodeSigner } from "./src/platform-node.mjs";
import { createIndex } from "./src/index.mjs";
import { createKalshi } from "./src/kalshi.mjs";
import { GapTracker } from "./src/fair.mjs";
import { createLogger } from "./src/logger.mjs";
import { createNotifier } from "./src/notify.mjs";
import { LM_DEFAULTS, projectFinish, decide, orderBody, kalshiFeeDollars } from "./src/lastminute-rule.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const CHECK = argv.includes("check"), ASK = argv.includes("ask") && !CHECK;
let REAL = argv.includes("real") && !CHECK, MODE = REAL ? "real" : "paper";
const readJson = (f, d = null) => { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")); } catch { return d; } };
const example = readJson("config.example.json", {});
const cfg = buildConfig(example, readJson("config.json", {}));
const LMF = "lastminute.json";
if (!fs.existsSync(path.join(DIR, LMF))) fs.writeFileSync(path.join(DIR, LMF), JSON.stringify({ _readme: "Last-minute long-shot rule. Prices in cents (0.1 = 1000x, 1 = 100x). marginDollars 0 = the box's exact flip.", ...LM_DEFAULTS }, null, 1));
const LM = { ...LM_DEFAULTS, ...readJson(LMF, {}) }; delete LM._readme;
const STATE_F = path.join(DIR, "lastminute-state.json"), STOP_F = path.join(DIR, "STOP");
const saved = readJson("lastminute-state.json", {}) || {};
const st = { gap: saved.gap || null, bets: saved.bets || {}, record: saved.record || { real: { bets: 0, wins: 0, net: 0 }, paper: { bets: 0, wins: 0, net: 0 } }, paperCash: saved.paperCash ?? 100, gapOpenDone: {}, settled: saved.settled || {} };
const logger = createLogger(path.join(DIR, "logs-lastminute"));
const ev = (o) => { logger.write("events", { mode: MODE, ...o }); };
const notifier = createNotifier(DIR, cfg);
const say = (...a) => console.log(new Date().toLocaleTimeString(), ...a);
const money = (x) => "$" + Number(x).toFixed(2);
const c3 = (x) => (x == null ? "—" : (Math.round(x * 10) / 10) + "¢");

const signer = nodeSigner(cfg, DIR, (o) => ev(o));
if ((REAL || ASK) && !signer) { console.error("Real mode needs the Kalshi key: keyId + privateKeyPath in config.json (same as the v48 bot)."); process.exit(1); }
const kalshi = createKalshi({ cfg: { ...cfg, useKalshiWebSocket: !!signer && cfg.useKalshiWebSocket !== false }, signer, socket: managedSocket, log: ev });
const index = createIndex({ enabled: cfg.feeds, log: ev, minFeeds: 2, socket: managedSocket });
const gap = new GapTracker(st.gap, { priorSd: 3 });
const tries = {}; let busy = false, lastWhy = "", lastPrint = 0, lastDecision = null;
const save = () => { try { fs.writeFileSync(STATE_F, JSON.stringify({ gap, bets: Object.fromEntries(Object.entries(st.bets).slice(-300)), record: st.record, paperCash: st.paperCash, settled: Object.fromEntries(Object.entries(st.settled).slice(-300)) }, null, 1)); } catch (e) { ev({ event: "STATE_SAVE_FAILED", error: e.message }); } };
const cashNow = () => (MODE === "real" ? (kalshi.acct.shardBalance ?? kalshi.acct.balance) : st.paperCash);

// ---- the box, right now ----
function boxNow(now = Date.now()) {
  const m = kalshi.state.market; if (!m || !m.strike) return { m, left: m ? (m.closeMs - now) / 1000 : null, proj: null };
  const left = (m.closeMs - now) / 1000, nowSec = Math.floor(now / 1000), startSec = Math.floor(m.closeMs / 1000) - 60;
  const elapsed = Math.max(0, Math.min(60, nowSec - startSec)), price = index.value(now);
  const avgSoFar = elapsed > 0 ? index.avg(startSec, nowSec) : null;
  const proj = left > 0 && left <= 60 ? projectFinish({ left, avgSoFar, elapsed, price, strike: m.strike, gapMean: gap.mean }) : null;
  return { m, left, price, elapsed, avgSoFar, proj };
}

// ---- decide on every Kalshi book change / exchange price change in the last minute ----
let lastEval = 0, pending = null;
function trigger() {
  const wait = 50 - (Date.now() - lastEval);
  if (wait > 0) { if (!pending) pending = setTimeout(() => { pending = null; trigger(); }, wait); return; }
  lastEval = Date.now();
  if (busy || CHECK) return;
  const now = Date.now(), B = boxNow(now), m = B.m;
  if (!m || !(B.left > 0 && B.left <= LM.lastSeconds + 0.5)) return;
  const b = kalshi.book(m.ticker), top = b.top();
  const d = decide({ cfg: LM, left: B.left, top, bookAgeMs: now - b.updated, nFeeds: index.fresh(now).length, gapSamples: gap.e.n, proj: B.proj, cash: cashNow(),
    alreadyBet: !!(st.bets[m.ticker] && st.bets[m.ticker].filled > 0), tries: tries[m.ticker] || 0, stop: fs.existsSync(STOP_F) });
  lastDecision = { t: now, ...d };
  if (d.act === "buy") { buy(m, d, B, top).catch((e) => ev({ event: "BUY_ERROR", error: e.message })); return; }
  if (d.why !== lastWhy) { lastWhy = d.why; ev({ event: "WAIT", ticker: m.ticker, left: +B.left.toFixed(1), why: d.why, box: B.proj && { side: B.proj.side, rounded: B.proj.rounded, margin: +B.proj.margin.toFixed(2) }, yesAsk: top.yesAsk, noAsk: top.noAsk }); }
}

async function buy(m, d, B, top) {
  busy = true; tries[m.ticker] = (tries[m.ticker] || 0) + 1;
  const SIDE = d.side === "yes" ? "UP" : "DOWN", t0 = Date.now();
  ev({ event: "BUY_SENT", ticker: m.ticker, side: d.side, askCents: d.askCents, count: d.count, cost: +d.cost.toFixed(4), multiplier: d.multiplier, left: +B.left.toFixed(1),
    box: { rounded: B.proj.rounded, strike: m.strike, margin: +B.proj.margin.toFixed(2), needed: B.proj.needed && +B.proj.needed.toFixed(2), avgSoFar: B.avgSoFar && +B.avgSoFar.toFixed(2), elapsed: B.elapsed, price: B.price && +B.price.toFixed(2), gapMean: +gap.mean.toFixed(2) }, top });
  let filled = 0, avg = null, fee = 0, raw = null;
  try {
    if (MODE === "real") {
      const body = orderBody({ ticker: m.ticker, side: d.side, askCents: d.askCents, count: d.count, id: crypto.randomUUID() });
      const res = await kalshi.req("POST", "/portfolio/events/orders", body, { auth: true }); raw = res.order || res;
      filled = Math.round(Number(raw.fill_count ?? raw.fill_count_fp ?? 0));
      const avgYes = raw.average_fill_price != null ? Number(raw.average_fill_price) * 100 : null;
      avg = avgYes == null ? null : d.side === "yes" ? avgYes : 100 - avgYes;
      fee = raw.average_fee_paid != null ? Number(raw.average_fee_paid) * filled : avg != null ? kalshiFeeDollars(filled, avg) : 0;
    } else {
      const f = kalshi.book(m.ticker).fillBuy(d.side, d.count, d.askCents); filled = f.filled; avg = f.avg;
      fee = filled ? kalshiFeeDollars(filled, avg) : 0;
      if (filled) st.paperCash -= filled * avg / 100 + fee;
    }
  } catch (e) { ev({ event: "BUY_FAILED", ticker: m.ticker, error: e.message.slice(0, 300) }); say(`❌ ${SIDE} order failed: ${e.message.slice(0, 120)}`); busy = false; return; }
  const cost = filled ? filled * avg / 100 + fee : 0;
  ev({ event: filled ? "BOUGHT" : "NOT_FILLED", ticker: m.ticker, side: d.side, filled, avgCents: avg, fee: +fee.toFixed(4), cost: +cost.toFixed(4), ms: Date.now() - t0, raw });
  if (filled) {
    st.bets[m.ticker] = { side: d.side, filled, avgCents: avg, fee, cost, at: Date.now(), left: +B.left.toFixed(1), closeMs: m.closeMs, mode: MODE };
    say(`🎯 ${MODE === "real" ? "BOUGHT" : "PAPER BUY"} ${filled} ${SIDE} at ${c3(avg)} (${money(cost)}) · pays ${money(filled)} if it finishes ${SIDE} · ${B.left.toFixed(0)}s left`);
    notifier.notify(`${MODE === "real" ? "Long shot bought" : "Paper long shot"}: ${SIDE}`, `${filled} at ${c3(avg)} = ${money(cost)} · pays ${money(filled)} if BTC finishes ${SIDE} · ${B.left.toFixed(0)}s left`, 4, "dart");
  } else say(`… ${SIDE} at ${c3(d.askCents)} didn't fill (price moved)`);
  save(); busy = false;
  if (MODE === "real") kalshi.refreshBalance().catch(() => {});
}

// ---- every second: final-minute log line, gap at the open, settle finished rounds ----
const seen = new Map(); // ticker -> closeMs
kalshi.onMarket = (m) => { seen.set(m.ticker, m.closeMs); if (MODE === "real") kalshi.fundShard(m.exchangeIndex).catch(() => {}); };
index.onUpdate = () => trigger();
kalshi.onBook = (t) => { if (t === kalshi.state.market?.ticker) trigger(); };
index.onSecond = (sec) => {
  const now = Date.now(), B = boxNow(now), m = B.m;
  if (m) seen.set(m.ticker, m.closeMs);
  if (m && m.strike && !st.gapOpenDone[m.ticker]) { // Kalshi's strike = the 60 s index average before the open: compare with ours
    const openSec = Math.floor(m.closeMs / 1000) - 900, ours = index.avg(openSec - 60, openSec);
    if (ours != null) { const g = gap.add("open", m.strike, ours); st.gapOpenDone[m.ticker] = true; ev({ event: "GAP_SAMPLE", kind: "open", ticker: m.ticker, official: m.strike, ours: +ours.toFixed(2), gap: g != null ? +g.toFixed(2) : null, n: gap.e.n }); save(); }
    else if (sec - openSec > 120) st.gapOpenDone[m.ticker] = true;
  }
  if (m && B.left > 0 && B.left <= 61) {
    const top = kalshi.book(m.ticker).top();
    logger.write("ticks", { sec, ticker: m.ticker, left: +B.left.toFixed(1), strike: m.strike, price: B.price && +B.price.toFixed(2), avgSoFar: B.avgSoFar && +B.avgSoFar.toFixed(2), elapsed: B.elapsed, box: B.proj, gapMean: +gap.mean.toFixed(2), gapSd: +gap.sd.toFixed(2), yesAsk: top.yesAsk, noAsk: top.noAsk, why: lastDecision?.why });
    if (now - lastPrint > 5000) { lastPrint = now; const p = B.proj;
      say(`${Math.ceil(B.left)}s left · box: ${p ? `${p.side === "yes" ? "UP" : "DOWN"} ${money(p.rounded)} vs ${money(m.strike)} (${p.margin >= 0 ? "+" : "−"}${money(Math.abs(p.margin))})` : "waiting"} · UP ${c3(top.yesAsk)} DOWN ${c3(top.noAsk)} · ${lastDecision?.why || ""}`); }
  } else if (now - lastPrint > 60000) { lastPrint = now; const r = st.record[MODE];
    say(`${MODE === "real" ? "REAL" : "PAPER"} · waiting for the last minute${m ? ` (${Math.ceil((B.left || 0) - 60)}s)` : ""} · gap to Kalshi's index ${gap.e.n}/${LM.minGapSamples} measured (${gap.mean >= 0 ? "+" : ""}${gap.mean.toFixed(2)}) · cash ${cashNow() != null ? money(cashNow()) : "—"} · record ${r.wins}/${r.bets} won, ${r.net >= 0 ? "+" : "−"}${money(Math.abs(r.net))}`); }
  for (const [t, closeMs] of seen) if (now > closeMs + 3000 && !st.settled[t] && !settling.has(t)) settle(t, closeMs);
};

const settling = new Set();
async function settle(ticker, closeMs) {
  settling.add(ticker);
  const closeSec = Math.floor(closeMs / 1000), ours = index.avg(closeSec - 60, closeSec);
  for (let i = 0; i < 120; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    let res; try { res = await kalshi.marketResult(ticker); } catch { continue; }
    if (res.result !== "yes" && res.result !== "no") continue;
    if (res.expirationValue && ours) { const g = gap.add("close", res.expirationValue, ours); ev({ event: "GAP_SAMPLE", kind: "close", ticker, official: res.expirationValue, ours: +ours.toFixed(2), gap: g != null ? +g.toFixed(2) : null, n: gap.e.n }); }
    const bet = st.bets[ticker];
    if (bet && bet.filled > 0 && !bet.result) {
      const won = bet.side === res.result, pnl = (won ? bet.filled : 0) - bet.cost, R = st.record[bet.mode];
      bet.result = res.result; bet.won = won; bet.pnl = pnl; R.bets++; if (won) R.wins++; R.net += pnl;
      if (bet.mode === "paper" && won) st.paperCash += bet.filled;
      ev({ event: "RESULT", ticker, side: bet.side, filled: bet.filled, avgCents: bet.avgCents, result: res.result, won, pnl: +pnl.toFixed(2), record: { ...R, net: +R.net.toFixed(2) } });
      const SIDE = bet.side === "yes" ? "UP" : "DOWN";
      say(`${won ? "🏆 WON" : "✗ lost"} ${SIDE} long shot: ${won ? "+" : "−"}${money(Math.abs(pnl))} · record ${R.wins}/${R.bets} won, ${R.net >= 0 ? "+" : "−"}${money(Math.abs(R.net))}`);
      notifier.notify(won ? `Long shot WON +${money(pnl)}` : "Long shot lost", `${bet.filled} ${SIDE} at ${c3(bet.avgCents)} · record ${R.wins}/${R.bets}, ${R.net >= 0 ? "+" : "-"}${money(Math.abs(R.net))}`, won ? 5 : 2, won ? "trophy" : "x");
      if (MODE === "real") kalshi.refreshBalance().catch(() => {});
    }
    st.settled[ticker] = res.result; delete st.gapOpenDone[ticker]; seen.delete(ticker); settling.delete(ticker); save(); return;
  }
  settling.delete(ticker);
}

async function confirmReal(ask = false) {
  console.log(`\n⚠️  REAL MONEY. This bot will buy ${money(LM.betDollars)} of a ${LM.minAskCents}-${LM.maxAskCents}¢ side (pays ${Math.round(100 / LM.maxAskCents)}x-${Math.round(100 / LM.minAskCents)}x)\n    in the last minute whenever the finishing-average box shows that side winning. One bet per round. No other bets.\n    Most of these lose: a 1¢ side has to win more than 1 round in 100 to come out ahead.\n    Stop any time with Ctrl+C, or make a file named STOP in this folder.`);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const a = await new Promise((r) => rl.question(ask ? "\nPress Enter for PAPER (no real money), or type REAL for real money: " : "\nType REAL to start with real money (anything else quits): ", r)); rl.close();
  if (a.trim() === "REAL") { REAL = true; MODE = "real"; return; }
  if (ask) { REAL = false; MODE = "paper"; return; }
  console.log("Not started."); process.exit(0);
}

// Only one copy may run (two would bet the same round twice).
const LOCK_F = path.join(DIR, "lastminute.lock");
function takeLock() {
  try { const pid = Number(fs.readFileSync(LOCK_F, "utf8")); if (pid && pid !== process.pid) { try { process.kill(pid, 0); console.error(`The LAST MINUTE bot is already running (process ${pid}). Close that window first.`); process.exit(1); } catch {} } } catch {}
  fs.writeFileSync(LOCK_F, String(process.pid));
  process.on("exit", () => { try { if (Number(fs.readFileSync(LOCK_F, "utf8")) === process.pid) fs.unlinkSync(LOCK_F); } catch {} });
}
async function main() {
  if (!CHECK) takeLock();
  if (REAL || ASK) await confirmReal(ASK);
  say(`LAST MINUTE long-shot bot · ${MODE === "real" ? "REAL MONEY" : CHECK ? "CHECK (no orders)" : "PAPER (no real orders)"} · rule: last ${LM.lastSeconds}s, ${LM.minAskCents}-${LM.maxAskCents}¢ side the box shows winning by ${money(LM.marginDollars)}+, ${money(LM.betDollars)} a bet, 1 per round`);
  await kalshi.seriesInfo().catch(() => {});
  await index.backfill();
  try { await kalshi.refreshMarket(); } catch (e) { say("Could not read Kalshi markets: " + e.message); }
  const m = kalshi.state.market; if (m) say(`Round ${m.ticker} · strike ${m.strike ? money(m.strike) : "?"} · ends ${new Date(m.closeMs).toLocaleTimeString()}`);
  if (signer) {
    try { await kalshi.refreshBalance(); say(`Kalshi cash: ${money(kalshi.acct.balance)}`); if (MODE === "real" && m) { await kalshi.fundShard(m.exchangeIndex); say(`Cash in this market's section: ${money(kalshi.acct.shardBalance ?? kalshi.acct.balance)}`); } }
    catch (e) { say("Kalshi sign-in failed: " + e.message); if (MODE === "real") process.exit(1); }
    if (MODE === "real" && (kalshi.acct.balance ?? 0) < LM.betDollars) say(`⚠️ Cash ${money(kalshi.acct.balance ?? 0)} is under the ${money(LM.betDollars)} bet: it won't bet until you add money on Kalshi.`);
  } else say("No Kalshi key found: paper only, public prices.");
  kalshi.startBookStream();
  setInterval(() => kalshi.refreshMarket().catch((e) => { kalshi.state.lastError = e.message; }), 2000);
  if (MODE === "real") setInterval(() => kalshi.refreshBalance().catch(() => {}), 30000);
  if (CHECK) {
    await new Promise((r) => setTimeout(r, 20000));
    const B = boxNow(), b = B.m && kalshi.book(B.m.ticker).top();
    console.log("\nExchanges:"); for (const [n, f] of Object.entries(index.status())) console.log(`  ${n.padEnd(10)} ${f.connected ? "connected" : "DOWN"} mid ${f.mid ?? "-"}`);
    console.log(`Index ${B.price ? money(B.price) : "—"} · strike ${B.m?.strike ? money(B.m.strike) : "—"} · ${Math.round(B.left || 0)}s left · UP ${c3(b?.yesAsk)} DOWN ${c3(b?.noAsk)} · Kalshi prices via ${kalshi.state.bookSource}`);
    console.log("Check done. No orders placed."); await logger.close(); process.exit(0);
  }
  notifier.notify("Last-minute bot started", `${MODE} · ${money(LM.betDollars)} long shots ${LM.minAskCents}-${LM.maxAskCents}¢ in the last minute`, 3, "rocket");
}
process.on("SIGINT", async () => { console.log("\nStopping."); save(); await logger.close(); process.exit(0); });
main().catch((e) => { console.error(e); process.exit(1); });
