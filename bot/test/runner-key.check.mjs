// Checks the Render key (worker/model.js runnerKeyOk): with the site's RUNNER_KEY secret set, the Render worker's
// "Authorization: Key <RUNNER_KEY>" can post to the 4 bots' boxes and download their code (not the paper bot's);
// a wrong / short / missing key, or no secret on the site, is refused, and GitHub's sign-in path is untouched.
// Run: node bot/test/runner-key.check.mjs
import { modelRoute, runnerKeyOk } from "../../worker/model.js";
let fails = 0; const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };
const KEY = "tQ3x9w0Zq1Vb7mKc2Lr8Yp5Hs6Jd4Fg0Ae1Wn3Uo7=";
const store = new Map(), codes = new Map([["model-code", "import x # model"], ["scan-code", "import x # scan"], ["ensemble-code", "import x # paper"]]);
const kv = { get: async (k, o) => (codes.has(k) ? codes.get(k) : store.has(k) ? JSON.parse(store.get(k)) : null), put: async (k, v) => { store.set(k, v); } };
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
const noGithub = { fetchFn: async () => { throw new Error("no GitHub sign-in here"); } };
const call = async (path, { env = { BUCKO_KV: kv, RUNNER_KEY: KEY }, auth, body } = {}) => {
  const req = new Request("https://x" + path, { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined, headers: auth ? { Authorization: auth } : {} });
  return modelRoute(req, env, new URL(req.url), J, noGithub);
};
let r = await call("/model/post?name=scan", { auth: "Key " + KEY, body: { at: Date.now(), ok: true, pUp: 61, side: "UP" } });
ok(r.status === 200 && store.has("scan-latest"), `Render key posts the SCAN box (${r.status})`);
r = await call("/model/code?name=scan", { auth: "Key " + KEY }); ok(r.status === 200 && (await r.text()).includes("# scan"), `Render key downloads the scan bot's code (${r.status})`);
r = await call("/model/code", { auth: "Key " + KEY }); ok(r.status === 200, `Render key downloads the model's code (${r.status})`);
r = await call("/model/code?name=ensemble", { auth: "Key " + KEY }); ok(r.status === 403, `Render key can't download the paper bot's code (${r.status})`);
r = await call("/model/post?name=scan", { auth: "Key " + KEY.slice(0, -2) + "xx", body: { at: 1 } }); ok(r.status === 403, `wrong key refused (${r.status})`);
r = await call("/model/post?name=scan", { auth: "Key short", body: { at: 1 } }); ok(r.status === 403, `short key refused (${r.status})`);
r = await call("/model/post?name=scan", { body: { at: 1 } }); ok(r.status === 403, `no key refused (${r.status})`);
r = await call("/model/post?name=scan", { env: { BUCKO_KV: kv }, auth: "Key " + KEY, body: { at: 1 } }); ok(r.status === 403, `no RUNNER_KEY secret on the site = key login off (${r.status})`);
r = await call("/model/post?name=scan", { auth: "Bearer " + KEY, body: { at: 1 } }); ok(r.status === 403, `the key sent as a GitHub token is still checked as one (${r.status})`);
ok(!(await runnerKeyOk(new Request("https://x", { headers: { Authorization: "Key " + KEY } }), {})), "runnerKeyOk is off without the secret");
console.log(fails ? `\n${fails} FAILED` : "\nall passed"); process.exit(fails ? 1 : 0);
