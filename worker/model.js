// Phone page (/model) for the owner's Python model, model/btc_15m_model.py (unchanged), run nonstop on GitHub by
// .github/workflows/model-runner.yml. The runner posts results here. No password anywhere: each post carries a
// GitHub sign-in token (OIDC) that only that workflow, in this repo, on main, can get; the worker checks GitHub's signature.
// Storage: Workers KV (free plan: 1,000 writes a day), so the runner posts twice per 15-min window plus when someone
// taps Run now (2 writes per tap, at most 150 taps a day). KV can take up to a minute to show a new value everywhere.

export const ISSUER = "https://token.actions.githubusercontent.com";
export const AUDIENCE = "btc-model";
export const WORKFLOW = "lando4356/btc/.github/workflows/model-runner.yml@refs/heads/main";
const LATEST = "model-latest", ASK = "model-ask", MAX_ASKS = 150, CODE = "model-code";
// The model's Python code is NOT in the repo (the repo is public). It lives in KV and is handed only to our signed
// GitHub runner (/model/code). It goes in once through /model/code-upload with a one-time key; only the key's sha-256 is
// here, and it's emptied after the upload ("" = uploads off).
export const UPLOAD_SHA = "ed98463a714768f5e441eed3fea2828598b8dcfb6d6028e8ecbd97d7a91e7211";
const sha256hex = async (t) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((x) => x.toString(16).padStart(2, "0")).join("");

const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const dec = (s) => JSON.parse(new TextDecoder().decode(b64u(s)));
let JWKS = null; // { at, keys }

// GitHub's OIDC token -> its claims if (and only if) it's genuine and from our workflow
export async function verifyGithubToken(jwt, { fetchFn = fetch, now = Date.now() } = {}) {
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
  if (claims.repository !== "lando4356/btc" || claims.job_workflow_ref !== WORKFLOW) throw new Error("not our workflow");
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
    recent: (Array.isArray(b.recent) ? b.recent : []).slice(0, 12).map((r) => ({ at: Number(r.at) || 0, side: r.side === "UP" || r.side === "DOWN" ? r.side : null, pUp: Number.isFinite(+r.pUp) ? +r.pUp : null })),
  };
}

let MEMO = { at: 0, data: null };
export async function modelRoute(request, env, url, J, opts = {}) {
  const p = url.pathname, kv = env.BUCKO_KV, now = Date.now();
  if (p === "/model/post" && request.method === "POST") {
    try { await verifyGithubToken((request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""), opts); }
    catch (e) { return J({ error: "not allowed: " + e.message }, 403); }
    let b; try { b = await request.json(); } catch { return J({ error: "bad json" }, 400); }
    await kv.put(LATEST, JSON.stringify({ ...clean(b), postedAt: now }));
    MEMO = { at: 0, data: null };
    return J({ ok: true });
  }
  if (p === "/model/code") { // only for the signed runner
    try { await verifyGithubToken((request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""), opts); }
    catch (e) { return J({ error: "not allowed: " + e.message }, 403); }
    const code = await kv.get(CODE);
    return code ? new Response(code, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } }) : J({ error: "no code uploaded" }, 404);
  }
  if (p === "/model/code-upload" && request.method === "POST") {
    const sha = opts.uploadSha ?? UPLOAD_SHA;
    if (!sha || (await sha256hex(url.searchParams.get("k") || "")) !== sha) return J({ error: "uploads are off" }, 403);
    const code = await request.text();
    if (!code || code.length > 200000 || !/import /.test(code)) return J({ error: "that doesn't look like the model" }, 400);
    await kv.put(CODE, code);
    return J({ ok: true, bytes: code.length });
  }
  if (p === "/model/latest") {
    if (MEMO.data && now - MEMO.at < 2000) return J(MEMO.data);
    const [latest, ask] = await Promise.all([kv.get(LATEST, { type: "json", cacheTtl: 30 }), kv.get(ASK, { type: "json", cacheTtl: 30 })]);
    MEMO = { at: now, data: { latest: latest || null, ask: ask ? ask.t : null, now } };
    return J(MEMO.data);
  }
  if (p === "/model/ask" && request.method === "POST") {
    const day = new Date(now).toISOString().slice(0, 10), a = (await kv.get(ASK, "json")) || { t: 0, day, n: 0 };
    if (now - a.t < 20000) return J({ ok: true, pending: true, t: a.t });
    const n = a.day === day ? a.n : 0;
    if (n >= MAX_ASKS) return J({ error: "Run now is used up for today; the model still posts twice every 15 minutes" }, 429);
    await kv.put(ASK, JSON.stringify({ t: now, day, n: n + 1 }));
    MEMO = { at: 0, data: null };
    return J({ ok: true, t: now });
  }
  if (p === "/model/ask") { const a = await kv.get(ASK, { type: "json", cacheTtl: 30 }); return J({ t: a ? a.t : 0 }); }
  return null;
}
