// THE AI WATCHER (owner, Dec 23 2026: "This thing needs a watch to sell for it", "I don't want a set percent", "That's a code it's not ai").
// A bet that is moving its way is left alone. Once BTC has made a real run and is really coming back (turned() below: measured against how far BTC normally moves right
// now, so there is no set dollar or percent), Clef 2, Cloudflare's decision model, reads the whole situation and says hold or sell. If it can't be reached, the bet is held.
// Why it is only asked at a turn (tested Dec 23 2026 with the real AI): asked at every pause it sold 26 of 30 recorded bets, mostly for under $1 on $10, and lost $15 where
// holding made $0.73. At 80 recorded turns it sold 72, +$2.49 each. On all 1,748 bets, selling at every turn: 75% green, -$0.14 a bet; holding: 70% green, -$0.03 (within luck).
// Cost: about 15 neurons a look. Cloudflare gives 10,000 free a day (they start over at 00:00 UTC) and this stops asking at `cap`, so it never costs anything.
import { round } from "./util.mjs";
export const A = { model: "@cf/cloudflare/clef-2", name: "clef-2", rate: 21818 / 1e6, cap: 9000, minGap: 10000, maxGap: 45000, step: 0.5, timeout: 4000 };
export const TURN = { ran: 3, back: 1.5, falling: 0.5 }; // in normal 30-second moves
export const turned = ({ start, far, dist, m10, m30, normal }) => m10 != null && m30 != null && far - start >= TURN.ran * normal && far - dist >= TURN.back * normal && m10 < 0 && m30 < -TURN.falling * normal;
export const WHY = { running: "still moving its way", stalled: "the move stalled", turning: "turning back", safe: "far ahead, little time left" };
export const QUESTIONS = {
  call: { type: "choice", instructions: "You watch this Bitcoin bet for its owner. He wants to ride a move while it keeps going his way, and take the profit when that move stops and turns. What should be done right now?",
    criteria: { hold: "Keep the bet. Bitcoin is still moving his way, or it is far enough past the target for the time left", sell: "Sell now and keep the profit. The move has stopped or is turning back toward the target" } },
  why: { type: "choice", instructions: "What best describes Bitcoin's move right now, seen from this bet?", criteria: { running: "Still moving the bet's way", stalled: "Stopped, going sideways", turning: "Turning back toward the target", safe: "Far past the target with little time left" } },
};
const usd = (v) => `${v < 0 ? "-" : "+"}$${Math.abs(Math.round(v))}`, pct = (v) => `${v < 0 ? "-" : "+"}${Math.abs(Math.round(v * 100))}%`;
const mins = (s) => (s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} s`), ago = (s) => (s < 3 ? "right now" : `${mins(s)} ago`);

// What the AI reads. Every dollar and percent is seen from the bet: + is its way, for Up and Down alike.
export function describe(v) {
  return [`Bet: ${v.side === "yes" ? "Up" : "Down"}, bought at ${Math.round(v.entry)} cents. It wins if Bitcoin's average over the final minute is ${v.side === "yes" ? "above" : "below"} the target.`,
    `Time left: ${mins(v.left)}.`, `Sell now: ${Math.round(v.bid)} cents, ${pct(v.gain)} after fees. Hold and win: ${pct(v.win)}. Hold and lose: -100%. Best profit so far: ${pct(v.best)}, ${ago(v.bestAgo)}.`,
    v.dist >= 0 ? `Bitcoin is $${Math.round(v.dist)} on the winning side of the target. Farthest it got: ${usd(v.far)}, ${ago(v.farAgo)}.` : `Bitcoin is $${Math.round(-v.dist)} on the LOSING side of the target. Best it got: ${usd(v.far)}, ${ago(v.farAgo)}.`,
    `Its moves, + is the bet's way: ${v.moves.map(([s, d]) => `${mins(s)} ${usd(d)}`).join(", ")}. A normal 30 s move right now is $${Math.max(1, Math.round(v.normal))}.`,
    v.flow == null || Math.abs(v.flow) < 0.02 ? "" : `Trading in the last minute: ${Math.round(50 + 50 * Math.abs(v.flow))}% ${v.flow > 0 ? "the bet's way" : "against the bet"}.`,
    `Kalshi's price for this side, every 15 s since the buy: ${v.path.map((x) => Math.round(x)).join(" ")}.`].filter(Boolean).join("\n");
}

export function createWatcher({ ai = null, log = () => {}, saved = null, now: clock = () => Date.now() } = {}) {
  const me = { day: saved?.day || "", used: saved?.used || 0, looks: saved?.looks || 0, last: null, error: ai ? null : "no AI here", ms: null };
  const today = (t) => { const d = new Date(t).toISOString().slice(0, 10); if (me.day !== d) { me.day = d; me.used = 0; me.looks = 0; } };
  // is it worth another look? The first moment of a turn, then only when Bitcoin has moved since the last answer
  function due(eye, dist, normal, t = clock()) {
    today(t); if (!ai || me.used >= A.cap) return false; if (!eye?.at) return true; const gap = t - eye.at;
    return gap >= A.minGap && (gap >= A.maxGap || Math.abs(dist - eye.dist) >= A.step * normal);
  }
  async function look(view) {
    const t = clock(); today(t); let timer; me.looks++;
    try {
      const r = await Promise.race([ai.run(A.model, { model: A.name, state: describe(view), questions: QUESTIONS }), new Promise((_, no) => { timer = setTimeout(() => no(new Error("the AI took too long")), A.timeout); })]);
      const a = r?.answers, sell = a?.call?.probabilities?.sell; me.used += (r?.usage?.input_tokens ?? 500) * A.rate; if (typeof sell !== "number") throw new Error("the AI gave no answer");
      me.error = null; me.ms = clock() - t; return (me.last = { at: t, dist: view.dist, sell: sell > 0.5, sure: round(Math.max(sell, 1 - sell), 2), why: a.why?.choice || null });
    } catch (e) { if (me.error !== e.message) log({ event: "AI_ERROR", error: e.message }); me.error = e.message; return { at: t, dist: view.dist, sell: false, sure: null, why: null }; } finally { clearTimeout(timer); }
  }
  const state = () => { today(clock()); return { on: !!ai, name: "Clef 2", looks: me.looks, usedPct: Math.round((me.used / A.cap) * 100), out: me.used >= A.cap, error: me.error, ms: me.ms }; };
  return { due, look, state, toJSON: () => ({ day: me.day, used: round(me.used, 1), looks: me.looks }) };
}
