// Checks TAKEOFF 3D (/takeoff3d): same engine + feeds as /takeoff, Buy / Skip, the Cash out watcher, the record; also that it works without 3D.
// Run: NODE_PATH="$(npm root -g)" node bot/test/takeoff3d.check.mjs
import { createRequire } from "node:module"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { cashOut, edgeOf } from "../../takeoff3d-src/watch.js";
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../radar-v47"), rd = (f) => fs.readFileSync(path.join(DIR, f), "utf8"); let fails = 0; const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };
const js = (s) => s.split('"use strict";')[1].split("</script>")[0].trim(), A = js(rd("takeoff.html")).split("\n"), B = js(rd("takeoff3d.html")).split("\n"), diff = A.filter((l, i) => l !== B[i]).length;
ok(A.length === B.length && diff === 3, `engine + feeds are /takeoff's own code, only 3 lines swapped (chart x2, voice): ${diff}`);
ok(cashOut({ entry: 0.55, bid: 0.7, chance: 0.68, mom: -1.5 }) && !cashOut({ entry: 0.55, bid: 0.7, chance: 0.9, mom: -1.5 }) && !cashOut({ entry: 0.55, bid: 0.7, chance: 0.68, mom: 0.5 }) && !cashOut({ entry: 0.55, bid: 0.6, chance: 0.5, mom: -3 }) && cashOut({ entry: 0.55, bid: 0.96, chance: 1, mom: 2 }), "watcher: sells a turn, holds while cheap, while still going, or under +10c; sells at 95c");
ok(edgeOf(0.62, 0.55) > 0.05 && edgeOf(0.57, 0.55) < 0.03, "edge after the fee");
const { chromium } = createRequire(import.meta.url)("playwright"), b = await chromium.launch({ args: ["--use-gl=disabled", "--disable-gpu", "--disable-software-rasterizer"] });
for (const [name, viewport] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1440, height: 900 }]]) {
  const p = await b.newPage({ viewport }), errs = []; p.on("pageerror", (e) => errs.push(e.message)); const q = { ya: 0.56, yb: 0.55, na: 0.45, nb: 0.44 }, R = () => Math.floor(T() / 900000) * 900000, R0 = Math.floor(Date.now() / 900000) * 900000, off = R0 + 300000 - Date.now(); let sh = 0; const T = () => Date.now() + off + sh;
  await p.addInitScript((o) => { const r = Date.now.bind(Date); window.__s = 0; Date.now = () => r() + o + window.__s; window.WebSocket = function () { this.send = () => {}; this.close = () => {}; }; }, off);
  const px = (t) => 45000 + 60 * Math.sin(t / 2600) + 20 * Math.sin(t / 700) + 12 * Math.sin(t / 61);
  await p.route("**/*", (r) => { const u = new URL(r.request().url()), j = (o) => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) });
    if (u.pathname.endsWith("/candles")) { const g = +u.searchParams.get("granularity"), s = Math.floor(T() / 1000 / g) * g; return j(Array.from({ length: 300 }, (_, i) => { const t = s - i * g, o = px(t), c = px(t + g); return [t, Math.min(o, c) - 6, Math.max(o, c) + 6, o, c, 1]; })); }
    if (u.pathname.endsWith("/trades")) return j(Array.from({ length: 1000 }, (_, i) => ({ time: new Date(T() - i * 200).toISOString(), price: "45010", size: "0.01", side: "buy" })));
    if (u.pathname === "/k") return j({ ticker: "KXBTC15M-T" + R(), floor_strike: 45000, open_time: new Date(R()).toISOString(), close_time: new Date(R() + 900000).toISOString(), yes_ask_dollars: q.ya, yes_bid_dollars: q.yb, no_ask_dollars: q.na, no_bid_dollars: q.nb });
    if (u.pathname === "/kr") return j({ result: "yes" }); if (u.host !== "t.test" || u.pathname === "/favicon.ico") return r.fulfill({ status: 204 }); const f = path.join(DIR, u.pathname === "/takeoff3d" ? "takeoff3d.html" : u.pathname); return fs.existsSync(f) ? r.fulfill({ contentType: f.endsWith(".js") ? "text/javascript" : f.endsWith(".woff2") ? "font/woff2" : "text/html", body: fs.readFileSync(f) }) : j({}); });
  await p.goto("http://t.test/takeoff3d"); await p.evaluate(() => { window.__p = 45030; setInterval(() => { for (const v of ["Coinbase", "OKX futures"]) agg(v, window.__p, 0.01, Math.random() > 0.5, Date.now()); }, 80); }); await p.waitForTimeout(2600);
  const tx = (i) => p.textContent("#" + i), call = (s, c) => p.evaluate(([s, c]) => TK.call(now() / 1000, S.px, s, "TEST", c), [s, c]), ch = await p.evaluate(() => __t3.chance);
  ok(ch > 0.5 && (await tx("bUc")).endsWith("%"), `${name}: real chance shows (${await tx("bUc")})`); ok((await p.evaluate(() => OB.size)) > 20, name + ": chart is filled at once");
  await call("SHORT", 45); await p.waitForTimeout(300); ok((await tx("word")) === "Skip DOWN", `${name}: dear call = Skip (${await tx("say")})`); ok(await p.isHidden("#watch"), name + ": a skipped call isn't watched");
  await call("LONG", 56); await p.waitForTimeout(300); ok((await tx("word")) === "Buy UP", `${name}: cheap call = Buy (${await tx("say")})`); ok((await tx("wS")).startsWith("Last call: UP"), name + ": watches the last call");
  await p.click("#bU"); await p.waitForTimeout(300); ok((await tx("wS")) === "Your UP from 56¢", name + ": tap UP = watches your bet");
  Object.assign(q, { ya: 0.96, yb: 0.94, na: 0.06, nb: 0.04 }); await p.waitForTimeout(2600); ok((await tx("wD")) === "Hold" && (await tx("wG")) === "+38¢", `${name}: up and still going = Hold (${await tx("wG")})`);
  await p.evaluate(() => { window.__p = 45008; }); await p.waitForTimeout(1500); ok((await tx("word")) === "Cash out", `${name}: turns = Cash out (${await tx("say")})`);
  await p.click("#bX"); await p.waitForTimeout(300); ok(await p.isHidden("#watch"), name + ": Close ends it");
  await p.evaluate(() => { window.__s = 640000; }); sh = 640000; await p.waitForTimeout(11500); await p.click("#more"); ok(/^1 calls?, 1 made money/.test(await tx("rGood")) && /^1 calls?, 0 made money/.test(await tx("rSkip")), `${name}: record (${await tx("rGood")})`);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ": no sideways scroll"); ok(!errs.length, name + ": no script errors " + errs.join("; ")); await p.close();
}
await b.close(); console.log(fails ? `${fails} FAILED` : "ALL OK"); process.exit(fails ? 1 : 0);
