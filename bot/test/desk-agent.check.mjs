// Checks worker/desk-agent.js (POST /unified/agent, the UNIFIED DESK's Claude agent) with a fake Claude and a fake KV:
// the key stays a server secret, the page's snapshot + question + recent conversation reach Claude Haiku 5.5, the reply
// comes back as plain text, no key = 503 no-key, GET refused, bad / huge bodies refused, caps at 12 a minute + 1,500 a day,
// Claude errors passed on as 502. Run: node bot/test/desk-agent.check.mjs
import { deskAgent, AGENT_MODEL, FALLBACK_MODEL, CAP_MIN, CAP_DAY } from "../../worker/desk-agent.js";
let fails = 0; const ok = (c, m) => { console.log(`${c ? "✅" : "❌"} ${m}`); if (!c) fails++; };
const kv = () => { const m = new Map(); return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v); } }; };
const req = (body, method = "POST") => new Request("https://x/unified/agent", { method, body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined });
let sent = []; const claude = (reply = "Price is $12 over the strike with 8 minutes left.", status = 200) => async (url, init) => {
  sent.push({ url, init, body: JSON.parse(init.body) });
  return new Response(JSON.stringify(status === 200 ? { content: [{ type: "text", text: reply }], usage: { input_tokens: 900, output_tokens: 30 } } : { error: { message: "overloaded" } }), { status });
};
const NOW = Date.UTC(2026, 11, 21, 15, 20, 0);
const snap = { round: { strike: 46000.5, secondsLeft: 478, price: 46012.4 }, unified: { state: "LONG", probUp: 71.3 }, liquidations: { longs30sUSD: 368000 } };

let env = { BUCKO_KV: kv() }, r = await deskAgent(req({ snap }), env, { fetchFn: claude(), now: NOW }), j = await r.json();
ok(r.status === 503 && j.error === "no-key" && sent.length === 0, "no ANTHROPIC_API_KEY secret: 503 no-key, nothing sent");
env = { BUCKO_KV: kv(), ANTHROPIC_API_KEY: "sk-test-secret" };
r = await deskAgent(req(null, "GET"), env, { fetchFn: claude(), now: NOW });
ok(r.status === 405, "GET refused");
r = await deskAgent(req("{nope"), env, { fetchFn: claude(), now: NOW });
ok(r.status === 400, "bad JSON refused");
r = await deskAgent(req("x".repeat(16001)), env, { fetchFn: claude(), now: NOW });
ok(r.status === 413 && sent.length === 0, "a body over 16,000 characters refused");
r = await deskAgent(req({ snap, ask: "  What   do the bots say? ", history: [{ role: "user", text: "hi" }, { role: "ai", text: "Up $10." }] }), env, { fetchFn: claude(), now: NOW }); j = await r.json();
const s0 = sent[0] || { body: {}, init: { headers: {} } }, msg = (s0.body.messages || [{}])[0].content || "";
ok(r.status === 200 && j.text === "Price is $12 over the strike with 8 minutes left.", `reply comes back as text: "${j.text}"`);
ok(s0.url === "https://api.anthropic.com/v1/messages" && s0.body.model === AGENT_MODEL && AGENT_MODEL === "claude-haiku-5-5" && s0.body.max_tokens === 1024 && s0.body.thinking && s0.body.thinking.type === "disabled" && /DESK/.test(s0.body.system) && /never promise a win/.test(s0.body.system), `goes to Claude Haiku 5.5 with the DESK instructions (${s0.body.model})`);
ok(s0.init.headers["authorization"] === "Bearer sk-test-secret" && !("x-api-key" in s0.init.headers) && s0.init.headers["anthropic-version"] === "2023-06-01" && !JSON.stringify(j).includes("sk-test"), "the key goes only in the Authorization header to Anthropic, never in the reply");
ok(/"strike":46000.5/.test(msg) && /"state":"LONG"/.test(msg) && /He asks: What do the bots say\?/.test(msg) && /Him: hi\nYou: Up \$10\./.test(msg), "snapshot, question and recent conversation all reach Claude");
r = await deskAgent(req({ snap: { big: "y".repeat(15000).slice(0, 14000) } }), env, { fetchFn: claude(), now: NOW + 61000 });
ok(((sent[1] || { body: { messages: [{ content: "" }] } }).body.messages[0].content.length) < 9300, "snapshot trimmed to 9,000 characters");
// caps
env = { BUCKO_KV: kv(), ANTHROPIC_API_KEY: "k" }; let codes = [];
for (let i = 0; i < CAP_MIN + 2; i++) codes.push((await deskAgent(req({ snap }), env, { fetchFn: claude(), now: NOW })).status);
ok(codes.filter((c) => c === 200).length === CAP_MIN && codes.slice(-2).every((c) => c === 429), `per-minute cap: ${CAP_MIN} answered, then 429`);
ok((await deskAgent(req({ snap }), env, { fetchFn: claude(), now: NOW + 60000 })).status === 200, "next minute answers again");
const day = new Date(NOW).toISOString().slice(0, 10); env.BUCKO_KV.m.set(`desk-agent-day-${day}`, String(CAP_DAY));
ok((await deskAgent(req({ snap }), env, { fetchFn: claude(), now: NOW + 120000 })).status === 429, `daily cap of ${CAP_DAY} holds`);
env = { BUCKO_KV: kv(), ANTHROPIC_API_KEY: "k" }; r = await deskAgent(req({ snap }), env, { fetchFn: claude("", 529), now: NOW }); j = await r.json();
ok(r.status === 502 && /overloaded/.test(j.error), `Claude error passed on: ${r.status} ${j.error}`);
r = await deskAgent(req({ snap }), env, { fetchFn: async () => { throw new Error("down"); }, now: NOW + 60000 }); j = await r.json();
ok(r.status === 502 && j.error === "Claude unreachable", "Claude unreachable: 502");
// Haiku 5.5 not on the account -> one retry on Haiku 4.5; thinking ate the whole answer -> plain error, not an empty bubble
env = { BUCKO_KV: kv(), ANTHROPIC_API_KEY: "k" }; sent = [];
const notFoundThenOk = async (url, init) => { const b = JSON.parse(init.body); sent.push(b.model);
  return b.model === AGENT_MODEL ? new Response(JSON.stringify({ type: "error", error: { type: "not_found_error", message: "model: claude-haiku-5-5" } }), { status: 404 })
    : new Response(JSON.stringify({ content: [{ type: "text", text: "Fallback answer." }] }), { status: 200 }); };
r = await deskAgent(req({ snap }), env, { fetchFn: notFoundThenOk, now: NOW }); j = await r.json();
ok(r.status === 200 && j.text === "Fallback answer." && j.model === FALLBACK_MODEL && sent.join() === `${AGENT_MODEL},${FALLBACK_MODEL}`, `model not found: falls back once to ${FALLBACK_MODEL}`);
r = await deskAgent(req({ snap }), env, { fetchFn: async () => new Response(JSON.stringify({ content: [{ type: "thinking", thinking: "..." }], stop_reason: "max_tokens" }), { status: 200 }), now: NOW + 60000 }); j = await r.json();
ok(r.status === 502 && /no answer \(max_tokens\)/.test(j.error), `no text in the reply: ${r.status} ${j.error}`);
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
process.exit(fails ? 1 : 0);
