// Kalshi BTC bot v48 on Cloudflare: one Durable Object runs the SAME engine as the Mac bot (src/app.mjs).
//  - fetch:  GET /  dashboard (static asset)   GET /api/state   POST /api/stop   POST /api/resume   GET /api/kalshi (live price stream)
//  - cron:   every minute, pokes the Durable Object so it (re)starts its streams after a deploy/eviction/restart.
// Secrets (wrangler secret put ...): KALSHI_KEY_ID, KALSHI_PRIVATE_KEY, NTFY_TOPIC, DASHBOARD_TOKEN. Never in the repo.
// Fake money only since Dec 22 2026 (green-first engine): the real-order code and its switches are gone.
import { DurableObject } from "cloudflare:workers";
import example from "../config.example.json";
import { buildConfig } from "../src/config.mjs";
import { managedSocketCF } from "../src/ws-cf.mjs";
import { cfSigner, cfPlatform, cfLogger, cfNotifier } from "../src/platform-cf.mjs";
import { createBot } from "../src/app.mjs";

const PAGES = "https://btc.landomando-2020.workers.dev";
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export class KalshiBot extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.platform = cfPlatform(ctx, env);
    this.logger = cfLogger(ctx, env);
    this.bot = null; this.starting = null; this.startedAt = 0; this.lastError = null;
  }
  async ensureStarted() {
    if (this.bot) return;
    if (!this.starting) this.starting = (async () => {
      const env = this.env;
      // Cloudflare only gets a few feeds by default: each outbound socket is a connection (6 at a time per invocation)
      // and CPU is metered. Coinbase + Bitstamp + Gemini (+ OKX perp for the lead signal) = 3-exchange BRTI approximation. Kraken is unreachable from Cloudflare (HTTP 526/400) and Crypto.com is left off to stay at 5 sockets (Kalshi + 4), so REST calls are never starved by the 6-connection limit.
      const user = { mode: "paper", notify: !!env.NTFY_TOPIC,
        feeds: { coinbase: true, kraken: false, bitstamp: true, gemini: true, cryptocom: false, okxPerp: true } };
      const cfg = buildConfig(example, user, (m) => this.logger.write("events", { event: "CONFIG_WARNING", msg: m }));
      const signer = await cfSigner(env);
      const bot = createBot({ cfg, platform: this.platform, signer, socket: managedSocketCF, logger: this.logger, notifier: cfNotifier(env, cfg) });
      await bot.start({ log: (m) => this.logger.write("events", { event: "START", msg: m }) });
      this.bot = bot; this.startedAt = Date.now();
    })().catch((e) => { this.lastError = e.message; this.logger.write("events", { event: "START_FAILED", error: e.message }); }).finally(() => { this.starting = null; });
    await this.starting;
  }
  async fetch(req) {
    const u = new URL(req.url);
    await this.ensureStarted();
    if (u.pathname === "/wake") { this.logger.prune(); await this.logger.flush(); return json({ ok: !!this.bot, startedAt: this.startedAt, error: this.lastError }); }
    if (!this.bot) return json({ error: "not started", detail: this.lastError }, 503);
    if (u.pathname === "/api/state") return json(this.bot.getState());
    if (u.pathname === "/api/stop" && req.method === "POST") { this.platform.setStop(true); return json({ ok: true }); }
    if (u.pathname === "/api/resume" && req.method === "POST") { this.platform.setStop(false); return json({ ok: true }); }
    if (u.pathname === "/api/kalshi") return this.kalshiStream();
    if (u.pathname === "/api/ticks") { const from = Number(u.searchParams.get("from")) || Date.now() - 3600000; return new Response(this.logger.read("ticks", from, from + 4 * 3600000), { headers: { "Content-Type": "application/x-ndjson" } }); } // the recorded seconds, 4 hours at a time (?from=milliseconds)
    return json({ error: "not found" }, 404);
  }
  // Kalshi's live price, pushed to the owner's pages the moment it changes (server-sent events). The key stays here; prices only.
  kalshiStream() {
    const W = this.bot.watchers; if (W.size >= 12) return json({ error: "too many viewers" }, 503); const enc = new TextEncoder(); let send, beat, end;
    const done = () => { W.delete(send); clearInterval(beat); clearTimeout(end); };
    const body = new ReadableStream({ start: (c) => { const put = (s) => { try { c.enqueue(enc.encode(s)); } catch { done(); } }; send = (q, ev) => put(`${ev ? `event: ${ev}\n` : ""}data: ${q}\n\n`); W.add(send); put("retry: 1000\n\n"); const q = this.bot.quote(); if (q) send(q); const i = this.bot.brti(); if (i) send(i, "brti");
      beat = setInterval(() => { const x = this.bot.quote(); put(x ? `event: same\ndata: ${x}\n\n` : "event: miss\ndata: 1\n\n"); }, 1000); end = setTimeout(() => { done(); try { c.close(); } catch {} }, 10 * 60000); }, cancel: done });
    return new Response(body, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform" } });
  }
}

const botStub = (env) => env.BOT.get(env.BOT.idFromName("main"), { locationHint: "enam" }); // Kalshi's API is in the eastern US

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname.startsWith("/api/")) {
      // the dashboard is read-only for anyone with the link; the buttons that change things need the token
      if (req.method !== "GET") {
        const tok = req.headers.get("Authorization")?.replace(/^Bearer /, "") || u.searchParams.get("token");
        if (!env.DASHBOARD_TOKEN || tok !== env.DASHBOARD_TOKEN) return json({ error: "token required" }, 401);
      }
      const r = await botStub(env).fetch(req), from = req.headers.get("Origin"); if (from !== PAGES) return r; // the owner's own site may read the score and the live price
      const h = new Headers(r.headers); h.set("Access-Control-Allow-Origin", PAGES); h.set("Vary", "Origin"); return new Response(r.body, { status: r.status, headers: h });
    }
    return env.ASSETS.fetch(req); // public/index.html
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(botStub(env).fetch("https://bot/wake")); },
};
