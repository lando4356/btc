// Checks worker/model.js: only GitHub-signed posts from our model-runner workflow are accepted, the page reads the latest
// call, Run now asks are rate-limited and capped. GitHub's signing key is faked with a key made here.
// Run: node bot/test/model.check.mjs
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

// the third bot (the Pre-Kalshi Volume & Lead-Lag engine): its own code, its own box, its own numbers
store.set("pre-code", "import json\nprint('pre')\n");
const pc = await getNamed("pre", await token());
ok(pc.status === 200 && pc.text.includes("pre"), "the phone page's runner gets the Pre-Kalshi engine's code");
ok((await getNamed("pre", await token({ job_workflow_ref: PAPER }))).status === 403, "the paper bot can't get the Pre-Kalshi engine's code");
ok((await getNamed("pre")).status === 403, "nobody else can download it");
const preStats = { mins: 8.4, cb: 45008.78, lead: -2, vol6s: 173, cvd6s: 0.75, kalshiEst: 54, trueUp: 65, trueDown: 35, tag: "JUMP +11%", active: "UP", round: "20:00", strike: 45001.71, junk: "x" };
r = await call("/model/post?name=pre", { method: "POST", body: { ...result, pUp: 65, signal: "UP", signalAt: NOW, signalPrice: 45008.78, signalConf: 65, pre: preStats } });
ok(r.status === 403 && !store.has("pre-latest"), "a Pre-Kalshi post without GitHub's token is refused");
r = await call("/model/post?name=pre", { method: "POST", body: { ...result, pUp: 65, signal: "UP", signalAt: NOW, signalPrice: 45008.78, signalConf: 65, pre: preStats }, auth: await token() });
const pl = JSON.parse(store.get("pre-latest"));
ok(r.status === 200 && pl.signal === "UP" && pl.signalKind === "call" && pl.pre.lead === -2 && pl.pre.vol6s === 173 && pl.pre.kalshiEst === 54 && pl.pre.trueUp === 65 && pl.pre.tag === "JUMP +11%" && pl.pre.round === "20:00" && !("junk" in pl.pre),
  "the Pre-Kalshi engine posts to its own box with its numbers (Lead, Vol6s, KalshiEst, True UP, its tag)");
await call("/model/post?name=pre", { method: "POST", body: { ...result, pre: { ...preStats, tag: "<b>hi</b>", round: "x" } }, auth: await token() });
ok(JSON.parse(store.get("pre-latest")).pre.tag === null && JSON.parse(store.get("pre-latest")).pre.round === null, "only its own tag format is kept");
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

// a page from before the PRE box (no after3) isn't woken up by the Pre-Kalshi engine's ~5-second posts; the new page is
r = await call2("/model/post?name=scan", { method: "POST", body: result, auth: await token() });
r = await call2("/model/post?name=pre", { method: "POST", body: { ...result, pre: { trueUp: 60 } }, auth: await token() });
const pA = JSON.parse(rows.get("model-latest")).postedAt, sA = JSON.parse(rows.get("scan-latest")).postedAt, rA = JSON.parse(rows.get("pre-latest")).postedAt;
clock = NOW; r = await call2(`/model/latest?name=both&after=${pA}&after2=${sA}&wait=5`);
ok(r.j.pre && clock === NOW + 5000, "an old page (no after3) still waits its full time");
clock = NOW; r = await call2(`/model/latest?name=both&after=${pA}&after2=${sA}&after3=${rA - 1}&wait=5`);
ok(r.j.pre && clock === NOW, "the new page gets a newer Pre-Kalshi post right away");
clock = NOW; r = await call2(`/model/latest?name=both&after=${pA}&after2=${sA}&after3=${rA}&wait=5`);
ok(clock === NOW + 5000, "…and waits when nothing is newer");

console.log(fails ? `\n${fails} check(s) failed` : "\nall checks passed");
process.exit(fails ? 1 : 0);
