// TAKEOFF AI AGENTS (owner, Dec 22 2026 6:54 PM CT: "Can you add ai agents on it", on his TAKEOFF finplot chart). POST /takeoff/agents {snap}
// -> {agents: {whale, trend, exit}}. Three agents read the chart's live snapshot and each says one short line. They are commentary, not a tested
// signal: the engine's own BUY call is unchanged. Runs on Cloudflare's own AI (env.AI, Workers AI): no API key, free up to 10,000 neurons a day
// (one call is about 4-7 neurons). Caps: 6 a minute, 1,200 a day, so the free allowance is never passed.
export const MODEL = "@cf/google/gemma-4-26b-a4b-it", CAP_MIN = 6, CAP_DAY = 1200;
export const SYSTEM = `You are three AI agents watching a live Bitcoin chart for a trader on Polymarket's 15-minute BTC Up/Down market. Up wins if Bitcoin ends the round at or above the price to beat; Down wins if it ends below. Contract prices are in cents (a 60c contract pays 100c if it wins). Each agent reads the JSON snapshot and writes ONE line, at most 22 words:
WHALE: what the big money is doing right now (whale prints, sweeps, liquidations, CVD, buy vs sell volume) and which side it favors, or "no clear whale flow".
TREND: where price is heading vs the price to beat given momentum, the last few minutes and time left, and whether Up or Down looks underpriced at its ask, or "no edge".
EXIT: if he holds a position, hold or cash out now and why; if he holds nothing, whether entering now is chasing or a fair price, or "wait".
Rules: use only numbers in the snapshot, rounded. A side far from the price to beat with little time left is cheap for a reason: never call a contract under 15c or over 85c underpriced, and never call anything underpriced just because its ask is low. Respect the clock: with under 3 minutes left, price must move the whole gap to the beat. If the engine says WAIT, do not tell him to buy. Never invent data. Say "no edge" when signals conflict. Plain words, no markdown, no emojis. Output exactly three lines, starting WHALE:, TREND:, EXIT:.`;

const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
async function bump(kv, key, cap, ttl) { // rough counter (KV isn't atomic; good enough for a cost cap)
  if (!kv) return true; const n = Number(await kv.get(key)) || 0; if (n >= cap) return false; await kv.put(key, String(n + 1), { expirationTtl: ttl }); return true;
}
export function parseAgents(text) {
  const out = {}; for (const line of String(text || "").split(/\r?\n/)) { const m = line.replace(/\*+/g, "").match(/^\s*(WHALE|TREND|EXIT)\s*:\s*(.+)$/i); if (m) out[m[1].toLowerCase()] = m[2].trim().slice(0, 200); }
  return out;
}
export async function takeoffAgents(request, env, { now = Date.now() } = {}) {
  if (request.method !== "POST") return J({ error: "POST only" }, 405);
  if (!env.AI) return J({ error: "no-ai" }, 503);
  const raw = await request.text(); if (raw.length > 8000) return J({ error: "too big" }, 413);
  let b; try { b = JSON.parse(raw); } catch { return J({ error: "bad json" }, 400); }
  const snap = JSON.stringify(b && typeof b.snap === "object" ? b.snap : {}).slice(0, 4000), day = new Date(now).toISOString().slice(0, 10), min = Math.floor(now / 60000), kv = env.BUCKO_KV;
  if (!(await bump(kv, `takeoff-agents-min-${min}`, CAP_MIN, 120))) return J({ error: "slow down" }, 429);
  if (!(await bump(kv, `takeoff-agents-day-${day}`, CAP_DAY, 2 * 86400))) return J({ error: "daily limit reached" }, 429);
  let r; try { r = await env.AI.run(MODEL, { messages: [{ role: "system", content: SYSTEM }, { role: "user", content: `Live snapshot (JSON):\n${snap}` }], chat_template_kwargs: { enable_thinking: false }, max_tokens: 220, temperature: 0.3 }); }
  catch (e) { return J({ error: "AI unavailable: " + String(e && e.message || e).slice(0, 120) }, 502); }
  const text = r?.choices?.[0]?.message?.content ?? r?.response ?? "", agents = parseAgents(text);
  if (!agents.whale && !agents.trend && !agents.exit) return J({ error: "no answer" }, 502);
  return J({ agents, model: MODEL });
}
