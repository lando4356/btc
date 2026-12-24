// ZONES phone page (/zones): NODE_PATH="$(npm root -g)" node bot/test/zones-page.check.mjs
// 1) zones-core.js makes the same marks as the Python chart  2) the page draws with stand-in Coinbase + Kalshi data.
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { structure, nearest, kalshiRound, zoneCalls, rci, RCI } from '../../radar-v47/zones-core.js';

let seed = 7;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const tape = () => { let p = 47000; return Array.from({ length: 300 }, (_, i) => { const o = p, c = Math.round(o + (rnd() - .5) * 120); p = c; return [i * 300, o, Math.max(o, c) + Math.round(rnd() * 30), Math.min(o, c) - Math.round(rnd() * 30), c]; }); };
const tapes = Array.from({ length: 20 }, tape);
const py = JSON.parse(execFileSync('python3', ['-c',
  'import json,sys; sys.path.insert(0,"one-desktop"); import zones_finplot as z; t=json.load(sys.stdin); print(json.dumps([[z.structure(c), z.zone_calls(c), [z.rci([x[4] for x in c], n) for n, _ in z.RCI]] for c in t]))'],
  { input: JSON.stringify(tapes), maxBuffer: 1 << 26 }));
tapes.forEach((t, i) => { // the phone and the finplot window make the same marks, zones, calls and RCI
  assert.deepStrictEqual(structure(t), py[i][0], 'structure ' + i);
  assert.deepStrictEqual(zoneCalls(t), py[i][1], 'zones ' + i);
  RCI.forEach(([n], j) => rci(t.map(c => c[4]), n).forEach((v, k) => assert(v === null ? py[i][2][j][k] === null : Math.abs(v - py[i][2][j][k]) < 1e-9, 'rci ' + i)));
});
assert(py.some(p => p[1].calls.some(c => c.d > 0)) && py.some(p => p[1].calls.some(c => c.d < 0)), 'no calls to compare');
assert(py.some(([s]) => s.sells.length) && py.some(([s]) => s.buys.length) && py.some(([s]) => s.trendline), 'tapes too tame to prove anything');
assert.deepStrictEqual(nearest(47787), [[51186.05, 'Critical support'], [40379, 'Downside target 1']]);
// supply / demand, BUY / SELL, TP / SL: a rally makes a demand zone, a fall closing under it is a SELL with TP below and SL above
const bars = closes => closes.map((c, i) => { const o = i ? closes[i - 1] : c; return [i * 300, o, Math.max(o, c) + 2, Math.min(o, c) - 2, c]; });
const walk = [...Array(16)].map((_, i) => 1000 + (i % 2 ? 4 : -4)).concat([1012, 1020, 1006, 1000, 998, 1060, 1062, 1058, 940, 880, 600]);
const Z = zoneCalls(bars(walk));
assert(Z.zones.some(z => z.dir > 0), 'no demand zone');
const sell = Z.calls.find(c => c.d < 0);
assert(sell && sell.tp < sell.entry && sell.sl > sell.entry, 'no SELL with TP / SL');
assert(Math.abs((sell.entry - sell.tp) - 1.5 * (sell.sl - sell.entry)) < 1e-6, 'target is 1.5x the stop');
assert.equal(sell.res, 'tp');
for (const t of tapes) for (let n = 40; n < t.length; n += 37) { // no repaint: an earlier call is still there later, same prices
  const later = zoneCalls(t).calls;
  for (const c of zoneCalls(t.slice(0, n)).calls) assert(later.some(d => d.i === c.i && d.d === c.d && d.tp === c.tp && d.sl === c.sl), 'repainted');
}
// RCI: TradingView's own tie example (10, 12, 15, 12 -> ranks 0, 1.5, 3, 1.5), straight up = +100, straight down = -100
assert(Math.abs(rci([10, 12, 15, 12], 4)[3] - 63.2455532) < 1e-6);
assert.deepStrictEqual(rci([1, 2, 3, 4, 5], 3), [null, null, 100, 100, 100]);
assert.equal(rci([5, 4, 3], 3)[2], -100);
assert.equal(rci([7, 7, 7], 3)[2], 0);
const k = { open_time: '2026-12-24T07:30:00Z', close_time: '2026-12-24T07:45:00Z', floor_strike: 47787.67, yes_ask_dollars: '0.3300' };
const start = Date.parse(k.open_time) / 1000;
assert.equal(kalshiRound(k, start + 60).yes_ask, 33);
assert.equal(kalshiRound(k, start + 900), null, "an old round's strike must not show");

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 393, height: 760 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
const nowS = Math.floor(Date.now() / 1000), bar = Math.floor(nowS / 300) * 300, round = Math.floor(nowS / 900) * 900;
const rows = tapes[0].map(([, o, h, l, c], i) => [bar - (299 - i) * 300, l, h, o, c, 1]).reverse();
const last = tapes[0][299][4];
await page.route('**/*', route => {
  const u = new URL(route.request().url());
  const json = b => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
  if (u.pathname.endsWith('/candles')) return json(rows);
  if (u.pathname.endsWith('/ticker')) return json({ price: String(last) });
  if (u.pathname === '/k') return json({ open_time: new Date(round * 1000).toISOString(), close_time: new Date((round + 900) * 1000).toISOString(), floor_strike: last - 40, yes_bid_dollars: '0.6100', yes_ask_dollars: '0.6200', no_bid_dollars: '0.3800', no_ask_dollars: '0.3900' });
  const file = { '/zones.html': 'text/html', '/zones-core.js': 'text/javascript' }[u.pathname];
  return file ? route.fulfill({ contentType: file, body: readFileSync('radar-v47' + u.pathname) }) : route.abort();
});
await page.goto('http://zones.test/zones.html');
await page.waitForFunction(() => /\$40 ABOVE/.test(document.getElementById('hud').textContent));
const hud = await page.textContent('#hud');
assert.match(hud, /STRIKE \$/); assert.match(hud, /61¢ \/ 62¢/);
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
await page.click('#all'); await page.click('#out');
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace('.png', '-all.png') });
assert.deepStrictEqual(errors, []);
await browser.close();
console.log('ok zones-page');
