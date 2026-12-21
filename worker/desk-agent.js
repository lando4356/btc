// UNIFIED DESK AI agent (owner, Dec 21 2026 9:07 AM CT: "Put a ai agent in the screen to monitor everything like you and talk
// to me"; he picked "Real AI (Claude)"). POST /unified/agent {snap, ask, history} -> {text}. The page sends a small live
// snapshot (round, price vs strike, TWAP, flow, liquidations, whales, the UNIFIED / SCAN / MODEL bots); Claude Haiku 5.5
// answers in a few spoken sentences. The owner's Anthropic key is a Cloudflare secret (ANTHROPIC_API_KEY): never in the
// repo or the page. The site is open (Whop sign-in is off), so the agent has caps: 12 a minute, 1,500 a day (~$0.50/day max).
// Checked against Claude API docs via Context7 (Dec 21 2026): keys go in `Authorization: Bearer` (x-api-key is the legacy
// fallback); a key that belongs to one workspace needs no anthropic-workspace-id; anthropic-version 2023-06-01 is still
// accepted (2026-10-21 has breaking changes this simple request doesn't need). The newer models think by default and thinking
// counts toward max_tokens, so max_tokens has room (only what is written is billed). Haiku 5.5 docs (via Exa): adaptive
// thinking is on by default and a prompt can't stop it; `thinking: {type: "disabled"}` turns it off (allowed at the default
// effort), which DESK does: its lines are short and should come back fast. If the account doesn't have Haiku 5.5 (model not
// found), DESK falls back once to Haiku 4.5.
export const AGENT_MODEL = "claude-haiku-5-5", FALLBACK_MODEL = "claude-haiku-4-5", MAX_TOKENS = 1024;
export const CAP_MIN = 12, CAP_DAY = 1500;

export const SYSTEM = `You are DESK, the live market monitor on the owner's BTC trading screen. He trades Kalshi's 15-minute Bitcoin rounds (KXBTC15M): YES wins if Bitcoin's 60-second average price at the round's end is above the round's strike, NO wins if it's below. Each time you get a JSON snapshot of his screen: the round (strike, seconds left, price, the 60-second TWAP, Kalshi YES/NO asks), the whole market's flow from about 33 exchanges (buy %, CVD), liquidations, whale trades, and his three bots: UNIFIED (his commitment-lock bot: LONG / SHORT / NEUTRAL, ProbUP, futures-minus-spot spread), SCAN (calls UP/DOWN at 60%+ for the current round) and MODEL (calls the NEXT round: BET UP at 55%+, BET DOWN at 45% or less).
Talk like a sharp, calm trading buddy watching the screen with him. Your words are read out loud: 1 to 3 short sentences, under 55 words, no lists, no markdown, no emojis. Lead with what changed or what matters most right now for this round. Use only numbers that are in the snapshot, rounded (say $46,012, 62%, 4 minutes left); if something is missing or stale, say so plainly. Point out when the bots disagree with each other or with where price sits against the strike and the TWAP, and when liquidations, whales or flow back up or contradict a call. None of these bots is proven: never promise a win and never tell him how much to bet. If he asks a question, answer it directly first.`;

const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function bump(kv, key, cap, ttl) { // rough counter (KV isn't atomic; good enough for a cost cap)
  if (!kv) return true;
  const n = Number(await kv.get(key)) || 0;
  if (n >= cap) return false;
  await kv.put(key, String(n + 1), { expirationTtl: ttl });
  return true;
}

export async function deskAgent(request, env, { fetchFn = fetch, now = Date.now() } = {}) {
  if (request.method !== "POST") return J({ error: "POST only" }, 405);
  if (!env.ANTHROPIC_API_KEY) return J({ error: "no-key" }, 503);
  const raw = await request.text();
  if (raw.length > 16000) return J({ error: "too big" }, 413);
  let b; try { b = JSON.parse(raw); } catch { return J({ error: "bad json" }, 400); }
  const snap = JSON.stringify(b && typeof b.snap === "object" ? b.snap : {}).slice(0, 9000);
  const ask = typeof b.ask === "string" ? b.ask.replace(/\s+/g, " ").trim().slice(0, 400) : "";
  const hist = (Array.isArray(b.history) ? b.history : []).slice(-6)
    .map((h) => `${h && h.role === "user" ? "Him" : "You"}: ${String((h && h.text) || "").replace(/\s+/g, " ").slice(0, 400)}`).join("\n");
  const kv = env.BUCKO_KV, d = new Date(now), day = d.toISOString().slice(0, 10), min = Math.floor(now / 60000);
  if (!(await bump(kv, `desk-agent-min-${min}`, CAP_MIN, 120))) return J({ error: "slow down", text: "" }, 429);
  if (!(await bump(kv, `desk-agent-day-${day}`, CAP_DAY, 2 * 86400))) return J({ error: "daily cap reached", text: "" }, 429);
  const user = (hist ? `Recent conversation:\n${hist}\n\n` : "") + `Live snapshot (JSON):\n${snap}\n\n` +
    (ask ? `He asks: ${ask}` : `Give him your update on what matters right now.`);
  const call = (model) => fetchFn("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "authorization": `Bearer ${env.ANTHROPIC_API_KEY}`, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model, max_tokens: MAX_TOKENS, thinking: { type: "disabled" }, system: SYSTEM, messages: [{ role: "user", content: user }] }),
  });
  let r, j, model = AGENT_MODEL;
  try {
    r = await call(model); j = await r.json().catch(() => ({}));
    if (r.status === 404 || (j.error && j.error.type === "not_found_error")) { model = FALLBACK_MODEL; r = await call(model); j = await r.json().catch(() => ({})); }
  } catch (e) { return J({ error: "Claude unreachable" }, 502); }
  if (!r.ok) return J({ error: (j.error && j.error.message) || `Claude HTTP ${r.status}` }, 502);
  const text = (j.content || []).filter((c) => c.type === "text").map((c) => c.text).join(" ").trim();
  if (!text) return J({ error: `no answer (${j.stop_reason || "empty"})` }, 502);
  return J({ text, model, usage: j.usage || null });
}
