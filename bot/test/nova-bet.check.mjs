// Checks the NOVA bet panel (radar-v47/nova-bet.js) + its relay (worker/nova-bet.js) in an iPhone-size browser against a
// fake Kalshi that checks every signature with the test key's public half, exactly as Kalshi does
// (RSA-PSS SHA-256, salt = 32, message = timestamp + method + path without the query string).
// No real Kalshi call is made and no real key is used: the key here is made fresh for the test.
// Run: NODE_PATH="$(npm root -g)" node bot/test/nova-bet.check.mjs   (SHOT=/path.png saves phone screenshots)
// PAGE=takeoff runs the same checks on the copy of the panel on /takeoff (radar-v47/takeoff-bet.js).
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { novaKalshi, checkCall } from "../../worker/nova-bet.js";
const PAGE = process.env.PAGE || "nova";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SITE = path.resolve(HERE, "../../radar-v47");
const file = (f) => fs.readFileSync(path.join(SITE, f), "utf8");
let fails = 0; const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };

// ---- the relay's allow-list on its own ----
const T = "KXBTC15M-26DEC202015-15";
const order = (x = {}) => ({ ticker: T, client_order_id: crypto.randomUUID(), side: "bid", count: "5", price: "0.55", time_in_force: "immediate_or_cancel", self_trade_prevention_type: "taker_at_cross", ...x });
ok(checkCall("GET", "/trade-api/v2/portfolio/balance") === "" && checkCall("POST", "/trade-api/v2/portfolio/events/orders", order()) === "", "relay allows balance and a BTC 15-min order that fills now");
ok(checkCall("POST", "/trade-api/v2/portfolio/events/orders", order({ ticker: "KXELONTWEETS-26DEC" })) !== "", "relay refuses other markets");
ok(checkCall("POST", "/trade-api/v2/portfolio/events/orders", order({ time_in_force: "good_till_canceled" })) !== "", "relay refuses resting orders");
ok(checkCall("POST", "/trade-api/v2/portfolio/events/orders", order({ price: "1.00" })) !== "" && checkCall("POST", "/trade-api/v2/portfolio/events/orders", order({ count: "0" })) !== "", "relay refuses bad prices and counts");
ok(["/trade-api/v2/portfolio/withdrawals", "/trade-api/v2/api_keys", "/trade-api/v2/portfolio/orders"].every((p) => checkCall("POST", p, {}) !== ""), "relay refuses withdrawals, key changes and anything else");
ok(checkCall("POST", "/trade-api/v2/portfolio/intra_exchange_instance_transfer", { source: "event_contract", destination: "margined", amount: 100, source_exchange_shard: 0, destination_exchange_shard: 2 }) !== "", "relay refuses moving cash out of event contracts");

// ---- a fresh test key (Kalshi's format: PKCS#1 PEM) and a fake Kalshi that verifies signatures ----
const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const PEM = privateKey.export({ type: "pkcs1", format: "pem" }), KEY_ID = "a1b2c3d4-test-key-0000-000000000001";
const kv = new Map(), KV = { get: async (k) => kv.get(k) ?? null, put: async (k, v) => kv.set(k, v), delete: async (k) => kv.delete(k) };
const calls = [];
let bad = 0, posN = 0;
const kalshi = async (url, init) => {
  const u = new URL(url), h = init.headers, msg = h["KALSHI-ACCESS-TIMESTAMP"] + init.method + u.pathname;
  const good = h["KALSHI-ACCESS-KEY"] === KEY_ID && crypto.verify("sha256", Buffer.from(msg), { key: publicKey, padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 }, Buffer.from(h["KALSHI-ACCESS-SIGNATURE"], "base64"));
  const body = init.body ? JSON.parse(init.body) : null; calls.push({ method: init.method, path: u.pathname + u.search, body, good });
  const R = (x, s = 200) => new Response(JSON.stringify(x), { status: s });
  if (!good) { bad++; return R({ error: { code: "INCORRECT_API_KEY_SIGNATURE", message: "bad signature" } }, 401); }
  if (u.pathname.endsWith("/portfolio/balance")) return R({ balance: 2500, balance_dollars: "25.00", portfolio_value: 2500, updated_ts: 1, balance_breakdown: [{ exchange_index: 0, balance: "20.00" }, { exchange_index: 2, balance: "5.00" }] });
  if (u.pathname.endsWith("/portfolio/positions")) return R({ market_positions: posN ? [{ ticker: u.searchParams.get("ticker"), position_fp: posN.toFixed(2), market_exposure_dollars: (Math.abs(posN) * 0.75).toFixed(2) }] : [] });
  if (u.pathname.endsWith("/intra_exchange_instance_transfer")) return R({ transfer_id: "t1" });
  if (u.pathname.endsWith("/portfolio/events/orders")) { const n = Number(body.count); posN += body.reduce_only ? (body.side === "ask" ? -n : n) : body.side === "bid" ? n : -n; return R({ order_id: "o1", fill_count: body.count, remaining_count: "0.00", average_fill_price: body.side === "bid" ? (Number(body.price) - 0.01).toFixed(4) : (Number(body.price) + 0.01).toFixed(4), average_fee_paid: "0.0140", ts_ms: 1 }, 201); }
  return R({ error: { message: "unknown" } }, 404);
};

const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
const page = await browser.newPage({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3 });
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => { window.WebSocket = function () { this.readyState = 1; this.send = () => {}; this.close = () => {}; }; window.Worker = function () { this.postMessage = () => {}; }; });
await page.route("**/*", async (r) => {
  const u = new URL(r.request().url()), j = (x) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(x) });
  if (u.host === "t.test" && u.pathname === "/" + PAGE) return r.fulfill({ status: 200, contentType: "text/html", body: file(PAGE + ".html") });
  if (["/nova-app.js", "/nova-bet.js", "/takeoff-bet.js"].includes(u.pathname)) return r.fulfill({ status: 200, contentType: "text/javascript", body: file(u.pathname.slice(1)) });
  if (u.pathname === "/nova-model.json") return r.fulfill({ status: 200, contentType: "application/json", body: file("nova-model.json") });
  if (u.pathname === "/nova/api/market") { const s = Math.floor(Date.now() / 900000) * 900; return j({ start: s, end: s + 900, ticker: T, eventTicker: "KXBTC15M-26DEC202015", exchangeIndex: 2, strike: 46000.5, at: Date.now(), odds: { up: { bid: 0.73, ask: 0.74, at: Date.now() }, down: { bid: 0.26, ask: 0.27, at: Date.now() } } }); }
  if (u.pathname === "/nova/kalshi") { // the real relay code, with the fake Kalshi behind it
    const res = await novaKalshi(new Request("https://t.test/nova/kalshi", { method: "POST", body: r.request().postData() }), { BUCKO_KV: KV }, { fetchFn: kalshi, kv: KV });
    return r.fulfill({ status: res.status, contentType: "application/json", body: await res.text() });
  }
  if (u.pathname.startsWith("/nova/api/") || u.pathname === "/model/latest") return j({ rows: [] });
  return r.fulfill({ status: 404, body: "" });
});
await page.goto("https://t.test/" + PAGE); // WebCrypto needs a secure page (the real site is https)
await page.waitForTimeout(1500);
ok(await page.isVisible("#betSetup") && !(await page.isVisible("#betMain")), "no key yet: the one-time setup shows, no bet buttons");
await page.fill("#betKeyId", KEY_ID); await page.fill("#betKeyText", PEM); await page.click("#betSave");
await page.waitForSelector("#betMain:not([hidden])", { timeout: 5000 }).catch(() => {});
await page.waitForTimeout(400);
const after = await page.evaluate(async () => { const d = await new Promise((res) => { const r = indexedDB.open("nova-bet", 1); r.onsuccess = () => res(r.result); }); const k = await new Promise((res) => { const g = d.transaction("kv").objectStore("kv").get("key"); g.onsuccess = () => res(g.result); });
  let exported = "no"; try { await crypto.subtle.exportKey("pkcs8", k.key); exported = "yes"; } catch {} return { cash: document.getElementById("betCash").textContent, keyText: document.getElementById("betKeyText").value, extractable: k.key.extractable, exported, stored: Object.keys(k).join(",") }; });
ok(after.cash === "$25.00" && kv.get("nova-kalshi-owner") === KEY_ID, `key checked with Kalshi (signature verified), cash shows ${after.cash}, this key is now the page's owner`);
ok(after.extractable === false && after.exported === "no" && after.keyText === "", `the key on the phone can't be read back out (extractable=${after.extractable}, export=${after.exported}); the pasted text is cleared`);
ok(!calls.some((c) => JSON.stringify(c).includes("PRIVATE KEY")), "the private key never reached the site or Kalshi");
if (process.env.SHOT) { await page.locator("#betBox").scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.SHOT }); }

// Buy UP 10: Kalshi's UP ask is 74¢ -> limit 75¢; the market trades in section 2 holding $5 -> moves the $20 from section 0 first
await page.click('[data-q="10"]'); await page.click("#betUp"); await page.waitForSelector(".confirm");
const sheet = await page.textContent(".confirm");
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace(/\.png$/, "-confirm.png") });
ok(sheet.includes("Buy 10 UP?") && sheet.includes("74¢") && sheet.includes("75¢") && sheet.includes("$7.50") && sheet.includes("First moves $20.00"), "BUY UP asks to confirm first: 10 at 74¢ (75¢ at most), most $7.50 + fee, moves the $20 to the market's section");
const n0 = calls.filter((c) => c.path.includes("orders")).length;
await page.click(".confirm [data-no]"); await page.waitForTimeout(300);
ok(calls.filter((c) => c.path.includes("orders")).length === n0 && (await page.textContent("#betMsg")).includes("Cancelled"), "Cancel sends nothing");
await page.click("#betUp"); await page.waitForSelector(".confirm"); await page.click(".confirm [data-ok]"); await page.waitForTimeout(2600);
const tr = calls.find((c) => c.path.endsWith("intra_exchange_instance_transfer")), up = calls.filter((c) => c.path.endsWith("/events/orders")).at(-1);
ok(tr && tr.body.amount === 200000 && tr.body.source_exchange_shard === 0 && tr.body.destination_exchange_shard === 2, `cash moved to section 2 first: ${tr && tr.body.amount} centicents = $20`);
ok(up && up.body.side === "bid" && up.body.price === "0.75" && up.body.count === "10" && up.body.time_in_force === "immediate_or_cancel" && up.body.ticker === T, `UP order = buy YES at up to 75¢, fills now or not at all: ${JSON.stringify(up && up.body)}`);
ok((await page.textContent("#betMsg")).startsWith("Bought 10 UP at 74¢"), `result shown: ${await page.textContent("#betMsg")}`);
await page.waitForTimeout(300);
ok((await page.textContent("#betPos")).startsWith("10 UP"), `position: ${await page.textContent("#betPos")}`);

// Sell the 10 UP: bid 73¢ -> sell YES at 72¢ or better, reduce-only
await page.click("#betSell"); await page.waitForSelector(".confirm"); const sellSheet = await page.textContent(".confirm"); await page.click(".confirm [data-ok]"); await page.waitForTimeout(1200);
const sl = calls.filter((c) => c.path.endsWith("/events/orders")).at(-1);
ok(sellSheet.includes("Sell 10 UP?") && sl.body.side === "ask" && sl.body.price === "0.72" && sl.body.reduce_only === true && sl.body.count === "10", `SELL = sell YES at 72¢ or better, only what you hold: ${JSON.stringify(sl.body)}`);
ok((await page.textContent("#betMsg")).startsWith("Sold 10 UP"), `result shown: ${await page.textContent("#betMsg")}`);

// Buy DOWN 5: Kalshi's DOWN ask 27¢ -> limit 28¢ = sell YES at 72¢ or more
await page.click('[data-q="5"]'); await page.click("#betDown"); await page.waitForSelector(".confirm"); await page.click(".confirm [data-ok]"); await page.waitForTimeout(1200);
const dn = calls.filter((c) => c.path.endsWith("/events/orders")).at(-1);
ok(dn.body.side === "ask" && dn.body.price === "0.72" && dn.body.count === "5", `DOWN order = buy NO at up to 28¢ (Kalshi's YES side: ask 72¢): ${JSON.stringify(dn.body)}`);
ok((await page.textContent("#betMsg")).startsWith("Bought 5 DOWN at 27¢"), `result shown: ${await page.textContent("#betMsg")}`);
ok(bad === 0 && calls.every((c) => c.good), `every call to Kalshi carried a valid signature (${calls.length} calls)`);

// another key is refused by the relay; removing the key on the phone frees the page for a new key
const other = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs1", format: "pem" });
const stranger = await page.evaluate(async (pem) => { const k = { keyId: "ffffffff-other-key", ...(await __novaBet.importPem(pem)) }; const s = await __novaBet.signed(k, "GET", "/trade-api/v2/portfolio/balance");
  const r = await fetch("/nova/kalshi", { method: "POST", body: JSON.stringify({ method: "GET", path: "/trade-api/v2/portfolio/balance", ...s }) }); return { status: r.status, j: await r.json() }; }, other);
ok(stranger.status === 403 && /owner/.test(JSON.stringify(stranger.j)), `someone else's key is refused: ${stranger.status} ${stranger.j.data.error.message}`);
await page.click("#betForget"); await page.waitForSelector(".confirm"); await page.click(".confirm [data-ok]"); await page.waitForTimeout(800);
ok(await page.isVisible("#betSetup") && !kv.has("nova-kalshi-owner"), "Remove key: gone from the phone, and the page is free for a new key");
ok(errors.length === 0, `no script errors${errors.length ? ": " + errors.join(" | ") : ""}`);
await browser.close();
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
