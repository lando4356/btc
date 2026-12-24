// /pro: the indicator math, then the real page in an iPhone-size browser with made-up prices: it draws, a Pine script runs
// in the sandbox and can't read the site's storage, a drawing is placed by touch and survives a reload.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { ema, sma, rsi, macd, vwap, heikin, addSecond, flow, globalPrice } from '../../radar-v47/pro-core.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
assert.deepEqual(sma([1, 2, 3, 4], 2), [null, 1.5, 2.5, 3.5]);
assert.deepEqual(ema([2, 4, 6, 8], 3), [null, null, 4, 6]);
assert.equal(rsi([1, 2, 3, 4, 5], 3).at(-1), 100);
assert.equal(rsi([5, 4, 3, 2, 1], 3).at(-1), 0);
assert.equal(macd(Array(60).fill(7)).hist.at(-1), 0);
near(vwap([{ time: 0, high: 3, low: 1, close: 2, volume: 1 }, { time: 60, high: 6, low: 4, close: 5, volume: 3 }])[1], 4.25);
near(heikin([{ time: 0, open: 1, high: 4, low: 0, close: 3, volume: 1 }])[0].close, 2);

// his scripts on /pro give the same trail and boxes as the 4 CHARTS box on /takeoff
{
  const vm = await import('node:vm'), ctx = {}; vm.createContext(ctx);
  vm.runInContext((await readFile(new URL('../../radar-v47/takeoff-combo.js', import.meta.url), 'utf8')) + ';globalThis.COMBO = COMBO;', ctx);
  const { utBot, fvgBlocks, orderBlocks } = await import('../../radar-v47/pro-mine.js');
  let seed = 7, px = 70000; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bars = Array.from({ length: 700 }, (_, i) => { const o = px + (rnd() - 0.5) * 30, c = o + (rnd() - 0.5) * (rnd() < 0.08 ? 700 : 120); px = c; return { time: i * 60, open: o, close: c, high: Math.max(o, c) + rnd() * 25, low: Math.min(o, c) - rnd() * 25, volume: 1 }; });
  const eng = new ctx.COMBO.Engine(), trail = [];
  for (const b of bars) { eng.close({ t: b.time, o: b.open, h: b.high, l: b.low, c: b.close }); trail.push(eng.a10 == null ? null : eng.trail); }
  const mine = utBot(bars), box = z => `${z.dir}:${z.lo.toFixed(6)}:${z.hi.toFixed(6)}`;
  trail.forEach((v, i) => (v == null ? assert.equal(mine.trail[i], null) : near(mine.trail[i], v)));
  assert.ok(mine.marks.some(m => m.buy) && mine.marks.some(m => !m.buy));
  let seenF = 0, seenO = 0;
  for (let n = 100; n <= 700; n += 100) {
    const e = new ctx.COMBO.Engine(); for (const b of bars.slice(0, n)) e.close({ t: b.time, o: b.open, h: b.high, l: b.low, c: b.close });
    const f = fvgBlocks(bars.slice(0, n)), o = orderBlocks(bars.slice(0, n)); seenF += f.length; seenO += o.length;
    assert.deepEqual(f.map(box), Array.from(e.fvg, box)); assert.deepEqual(o.map(box), Array.from(e.ob, box));
  }
  assert.ok(seenF && seenO, 'the made-up prices drew no boxes');
}

// aggr.trade flow math
const secs = new Map();
for (const [sec, price, buy] of [[299, 100, 5], [300, 101, 7], [310, 103, 0], [320, 99, 1]]) {
  const x = addSecond(secs, sec); x.o = x.h = x.l = x.c = price; x.buy += buy;
}
let f = flow(secs, 300, 325);
assert.deepEqual([f.get(300).open, f.get(300).high, f.get(300).low, f.get(300).close, f.get(300).buy, f.get(300).full], [101, 103, 99, 99, 8, true]);
assert.equal(f.get(0).full, false); // joined part way through
assert.equal(flow(secs, 300, 400).get(300).full, false); // nothing for over 30 s
near(globalPrice({ a: { p: 100, at: 1000 }, b: { p: 100.2, at: 1000 }, c: { p: 100.1, at: 1000 }, far: { p: 200, at: 1000 }, old: { p: 1, at: -20000 } }, 2000), 100.1);

// the exchange feeds are the /unified page's own, not a second version
const unified = await readFile(new URL('../../radar-v47/unified.html', import.meta.url), 'utf8');
const feed = await readFile(new URL('../../radar-v47/aggr-feed.js', import.meta.url), 'utf8');
const venueLines = feed.split('\n').filter(l => /^\s*vfeed\('|^\s*if\(m\.|A\('|L\('/.test(l));
assert.ok(venueLines.length > 35);
for (const l of venueLines) assert.ok(unified.includes(l), 'feed differs from /unified: ' + l.slice(0, 90));

const root = fileURLToPath(new URL('../../radar-v47/', import.meta.url));
const types = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript' };
const now = () => Math.floor(Date.now() / 1000);
const srv = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/k') { const s = Math.floor(now() / 900) * 900; res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ open_time: new Date(s * 1000).toISOString(), close_time: new Date((s + 900) * 1000).toISOString(), floor_strike: 70010, yes_ask_dollars: '0.55', no_ask_dollars: '0.47', yes_bid_dollars: '0.53', no_bid_dollars: '0.45' })); }
  if (path === '/model/latest') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ now: Date.now(), latest: { postedAt: Date.now(), chartBot: { accounts: [
    { key: 'lines', balance: 512.5, bets: 2, won: 1, open: [{ side: 'YES', price: 45, bid: 52 }] }, { key: 'ut', balance: 488, bets: 3, won: 1, open: [] }] } } })); }
  try {
    const file = path === '/pro' ? 'pro.html' : path.slice(1);
    const body = await readFile(root + file);
    res.setHeader('content-type', types[file.split('.').pop()] || 'text/plain'); res.end(body);
  } catch { res.statusCode = 404; res.end(); }
});
await new Promise(r => srv.listen(0, r));
const base = `http://127.0.0.1:${srv.address().port}`;

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const { defaultBrowserType, ...phone } = devices['iPhone 15 Pro'];
const page = await (await browser.newContext(phone)).newPage();
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
await page.route('https://api.exchange.coinbase.com/**', route => {
  const u = new URL(route.request().url());
  if (u.pathname.endsWith('/ticker')) return route.fulfill({ json: { price: '70025.5' } });
  const g = Number(u.searchParams.get('granularity')), end = u.searchParams.get('end') ? Date.parse(u.searchParams.get('end')) / 1000 : now();
  const top = Math.floor(end / g) * g;
  const px = t => 70000 + Math.sin(t / g / 9) * 160 + Math.sin(t / g / 2.3) * 45;
  route.fulfill({ json: Array.from({ length: 300 }, (_, i) => { const t = top - i * g, o = px(t - g), c = px(t); return [t, Math.min(o, c) - 12, Math.max(o, c) + 12, o, c, 3 + (i % 7)]; }) });
});

// fake exchanges: Coinbase trades twice a second (one is a $900k buy), Bybit prints trades and a long liquidation
await page.routeWebSocket(/.*/, ws => {
  const url = ws.url(), send = m => { try { ws.send(JSON.stringify(m)); } catch { clearInterval(timer); } };
  let n = 0, timer = null;
  const px = () => 70000 + Math.sin(Date.now() / 3000) * 40;
  if (url.includes('ws-feed.exchange.coinbase.com')) timer = setInterval(() => { n++;
    send({ type: 'match', price: String(px()), size: String(n % 10 ? 0.2 : 13), side: n % 3 ? 'sell' : 'buy', time: new Date().toISOString() });
  }, 250);
  else if (url.includes('bybit.com/v5/public/linear')) timer = setInterval(() => {
    send({ topic: 'publicTrade.BTCUSDT', data: [{ p: String(px()), v: '0.1', S: 'Sell', T: Date.now() }] });
    send({ topic: 'allLiquidation.BTCUSDT', data: [{ p: String(px()), v: '2', S: 'Buy', T: Date.now() }] });
  }, 700);
  ws.onClose(() => clearInterval(timer));
});
await page.goto(base + '/pro');
await page.waitForFunction(() => window.PRO?.bars.length > 1000);
// the chart paper bot's score line
await page.waitForFunction(() => /BOT \(fake\).*TP\/SL \$512\.50 1\/2 won ▲ UP 45¢→52¢.*UT line \$488\.00/.test(document.getElementById('bot').textContent));
await page.waitForFunction(() => /STRIKE 70,010/.test(document.getElementById('ticker').textContent));

// the newest candle is still in view after the older pages arrived, and after changing timeframe
const newestInView = () => page.waitForFunction(() => { const r = window.PRO.chart.timeScale().getVisibleLogicalRange(), n = window.PRO.bars.length; return r && r.from < n - 1 && r.to >= n - 1 && r.to < n + 40; }, null, { timeout: 5000 });
await page.waitForTimeout(1500); await newestInView();

// indicators on, no errors
await page.click('#indBtn');
for (const name of ['RSI 14', 'MACD', 'RCI Ribbon', 'Bollinger Bands', 'VWAP', 'Daily sell / target levels']) await page.getByText(name, { exact: true }).click();
await page.click('#indSheet [data-close]');

// the exchange feeds arrive: the header counts them and the panes fill
await page.waitForFunction(() => /AGGR 2\/33/.test(document.getElementById('flow').textContent) && /Buy \d+%/.test(document.getElementById('flow').textContent));
await page.waitForFunction(() => /longs \$[1-9]/.test(document.getElementById('flow').textContent));
await page.waitForFunction(() => /BUY \$/.test(document.getElementById('legend').textContent) && /CVD/.test(document.getElementById('legend').textContent));

// no camera button (owner, Dec 24 2026: "take it off my chart right away"): it opened the phone's share sheet over the chart
assert.equal(await page.locator('.bar button', { hasText: '📷' }).count(), 0, 'the camera button is back');

// drawn at 40 frames a second
await page.waitForTimeout(2500);
const rate = await page.evaluate(() => window.PRO.fps);
assert.ok(rate >= 36 && rate <= 42, 'fps ' + rate);

// whale orders list
await page.click('#tapeBtn');
await page.waitForFunction(() => /\$9\d\dk\s*Coinbase/.test(document.getElementById('tape').textContent), null, { timeout: 15000 });
await page.click('#tapeSheet [data-close]');

// 1-second candles come from the feed alone, and keep coming
await page.getByRole('button', { name: '1s', exact: true }).click();
await page.waitForFunction(() => window.PRO.bars.length >= 4 && window.PRO.bars.at(-1).time - window.PRO.bars[0].time < 3600);
const n1 = await page.evaluate(() => window.PRO.bars.length);
await page.waitForFunction(n => window.PRO.bars.length >= n + 2, n1);
assert.ok(await page.evaluate(() => Math.abs(window.PRO.bars.at(-1).close - 70000) < 60));
await page.getByRole('button', { name: '5m', exact: true }).click();
await page.waitForFunction(() => window.PRO.bars.length > 1000);

// each example script runs and draws
for (const [example, test] of [['Example: EMA cross', 'window.PRO.pine?.fills.length === 1 && window.PRO.pine.markers.length > 0'],
  ['Example: RSI pane', 'window.PRO.pine?.title === "RSI" && window.PRO.pine.hlines.length === 2'],
  ['Example: strategy', 'window.PRO.pine?.title === "Breakout" && window.PRO.pine.trades.length > 0']]) {
  await page.click('#codeBtn');
  await page.selectOption('#scripts', example);
  await page.click('#run');
  await page.waitForFunction(test, null, { timeout: 30000 });
  await page.click('#codeSheet [data-close]');
}

// pasted code cannot reach the site's storage or the page
await page.evaluate(() => localStorage.setItem('secret', 'x'));
const frame = page.frames().find(f => f !== page.mainFrame());
const reach = await frame.evaluate(() => ['localStorage.getItem("secret")', 'indexedDB.open("a")', 'parent.document.title']
  .map(code => { try { eval(code); return 'reached'; } catch { return 'blocked'; } }));
assert.deepEqual(reach, ['blocked', 'blocked', 'blocked']);

// a broken script says why
await page.click('#codeBtn');
await page.fill('#code', '//@version=6\nindicator("x")\nplot(nope(');
await page.click('#run');
await page.waitForFunction(() => document.getElementById('out').classList.contains('bad'));
await page.fill('#code', '//@version=6\nindicator("Box", overlay=true)\nif barstate.islast\n    box.new(bar_index-30, high+100, bar_index, low-100, bgcolor=color.new(color.blue,80))\n    label.new(bar_index, high, "HI")');
await page.click('#run');
await page.waitForFunction(() => window.PRO.pine?.boxes.length === 1 && window.PRO.pine.labels.length === 1);
await page.click('#codeSheet [data-close]');

// draw a trend line with a finger-style drag, then reload: it is still there
await page.click('button[aria-label="Trend line"]');
const box = await page.locator('#chart').boundingBox();
await page.mouse.move(box.x + 60, box.y + 120); await page.mouse.down(); await page.mouse.move(box.x + 220, box.y + 200, { steps: 8 }); await page.mouse.up();
await page.waitForFunction(() => window.PRO.drawings.drawings().length === 1);
// the 10-second reload and the feed's updates leave the drawing tools alone (an armed tool stays armed)
await page.click('button[aria-label="Fib retracement"]');
await page.evaluate(() => { window.held = window.PRO.drawings; });
await page.waitForTimeout(12000);
assert.ok(await page.evaluate(() => window.held === window.PRO.drawings && window.PRO.drawings.tool() === 'fib-retracement'));
await page.click('button[aria-label="Cursor"]');
for (const tf of ['1m', '1s', '1h', '5m']) { await page.getByRole('button', { name: tf, exact: true }).click(); await page.waitForFunction(() => window.PRO.bars.length > (document.querySelector('#tfs .on').textContent === '1s' ? 1 : 1000) && window.PRO.drawings); await page.waitForTimeout(1500); await newestInView(); }
await page.reload();
await page.waitForFunction(() => window.PRO?.drawings?.drawings().length === 1 && window.PRO.pine?.boxes.length === 1, null, { timeout: 30000 });
if (process.env.SHOT) { await page.waitForTimeout(800); await page.screenshot({ path: process.env.SHOT }); }

assert.deepEqual(problems, []);
await browser.close(); srv.closeAllConnections(); srv.close();
console.log('ok pro-page');
process.exit(0); // the fake exchanges' timers would keep Node running
