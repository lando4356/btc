// Phone page (/model) for the owner's Python model, model/btc_15m_model.py (unchanged), run nonstop on GitHub by
// .github/workflows/model-runner.yml. The runner posts results here. No password anywhere: each post carries a
// GitHub sign-in token (OIDC) that only that workflow, in this repo, on main, can get; the worker checks GitHub's signature.
// Storage: D1 (env.MODEL_DB; free plan: 5M reads + 100k writes a day, and a write is seen everywhere at once), so the
// runner posts every run and a Run now tap reaches it in about a second: both sides wait on the database ("long poll":
// /model/ask?after=&wait= and /model/latest?after=&wait= answer as soon as something new is there, at most 20 s).
// Without D1 (tests, or before the database exists) it falls back to Workers KV, which can take up to a minute to show
// a new value in other places and allows 1,000 writes a day (then: 2 posts per window + taps, at most 150 taps a day).

export const ISSUER = "https://token.actions.githubusercontent.com";
export const AUDIENCE = "btc-model";
export const WORKFLOW = "lando4356/btc/.github/workflows/model-runner.yml@refs/heads/main";
// the paper bot (fake money) may also download code: its own model ("ensemble"), never the phone page's posts
export const PAPER_WORKFLOW = "lando4356/btc/.github/workflows/paper-bot.yml@refs/heads/main";
// the chart paper bot (fake money) may post its own box and nothing else
export const CHART_WORKFLOW = "lando4356/btc/.github/workflows/chart-bot.yml@refs/heads/main";
// the Blend bot runs the flip learner too (Dec 24, model-runner is off): it may post the flip brain and nothing else
export const BLEND_WORKFLOW = "lando4356/btc/.github/workflows/blend-bot.yml@refs/heads/main";
// KALSHI15 (fake money, owner Dec 25): the bot from his Mac; it may post its own page (/kalshi15) and nothing else
export const KALSHI15_WORKFLOW = "lando4356/btc/.github/workflows/kalshi15.yml@refs/heads/main";
const CODE_KEYS = { "": "model-code", ensemble: "ensemble-code", scan: "scan-code", pre: "pre-code", apex: "apex-code", unified: "unified-code" };
// who may download each model's code: the phone page's runner gets its three (the model, the scan bot, the Pre-Kalshi engine), the paper bot its own
const CODE_WHO = { "": [WORKFLOW, PAPER_WORKFLOW], ensemble: [PAPER_WORKFLOW], scan: [WORKFLOW], pre: [WORKFLOW], apex: [WORKFLOW, PAPER_WORKFLOW], unified: [WORKFLOW] }; // unified: his UnifiedBTCBot (Dec 21); apex: the page's runner + the paper bot (V2, owner Dec 18)
// the phone page shows three bots, each with its own latest call: "" = the original model, scan = the terminal scan bot,
// pre = box 3, the Kalshi KXBTC15M Scalp Engine (since Dec 17; was the Pre-Kalshi engine, the slot kept its name)
// apex = box 4, the owner's Apex Engine (kalshi_apex_countdown.py, since Dec 18): its 4-model numbers and its buy countdown
// flip = the radar page's flip learner, learning nonstop on GitHub every second (flip/learner.mjs, owner Dec 20 2026); display only
const LATEST_KEYS = { "": "model-latest", scan: "scan-latest", pre: "pre-latest", apex: "apex-latest", flip: "flip-latest", unified: "unified-latest", paper: "paper-latest", chart: "chart-latest", kalshi15: "kalshi15-latest" }; // paper = the paper bot (fake money), live on /takeoff (owner Dec 22: "put it on a bot I can see")
const LATEST = "model-latest", ASK = "model-ask", MAX_ASKS = 150, MAX_ASKS_D1 = 2000, CODE = "model-code";
let D1READY = false;
async function db(env) {
  const d = env.MODEL_DB; if (!d) return null;
  if (!D1READY) { await d.prepare("CREATE TABLE IF NOT EXISTS model_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)").run(); D1READY = true; }
  return d;
}
export async function sget(env, k, fast) {
  const d = await db(env);
  if (d) { const r = await d.prepare("SELECT v FROM model_kv WHERE k = ?").bind(k).first(); return r ? JSON.parse(r.v) : null; }
  return env.BUCKO_KV.get(k, fast ? { type: "json", cacheTtl: 30 } : "json");
}
export async function sput(env, k, v) {
  const d = await db(env);
  if (d) { await d.prepare("INSERT INTO model_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(k, JSON.stringify(v)).run(); return; }
  await env.BUCKO_KV.put(k, JSON.stringify(v));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// wait (at most `secs`) until check() gives something; only with D1 (with KV the answer wouldn't change anyway)
async function waitFor(env, secs, check, opts) {
  let v = await check();
  if (v.ready || !env.MODEL_DB || !(secs > 0)) return v.data;
  const end = (opts.clock || Date.now)() + Math.min(20, secs) * 1000;
  while ((opts.clock || Date.now)() < end) { await (opts.sleep || sleep)(1000); v = await check(); if (v.ready) break; }
  return v.data;
}
// The model's Python code is NOT in the repo (the repo is public). It lives in KV and is handed only to our signed
// GitHub runner (/model/code). It goes in once through /model/code-upload with a one-time key; only the key's sha-256 is
// here, and it's emptied after the upload ("" = uploads off).
export const UPLOAD_SHA = "c8f5b3643751e8c02d5557de53b38ec9bc8976276f3d778b0b65119905f1b265"; // one-time key for his UNIFIED bot file (Dec 21), emptied after the upload
// and only until this time (ms): the key stops working on its own a few hours after it's added
export const UPLOAD_UNTIL = 1797865986787; // 2026-12-21, ~8 h after it was added, then uploads switch off on their own
const sha256hex = async (t) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((x) => x.toString(16).padStart(2, "0")).join("");

const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const dec = (s) => JSON.parse(new TextDecoder().decode(b64u(s)));
let JWKS = null; // { at, keys }

// GitHub's OIDC token -> its claims if (and only if) it's genuine and from our workflow
export async function verifyGithubToken(jwt, { fetchFn = fetch, now = Date.now(), workflows = [WORKFLOW] } = {}) {
  const parts = String(jwt || "").split(".");
  if (parts.length !== 3) throw new Error("not a token");
  const head = dec(parts[0]), claims = dec(parts[1]);
  if (head.alg !== "RS256") throw new Error("wrong algorithm");
  if (!JWKS || now - JWKS.at > 3600000 || !JWKS.keys.some((k) => k.kid === head.kid)) {
    const r = await fetchFn(ISSUER + "/.well-known/jwks", { headers: { Accept: "application/json" } });
    if (!r.ok) throw new Error("couldn't get GitHub's keys");
    JWKS = { at: now, keys: (await r.json()).keys || [] };
  }
  const jwk = JWKS.keys.find((k) => k.kid === head.kid);
  if (!jwk) throw new Error("unknown key");
  const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64u(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]));
  if (!ok) throw new Error("bad signature");
  if (claims.iss !== ISSUER) throw new Error("wrong issuer");
  if ((Array.isArray(claims.aud) ? !claims.aud.includes(AUDIENCE) : claims.aud !== AUDIENCE)) throw new Error("wrong audience");
  if (!(claims.exp * 1000 > now) || claims.nbf * 1000 > now + 60000) throw new Error("expired");
  if (claims.repository !== "lando4356/btc" || !workflows.includes(claims.job_workflow_ref)) throw new Error("not our workflow");
  return claims;
}

// keep only what the page shows
function clean(b) {
  const s = (x, n) => String(x == null ? "" : x).slice(0, n);
  return {
    at: Number(b.at) || Date.now(), secs: Number(b.secs) || null, ok: !!b.ok,
    side: b.side === "UP" || b.side === "DOWN" ? b.side : null, pUp: Number.isFinite(+b.pUp) ? +b.pUp : null,
    lines: (Array.isArray(b.lines) ? b.lines : []).slice(0, 8).map((x) => s(x, 160)),
    err: b.err ? s(b.err, 400) : null, why: s(b.why, 20), answered: Number(b.answered) || null,
    signal: b.signal === "UP" || b.signal === "DOWN" ? b.signal : null, price: Number.isFinite(+b.price) ? +b.price : null,
    signalKind: b.signalKind === "bounce" ? "bounce" : b.signal ? "call" : null, signalAt: Number(b.signalAt) || null, signalPrice: Number.isFinite(+b.signalPrice) ? +b.signalPrice : null, signalConf: Number.isFinite(+b.signalConf) ? +b.signalConf : null,
    recent: (Array.isArray(b.recent) ? b.recent : []).slice(0, 12).map((r) => ({ at: Number(r.at) || 0, side: r.side === "UP" || r.side === "DOWN" ? r.side : null, pUp: Number.isFinite(+r.pUp) ? +r.pUp : null })),
    pre: b.pre && typeof b.pre === "object" ? scalpStats(b.pre) : null,
    apex: b.apex && typeof b.apex === "object" ? apexStats(b.apex) : null,
    flip: b.flip && typeof b.flip === "object" ? flipStats(b.flip) : null,
    unified: b.unified && typeof b.unified === "object" ? unifiedStats(b.unified) : null,
    paper: b.paper && typeof b.paper === "object" ? paperStats(b.paper) : null,
    chartBot: b.chartBot && typeof b.chartBot === "object" ? chartStats(b.chartBot) : null,
    ...(b.kalshi15 && typeof b.kalshi15 === "object" ? { kalshi15: kalshi15Stats(b.kalshi15) } : {}),
  };
}
// the paper bot (fake money): its balance, record, open bets with the live bid, and last bets
function paperStats(p) {
  const n = (x) => (x == null || x === "" || !Number.isFinite(+x) ? null : +x), t = (x, k) => String(x == null ? "" : x).replace(/[<>&"]/g, "").slice(0, k);
  const bet = (b) => ({ at: n(b && b.at), close: n(b && b.close), side: b && (b.side === "YES" || b.side === "NO") ? b.side : null, price: n(b && b.price), count: n(b && b.count), bid: n(b && b.bid), target: n(b && b.target), stop: n(b && b.stop),
    pnl: n(b && b.pnl), won: !!(b && b.won), sold: n(b && b.sold), why: t(b && b.why, 80) });
  const list = (a, k) => (Array.isArray(a) ? a : []).slice(0, k).map(bet);
  return { balance: n(p.balance), start: n(p.start), bets: n(p.bets), won: n(p.won), pnl: n(p.pnl), feeds: n(p.feeds), errors: n(p.errors), until: n(p.until), open: list(p.open, 3), last: list(p.last, 8),
    before: p.before && typeof p.before === "object" ? { bets: n(p.before.bets), won: n(p.before.won), pnl: n(p.before.pnl) } : null };
}
// KALSHI15 (fake money): the window now, its call, its record and last trades
function kalshi15Stats(k) {
  const n = (x) => (x == null || x === "" || !Number.isFinite(+x) ? null : +x), t = (x, l) => String(x == null ? "" : x).replace(/[<>&"]/g, "").slice(0, l);
  const side = (x) => (x === "YES" || x === "NO" ? x : null), res = (x) => (["yes", "no", "missed"].includes(x) ? x : null), c = k.call;
  return { until: n(k.until), note: t(k.note, 120), price: n(k.price), ticker: t(k.ticker, 40), close: n(k.close), strike: n(k.strike), bid: n(k.bid), ask: n(k.ask), quantum: n(k.quantum), weighed: n(k.weighed),
    call: c && typeof c === "object" && side(c.side) ? { t: n(c.t), side: c.side, price: n(c.price), paid: n(c.paid), contracts: n(c.contracts), minute: n(c.minute), result: res(c.result) } : null,
    trades: n(k.trades) || 0, won: n(k.won) || 0, pnl: n(k.pnl) || 0,
    last: (Array.isArray(k.last) ? k.last : []).slice(0, 10).filter((r) => r && side(r.side)).map((r) => ({ time: t(r.time, 19), side: r.side, paid: n(r.paid), contracts: n(r.contracts), result: res(r.result) || "", pnl: n(r.pnl) || 0 })) };
}
// the chart paper bot (fake money): balance and record of its four rules, open bets with the live bid, last bets
function chartStats(c) {
  const n = (x) => (x == null || x === "" || !Number.isFinite(+x) ? null : +x), side = (x) => (x === "YES" || x === "NO" ? x : null);
  const bet = (b) => ({ at: n(b && b.at), side: side(b && b.side), price: n(b && b.price), count: n(b && b.count), bid: n(b && b.bid), sold: n(b && b.sold), pnl: n(b && b.pnl) });
  const list = (a, k) => (Array.isArray(a) ? a : []).slice(0, k).map(bet);
  return { until: n(c.until), accounts: (Array.isArray(c.accounts) ? c.accounts : []).slice(0, 4).map((a) => ({ key: a && ["lines", "ut", "atr", "hollow"].includes(a.key) ? a.key : null,
    balance: n(a && a.balance), bets: n(a && a.bets), won: n(a && a.won), pnl: n(a && a.pnl), open: list(a && a.open, 2), last: list(a && a.last, 5) })) };
}
// his UNIFIED bot (Dec 21): what it prints each second (spot, perp, spread, 30 s CVD, ProbUP, its locked STATE) + its flips
function unifiedStats(u) {
  const n = (x) => (x == null || x === "" || !Number.isFinite(+x) ? null : +x), st = (x) => (x === "LONG" || x === "SHORT" || x === "NEUTRAL" ? x : null);
  return { state: st(u.state), spot: n(u.spot), perp: n(u.perp), spread: n(u.spread), cvd30: n(u.cvd30), probUp: n(u.probUp), lock: n(u.lock),
    flipAt: n(u.flipAt), started: n(u.started), warm: !!u.warm, learning: !!u.learning,
    venues: n(u.venues), venuesOf: n(u.venuesOf), liqL30: n(u.liqL30), liqS30: n(u.liqS30), // its 33-exchange feed (Dec 21)
    liqFeeds: (Array.isArray(u.liqFeeds) ? u.liqFeeds : []).slice(0, 8).map((x) => String(x).slice(0, 24)),
    flips: (Array.isArray(u.flips) ? u.flips : []).slice(0, 12).map((f) => ({ at: n(f && f.at), state: st(f && f.state), price: n(f && f.price), probUp: n(f && f.probUp) })) };
}
// the nonstop flip learner's brain: 15 weights, how many answers it learned, its last 3,000 scored seconds [said, formula, y]
function flipStats(f) {
  const n = (x) => (x == null || x === "" || !Number.isFinite(+x) ? null : +x), c = (x, a, b) => Math.max(a, Math.min(b, x));
  const w = Array.isArray(f.w) && f.w.length === 15 && f.w.every((x) => Number.isFinite(+x)) ? f.w.map((x) => c(+x, -50, 50)) : null;
  const res = (Array.isArray(f.res) ? f.res : []).slice(-3000).filter((r) => Array.isArray(r) && r.length === 3).map((r) => [c(+r[0] || 0, 0, 1), c(+r[1] || 0, 0, 1), r[2] ? 1 : 0]);
  const q = f.now && typeof f.now === "object" ? f.now : null;
  return { w, n: n(f.n), res, trusted: !!f.trusted, flips: n(f.flips), bl: n(f.bl), bb: n(f.bb), base: n(f.base), hiN: n(f.hiN), hiHit: n(f.hiHit), started: n(f.started), learnedThisRun: n(f.learnedThisRun), feeds: n(f.feeds), perp: !!f.perp,
    now: q ? { dir: n(q.dir), pl: n(q.pl), pb: n(q.pb), price: n(q.price), strike: n(q.strike), left: n(q.left), f15: n(q.f15), f60: n(q.f60), surge: n(q.surge), lead: n(q.lead), pm: n(q.pm) } : null };
}
// box 3's scalp: its latest alert (BUY YES / NO @ ¢, target) and how it ended (take profit / CVD stop / time exit, ¢ won or lost)
function scalpStats(p) {
  const n = (x) => (x == null || x === "" || !Number.isFinite(+x) ? null : +x), s = (x, re) => (re.test(String(x ?? "")) ? String(x) : null);
  return { state: s(p.state, /^(open|tp|stop|time)$/), setup: s(p.setup, /^[A-Z]$/), name: s(p.name, /^[A-Z0-9 -]{1,30}$/), side: s(p.side, /^(YES|NO)$/),
    entry: n(p.entry), target: n(p.target), exit: n(p.exit), pnl: n(p.pnl), held: n(p.held), at: n(p.at), exitAt: n(p.exitAt),
    ticker: s(p.ticker, /^KXBTC15M-[A-Z0-9-]{1,30}$/), mins: n(p.mins), futLead: n(p.futLead), vol6s: n(p.vol6s) };
}

// box 4's Apex Engine: only its own numbers, its buy countdown and its event feed (plain text), checked and trimmed
function apexStats(a) {
  const n = (x) => (x == null || x === "" || !Number.isFinite(+x) ? null : +x), t = (x, k) => String(x == null ? "" : x).replace(/[<>]/g, "").slice(0, k);
  const cd = a.cd && typeof a.cd === "object" && /^(BUY|SELL) (YES|NO)$/.test(String(a.cd.type)) ? { type: String(a.cd.type), start: n(a.cd.start), reason: t(a.cd.reason, 120), exec: !!a.cd.exec } : null;
  const br = a.brier && typeof a.brier === "object" ? a.brier : {};
  // its round: a Kalshi 15M ticker, or (since Dec 19, owner: "Make apex go off of it also") the 5M box's Polymarket 5-minute round
  const tk = (x) => (/^KXBTC15M-[A-Z0-9-]{1,30}$/.test(String(x || "")) || /^btc-updown-5m-\d{9,11}$/.test(String(x || "")) ? String(x) : null);
  return {
    market: a.market === "pm5" ? "pm5" : "kalshi",
    status: t(a.status, 40), ticker: tk(a.ticker), strike: n(a.strike), closeTs: n(a.closeTs),
    signal: t(a.signal, 140), cd,
    pApex: n(a.pApex), pPhys: n(a.pPhys), pSgd: n(a.pSgd), pArf: n(a.pArf), pAmf: n(a.pAmf),
    weights: (Array.isArray(a.weights) ? a.weights : []).slice(0, 4).map(n), votesYes: n(a.votesYes), votesNo: n(a.votesNo), evYes: n(a.evYes), evNo: n(a.evNo),
    yesAsk: n(a.yesAsk), noAsk: n(a.noAsk), yesBid: n(a.yesBid), noBid: n(a.noBid),
    idx: n(a.idx), kPrice: n(a.kPrice), kVel: n(a.kVel), twap: n(a.twap), lead: n(a.lead), obi: n(a.obi), spoof: n(a.spoof), sigma: n(a.sigma), vr: n(a.vr), hold: n(a.hold),
    samples: n(a.samples), brier: { phys: n(br.phys), sgd: n(br.sgd), arf: n(br.arf), amf: n(br.amf) },
    events: (Array.isArray(a.events) ? a.events : []).slice(0, 8).map((e) => ({ at: n(e && e.at), text: t(e && e.text, 140) })), at: n(a.at),
    // his MACRO-TREND Apex (since Dec 18): its 15M structure numbers and the round's one call
    ...(a.engine === "macro" ? {
      engine: "macro", macroBias: t(a.macroBias, 40), ema5: n(a.ema5), ema15: n(a.ema15), cvd5m: n(a.cvd5m), callsThisRound: n(a.callsThisRound),
      ...(a.v2 ? { v2: true, vwap1h: n(a.vwap1h), prevHrHigh: n(a.prevHrHigh), prevHrLow: n(a.prevHrLow), fundingBias: n(a.fundingBias), warmup: t(a.warmup, 40) } : {}),
      roundCall: a.roundCall && typeof a.roundCall === "object" && /^BUY (YES|NO)$/.test(String(a.roundCall.type))
        ? { type: String(a.roundCall.type), reason: t(a.roundCall.reason, 120), at: n(a.roundCall.at),
            ticker: tk(a.roundCall.ticker) } : null,
    } : {}),
  };
}

let MEMO = { at: 0, data: null };
export async function modelRoute(request, env, url, J, opts = {}) {
  const p = url.pathname, kv = env.BUCKO_KV, now = Date.now();
  if (p === "/model/post" && request.method === "POST") { // the paper bot's workflow may post only its own box, the other runner only the others
    try { await verifyGithubToken((request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""), { ...opts, workflows: { paper: [PAPER_WORKFLOW], chart: [CHART_WORKFLOW], kalshi15: [KALSHI15_WORKFLOW], flip: [WORKFLOW, BLEND_WORKFLOW] }[url.searchParams.get("name")] || [WORKFLOW] }); }
    catch (e) { return J({ error: "not allowed: " + e.message }, 403); }
    let b; try { b = await request.json(); } catch { return J({ error: "bad json" }, 400); }
    const lkey = LATEST_KEYS[url.searchParams.get("name") || ""];
    if (!lkey) return J({ error: "no such bot" }, 404);
    await sput(env, lkey, { ...clean(b), postedAt: now });
    MEMO = { at: 0, data: null };
    return J({ ok: true, store: env.MODEL_DB ? "d1" : "kv" });
  }
  if (p === "/model/code") { // only for our signed GitHub workflows: ?name=ensemble = the paper bot's model
    const name = url.searchParams.get("name") || "", ckey = CODE_KEYS[name];
    if (!ckey) return J({ error: "no such model" }, 404);
    try { await verifyGithubToken((request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""), { ...opts, workflows: CODE_WHO[name] }); }
    catch (e) { return J({ error: "not allowed: " + e.message }, 403); }
    const code = await kv.get(ckey);
    return code ? new Response(code, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } }) : J({ error: "no code uploaded" }, 404);
  }
  if (p === "/model/code-upload" && request.method === "POST") {
    const sha = opts.uploadSha ?? UPLOAD_SHA, ckey = CODE_KEYS[url.searchParams.get("name") || ""];
    if (!sha || !ckey || (opts.now || Date.now()) > (opts.uploadUntil ?? UPLOAD_UNTIL) || (await sha256hex(url.searchParams.get("k") || "")) !== sha) return J({ error: "uploads are off" }, 403);
    const code = await request.text();
    if (!code || code.length > 200000 || !/import /.test(code)) return J({ error: "that doesn't look like the model" }, 400);
    await kv.put(ckey, code);
    return J({ ok: true, bytes: code.length });
  }
  if (p === "/model/latest" && url.searchParams.get("name") === "both") { // the phone page: all its bots in one request
    const after = Number(url.searchParams.get("after")) || 0, after2 = Number(url.searchParams.get("after2")) || 0, wait = Number(url.searchParams.get("wait")) || 0;
    // after3 = the Pre-Kalshi box; a page from before it had that box doesn't send after3, so its posts don't wake that page up
    const a3 = url.searchParams.get("after3"), after3 = a3 == null ? null : Number(a3) || 0;
    // after4 = the APEX box (Dec 18): same idea, pages from before it don't send after4 and aren't woken by its posts
    const a4 = url.searchParams.get("after4"), after4 = a4 == null ? null : Number(a4) || 0;
    // after5 = the UNIFIED box (Dec 21): only pages that have it send after5, so only they read it and are woken by it
    const a5 = url.searchParams.get("after5"), after5 = a5 == null ? null : Number(a5) || 0;
    return J(await waitFor(env, wait, async () => {
      const [latest, scan, pre, apex, ask, unified] = await Promise.all([sget(env, LATEST, true), sget(env, LATEST_KEYS.scan, true), sget(env, LATEST_KEYS.pre, true), after4 != null ? sget(env, LATEST_KEYS.apex, true) : null, sget(env, ASK, true), after5 != null ? sget(env, LATEST_KEYS.unified, true) : null]);
      const d = { latest: latest || null, scan: scan || null, pre: pre || null, apex: apex || null, ...(after5 != null ? { unified: unified || null } : {}), ask: ask ? ask.t : null, now: Date.now(), store: env.MODEL_DB ? "d1" : "kv" };
      return { ready: !!((latest && latest.postedAt > after) || (scan && scan.postedAt > after2) || (after3 != null && pre && pre.postedAt > after3) || (after4 != null && apex && apex.postedAt > after4) || (after5 != null && unified && unified.postedAt > after5)), data: d };
    }, opts));
  }
  if (p === "/model/latest") {
    const after = Number(url.searchParams.get("after")) || 0, wait = Number(url.searchParams.get("wait")) || 0;
    const name = url.searchParams.get("name") || "", lkey = LATEST_KEYS[name];
    if (!lkey) return J({ error: "no such bot" }, 404);
    if (!wait && !name && MEMO.data && now - MEMO.at < 2000) return J(MEMO.data);
    const data = await waitFor(env, wait, async () => {
      const [latest, ask] = await Promise.all([sget(env, lkey, true), sget(env, ASK, true)]);
      const d = { latest: latest || null, ask: ask ? ask.t : null, now: Date.now(), store: env.MODEL_DB ? "d1" : "kv" };
      return { ready: !!(latest && latest.postedAt > after), data: d };
    }, opts);
    if (!wait && !name) MEMO = { at: now, data };
    return J(data);
  }
  if (p === "/model/ask" && request.method === "POST") {
    const day = new Date(now).toISOString().slice(0, 10), a = (await sget(env, ASK)) || { t: 0, day, n: 0 };
    if (now - a.t < (env.MODEL_DB ? 5000 : 20000)) return J({ ok: true, pending: true, t: a.t });
    const n = a.day === day ? a.n : 0;
    if (n >= (env.MODEL_DB ? MAX_ASKS_D1 : MAX_ASKS)) return J({ error: "Run now is used up for today; the model still posts on its own" }, 429);
    await sput(env, ASK, { t: now, day, n: n + 1 });
    MEMO = { at: 0, data: null };
    return J({ ok: true, t: now });
  }
  if (p === "/model/ask") { // the runner waits here for the next tap
    const after = Number(url.searchParams.get("after")) || 0, wait = Number(url.searchParams.get("wait")) || 0;
    const t = await waitFor(env, wait, async () => { const a = await sget(env, ASK, true); const t = a ? a.t : 0; return { ready: t > after, data: t }; }, opts);
    return J({ t, store: env.MODEL_DB ? "d1" : "kv" });
  }
  return null;
}
