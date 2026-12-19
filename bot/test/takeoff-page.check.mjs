// Checks radar-v47/takeoff.html (the owner's ApexTakeoffEngine on Polymarket's 15-minute market) with a fake clock,
// fake candles and fake trades (no network). Run: NODE_PATH="$(npm root -g)" node bot/test/takeoff-page.check.mjs
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const HTML = fs.readFileSync(path.resolve(HERE, "../../radar-v47/takeoff.html"), "utf8");
let fails = 0; const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => { window.ONE_TEST = true; window.WebSocket = function () { return { send() {}, close() {} }; }; });
await page.route("**/*", (r) => r.request().url().startsWith("http://t.test/") ? r.fulfill({ status: 200, contentType: "text/html", body: HTML }) : r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
await page.goto("http://t.test/takeoff");
const R = await page.evaluate(() => {
  const out = {}, R0 = Math.floor(Date.now() / 900000) * 900; OFF = (R0 + 300) * 1000 - Date.now(); // 5 min into a 15-min round
  S.c1 = []; for (let i = 120; i >= 1; i--) { const t = (R0 + 300 - i * 60) * 1000, p = 45000 + (120 - i) * 2; S.c1.push({ t, o: p - 1, h: p + 1, l: p - 2, c: p, v: 5, pv: 5 * p }); }
  S.mk = { slug: "btc-updown-15m-" + R0, start: R0, end: R0 + 900, up: { bid: 0.49, ask: 0.5 }, down: { bid: 0.49, ask: 0.51 }, beat: 45100, at: Date.now() };
  const T = () => now() / 1000;
  for (let i = 0; i < 20; i++) { OFF += 500; agg("Coinbase", 45260, 20000, i % 2 === 0, now()); tick(); }
  out.cons = [TK.consensus_up_pct, TK.consensus_down_pct]; out.slug = S.mk.slug;
  // a single $300k taker buy with consensus 100% UP -> instant LONG at 50c
  OFF += 200; agg("Coinbase", 45262, 300000, true, now()); out.trig = TK.instant_trigger && TK.instant_trigger.tag; S.mk.at = Date.now(); tick();
  out.call1 = { sig: TK.active_signal, reason: TK.signal_reason, banner: $("call").textContent, calls: S.calls.length };
  // 20 s cooldown: another whale 5 s later makes no call
  OFF += 5000; agg("Coinbase", 45263, 300000, true, now()); S.mk.at = Date.now(); tick(); out.cool = S.calls.length;
  // price band: a whale when Up costs 85c -> no call
  OFF += 21000; S.mk.up = { bid: 0.84, ask: 0.85 }; agg("Coinbase", 45264, 300000, true, now()); S.mk.at = Date.now(); tick(); out.band = S.calls.length;
  // last 45 s -> WAIT
  OFF = (R0 + 880) * 1000 - Date.now(); S.mk.at = Date.now(); tick(); out.late = { sig: TK.active_signal, sub: $("sub").textContent, banner: $("call").textContent };
  draw(); out.wide = document.documentElement.scrollWidth; out.t1 = $("t1").textContent;
  return out;
});
await page.screenshot({ path: "/tmp/takeoff.png" });
await browser.close();
ok(R.slug.startsWith("btc-updown-15m-"), `15-minute market (${R.slug})`);
ok(R.cons[0] === 100, `consensus from his 4 votes on 1-minute candles: UP ${R.cons[0]}%`);
ok(/WHALE BUY \$300k/.test(R.trig || "") && R.call1.sig === "LONG" && R.call1.banner === "BUY UP @ 50¢" && /WHALE BUY \$300k -> BUY LONG @ 50c \| Cons 100%/.test(R.call1.reason), `a $300k taker buy with consensus 100% = instant ${R.call1.banner} (${R.call1.reason})`);
ok(R.cool === 1, "20 s cooldown");
ok(R.band === 1, "no call when the side costs over 78¢");
ok(R.late.sig === "WAIT" && /Round closing guard/.test(R.late.sub), `last 45 s: ${R.late.sub}`);
ok(R.wide <= 390 && errors.length === 0, `fits a 390px phone, no script errors ${errors.join(" | ")}`);
console.log(fails ? `${fails} check(s) failed` : "all checks passed"); process.exit(fails ? 1 : 0);
