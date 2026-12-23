// Wires the bot together. Shared by the Mac bot (bot.mjs) and the Cloudflare Durable Object (cloudflare/worker.mjs);
// only the platform pieces differ (key/signing, sockets, storage, logger, notifier).
import { createIndex } from "./index.mjs";
import { createKalshi } from "./kalshi.mjs";
import { PaperBroker } from "./broker.mjs";
import { createEngine } from "./engine.mjs";
import { B } from "./blend.mjs";
import { round } from "./util.mjs";

export function createBot({ cfg, platform, signer, socket, logger, notifier, ai = null }) {
  const evlog = (o) => logger.write("events", o);
  const index = createIndex({ enabled: cfg.feeds, log: evlog, minFeeds: 2, socket });
  const kalshi = createKalshi({ cfg, signer, socket, log: evlog });
  const saved = platform.loadState(), kept = saved?.engine === "green-first" ? saved.brokers : null, account = (n, start = cfg.paperStartBalance) => new PaperBroker({ kalshi, startBalance: start, delayMs: cfg.paperDelayMs, saved: kept?.[n] });
  const brokers = { straight: account("straight"), green: account("green"), chart: account("chart"), flow: account("flow"), blend: account("blend", B.start) }, engine = createEngine({ cfg, platform, kalshi, index, brokers, logger, notifier, ai });
  // Kalshi's live price for the owner's pages (/api/kalshi): sent the moment it changes, at most 10 times a second
  const watchers = new Set(); let sent = "", sentAt = 0, sendT = null;
  const quote = () => { const m = kalshi.state.market; if (!m) return null; const t = kalshi.book(m.ticker).top(), d = (v) => (v == null ? null : round(v / 100, 4)); return Date.now() - kalshi.book(m.ticker).updated > 5000 ? null : JSON.stringify({ t: m.ticker, yb: d(t.yesBid), ya: d(t.yesAsk), nb: d(t.noBid), na: d(t.noAsk) }); };
  const push = () => { if (!watchers.size) return; const w = 100 - (Date.now() - sentAt); if (w > 0) { if (!sendT) sendT = setTimeout(() => { sendT = null; push(); }, w); return; } const q = quote(); if (q && q !== sent) { sent = q; sentAt = Date.now(); for (const f of watchers) f(q); } };
  kalshi.onBook = (ticker, recv) => { if (ticker === kalshi.state.market?.ticker) { engine.trigger(recv); push(); } };
  index.onUpdate = () => engine.trigger(Date.now());
  index.onSecond = (sec) => { try { engine.onSecond(sec); } catch (e) { evlog({ event: "SECOND_ERROR", error: e.message, stack: e.stack?.split("\n").slice(0, 3).join(" | ") }); } };

  function getState() {
    const ctx = engine.st.lastCtx || {}, m = kalshi.state.market, open = (n) => { const t = engine.st.open[n]; return t ? { side: t.side, count: t.count, entry: round(t.entry, 2), t: t.t, green: !!t.green, bid: ctx.top ? (t.side === "yes" ? ctx.top.yesBid : ctx.top.noBid) : null } : null; };
    return {
      version: 48, engine: "green first", mode: "paper", now: Date.now(), since: engine.st.since, market: m, left: round(ctx.left, 1), price: round(ctx.price, 2), top: ctx.top, chance: round(ctx.p, 3), plainChance: round(ctx.p0, 3), shift: round(ctx.shift, 2), bookAgeMs: ctx.bookAgeMs,
      doing: engine.st.stopFile ? "stopped from the dashboard" : engine.st.lastDecision?.why, green: { ...engine.score("green"), open: open("green") }, straight: { ...engine.score("straight"), open: open("straight") }, chart: { ...engine.score("chart"), open: open("chart"), verdict: engine.verdict("chart"), ...engine.chartState() }, flow: { ...engine.score("flow"), open: open("flow"), verdict: engine.verdict("flow"), ...engine.flowState() }, blend: { ...engine.score("blend"), open: open("blend"), verdict: engine.verdict("blend"), ...engine.blend.state() }, tests: engine.st.tests, missed: engine.st.missed, verdict: engine.verdict(), signals: engine.signals(),
      feeds: index.status(), kalshiFeed: { source: kalshi.state.bookSource, ws: kalshi.wsInfo(), lastBookMsgAgo: Date.now() - kalshi.state.lastBookMsg, error: kalshi.state.lastError }, gap: { mean: round(engine.gap.mean, 3), sd: round(engine.gap.sd, 3), n: engine.gap.e.n },
      stopFile: engine.st.stopFile, latency: engine.latency(), betDollars: cfg.strategy.betDollars, alerts: !!notifier.topic, hasKey: kalshi.hasKey, watchers: watchers.size,
    };
  }

  const timers = [];
  async function start({ log = console.log } = {}) {
    log(`Kalshi BTC bot v48, green first. Fake money only. Kalshi key: ${kalshi.hasKey ? "loaded" : "none (public data only)"}`);
    await kalshi.seriesInfo();
    log(`Series fee type: ${kalshi.state.seriesInfo?.feeType ?? "unknown"} (multiplier ${kalshi.state.seriesInfo?.feeMultiplier ?? "?"})`);
    await index.backfill();
    try { await kalshi.refreshMarket(); } catch (e) { log("Could not read Kalshi markets: " + e.message); }
    const m = kalshi.state.market; if (m) log(`Current market: ${m.ticker} · strike ${m.strike ?? "?"} · closes ${new Date(m.closeMs).toISOString()}`);
    kalshi.startBookStream();
    timers.push(setInterval(() => kalshi.refreshMarket().catch((e) => { kalshi.state.lastError = e.message; }), 2000));
    timers.push(setInterval(() => { const g = engine.score("green"), r = engine.score("straight"); notifier.notify("[fake money] Green first", `${g.trades} trades, $${g.total}. Right away: ${r.trades} trades, $${r.total}`, 2, "robot"); }, 6 * 3600000));
  }
  function stop() { timers.forEach(clearInterval); index.stop(); kalshi.stop(); engine.save(); }
  return { index, kalshi, brokers, engine, getState, start, stop, evlog, watchers, quote };
}
