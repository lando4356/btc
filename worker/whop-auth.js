// "Sign in with Whop" for the paid page (/model). Only people with access to the owner's Whop product get in.
// Flow: /auth/login -> Whop (OAuth 2.1 + PKCE, no client secret) -> /auth/callback -> check the user's access to the
// product -> a signed session cookie for 12 hours (then they sign in again, so cancelled members drop off).
// Nothing secret lives in the repo: the client ID and product ID are public; the cookie-signing key is made on first
// use and kept in Workers KV. If an account API key is ever added in Cloudflare as WHOP_API_KEY, the access check uses it.
import { WHOP } from "./whop-config.js";

const WHOP_API = "https://api.whop.com";
const SESSION_HOURS = 12;
export const PROTECTED = (p) => p === "/model" || p === "/model.html" || p === "/model/" || p === "/model/latest" || p === "/model/ask" || p === "/one" || p === "/one.html" || p === "/takeoff" || p === "/takeoff.html"; // /one: ONE, the single-bot Polymarket 15m page (Dec 19)
export const gateOn = (cfg = WHOP) => !!(cfg.clientId && cfg.productId);

const enc = new TextEncoder();
const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const rand = (n = 32) => b64u(crypto.getRandomValues(new Uint8Array(n)));

let KEY = null;
async function hmacKey(env) {
  if (KEY) return KEY;
  let raw = await env.BUCKO_KV.get("auth-hmac-key");
  if (!raw) { raw = rand(32); await env.BUCKO_KV.put("auth-hmac-key", raw); }
  KEY = await crypto.subtle.importKey("raw", unb64u(raw), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  return KEY;
}
export async function seal(env, obj) {
  const body = b64u(enc.encode(JSON.stringify(obj)));
  const sig = b64u(await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(body)));
  return body + "." + sig;
}
export async function unseal(env, token, now = Date.now()) {
  const [body, sig] = String(token || "").split(".");
  if (!body || !sig) return null;
  let ok = false;
  try { ok = await crypto.subtle.verify("HMAC", await hmacKey(env), unb64u(sig), enc.encode(body)); } catch { return null; }
  if (!ok) return null;
  let o; try { o = JSON.parse(new TextDecoder().decode(unb64u(body))); } catch { return null; }
  return o && o.exp > now ? o : null;
}
const cookie = (req, name) => { const m = (req.headers.get("Cookie") || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)")); return m ? decodeURIComponent(m[1]) : null; };
const setCookie = (name, val, maxAge) => `${name}=${encodeURIComponent(val)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
const safeNext = (n) => (typeof n === "string" && /^\/[A-Za-z0-9/_.-]*$/.test(n) && !n.startsWith("//") ? n : "/model");
const page = (title, html, status = 200, headers = {}) => new Response(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>body{margin:0;background:#0b0f17;color:#e8edf5;font:17px -apple-system,sans-serif;padding:28px 18px;text-align:center}a.b{display:block;margin:18px auto;max-width:340px;padding:14px;border-radius:14px;background:#2f6fed;color:#fff;font-weight:700;text-decoration:none}p{color:#8a96ab;line-height:1.5}</style></head><body>${html}</body></html>`, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...headers } });

export async function sessionOf(request, env) { return unseal(env, cookie(request, "wh_s")); }

// returns a Response for /auth/* and for protected paths without a session; null when the request may go on
export async function whopGate(request, env, url, { fetchFn = fetch, cfg = WHOP } = {}) {
  const p = url.pathname, origin = url.origin, redirectUri = origin + "/auth/callback";
  if (p === "/auth/logout") return new Response(null, { status: 302, headers: { Location: "/auth/signed-out", "Set-Cookie": setCookie("wh_s", "", 0) } });
  if (p === "/auth/signed-out") return page("Signed out", `<h2>Signed out</h2><a class="b" href="/auth/login?next=/model">Sign in with Whop</a>`);
  if (!gateOn(cfg)) return null;
  if (p === "/auth/login") {
    const verifier = rand(48), state = rand(16), nonce = rand(16), next = safeNext(url.searchParams.get("next"));
    const challenge = b64u(await crypto.subtle.digest("SHA-256", enc.encode(verifier)));
    const q = new URLSearchParams({ response_type: "code", client_id: cfg.clientId, redirect_uri: redirectUri, scope: "openid profile email", state, nonce, code_challenge: challenge, code_challenge_method: "S256" });
    const pk = await seal(env, { verifier, state, nonce, next, exp: Date.now() + 600000 });
    return new Response(null, { status: 302, headers: { Location: `${WHOP_API}/oauth/authorize?${q}`, "Set-Cookie": setCookie("wh_pkce", pk, 600) } });
  }
  if (p === "/auth/callback") {
    const pk = await unseal(env, cookie(request, "wh_pkce"));
    if (!pk || pk.state !== url.searchParams.get("state") || !url.searchParams.get("code")) return page("Sign-in expired", `<h2>That sign-in expired</h2><a class="b" href="/auth/login?next=/model">Try again</a>`, 400);
    const j = async (r) => { if (!r.ok) throw new Error(`Whop answered ${r.status}`); return r.json(); };
    let user, access;
    try {
      const tok = await j(await fetchFn(`${WHOP_API}/oauth/token`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ grant_type: "authorization_code", code: url.searchParams.get("code"), redirect_uri: redirectUri, client_id: cfg.clientId, code_verifier: pk.verifier }) }));
      user = await j(await fetchFn(`${WHOP_API}/oauth/userinfo`, { headers: { Authorization: "Bearer " + tok.access_token } }));
      const bearer = env.WHOP_API_KEY || tok.access_token;
      access = await j(await fetchFn(`${WHOP_API}/api/v1/users/${encodeURIComponent(user.sub)}/access/${encodeURIComponent(cfg.productId)}`, { headers: { Authorization: "Bearer " + bearer } }));
    } catch (e) {
      return page("Sign-in problem", `<h2>Couldn't finish signing in</h2><p>${String(e.message).replace(/[<>&]/g, "")}</p><a class="b" href="/auth/login?next=/model">Try again</a>`, 502);
    }
    if (!access || !access.has_access) {
      return page("No access", `<h2>No active membership</h2><p>Signed in as ${String(user.preferred_username || user.name || user.email || "").replace(/[<>&]/g, "")}, but this account doesn't have the product.</p>` + (cfg.buyUrl ? `<a class="b" href="${cfg.buyUrl}">Get access on Whop</a>` : "") + `<p><a href="/auth/logout" style="color:#8a96ab">Use a different account</a></p>`, 403, { "Set-Cookie": setCookie("wh_pkce", "", 0) });
    }
    const s = await seal(env, { uid: user.sub, name: user.preferred_username || user.name || "", lvl: access.access_level, exp: Date.now() + SESSION_HOURS * 3600000 });
    return new Response(null, { status: 302, headers: [["Location", safeNext(pk.next)], ["Set-Cookie", setCookie("wh_s", s, SESSION_HOURS * 3600)], ["Set-Cookie", setCookie("wh_pkce", "", 0)]] });
  }
  if (PROTECTED(p)) {
    if (await sessionOf(request, env)) return null;
    if (p.startsWith("/model/")) return new Response(JSON.stringify({ error: "sign in first", login: "/auth/login?next=/model" }), { status: 401, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
    return page("Sign in", `<h2>Sweaty Hands</h2><p>Members only. Sign in with the Whop account you bought it with.</p><a class="b" href="/auth/login?next=${p.startsWith("/one") ? "/one" : "/model"}">Sign in with Whop</a>` + (cfg.buyUrl ? `<p><a href="${cfg.buyUrl}" style="color:#8a96ab">Don't have it yet? Get it on Whop</a></p>` : ""), 401);
  }
  return null;
}
