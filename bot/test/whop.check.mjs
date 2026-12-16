// Checks worker/whop-auth.js (Sign in with Whop for /model) with Whop faked.
// Run: node bot/test/whop.check.mjs
// Passes when: with no Whop IDs the page stays open; with IDs, /model and its data need a session; /auth/login sends you
// to Whop with PKCE (S256) and a signed state cookie; the callback trades the code, reads the user, checks product access;
// members get a 12-hour signed cookie and land on /model; non-members get the buy page and no session; a forged or
// tampered cookie or a wrong state is refused; the runner's /model/post is never blocked.
import { whopGate, seal, unseal, gateOn } from "../../worker/whop-auth.js";

let fails = 0;
const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };
const store = new Map();
const env = { BUCKO_KV: { get: async (k) => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); } } };
const cfg = { clientId: "app_TEST", productId: "prod_TEST", buyUrl: "https://whop.com/x/" };
const req = (path, cookies = "") => { const r = new Request("https://btc.example.dev" + path, { headers: cookies ? { Cookie: cookies } : {} }); return [r, env, new URL(r.url)]; };
const cookiesFrom = (res) => (res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get("Set-Cookie")]).filter(Boolean).map((c) => c.split(";")[0]).join("; ");

ok(!gateOn({ clientId: "", productId: "" }) && (await whopGate(...req("/model"), { cfg: { clientId: "", productId: "" } })) === null, "no Whop IDs yet: /model stays open");

let r = await whopGate(...req("/model"), { cfg });
ok(r.status === 401 && /Sign in with Whop/.test(await r.text()), "with Whop on, /model without a session shows the sign-in page");
r = await whopGate(...req("/model/latest"), { cfg });
ok(r.status === 401 && (await r.json()).error, "the model's data needs a session too");
ok((await whopGate(...req("/model/post"), { cfg })) === null, "the GitHub runner's /model/post is not blocked (it has its own check)");
ok((await whopGate(...req("/"), { cfg })) === null && (await whopGate(...req("/calls"), { cfg })) === null, "other pages stay open");

r = await whopGate(...req("/auth/login?next=/model"), { cfg });
const loc = new URL(r.headers.get("Location")), pk = cookiesFrom(r);
ok(r.status === 302 && loc.origin + loc.pathname === "https://api.whop.com/oauth/authorize" && loc.searchParams.get("client_id") === "app_TEST" && loc.searchParams.get("code_challenge_method") === "S256" && loc.searchParams.get("redirect_uri") === "https://btc.example.dev/auth/callback", "login sends you to Whop with PKCE and the right return address");
const state = loc.searchParams.get("state");

const whop = (hasAccess, level = "customer") => async (u, o = {}) => {
  u = String(u);
  if (u.endsWith("/oauth/token")) { const b = JSON.parse(o.body); ok(b.client_id === "app_TEST" && b.code === "CODE" && b.code_verifier && !b.client_secret, "the code is traded with the PKCE verifier, no secret"); return new Response(JSON.stringify({ access_token: "AT" }), { status: 200 }); }
  if (u.endsWith("/oauth/userinfo")) return new Response(JSON.stringify({ sub: "user_123", preferred_username: "buyer1" }), { status: 200 });
  if (u.includes("/api/v1/users/user_123/access/prod_TEST")) return new Response(JSON.stringify({ has_access: hasAccess, access_level: hasAccess ? level : "no_access" }), { status: 200 });
  return new Response("?", { status: 404 });
};
r = await whopGate(...req(`/auth/callback?code=CODE&state=${state}`, pk), { cfg, fetchFn: whop(true) });
const sess = cookiesFrom(r);
ok(r.status === 302 && r.headers.get("Location") === "/model" && /wh_s=/.test(sess), "a member is signed in and sent to /model");
const sid = decodeURIComponent(/wh_s=([^;]+)/.exec(sess)[1]), s = await unseal(env, sid);
ok(s && s.uid === "user_123" && s.exp - Date.now() > 11.9 * 3600000 && s.exp - Date.now() <= 12 * 3600000, "the session is for that user and lasts 12 hours");
ok((await whopGate(...req("/model", sess), { cfg })) === null && (await whopGate(...req("/model/latest", sess), { cfg })) === null, "with the session, /model and its data open");

r = await whopGate(...req(`/auth/callback?code=CODE&state=${state}`, pk), { cfg, fetchFn: whop(false) });
ok(r.status === 403 && !/wh_s=[^;]/.test(cookiesFrom(r)) && /whop.com\/x\//.test(await r.text()), "a non-member gets the buy button and no session");
r = await whopGate(...req(`/auth/callback?code=CODE&state=WRONG`, pk), { cfg, fetchFn: whop(true) });
ok(r.status === 400, "a wrong state is refused");

const otherKey = await crypto.subtle.importKey("raw", crypto.getRandomValues(new Uint8Array(32)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
const fb = Buffer.from(JSON.stringify({ uid: "x", exp: Date.now() + 1e7 })).toString("base64url");
const forged = fb + "." + Buffer.from(await crypto.subtle.sign("HMAC", otherKey, new TextEncoder().encode(fb))).toString("base64url");
ok((await whopGate(...req("/model", "wh_s=" + encodeURIComponent(forged)), { cfg })).status === 401, "a cookie signed with another key is refused");
const [body, sig] = sid.split("."), tampered = btoa(JSON.stringify({ uid: "user_123", exp: Date.now() + 9e9 })).replace(/=+$/, "") + "." + sig;
ok((await whopGate(...req("/model", "wh_s=" + encodeURIComponent(tampered)), { cfg })).status === 401, "an edited cookie is refused");
const old = await seal(env, { uid: "user_123", exp: Date.now() - 1 });
ok((await whopGate(...req("/model", "wh_s=" + encodeURIComponent(old)), { cfg })).status === 401, "an expired session is refused");
ok(store.size === 1, `only one storage write ever (the signing key): ${store.size}`);

console.log(fails ? `\n${fails} check(s) failed` : "\nall checks passed");
process.exit(fails ? 1 : 0);
