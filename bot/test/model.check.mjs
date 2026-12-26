// Checks worker/model.js: only GitHub-signed posts from our model-runner workflow are accepted, the page reads the latest
// call, Run now asks are rate-limited and capped. GitHub's signing key is faked with a key made here.
// Run: node bot/test/model.check.mjs
import { cockpitRoute, COCKPIT_WORKFLOW } from "../../worker/cockpit.js";
import { verifyGithubToken, modelRoute, ISSUER, AUDIENCE, WORKFLOW } from "../../worker/model.js";

let fails = 0;
const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };

const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const other = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const pub = await crypto.subtle.exportKey("jwk", kp.publicKey);
const jwks = { keys: [{ ...pub, kid: "k1", alg: "RS256", use: "sig" }] };
const b64u = (buf) => Buffer.from(buf).toString("base64url");
const NOW = Date.now(), sec = Math.floor(NOW / 1000);
async function token(claims = {}, key = kp.privateKey, kid = "k1") {
  const h = b64u(JSON.stringify({ alg: "RS256", kid, typ: "JWT" }));
  const p = b64u(JSON.stringify({ iss: ISSUER, aud: AUDIENCE, repository: "lando4356/btc", job_workflow_ref: WORKFLOW, nbf: sec - 10, iat: sec - 10, exp: sec + 300, ...claims }));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(h + "." + p));
  return `${h}.${p}.${b64u(sig)}`;
}
let jwksCalls = 0;
const fetchFn = async (u) => { jwksCalls++; ok(u === ISSUER + "/.well-known/jwks", "GitHub's public keys come from GitHub"); return new Response(JSON.stringify(jwks), { status: 200 }); };

ok((await verifyGithubToken(await token(), { fetchFn, now: NOW })).repository === "lando4356/btc", "a genuine token from our workflow is accepted");
const bad = async (t, why) => { try { await verifyGithubToken(t, { fetchFn, now: NOW }); ok(false, why + " is rejected"); } catch (e) { ok(true, `${why} is rejected (${e.message})`); } };
await bad(await token({}, other.privateKey), "a token signed by someone else's key");
await bad(await token({ repository: "someone/else" }), "a token from another repo");
await bad(await token({ job_workflow_ref: "lando4356/btc/.github/workflows/paper-bot.yml@refs/heads/main" }), "a token from another workflow");
await bad(await token({ job_workflow_ref: WORKFLOW.replace("refs/heads/main", "refs/heads/evil") }), "a token from another branch");
await bad(await token({ aud: "something-else" }), "a token for another audience");
await bad(await token({ exp: sec - 1 }), "an expired token");
await bad("not.a.token", "garbage");
ok(jwksCalls === 1, `GitHub's keys are fetched once and reused (${jwksCalls})`);

// routes with a fake KV
const store = new Map();
const kv = { get: async (k, o) => (store.has(k) ? JSON.parse(store.get(k)) : null), put: async (k, v) => { store.set(k, v); } };
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
const call = async (path, { method = "GET", body, auth } = {}) => {
  const req = new Request("https://x" + path, { method, body: body ? JSON.stringify(body) : undefined, headers: auth ? { Authorization: "Bearer " + auth } : {} });
  const r = await modelRoute(req, { BUCKO_KV: kv }, new URL(req.url), J, { fetchFn, now: NOW });
  return { status: r.status, j: await r.json() };
};
const result = { at: NOW - 5000, secs: 21.5, ok: true, side: "UP", pUp: 56.26, lines: ["Out-of-Sample Accuracy (All Bars): 0.5429", "Next 15m Prediction: UP (P(Up) = 56.26%)"], why: "on schedule", recent: [{ at: NOW - 5000, side: "UP", pUp: 56.26 }], extra: "dropped" };
let r = await call("/model/post", { method: "POST", body: result });
ok(r.status === 403 && store.size === 0, "a post without GitHub's token is refused and nothing is saved");
r = await call("/model/post", { method: "POST", body: result, auth: await token({ repository: "someone/else" }) });
ok(r.status === 403, "a post signed for another repo is refused");
r = await call("/model/post", { method: "POST", body: result, auth: await token() });
ok(r.status === 200 && r.j.ok, "the runner's signed post is saved");
r = await call("/model/latest");
ok(r.j.latest && r.j.latest.side === "UP" && r.j.latest.pUp === 56.26 && r.j.latest.lines.length === 2 && !("extra" in r.j.latest), `the page reads the latest call (${r.j.latest.side} ${r.j.latest.pUp}%), extra fields dropped`);

r = await call("/model/ask", { method: "POST" });
ok(r.j.ok && r.j.t && !r.j.pending, "Run now is recorded");
const first = r.j.t;
r = await call("/model/ask", { method: "POST" });
ok(r.j.pending && r.j.t === first, "a second tap within 20 s doesn't write again");
ok((await call("/model/ask")).j.t === first, "the runner can see the request");
store.set("model-ask", JSON.stringify({ t: 1, day: new Date(NOW).toISOString().slice(0, 10), n: 150 }));
r = await call("/model/ask", { method: "POST" });
ok(r.status === 429, "after 150 taps in a day, Run now says it's used up (the schedule keeps posting)");
store.set("model-ask", JSON.stringify({ t: 1, day: "2000-01-01", n: 150 }));
r = await call("/model/ask", { method: "POST" });
ok(r.j.ok && JSON.parse(store.get("model-ask")).n === 1, "the count starts over the next day");

// the model's code: uploaded once with a one-time key, handed only to the signed runner
const up = async (k, body, uploadSha, uploadUntil = Infinity) => { const q = new Request("https://x/model/code-upload?k=" + k, { method: "POST", body }); const res = await modelRoute(q, { BUCKO_KV: kv }, new URL(q.url), J, { fetchFn, now: NOW, uploadSha, uploadUntil }); return { status: res.status, j: await res.json() }; };
const keySha = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("one-time-key")))].map((x) => x.toString(16).padStart(2, "0")).join("");
ok((await up("wrong", "import ccxt\n", keySha)).status === 403 && !store.has("model-code"), "upload with the wrong key is refused");
ok((await up("one-time-key", "import ccxt\n", "")).status === 403, "uploads are off when the hash is empty");
ok((await up("one-time-key", "import ccxt\n", keySha, NOW - 1)).status === 403 && !store.has("model-code"), "the right key stops working once its time is up");
ok((await up("one-time-key", "hello", keySha)).status === 400, "something that isn't the model is refused");
r = await up("one-time-key", "import ccxt\nprint('hi')\n", keySha);
ok(r.status === 200 && store.get("model-code").startsWith("import ccxt"), "the model's code is stored with the right key");
const getCode = async (auth) => { const q = new Request("https://x/model/code", { headers: auth ? { Authorization: "Bearer " + auth } : {} }); const res = await modelRoute(q, { BUCKO_KV: { ...kv, get: async (k) => store.get(k) ?? null } }, new URL(q.url), J, { fetchFn, now: NOW }); return { status: res.status, text: await res.text() }; };
ok((await getCode()).status === 403, "nobody can download the code without GitHub's signed token");
ok((await getCode(await token({ repository: "someone/else" }))).status === 403, "another repo's token can't download it");
const g = await getCode(await token());
ok(g.status === 200 && g.text.startsWith("import ccxt"), "our signed runner gets the code");

// the paper bot's own model ("ensemble"): only the paper bot's workflow can download it, and it can't post calls
store.set("ensemble-code", "import ccxt\nprint('ensemble')\n");
const PAPER = "lando4356/btc/.github/workflows/paper-bot.yml@refs/heads/main";
const getNamed = async (name, auth) => { const q = new Request("https://x/model/code?name=" + name, { headers: auth ? { Authorization: "Bearer " + auth } : {} }); const res = await modelRoute(q, { BUCKO_KV: { ...kv, get: async (k) => store.get(k) ?? null } }, new URL(q.url), J, { fetchFn, now: NOW }); return { status: res.status, text: await res.text() }; };
let e = await getNamed("ensemble", await token({ job_workflow_ref: PAPER }));
ok(e.status === 200 && e.text.includes("ensemble"), "the paper bot's workflow gets its model");
ok((await getNamed("ensemble", await token())).status === 403, "the phone page's runner can't download the paper bot's model");
ok((await getNamed("ensemble")).status === 403, "nobody else can download it");
ok((await getNamed("other", await token({ job_workflow_ref: PAPER }))).status === 404, "unknown model names get nothing");
r = await call("/model/post", { method: "POST", body: result, auth: await token({ job_workflow_ref: PAPER }) });
ok(r.status === 403, "the paper bot can't post calls to the phone page");

// the second bot on the phone page (the terminal scan bot): its own code and its own latest call
store.set("scan-code", "import ccxt\nprint('scan')\n");
ok((await getNamed("scan", await token())).status === 200, "the phone page's runner gets the scan bot's code");
ok((await getNamed("scan", await token({ job_workflow_ref: PAPER }))).status === 403, "the paper bot can't get the scan bot's code");
r = await call("/model/post?name=scan", { method: "POST", body: { ...result, signal: "UP", signalAt: NOW, signalPrice: 45005.81, signalConf: 61.2 }, auth: await token() });
ok(r.status === 200 && JSON.parse(store.get("scan-latest")).signal === "UP" && JSON.parse(store.get("scan-latest")).signalConf === 61.2 && JSON.parse(store.get("scan-latest")).signalKind === "call", "the scan bot posts to its own box");
r = await call("/model/post?name=scan", { method: "POST", body: { ...result, signal: "DOWN", signalKind: "bounce", signalAt: NOW, signalPrice: 45005.81, signalConf: 31 }, auth: await token() });
ok(JSON.parse(store.get("scan-latest")).signalKind === "bounce", "a bounce call is kept as a bounce call");
r = await call("/model/post?name=scan", { method: "POST", body: { ...result, signal: "UP", signalAt: NOW, signalPrice: 45005.81, signalConf: 61.2 }, auth: await token() });
r = await call("/model/latest?name=scan");
ok(r.j.latest && r.j.latest.signal === "UP" && r.j.latest.signalPrice === 45005.81, "the page reads the scan bot's call");
r = await call("/model/latest?name=both");
ok(r.j.scan && r.j.scan.signal === "UP" && r.j.latest && r.j.latest.pUp === JSON.parse(store.get("model-latest")).pUp, "one request gives the page both bots' calls");
ok((await call("/model/latest?name=nope")).status === 404, "unknown bots get nothing");

// the third bot (box 3, the scalp engine): its own code, its own box, its scalp alerts
store.set("pre-code", "import json\nprint('pre')\n");
const pc = await getNamed("pre", await token());
ok(pc.status === 200 && pc.text.includes("pre"), "the phone page's runner gets the scalp engine's code");
ok((await getNamed("pre", await token({ job_workflow_ref: PAPER }))).status === 403, "the paper bot can't get the scalp engine's code");
ok((await getNamed("pre")).status === 403, "nobody else can download it");
const scalp = { state: "tp", setup: "A", name: "LEAD-LAG JUMP", side: "YES", entry: 57, target: 72, exit: 72, pnl: 15, held: 31, at: NOW - 31000, exitAt: NOW,
  ticker: "KXBTC15M-26DEC171730-30", mins: 8, futLead: 40, vol6s: 400, junk: "x" };
r = await call("/model/post?name=pre", { method: "POST", body: { ...result, signal: "UP", signalAt: NOW - 31000, pre: scalp } });
ok(r.status === 403 && !store.has("pre-latest"), "a scalp post without GitHub's token is refused");
r = await call("/model/post?name=pre", { method: "POST", body: { ...result, signal: "UP", signalAt: NOW - 31000, pre: scalp }, auth: await token() });
const pl = JSON.parse(store.get("pre-latest"));
ok(r.status === 200 && pl.pre.state === "tp" && pl.pre.side === "YES" && pl.pre.entry === 57 && pl.pre.exit === 72 && pl.pre.pnl === 15 && pl.pre.name === "LEAD-LAG JUMP" && pl.pre.ticker === "KXBTC15M-26DEC171730-30" && !("junk" in pl.pre),
  "the scalp engine posts its alert to its own box (side, entry, target, exit, ¢ won)");
await call("/model/post?name=pre", { method: "POST", body: { ...result, pre: { ...scalp, name: "<b>hi</b>", side: "MAYBE", state: "x" } }, auth: await token() });
const pl2 = JSON.parse(store.get("pre-latest")).pre;
ok(pl2.name === null && pl2.side === null && pl2.state === null, "only its own alert words are kept");
r = await call("/model/latest?name=both");
ok(r.j.pre && r.j.pre.pre && r.j.scan && r.j.latest, "one request gives the page all three bots");

// with the D1 database: everything goes there, and the runner / page can wait for news instead of asking every few seconds
const rows = new Map(); let d1Created = 0;
const fakeD1 = { prepare: (sql) => ({ bind: (...a) => ({
  first: async () => (/^SELECT/.test(sql) && rows.has(a[0]) ? { v: rows.get(a[0]) } : null),
  run: async () => { if (/^INSERT/.test(sql)) rows.set(a[0], a[1]); return {}; } }),
  run: async () => { if (/CREATE TABLE/.test(sql)) d1Created++; return {}; } }) };
let clock = NOW, plant = false; const tick = async (ms) => { clock += ms; if (plant && clock - NOW === 3000) rows.set("model-ask", JSON.stringify({ t: clock, day: "x", n: 1 })); };
const call2 = async (path, { method = "GET", body, auth } = {}) => {
  const req = new Request("https://x" + path, { method, body: body ? JSON.stringify(body) : undefined, headers: auth ? { Authorization: "Bearer " + auth } : {} });
  const res = await modelRoute(req, { BUCKO_KV: kv, MODEL_DB: fakeD1 }, new URL(req.url), J, { fetchFn, now: NOW, clock: () => clock, sleep: tick });
  return { status: res.status, j: await res.json() };
};
r = await call2("/model/post", { method: "POST", body: result, auth: await token() });
ok(r.j.ok && r.j.store === "d1" && rows.has("model-latest") && d1Created === 1, "with D1 the post goes to the database (table made once)");
r = await call2("/model/ask?after=0&wait=20");
ok(r.j.t === 0 && clock === NOW + 20000, "the runner's wait ends after 20 s when nobody taps");
clock = NOW; plant = true;
r = await call2("/model/ask?after=" + (NOW + 1) + "&wait=20");
ok(r.j.t === NOW + 3000 && clock === NOW + 3000, "a tap reaches the waiting runner within a second (here: the tap at +3 s)");
const postedAt = JSON.parse(rows.get("model-latest")).postedAt;
clock = NOW; r = await call2("/model/latest?after=" + (postedAt - 1) + "&wait=20");
ok(r.j.latest && clock === NOW, "the page gets a newer call right away");
r = await call2("/model/latest?after=" + postedAt + "&wait=5");
ok(r.j.latest && clock === NOW + 5000, "with nothing newer the page's wait ends on time");

// a page from before box 3 (no after3) isn't woken up by box 3's posts; the new page is
r = await call2("/model/post?name=scan", { method: "POST", body: result, auth: await token() });
r = await call2("/model/post?name=pre", { method: "POST", body: { ...result, pre: { state: "open", side: "NO", entry: 50 } }, auth: await token() });
const pA = JSON.parse(rows.get("model-latest")).postedAt, sA = JSON.parse(rows.get("scan-latest")).postedAt, rA = JSON.parse(rows.get("pre-latest")).postedAt;
clock = NOW; r = await call2(`/model/latest?name=both&after=${pA}&after2=${sA}&wait=5`);
ok(r.j.pre && clock === NOW + 5000, "an old page (no after3) still waits its full time");
clock = NOW; r = await call2(`/model/latest?name=both&after=${pA}&after2=${sA}&after3=${rA - 1}&wait=5`);
ok(r.j.pre && clock === NOW, "the new page gets a newer scalp post right away");
clock = NOW; r = await call2(`/model/latest?name=both&after=${pA}&after2=${sA}&after3=${rA}&wait=5`);
ok(clock === NOW + 5000, "…and waits when nothing is newer");

// box 4: the Apex Engine (Dec 18): its own code, its own box, its numbers + buy countdown + event feed
store.set("apex-code", "import asyncio\nprint('apex')\n");
const ac = await getNamed("apex", await token());
ok(ac.status === 200 && ac.text.includes("apex"), "the phone page's runner gets the Apex engine's code");
ok((await getNamed("apex", await token({ job_workflow_ref: PAPER }))).status === 200 && (await getNamed("apex")).status === 403, "the paper bot (V2 since Dec 18) can download it too; nobody else can");
const apex = { status: "LIVE (0.5s POLL)", ticker: "KXBTC15M-26DEC181845-45", strike: 45692.91, closeTs: NOW + 400000, signal: "🚀 EXECUTE BUY NO NOW!  \\[@ 69¢ (+9.7% EV | 3/4 VOTES)]",
  cd: { type: "BUY NO", start: NOW - 5200, reason: "@ 69¢ (+9.7% EV | 3/4 VOTES)", exec: true, junk: 1 }, pApex: 0.18, pPhys: 0.2, pSgd: 0.01, pArf: 0.3, pAmf: 0.25, weights: [0.48, 0.14, 0.2, 0.18],
  votesYes: 0, votesNo: 3, evYes: -0.3, evNo: 0.097, yesAsk: 0.33, noAsk: 0.69, yesBid: 0.32, noBid: 0.67, idx: 45643.4, kPrice: 45643.1, kVel: -0.3, twap: 45650, lead: 1.4,
  obi: -0.16, spoof: 0.25, sigma: 3.02, vr: 0.68, hold: 75, samples: 60, brier: { phys: 0.36, sgd: 0.46, arf: 0.32, amf: 0.36 }, events: [{ at: NOW, text: "🚀 EXECUTE BUY NO @ 69¢ (+9.7% EV | 3/4 VOTES)" }, { at: NOW, text: "<script>x</script>" }], at: NOW };
r = await call("/model/post?name=apex", { method: "POST", body: { ...result, apex } });
ok(r.status === 403 && !store.has("apex-latest"), "an Apex post without GitHub's token is refused");
r = await call("/model/post?name=apex", { method: "POST", body: { ...result, apex }, auth: await token() });
const al = JSON.parse(store.get("apex-latest")).apex;
ok(r.status === 200 && al.cd.type === "BUY NO" && al.cd.exec === true && !("junk" in al.cd) && al.pApex === 0.18 && al.noAsk === 0.69 && al.votesNo === 3 && al.weights.length === 4 && al.brier.sgd === 0.46 && al.samples === 60,
  "the Apex engine posts its numbers and its countdown to its own box");
ok(al.events.length === 2 && !/[<>]/.test(al.events[1].text), "its event feed is kept as plain text");
await call("/model/post?name=apex", { method: "POST", body: { ...result, apex: { ...apex, cd: { type: "SELL EVERYTHING", start: 1 }, ticker: "<b>" } }, auth: await token() });
ok(JSON.parse(store.get("apex-latest")).apex.cd === null && JSON.parse(store.get("apex-latest")).apex.ticker === null, "only its own countdown words are kept");
// his MACRO-TREND Apex (Dec 18): its 15M numbers and the round's one call get through; nothing else does
await call("/model/post?name=apex", { method: "POST", auth: await token(), body: { ...result, apex: { ...apex, engine: "macro", macroBias: "STRONG UPTREND (BULLISH)<script>", ema5: 0.22, ema15: "0.07", cvd5m: 1.4, callsThisRound: 1, v2: true, vwap1h: 46787.3, prevHrHigh: 47240, prevHrLow: 46283, fundingBias: 0.44, warmup: "WARM (1H VWAP: $46,787)",
  roundCall: { type: "BUY YES", reason: "@ 74¢ (+18.3% EV | 4/4 VOTES | 15M BULL)", at: NOW, ticker: "KXBTC15M-26DEC181845-45", extra: "x" } } } });
const am = JSON.parse(store.get("apex-latest")).apex;
ok(am.engine === "macro" && am.macroBias === "STRONG UPTREND (BULLISH)script" && am.ema5 === 0.22 && am.ema15 === 0.07 && am.callsThisRound === 1 && am.roundCall.type === "BUY YES" && /15M BULL/.test(am.roundCall.reason) && am.roundCall.ticker === "KXBTC15M-26DEC181845-45" && am.roundCall.extra === undefined && am.v2 === true && am.vwap1h === 46787.3 && am.fundingBias === 0.44 && am.warmup === "WARM (1H VWAP: $46,787)", "the MACRO engine's 15M numbers and its one round call are kept (cleaned)");
await call("/model/post?name=apex", { method: "POST", auth: await token(), body: { ...result, apex: { ...apex, engine: "macro", roundCall: { type: "SELL ALL", at: 1 } } } });
ok(JSON.parse(store.get("apex-latest")).apex.roundCall === null, "…only a BUY YES / BUY NO round call");
await call("/model/post?name=apex", { method: "POST", auth: await token(), body: { ...result, apex: { ...apex, market: "pm5", ticker: "btc-updown-5m-1797671400", engine: "macro", roundCall: { type: "BUY YES", at: 1, ticker: "btc-updown-5m-1797671400" } } } });
const a5 = JSON.parse(store.get("apex-latest")).apex;
ok(a5.market === "pm5" && a5.ticker === "btc-updown-5m-1797671400" && a5.roundCall.ticker === "btc-updown-5m-1797671400", "APEX on the Polymarket 5-minute round keeps its market and round (owner, Dec 19)");
await call("/model/post?name=apex", { method: "POST", auth: await token(), body: { ...result, apex: { ...apex, market: "<x>", ticker: "btc-updown-5m-<b>" } } });
ok(JSON.parse(store.get("apex-latest")).apex.market === "kalshi" && JSON.parse(store.get("apex-latest")).apex.ticker === null, "…and nothing else");
r = await call("/model/latest?name=both&after4=0");
ok(r.j.apex && r.j.apex.apex && r.j.pre && r.j.scan && r.j.latest, "one request gives the page all four bots");
r = await call("/model/latest?name=both");
ok(r.j.apex === null, "a page from before the APEX box doesn't get it");
r = await call2("/model/post?name=apex", { method: "POST", body: { ...result, apex }, auth: await token() });
const xA = JSON.parse(rows.get("apex-latest")).postedAt;
clock = NOW; r = await call2(`/model/latest?name=both&after=${pA}&after2=${sA}&after3=${rA}&wait=5`);
ok(clock === NOW + 5000, "a page without after4 isn't woken by the APEX box's posts");
clock = NOW; r = await call2(`/model/latest?name=both&after=${pA}&after2=${sA}&after3=${rA}&after4=${xA - 1}&wait=5`);
ok(r.j.apex && clock === NOW, "the new page gets a newer APEX post right away");

// his UNIFIED bot (Dec 21): its own box slot, its code only for the phone page's runner, only its own numbers kept
store.set("unified-code", "import asyncio  # his UnifiedBTCBot");
ok((await getNamed("unified", await token())).status === 200, "the phone page's runner downloads the unified bot");
ok((await getNamed("unified", await token({ job_workflow_ref: PAPER }))).status === 403 && (await getNamed("unified")).status === 403, "the paper bot and strangers can't download it");
r = await call("/model/post?name=unified", { method: "POST", auth: await token(), body: { at: NOW, ok: true, pUp: 71.3, price: 46012, unified: { state: "LONG", spot: 46012.5, perp: 46020.1, spread: 7.6, cvd30: 3.2, probUp: 71.3, flipAt: NOW - 95000, warm: true, learning: true, started: NOW - 600000, junk: "<b>", flips: [{ at: NOW - 95000, state: "LONG", price: 46001, probUp: 69 }, { at: NOW - 400000, state: "MAYBE", price: "x" }] } } });
const ul = JSON.parse(store.get("unified-latest")).unified;
ok(r.status === 200 && ul.state === "LONG" && ul.probUp === 71.3 && ul.spread === 7.6 && ul.flips.length === 2 && ul.flips[0].state === "LONG" && ul.flips[1].state === null && ul.flips[1].price === null && !("junk" in ul), "the unified bot posts to its own box (state, ProbUP, spread, flips; nothing else kept)");
r = await call("/model/latest?name=both"); ok(!("unified" in r.j), "old pages (no after5) don't get the unified box");
r = await call("/model/latest?name=both&after5=0"); ok(r.j.unified && r.j.unified.unified.state === "LONG", "pages with the box (after5) get it in the same request");
r = await call("/model/post?name=unified", { method: "POST", auth: await token({ job_workflow_ref: PAPER }), body: { at: NOW } }); ok(r.status === 403, "the paper bot can't post to the unified box");

// the paper bot's live box on /takeoff: only its own workflow may post it, and it may post nothing else
{ const P = "lando4356/btc/.github/workflows/paper-bot.yml@refs/heads/main", paper = { balance: 511.99, start: 500, bets: 1, won: 1, pnl: 11.99, open: [{ at: 1, close: 2, side: "NO", price: 50, count: 100, bid: 55, target: 80, stop: 30, why: "<b>WHALE" }], last: [{ side: "NO", price: 53, sold: 69, pnl: 11.99, won: true }], secret: 1 }, body = { at: NOW, ok: true, paper };
  const a = await call("/model/post?name=paper", { method: "POST", body, auth: await token({ job_workflow_ref: P }) }), b = await call("/model/post?name=paper", { method: "POST", body, auth: await token() }), c = await call("/model/post?name=apex", { method: "POST", body, auth: await token({ job_workflow_ref: P }) }), d = await call("/model/post?name=paper", { method: "POST", body });
  ok(a.status === 200 && b.status === 403 && c.status === 403 && d.status === 403, "only the paper bot's workflow posts the paper box, and only that box");
  const l = (await call("/model/latest?name=paper")).j.latest.paper;
  ok(l.balance === 511.99 && l.open[0].bid === 55 && !/[<>]/.test(l.open[0].why) && l.last[0].sold === 69 && !("secret" in l), "the page reads the paper bot's balance, open bet and last bets"); }
// KALSHI15 (Dec 25): posts only its own page
{ const K15 = "lando4356/btc/.github/workflows/kalshi15.yml@refs/heads/main", CHART = "lando4356/btc/.github/workflows/chart-bot.yml@refs/heads/main";
  const body = { at: NOW, ok: true, kalshi15: { price: 50000, close: 5, note: "<b>", secret: 1, trades: 1, won: 1, pnl: 3.2, call: { side: "YES", price: 0.4, minute: 3 }, last: [{ time: "2026-12-25 12:00:00", side: "YES", paid: 0.4, contracts: 10, result: "yes", pnl: 3.2 }] } };
  const post = async (name, wf) => (await call("/model/post?name=" + name, { method: "POST", body, auth: await token({ job_workflow_ref: wf }) })).status;
  ok((await post("kalshi15", K15)) === 200, "the Kalshi15 workflow posts its page");
  ok((await post("kalshi15", CHART)) === 403 && (await post("kalshi15", WORKFLOW)) === 403 && (await post("chart", K15)) === 403 && (await post("", K15)) === 403 && (await post("paper", K15)) === 403, "and nothing else, and no other workflow posts it");
  const k = (await call("/model/latest?name=kalshi15")).j.latest.kalshi15;
  ok(k.call.side === "YES" && k.last[0].pnl === 3.2 && k.note === "b" && !("secret" in k), "the page reads it, cleaned"); }
// the public Cockpit (Dec 26): only its own workflow posts, everyone reads, no tags get through, nothing else is accepted
{ const go = async (name, method = "GET", wf, body) => { const u = "https://x/cockpit/" + name, r = await cockpitRoute(new Request(u, { method, body, headers: wf ? { Authorization: "Bearer " + (await token({ job_workflow_ref: wf })) } : {} }), { BUCKO_KV: kv }, new URL(u), J, { fetchFn, now: NOW }); return { s: r.status, j: await r.json() }; };
  ok((await go("now")).j.data === undefined, "before the first post the page gets an empty answer, not an error");
  const b = JSON.stringify({ spot: 5, why: "<img src=x>" });
  ok((await go("now", "POST", WORKFLOW, b)).s === 403 && (await go("now", "POST", null, b)).s === 403 && (await go("now", "POST", "lando4356/btc/.github/workflows/kalshi15.yml@refs/heads/main", b)).s === 403, "strangers and other workflows can't post the Cockpit");
  ok((await go("now", "POST", COCKPIT_WORKFLOW, b)).s === 200 && (await go("now", "POST", COCKPIT_WORKFLOW, "x".repeat(400001))).s === 413 && (await go("cash-out", "POST", COCKPIT_WORKFLOW, b)).s === 404, "the Cockpit workflow can, within a size, and there is no other command");
  const g = (await go("now")).j; ok(g.data.spot === 5 && g.data.why === "img src=x" && g.postedAt > 0 && g.at >= g.postedAt, "everyone can read it, without tags"); }
// the chart paper bot (Dec 24): posts only its own box
{ const CHART = "lando4356/btc/.github/workflows/chart-bot.yml@refs/heads/main";
  const body = { at: NOW, ok: true, chartBot: { until: 5, accounts: [{ key: "lines", balance: 512.5, bets: 2, won: 1, pnl: 12.5, secret: 1, open: [{ at: 1, side: "YES", price: 45, count: 22, bid: 52 }], last: [{ at: 1, side: "<x>", price: 40, sold: 60, pnl: 3 }] }] } };
  const post = async (name, ref) => (await call("/model/post" + (name ? "?name=" + name : ""), { method: "POST", body, auth: await token({ job_workflow_ref: ref }) })).status;
  ok((await post("chart", CHART)) === 200, "the chart bot's workflow posts its box");
  ok((await post("chart", PAPER)) === 403 && (await post("chart", WORKFLOW)) === 403 && (await post("paper", CHART)) === 403 && (await post("", CHART)) === 403 && (await post("scan", CHART)) === 403, "and no other box, and no other workflow posts its box");
  const a = (await call("/model/latest?name=chart")).j.latest.chartBot.accounts[0];
  ok(a.balance === 512.5 && a.open[0].bid === 52 && a.last[0].side === null && !("secret" in a), "the page reads the chart bot's balances and bets, cleaned"); }
// the Blend bot (Dec 24) runs the flip learner: it may post the flip brain and nothing else
{ const BLEND = "lando4356/btc/.github/workflows/blend-bot.yml@refs/heads/main", body = { at: NOW, ok: true, flip: { n: 7, trusted: false } };
  const post = async (name, ref) => (await call("/model/post" + (name ? "?name=" + name : ""), { method: "POST", body, auth: await token({ job_workflow_ref: ref }) })).status;
  ok((await post("flip", BLEND)) === 200 && (await post("flip", WORKFLOW)) === 200, "the flip brain: from the Blend bot or the model runner");
  ok((await post("flip", PAPER)) === 403 && (await post("", BLEND)) === 403 && (await post("apex", BLEND)) === 403 && (await post("paper", BLEND)) === 403 && (await post("chart", BLEND)) === 403, "and the Blend bot posts no other box"); }
console.log(fails ? `\n${fails} check(s) failed` : "\nall checks passed");
process.exit(fails ? 1 : 0);
