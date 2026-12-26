// The public Cockpit (/cockpit; owner, Dec 26 2026: "Make it to where anyone can see"). cockpit/live/cloud.py runs his Cockpit on GitHub
// (FAKE money) and posts its screen here; the page only reads. There is nothing a visitor can press that reaches the bot.
//   /cockpit/now  -> the latest screen (every 5 s)      /cockpit/past -> the chart so far, for a page that just opened (every 60 s)
import { verifyGithubToken, sget, sput } from "./model.js";
export const COCKPIT_WORKFLOW = "lando4356/btc/.github/workflows/cockpit.yml@refs/heads/main";
const MAX = 400000;
export async function cockpitRoute(request, env, url, J, opts = {}) {
  const name = url.pathname.slice("/cockpit/".length); if (name !== "now" && name !== "past") return J({ error: "no such page" }, 404);
  if (request.method === "GET") return J({ at: Date.now(), ...((await sget(env, "cockpit-" + name, true)) || {}) });
  if (request.method !== "POST") return J({ error: "only GET" }, 405);
  try { await verifyGithubToken((request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""), { ...opts, workflows: [COCKPIT_WORKFLOW] }); }
  catch (e) { return J({ error: "not allowed: " + e.message }, 403); }
  const text = await request.text(); if (text.length > MAX) return J({ error: "too big" }, 413);
  let data; try { data = JSON.parse(text.replace(/[<>]/g, "")); } catch { return J({ error: "bad json" }, 400); } // no tags can reach the page
  await sput(env, "cockpit-" + name, { postedAt: Date.now(), data });
  return J({ ok: true });
}
