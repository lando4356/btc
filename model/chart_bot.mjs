// CHART BOT: fake money, no Kalshi login. Owner, Dec 24 2026: "in paper bot run it have it buy and sell with what's on the chart line".
// It imports the SAME code that draws the lines on /pro, so it trades what he sees (Coinbase 5-minute candles, closed candles only):
//   lines = the chart's newest BUY / SELL call with its TP / SL boxes: hold that side, sell when price touches the TP or SL line
//   ut    = his UT Bot line on 1-MINUTE candles, the chart he watches: hold UP while the close is above it, DOWN while below; a flip sells and buys the other side
//   atr   = the same, but cashed out once BTC has moved one ATR (14, 1-minute) the call's way (his rule, "atr value been 100 percent right"), then it waits for the next call
//   hollow = the UT side again, cashed the moment the forming 1-minute candle turns the other color (his "hollow candle"), 30 s cooldown, then it bets again
// Four separate $500 accounts, $10 a bet at Kalshi's real order-book price plus the taker fee; sold at the real bid, else Kalshi's result.
// Buys only 32-78c with a spread of 4c or less, not in a round's first minute or last 45 s (the /takeoff practice trade's guards).
// Runs nonstop in .github/workflows/chart-bot.yml. State and every bet: bot/chart-paper/. NOT PROVEN.
import { readFileSync, writeFileSync, appendFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { utBot } from '../radar-v47/pro-mine.js';
import { zoneCalls } from '../radar-v47/zones-core.js';

export const TF = 300, HISTORY = 1200, BET = 10, START = 500, MIN_PX = 32, MAX_PX = 78, MAX_SPREAD = 4;
export const NAMES = { lines: 'TP / SL lines', ut: 'UT Bot line (1m)', atr: 'UT 1m, cash out at 1 ATR', hollow: 'UT 1m, cash on a hollow candle, 30 s cooldown' };
export const COOLDOWN = 30;
export const fee = (count, cents) => Math.ceil(0.07 * count * (cents / 100) * (1 - cents / 100) * 100 - 1e-9) / 100;
const money = x => Math.round(x * 100) / 100;

export const fresh = () => ({ accounts: Object.fromEntries(Object.keys(NAMES).map(k => [k, { balance: START, open: [], done: [] }])), dead: null, errors: 0 });

// Coinbase's candle rows [time, low, high, open, close, volume], any order -> closed candles, oldest first
export const closedCandles = (rows, now, tf = TF) => rows.filter(r => r[0] + tf <= now).sort((a, b) => a[0] - b[0])
  .map(r => ({ time: r[0], low: +r[1], high: +r[2], open: +r[3], close: +r[4] }));

// ATR 14 (Wilder), the number on his chart
export function atr(bars, n = 14) {
  let a = null, sum = 0;
  bars.forEach((b, i) => {
    const p = bars[i - 1], tr = p ? Math.max(b.high - b.low, Math.abs(b.high - p.close), Math.abs(b.low - p.close)) : b.high - b.low;
    if (i < n) { sum += tr; if (i === n - 1) a = sum / n; } else a = (a * (n - 1) + tr) / n;
  });
  return a;
}

// what each account should be holding right now: { side: 'YES' | 'NO' | null, why }. A touched TP / SL call is finished (state.dead).
// bars = 5-minute candles (TP / SL lines); utBars = 1-minute candles (UT line), null when they are stale: those two accounts are then left alone
// forming = { time, open } of the 1-minute candle being drawn now, null if not known yet
export function wants(state, bars, px, utBars = bars, forming = null) {
  const out = { lines: { side: null, why: 'no open call' } };
  if (utBars) out.ut = out.atr = out.hollow = { side: null, why: 'no line yet' };
  if (!bars.length) return out;
  const { calls } = zoneCalls(bars.map(b => [b.time, b.open, b.high, b.low, b.close])), c = calls[calls.length - 1];
  if (c) {
    const id = bars[c.i].time, up = c.d > 0;
    const touched = c.res !== 'open' ? c.res : (px - c.tp) * c.d >= 0 ? 'tp' : (px - c.sl) * c.d <= 0 ? 'sl' : null;
    if (touched) { state.dead = { id, res: touched }; }
    const over = state.dead && state.dead.id === id ? state.dead.res : null;
    out.lines = over ? { side: null, why: over === 'tp' ? 'TP line touched' : 'SL line touched' }
      : { side: up ? 'YES' : 'NO', why: `${up ? 'BUY' : 'SELL'} call, TP ${c.tp.toFixed(0)} SL ${c.sl.toFixed(0)}` };
  }
  if (utBars?.length) {
    const ub = utBot(utBars), line = ub.trail[utBars.length - 1], close = utBars[utBars.length - 1].close;
    if (line != null && close !== line) {
      const side = close > line ? 'YES' : 'NO', why = `price ${close > line ? 'above' : 'below'} the UT line ${line.toFixed(0)}`, flip = ub.marks[ub.marks.length - 1];
      out.ut = { side, why };
      // late = the minute before this one isn't in yet, so the side is a candle old: the hollow rule may sell then, not buy
      out.hollow = { side, why, px, open: forming?.open ?? null, late: !!forming && utBars[utBars.length - 1].time !== forming.time - 60 };
      out.atr = { side, why, px, take: atr(utBars), call: flip ? utBars[flip.i].time : 0 };
    }
  }
  return out;
}

// one look at the open round. book = { yb, nb } best bids in cents. Sells what the line no longer says, then buys what it does.
export function step(state, want, round, book, now, log = () => {}) {
  const bid = side => (side === 'YES' ? book.yb : book.nb);
  const ask = side => { const o = side === 'YES' ? book.nb : book.yb; return o ? 100 - o : null; };
  for (const [name, acct] of Object.entries(state.accounts)) {
    const w = want[name];
    if (!w) continue;
    let held = acct.open.find(t => t.ticker === round.ticker);
    const moved = held?.take && w.px ? (w.px - held.btc) * (held.side === 'YES' ? 1 : -1) >= held.take : false;
    // his hollow-candle rule: is the candle being drawn now against this side?
    const hollow = name === 'hollow', against = side => w.open != null && (side === 'YES' ? w.px < w.open : w.px > w.open);
    const turned = hollow && held ? against(held.side) : false;
    if (held && (moved || turned || w.side !== held.side)) {
      const b = bid(held.side);
      if (!b || now >= round.close) continue; // nobody to sell to: keep it, try again next look
      const f = fee(held.count, b);
      if (moved) acct.used = held.call; // cashed out: this call is done
      Object.assign(held, { sold: b, sellFee: f, sellWhy: turned ? `the candle turned ${held.side === 'YES' ? 'red' : 'green'}` : moved ? `BTC moved 1 ATR ($${held.take.toFixed(0)}) its way` : w.why, pnl: money(held.count * b / 100 - f - held.cost - held.fee), soldAt: Math.floor(now) });
      held.won = held.pnl > 0;
      acct.balance = money(acct.balance + held.count * b / 100 - f);
      acct.open = acct.open.filter(t => t !== held); acct.done.push(held);
      log({ account: name, kind: 'sold', ...held });
      held = null;
      if (hollow) acct.free = now + COOLDOWN;
    }
    if (hollow && (now < (acct.free || 0) || w.open == null || w.late || against(w.side))) continue;
    if (held || !w.side || (w.take && acct.used === w.call) || now - (round.close - 900) < 60 || round.close - now <= 45) continue;
    const a = ask(w.side), b = bid(w.side);
    if (!a || !b || a < MIN_PX || a > MAX_PX || a - b > MAX_SPREAD) continue;
    const count = Math.max(1, Math.floor(BET * 100 / a)), cost = money(count * a / 100), f = fee(count, a);
    if (cost + f > acct.balance) continue;
    acct.balance = money(acct.balance - cost - f);
    const t = { at: Math.floor(now), ticker: round.ticker, close: round.close, side: w.side, price: a, count, cost, fee: f, why: w.why, ...(w.take ? { btc: w.px, take: w.take, call: w.call } : {}) };
    acct.open.push(t);
    log({ account: name, kind: 'bought', ...t });
  }
}

export function settle(state, ticker, result, log = () => {}) {
  for (const [name, acct] of Object.entries(state.accounts)) for (const t of acct.open.filter(x => x.ticker === ticker)) {
    t.won = result === t.side.toLowerCase(); t.result = result; t.pnl = money((t.won ? t.count : 0) - t.cost - t.fee);
    acct.balance = money(acct.balance + (t.won ? t.count : 0));
    acct.open = acct.open.filter(x => x !== t); acct.done.push(t);
    log({ account: name, kind: 'settled', ...t });
  }
}

export function record(acct) {
  const d = acct.done;
  return { balance: acct.balance, bets: d.length, won: d.filter(t => t.won).length, pnl: money(d.reduce((s, t) => s + t.pnl, 0)) };
}

export function results(state, now) {
  const L = ['# 🤖 Chart bot (fake money)', '', `_Updated ${new Date(now * 1000).toUTCString()}_`, '',
    'Buys and sells with the chart\'s lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**', '',
    '| Rule | Balance | Bets | Won | P&L | P&L per $ bet |', '|---|---|---|---|---|---|'];
  for (const [k, a] of Object.entries(state.accounts)) {
    const r = record(a), staked = a.done.reduce((s, t) => s + t.cost, 0);
    L.push(`| ${NAMES[k]} | $${r.balance.toFixed(2)}${a.balance < BET && !a.open.length ? ' ⚠ out of money, no more bets' : ''} | ${r.bets} | ${r.won}${r.bets ? ` (${Math.round(100 * r.won / r.bets)}%)` : ''} | $${r.pnl.toFixed(2)} | ${staked ? (100 * r.pnl / staked).toFixed(1) + '%' : ''} |`);
  }
  for (const [k, a] of Object.entries(state.accounts)) {
    const last = [...a.done.slice(-15), ...a.open].reverse();
    if (!last.length) continue;
    L.push('', `## ${NAMES[k]}`, '', '| When (UTC) | Side | Paid | Result | P&L | Why |', '|---|---|---|---|---|---|');
    for (const t of last) L.push(`| ${new Date(t.at * 1000).toISOString().slice(5, 16).replace('T', ' ')} | ${t.side === 'YES' ? 'UP' : 'DOWN'} | ${t.price}¢ | `
      + `${t.pnl === undefined ? 'open' : t.sold ? `sold @ ${t.sold}¢ (${t.sellWhy})` : t.won ? 'won' : 'lost'} | ${t.pnl === undefined ? '' : '$' + t.pnl.toFixed(2)} | ${t.why} |`);
  }
  return L.join('\n') + '\n';
}

export function snapshot(state, book, ticker, until) {
  return { until, accounts: Object.entries(state.accounts).map(([k, a]) => ({ key: k, ...record(a),
    open: a.open.map(t => ({ at: t.at, side: t.side, price: t.price, count: t.count, bid: t.ticker === ticker ? (t.side === 'YES' ? book.yb : book.nb) : null })),
    last: a.done.slice(-5).reverse().map(t => ({ at: t.at, side: t.side, price: t.price, sold: t.sold ?? null, pnl: t.pnl })) })) };
}

// ---- live ----
const KALSHI = 'https://api.elections.kalshi.com/trade-api/v2', CB = 'https://api.exchange.coinbase.com/products/BTC-USD';
const SITE = 'https://btc.landomando-2020.workers.dev';
const get = async url => {
  const r = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'btc-chart-bot' }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`${r.status} ${url.slice(0, 80)}`);
  return r.json();
};
export function bestBids(b) {
  const fp = b.orderbook_fp, ob = b.orderbook || {};
  const top = (rows, scale) => { const x = (rows || []).filter(r => +r[1] > 0).map(r => Math.round(+r[0] * scale)); return x.length ? Math.max(...x) : null; };
  return fp ? { yb: top(fp.yes_dollars, 100), nb: top(fp.no_dollars, 100) } : { yb: top(ob.yes, 1), nb: top(ob.no, 1) };
}

async function githubToken() {
  const url = process.env.ACTIONS_ID_TOKEN_REQUEST_URL, tok = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!url || !tok) throw new Error('no GitHub sign-in available');
  return (await (await fetch(url + '&audience=btc-model', { headers: { Authorization: 'bearer ' + tok } })).json()).value;
}

export async function main(dir = join(dirname(dirname(fileURLToPath(import.meta.url))), 'bot', 'chart-paper')) {
  mkdirSync(dir, { recursive: true });
  const stateFile = join(dir, 'state.json');
  let state;
  try { state = JSON.parse(readFileSync(stateFile, 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') throw e; state = fresh(); } // a broken state file stops the run: never start over silently
  for (const [k, v] of Object.entries(fresh().accounts)) state.accounts[k] ||= v; // a rule added later starts its own $500
  const save = () => { writeFileSync(stateFile, JSON.stringify(state, null, 1)); writeFileSync(join(dir, 'RESULTS.md'), results(state, Date.now() / 1000)); };
  const log = t => {
    appendFileSync(join(dir, 'trades.jsonl'), JSON.stringify(t) + '\n');
    console.log(new Date().toISOString().slice(11, 19), NAMES[t.account], t.kind, t.side, t.kind === 'sold' ? `@ ${t.sold}c ${t.pnl}` : t.kind === 'bought' ? `@ ${t.price}c x${t.count}` : t.pnl, '|', t.sellWhy || t.why);
  };
  save();
  const end = Date.now() / 1000 + +(process.env.RUN_SECS || 20400);
  let bars = [], barsAt = 0, round = null, book = { yb: null, nb: null }, settleAt = 0, posted = 0, tried = 0, failed = false, postedKey = '', token = null, tokenAt = 0, saidAt = 0, note = 0;
  const candles = new Map(), minutes = new Map(); let loaded = false, minutesAt = 0, utBars = [];
  const addCandles = rows => { for (const r of rows) candles.set(r[0], r); };
  // every candle address is different (&_=...): Coinbase serves a repeated one from a cache up to 5 minutes old, with an unfinished candle in it
  const candleRows = (q = '', g = TF) => get(`${CB}/candles?granularity=${g}${q}&_=${Date.now()}`);
  while (Date.now() / 1000 < end) {
    const t0 = Date.now(), now = t0 / 1000;
    try {
      if (now - barsAt >= 10) {
        barsAt = now;
        addCandles(await candleRows());
        if (!loaded) { // the same history /pro loads: the newest page and three older ones
          for (let page = 0; page < 3; page++) {
            const to = Math.min(...candles.keys()) - TF, iso = s => new Date(s * 1000).toISOString();
            addCandles(await candleRows(`&start=${iso(to - 299 * TF)}&end=${iso(to)}`));
          }
          loaded = true;
        }
        for (const k of [...candles.keys()].sort((a, b) => b - a).slice(HISTORY)) candles.delete(k);
        bars = closedCandles([...candles.values()], now - 5); // closed = finished 5 s before it was asked for
      }
      if (now - minutesAt >= 3) { // the UT line's candles, often, so a flip is acted on within seconds of the candle closing
        minutesAt = now;
        for (const r of await candleRows('', 60)) minutes.set(r[0], r);
        for (const k of [...minutes.keys()].sort((a, b) => b - a).slice(300)) minutes.delete(k);
        utBars = closedCandles([...minutes.values()], now - 2, 60);
      }
      if (!round || now >= round.close) {
        const open = (await get(`${KALSHI}/markets?series_ticker=KXBTC15M&status=open&limit=10`)).markets || [];
        const m = open.map(x => ({ ticker: x.ticker, close: Date.parse(x.close_time) / 1000 })).filter(x => x.close > now).sort((a, b) => a.close - b.close)[0];
        round = m && m.close - now <= 900 ? m : null;
      }
      // candles more than one behind are old news: trade nothing until Coinbase catches up
      if (round && loaded && bars.length && now < bars[bars.length - 1].time + 3 * TF) {
        const [tick, ob] = await Promise.all([get(`${CB}/ticker`), get(`${KALSHI}/markets/${round.ticker}/orderbook`)]);
        const px = +tick.price;
        book = bestBids(ob);
        const before = JSON.stringify(state.accounts);
        const fresh1m = utBars.length >= 100 && now < utBars[utBars.length - 1].time + 240;
        const row = minutes.get(Math.floor(Date.now() / 60000) * 60); // the candle being drawn now
        if (px > 0) step(state, wants(state, bars, px, fresh1m ? utBars : null, row ? { time: row[0], open: +row[3] } : null), round, book, Date.now() / 1000, log);
        if (JSON.stringify(state.accounts) !== before) save();
      }
      if (now - note > 600) {
        note = now;
        console.log('alive:', round?.ticker, 'YES bid', book.yb, 'NO bid', book.nb, '|', Object.entries(state.accounts).map(([k, a]) => `${k} $${a.balance}`).join(' · '));
      }
    } catch (e) {
      state.errors++; console.log('step failed:', String(e.message).slice(0, 160));
    }
    // finished rounds: each asked on its own, so one that fails never holds up the others (or waits on the chart)
    if (now - settleAt > 20) {
      settleAt = now;
      for (const tk of new Set(Object.values(state.accounts).flatMap(a => a.open.filter(t => now >= t.close + 60).map(t => t.ticker)))) {
        try {
          const res = String((await get(`${KALSHI}/markets/${tk}`)).market?.result || '').toLowerCase();
          if (res === 'yes' || res === 'no') { settle(state, tk, res, log); save(); }
        } catch (e) { state.errors++; console.log('settle failed:', tk, String(e.message).slice(0, 120)); }
      }
    }
    // the /pro box: at once on a new bet or sale, every 10 s with an open bet, else every 30 s. Never touches the bets.
    const open = Object.values(state.accounts).some(a => a.open.length), key = JSON.stringify(Object.values(state.accounts).map(a => [a.balance, a.open.length, a.done.length]));
    const wait = failed ? 30 : 0; // the site said no: don't ask it (or GitHub for a new sign-in) every 2 s
    if (process.env.ACTIONS_ID_TOKEN_REQUEST_URL && now - tried >= wait && ((key !== postedKey && now - posted > 5) || now - posted > (open ? 10 : 30))) {
      posted = tried = now;
      try {
        if (!token || now - tokenAt > 240) { token = await githubToken(); tokenAt = now; }
        const r = await fetch(SITE + '/model/post?name=chart', { method: 'POST', signal: AbortSignal.timeout(10000),
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', 'User-Agent': 'btc-chart-bot' },
          body: JSON.stringify({ at: Date.now(), ok: true, chartBot: snapshot(state, book, round?.ticker, Math.floor(end)) }) });
        if (!r.ok) throw new Error('site said ' + r.status);
        postedKey = key; failed = false;
      } catch (e) { token = null; failed = true;if (now - saidAt > 600) { saidAt = now; console.log("couldn't send to the site:", String(e.message).slice(0, 120)); } }
    }
    await new Promise(r => setTimeout(r, Math.max(200, 2000 - (Date.now() - t0))));
  }
  save();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
