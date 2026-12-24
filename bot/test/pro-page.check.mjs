// /pro: the indicator math, then the real page in an iPhone-size browser with made-up prices: it draws, a Pine script runs
// in the sandbox and can't read the site's storage, a drawing is placed by touch and survives a reload.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { ema, sma, rsi, macd, vwap, heikin } from '../../radar-v47/pro-core.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
assert.deepEqual(sma([1, 2, 3, 4], 2), [null, 1.5, 2.5, 3.5]);
assert.deepEqual(ema([2, 4, 6, 8], 3), [null, null, 4, 6]);
assert.equal(rsi([1, 2, 3, 4, 5], 3).at(-1), 100);
assert.equal(rsi([5, 4, 3, 2, 1], 3).at(-1), 0);
assert.equal(macd(Array(60).fill(7)).hist.at(-1), 0);
near(vwap([{ time: 0, high: 3, low: 1, close: 2, volume: 1 }, { time: 60, high: 6, low: 4, close: 5, volume: 3 }])[1], 4.25);
near(heikin([{ time: 0, open: 1, high: 4, low: 0, close: 3, volume: 1 }])[0].close, 2);

const root = fileURLToPath(new URL('../../radar-v47/', import.meta.url));
const types = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript' };
const now = () => Math.floor(Date.now() / 1000);
const srv = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/k') { const s = Math.floor(now() / 900) * 900; res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ open_time: new Date(s * 1000).toISOString(), close_time: new Date((s + 900) * 1000).toISOString(), floor_strike: 70010, yes_ask_dollars: '0.55', no_ask_dollars: '0.47', yes_bid_dollars: '0.53', no_bid_dollars: '0.45' })); }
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

await page.goto(base + '/pro');
await page.waitForFunction(() => window.PRO?.bars.length > 1000);
await page.waitForFunction(() => /STRIKE 70,010/.test(document.getElementById('ticker').textContent));

// the newest candle is still in view after the older pages arrived, and after changing timeframe
const newestInView = () => page.waitForFunction(() => { const r = window.PRO.chart.timeScale().getVisibleLogicalRange(), n = window.PRO.bars.length; return r && r.from < n - 1 && r.to >= n - 1 && r.to < n + 40; }, null, { timeout: 5000 });
await page.waitForTimeout(1500); await newestInView();

// indicators on, no errors
await page.click('#indBtn');
for (const name of ['RSI 14', 'MACD', 'RCI Ribbon', 'Bollinger Bands', 'VWAP', 'Daily sell / target levels']) await page.getByText(name, { exact: true }).click();
await page.click('#indSheet [data-close]');

// each example script runs and draws
for (const [example, test] of [['Example: EMA cross', 'window.PRO.pine?.fills.length === 1 && window.PRO.pine.markers.length > 0'],
  ['Example: RSI pane', 'window.PRO.pine?.title === "RSI" && window.PRO.pine.hlines.length === 2'],
  ['Example: strategy', 'window.PRO.pine?.title === "Breakout" && window.PRO.pine.trades.length > 0']]) {
  await page.click('#codeBtn');
  await page.selectOption('#scripts', example);
  await page.click('#run');
  await page.waitForFunction(test, null, { timeout: 30000 }).catch(async e => { console.log(example, problems, await page.evaluate(() => [document.getElementById('out').textContent, window.PRO.pine && JSON.stringify(window.PRO.pine).slice(0, 600)])); throw e; });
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
for (const tf of ['1m', '1h', '5m']) { await page.getByRole('button', { name: tf, exact: true }).click(); await page.waitForFunction(() => window.PRO.bars.length > 1000 && window.PRO.drawings); await page.waitForTimeout(1500); await newestInView(); }
await page.reload();
await page.waitForFunction(() => window.PRO?.drawings?.drawings().length === 1 && window.PRO.pine?.boxes.length === 1, null, { timeout: 30000 });
if (process.env.SHOT) { await page.waitForTimeout(800); await page.screenshot({ path: process.env.SHOT }); }

assert.deepEqual(problems, []);
await browser.close(); srv.close();
console.log('ok pro-page');
