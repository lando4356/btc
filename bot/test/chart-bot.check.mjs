// node bot/test/chart-bot.check.mjs : the chart paper bot (model/chart_bot.mjs) buys and sells by the chart's own lines, with fake money
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as B from '../../model/chart_bot.mjs';
import { utBot } from '../../radar-v47/pro-mine.js';
import { zoneCalls } from '../../radar-v47/zones-core.js';

// same rules as the chart: it imports them, it has no copy of its own
const src = readFileSync(new URL('../../model/chart_bot.mjs', import.meta.url), 'utf8');
assert.match(src, /from '\.\.\/radar-v47\/pro-mine\.js'/); assert.match(src, /from '\.\.\/radar-v47\/zones-core\.js'/);
assert.doesNotMatch(src, /KALSHI-ACCESS|private[_ ]?key|\/portfolio\//i, 'no Kalshi login or order code');

// candles: oldest first, the one still forming left out
const rows = [[900, 1, 4, 2, 3, 0], [300, 1, 4, 2, 3, 0], [600, 1, 4, 2, 3, 0]];
assert.deepEqual(B.closedCandles(rows, 1000).map(b => b.time), [300, 600]);
assert.deepEqual(B.bestBids({ orderbook_fp: { yes_dollars: [['0.40', '5'], ['0.44', '2'], ['0.50', '0']], no_dollars: [['0.54', '9']] } }), { yb: 44, nb: 54 });

// the two wants come from the chart's own calls on a random walk
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const bars = []; let px = 50000;
for (let i = 0; i < 600; i++) {
  const open = px, big = rnd() < 0.08; px += (rnd() - 0.5) * (big ? 500 : 80);
  bars.push({ time: i * 300, open, close: px, high: Math.max(open, px) + rnd() * 20, low: Math.min(open, px) - rnd() * 20 });
}
let sawLines = 0, sawUt = 0;
for (let n = 60; n <= bars.length; n++) {
  const win = bars.slice(0, n), close = win.at(-1).close, w = B.wants(B.fresh(), win, close);
  const trail = utBot(win).trail.at(-1);
  if (w.ut.side) { assert.equal(w.ut.side, close > trail ? 'YES' : 'NO'); sawUt++; }
  const c = zoneCalls(win.map(b => [b.time, b.open, b.high, b.low, b.close])).calls.at(-1);
  if (w.lines.side) {
    assert.equal(c.res, 'open'); assert.equal(w.lines.side, c.d > 0 ? 'YES' : 'NO'); sawLines++;
    // a live touch of either line ends the call, and it stays ended when the price comes back
    for (const line of [c.tp, c.sl]) {
      const s = B.fresh();
      assert.equal(B.wants(s, win, line).lines.side, null);
      assert.equal(B.wants(s, win, close).lines.side, null);
    }
  }
}
assert.ok(sawLines > 5 && sawUt > 100, `lines ${sawLines}, ut ${sawUt}`);

// broker: buys at the ask, sells at the bid when the line changes, fees both ways
const round = { ticker: 'KXBTC15M-T1', close: 900 }, none = { side: null, why: 'x' };
const want = (l, u = none) => ({ lines: l, ut: u }), up = { side: 'YES', why: 'BUY call' }, down = { side: 'NO', why: 'below' };
let s = B.fresh(); const events = [];
B.step(s, want(up), round, { yb: 54, nb: 44 }, 30); assert.equal(s.accounts.lines.open.length, 0, 'not in the first minute');
B.step(s, want(up), round, { yb: 54, nb: 44 }, 870); assert.equal(s.accounts.lines.open.length, 0, 'not in the last 45 s');
B.step(s, want(up), round, { yb: 84, nb: 14 }, 100); assert.equal(s.accounts.lines.open.length, 0, 'not above 78c');
B.step(s, want(up), round, { yb: 50, nb: 40 }, 100); assert.equal(s.accounts.lines.open.length, 0, 'not on a wide spread');
B.step(s, want(up), round, { yb: 54, nb: 44 }, 100, e => events.push(e));
const t = s.accounts.lines.open[0];
assert.equal(t.side, 'YES'); assert.equal(t.price, 56); assert.equal(t.count, 17); assert.equal(t.cost, 9.52); assert.equal(t.fee, B.fee(17, 56));
assert.equal(s.accounts.lines.balance, Math.round((500 - 9.52 - 0.30) * 100) / 100);
assert.equal(s.accounts.ut.open.length, 0);
B.step(s, want(up), round, { yb: 60, nb: 38 }, 102); assert.equal(s.accounts.lines.open.length, 1, 'one bet at a time');
B.step(s, want({ side: null, why: 'TP line touched' }), round, { yb: null, nb: 38 }, 104); assert.equal(s.accounts.lines.open.length, 1, 'no buyer: keep it');
B.step(s, want({ side: null, why: 'TP line touched' }), round, { yb: 70, nb: 28 }, 106, e => events.push(e));
assert.equal(s.accounts.lines.open.length, 0);
assert.equal(s.accounts.lines.done[0].pnl, Math.round((17 * 0.70 - B.fee(17, 70) - 9.52 - 0.30) * 100) / 100);
assert.deepEqual(events.map(e => e.kind), ['bought', 'sold']);

// a flip of the UT line: sells and buys the other side on the same look
s = B.fresh();
B.step(s, want(none, up), round, { yb: 54, nb: 44 }, 100);
B.step(s, want(none, down), round, { yb: 40, nb: 58 }, 400);
assert.equal(s.accounts.ut.done[0].sold, 40); assert.equal(s.accounts.ut.open[0].side, 'NO'); assert.equal(s.accounts.ut.open[0].price, 60);

// held to the bell: Kalshi's result
B.settle(s, round.ticker, 'no');
assert.equal(s.accounts.ut.open.length, 0); assert.equal(s.accounts.ut.done[1].won, true);
assert.equal(B.record(s.accounts.ut).bets, 2);
assert.match(B.results(s, 1000), /UT Bot line \(1m\) \| \$/);
assert.equal(B.snapshot(s, { yb: 1, nb: 1 }, round.ticker, 5).accounts.length, 4);
// the UT line is read on 1-minute candles, the chart he watches (his TradingView screenshot, Dec 24); the TP / SL calls stay on 5-minute
{
  const mins = (side) => Array.from({ length: 60 }, (_, i) => { const c = 50000 + side * i * 20; return { time: i * 60, open: c - side * 20, high: c + 25, low: c - 25, close: c }; });
  assert.equal(B.wants(B.fresh(), bars.slice(0, 100), 50000, mins(1)).ut.side, 'YES');
  assert.equal(B.wants(B.fresh(), bars.slice(0, 100), 50000, mins(-1)).ut.side, 'NO');
  assert.deepEqual(B.closedCandles([[120, 1, 2, 1, 2], [60, 1, 2, 1, 2]], 150, 60).map(b => b.time), [60]);
  // no fresh 1-minute candles: the UT account is left alone, not sold
  const s = B.fresh(); B.step(s, { lines: { side: null, why: 'x' }, ut: { side: 'YES', why: 'y' } }, { ticker: 'T', close: 900 }, { yb: 54, nb: 44 }, 100);
  B.step(s, { lines: { side: null, why: 'x' } }, { ticker: 'T', close: 900 }, { yb: 54, nb: 44 }, 200);
  assert.equal(s.accounts.ut.open.length, 1);
}
// his ATR rule: cashed out once BTC has moved one ATR the call's way, then nothing more until the next UT call
{
  assert.equal(B.atr(Array.from({ length: 20 }, () => ({ high: 110, low: 10, close: 60 }))), 100);
  const call = px => ({ atr: { side: 'YES', why: 'above', px, take: 100, call: 600 } }), s = B.fresh();
  B.step(s, call(50000), { ticker: 'A', close: 900 }, { yb: 54, nb: 44 }, 100);
  B.step(s, call(50099), { ticker: 'A', close: 900 }, { yb: 60, nb: 38 }, 110); assert.equal(s.accounts.atr.open.length, 1, 'not a full ATR yet');
  B.step(s, call(50100), { ticker: 'A', close: 900 }, { yb: 70, nb: 28 }, 120);
  assert.equal(s.accounts.atr.done[0].sold, 70); assert.match(s.accounts.atr.done[0].sellWhy, /1 ATR \(\$100\)/);
  B.step(s, call(50100), { ticker: 'B', close: 1800 }, { yb: 54, nb: 44 }, 1000); assert.equal(s.accounts.atr.open.length, 0, 'bought the same call again');
  B.step(s, { atr: { side: 'YES', why: 'above', px: 50100, take: 100, call: 960 } }, { ticker: 'B', close: 1800 }, { yb: 54, nb: 44 }, 1100); assert.equal(s.accounts.atr.open.length, 1);
  // a DOWN bet cashes out on a fall
  const d = B.fresh(), down = px => ({ atr: { side: 'NO', why: 'below', px, take: 100, call: 1 } });
  B.step(d, down(50000), { ticker: 'A', close: 900 }, { yb: 44, nb: 54 }, 100); B.step(d, down(49899), { ticker: 'A', close: 900 }, { yb: 28, nb: 70 }, 120);
  assert.equal(d.accounts.atr.done[0].sold, 70);
}

// his hollow-candle rule: cash as soon as the forming candle turns the other color, then 30 s before the next bet
{
  const hollow = (px, open, side = 'YES') => ({ hollow: { side, why: 'UT', px, open } }), s = B.fresh(), rd = { ticker: 'A', close: 900 }, bk = { yb: 54, nb: 44 };
  const acct = () => s.accounts.hollow;
  B.step(s, hollow(49990, 50000), rd, bk, 100); assert.equal(acct().open.length, 0, 'bought into a candle that was already against it');
  B.step(s, hollow(50010, null), rd, bk, 101); assert.equal(acct().open.length, 0, 'bought without knowing the candle');
  B.step(s, hollow(50010, 50000), rd, bk, 102); assert.equal(acct().open.length, 1);
  B.step(s, hollow(50000, 50000), rd, bk, 103); assert.equal(acct().open.length, 1, 'a flat candle is not against it');
  B.step(s, hollow(49999, 50000), rd, bk, 110); assert.equal(acct().done.length, 1); assert.match(acct().done[0].sellWhy, /candle turned red/);
  B.step(s, hollow(50010, 50000), rd, bk, 139); assert.equal(acct().open.length, 0, 'bet again inside the 30 s');
  B.step(s, hollow(50010, 50000), rd, bk, 140); assert.equal(acct().open.length, 1);
  // a DOWN bet cashes on a green candle
  const d = B.fresh(); B.step(d, hollow(49990, 50000, 'NO'), rd, { yb: 44, nb: 54 }, 100); B.step(d, hollow(50001, 50000, 'NO'), rd, { yb: 44, nb: 54 }, 105);
  assert.match(d.accounts.hollow.done[0].sellWhy, /candle turned green/);
  // the forming candle's open reaches the rule
  const mins = Array.from({ length: 60 }, (_, i) => { const c = 50000 + i * 20; return { time: i * 60, open: c - 20, high: c + 25, low: c - 25, close: c }; });
  const w = B.wants(B.fresh(), bars.slice(0, 100), 51200, mins, { time: 3600, open: 51180 }).hollow;
  assert.equal(w.open, 51180); assert.equal(w.late, false);
  // a side that is a candle old (the minute just ended isn't in yet) may sell, never buy
  assert.equal(B.wants(B.fresh(), bars.slice(0, 100), 51200, mins, { time: 3660, open: 51180 }).hollow.late, true);
  const l = B.fresh(), late = (px, late) => ({ hollow: { side: 'YES', why: 'UT', px, open: 50000, late } });
  B.step(l, late(50010, true), rd, bk, 100); assert.equal(l.accounts.hollow.open.length, 0, 'bought a candle-old side');
  B.step(l, late(50010, false), rd, bk, 101); B.step(l, late(49990, true), rd, bk, 102); assert.equal(l.accounts.hollow.done.length, 1);
}

// the live loop against stand-ins: fresh dated candle addresses, the chart's 4 pages of history, one failing round never
// blocks another, and a site that says no is not asked every 2 s
{
  const { mkdtempSync, writeFileSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'chartbot-')), past = Math.floor(Date.now() / 1000) - 1000;
  const bet = ticker => ({ at: past - 500, ticker, close: past, side: 'YES', price: 50, count: 20, cost: 10, fee: 0.35, why: 'x' });
  const start = B.fresh(); start.accounts.lines.open.push(bet('GONE')); start.accounts.ut.open.push(bet('DONE'));
  writeFileSync(join(dir, 'state.json'), JSON.stringify(start));
  const real = globalThis.fetch, asked = []; let posts = 0;
  const json = (j, status = 200) => new Response(JSON.stringify(j), { status });
  globalThis.fetch = async url => {
    if (url.includes('/candles')) {
      asked.push(url);
      const u = new URL(url), end = u.searchParams.get('end') ? Date.parse(u.searchParams.get('end')) / 1000 : Date.now() / 1000, g = +u.searchParams.get('granularity'), top = Math.floor(end / g) * g;
      return json(Array.from({ length: 300 }, (_, i) => [top - i * g, 49990, 50010, 50000, 50000, 1]));
    }
    if (url.endsWith('/ticker')) return json({ price: '50000' });
    if (url.includes('/markets?')) return json({ markets: [{ ticker: 'NOW', close_time: new Date(Date.now() + 600000).toISOString() }] });
    if (url.endsWith('/orderbook')) return json({ orderbook_fp: { yes_dollars: [['0.54', '9']], no_dollars: [['0.44', '9']] } });
    if (url.endsWith('/markets/GONE')) return json({}, 404);
    if (url.endsWith('/markets/DONE')) return json({ market: { result: 'yes' } });
    if (url.startsWith('https://oidc')) return json({ value: 't' });
    posts++; return json({ error: 'no' }, 403);
  };
  const env = { ...process.env };
  Object.assign(process.env, { RUN_SECS: '7', ACTIONS_ID_TOKEN_REQUEST_URL: 'https://oidc/x?a=1', ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'y' });
  await B.main(dir);
  globalThis.fetch = real; process.env = env;
  assert.ok(asked.length >= 4 && asked.every(u => /&_=\d+/.test(u)), 'a candle address could come from the cache');
  assert.ok(asked.filter(u => u.includes('granularity=60&')).length >= 2, '1-minute candles are not asked for every few seconds');
  const ends = asked.filter(u => u.includes('end=')).slice(0, 3).map(u => Date.parse(new URL(u).searchParams.get('end')));
  assert.ok(ends[0] > ends[1] && ends[1] > ends[2], 'not the chart\'s four pages');
  const after = JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8'));
  assert.equal(after.accounts.ut.done.length, 1, 'the good round was held up by the failing one');
  assert.equal(after.accounts.lines.open.length, 1);
  assert.equal(posts, 1, `asked the site ${posts} times in 7 s after a no`);
}
assert.match(B.results({ accounts: { lines: { balance: 4, open: [], done: [] }, ut: { balance: 500, open: [], done: [] } } }, 1), /TP \/ SL lines \| \$4\.00 ⚠ out of money/);
console.log('ok chart-bot');
