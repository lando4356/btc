// CLAUDE on /takeoff (owner, Dec 22 2026 7:17 PM CT: "Add Claude in the takeoff chart I use. Read everything on the chart tell me when to buy and sell").
// POST /takeoff/claude {snap} -> {action, say, model}. Real Claude when the Cloudflare secret ANTHROPIC_API_KEY is set (never in the repo or the page);
// until then Cloudflare's own free AI answers and the page says so. The page checks every BUY against the odds before showing it.
import { MODEL as FREE_MODEL, CAP_DAY as FREE_DAY } from "./takeoff-agents.js";
export const CLAUDE = "claude-haiku-5-5", CAP_MIN = 10, CLAUDE_DAY = 1500, ACTIONS = ["BUY_UP", "BUY_DOWN", "HOLD", "SELL", "WAIT"];
export const SYSTEM = `You watch a live Bitcoin chart for a trader on 15-minute Up/Down rounds and tell him when to buy and when to sell. Up pays 100c if Bitcoin's 60-second average at the end of the round is at or above priceToBeat, otherwise Down pays 100c. You get a JSON snapshot of everything on his chart. How to read it:
- chanceUpPct is the math odds of Up from the gap to the price to beat, the time left and how much Bitcoin normally moves. edgeUp and edgeDown are those odds minus the ask and the fee, in cents: positive means cheap, negative means he would overpay.
- whales, sweeps, liquidations, cvd, volume, momentum, futures basis, zones, vwap and the engine's call show which way money is pushing now.
Decide one action:
BUY_UP or BUY_DOWN: only with no position, a positive edge on that side, and money flow, momentum and the chart mostly agreeing. Otherwise WAIT.
SELL: he holds a position and has a good gain while the push is fading or turning, or the reason for the trade is gone. HOLD: he holds and the move is still going his way.
WAIT is the right answer most of the time. Never chase, never buy a side just because it is cheap.
Reply with exactly two lines, nothing else:
ACTION: one of BUY_UP, BUY_DOWN, HOLD, SELL, WAIT
WHY: one plain sentence under 22 words with the main reason, using only numbers from the snapshot, rounded. No markdown.`;
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
async function bump(kv, key, cap, ttl) { if (!kv) return true; const n = Number(await kv.get(key)) || 0; if (n >= cap) return false; await kv.put(key, String(n + 1), { expirationTtl: ttl }); return true; }
export function parse(text) {
  const t = String(text || "").replace(/\*+/g, ""), a = t.match(/ACTION\s*:\s*(BUY[_ ]UP|BUY[_ ]DOWN|HOLD|SELL|WAIT)\b/i), w = t.match(/WHY\s*:\s*(.+)/i);
  return a ? { action: a[1].toUpperCase().replace(" ", "_"), say: (w ? w[1] : "").trim().slice(0, 220) } : null;
}
export async function takeoffClaude(request, env, { fetchFn = fetch, now = Date.now() } = {}) {
  if (request.method !== "POST") return J({ error: "POST only" }, 405);
  const key = env.ANTHROPIC_API_KEY; if (!key && !env.AI) return J({ error: "no-ai" }, 503);
  const raw = await request.text(); if (raw.length > 8000) return J({ error: "too big" }, 413);
  let b; try { b = JSON.parse(raw); } catch { return J({ error: "bad json" }, 400); } if (!b || typeof b.snap !== "object" || !b.snap) return J({ error: "no snapshot" }, 400);
  const kv = env.BUCKO_KV, day = new Date(now).toISOString().slice(0, 10), user = `Live snapshot:\n${JSON.stringify(b.snap)}`;
  if (!(await bump(kv, `takeoff-claude-min-${Math.floor(now / 60000)}`, CAP_MIN, 120))) return J({ error: "slow down" }, 429);
  if (!(await bump(kv, key ? `takeoff-claude-day-${day}` : `takeoff-agents-day-${day}`, key ? CLAUDE_DAY : FREE_DAY, 2 * 86400))) return J({ error: "daily limit reached" }, 429); // the free AI shares one daily limit with the laptop agents
  let text = "", model = key ? CLAUDE : FREE_MODEL;
  try {
    if (key) {
      const r = await fetchFn("https://api.anthropic.com/v1/messages", { method: "POST", headers: { authorization: `Bearer ${key}`, "anthropic-version": "2023-06-01", "content-type": "application/json" }, body: JSON.stringify({ model, max_tokens: 200, thinking: { type: "disabled" }, system: SYSTEM, messages: [{ role: "user", content: user }] }) }), j = await r.json().catch(() => ({}));
      if (!r.ok) return J({ error: (j.error && j.error.message) || `Claude HTTP ${r.status}` }, 502); text = (j.content || []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
    } else { const r = await env.AI.run(model, { messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }], chat_template_kwargs: { enable_thinking: false }, max_tokens: 120, temperature: 0.2 }); text = r?.choices?.[0]?.message?.content ?? r?.response ?? ""; }
  } catch (e) { return J({ error: "AI unavailable" }, 502); }
  const o = parse(text); return o ? J({ ...o, model, claude: !!key }) : J({ error: "no answer" }, 502);
}
