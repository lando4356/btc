// Kalshi relay, page side (TAKEOFF + TAKEOFF 3D). Fills TAKEOFF's own K (YES / NO bid + ask) the moment a change arrives; TAKEOFF's 2-second
// check stays as the backup and takes over by itself when the relay goes quiet. First choice: the v48 bot on Cloudflare (it has the login, so it gets
// every change and passes the price on). If it is down: the free once-a-second relay (worker/kalshi-live.js).
const KL = { at: 0, ticker: "", mode: "", es: null, ws: null, n: 0, err: "", tries: 0, next: 0, v48: "https://kalshi-bot-v48.landomando-2020.workers.dev/api/kalshi", bot: null, botAt: 0, botNext: 0,
  on() { try { return localStorage.getItem("kalshi-push") === "1"; } catch (e) { return false; } },
  live() { return MKT === "kalshi" && !document.hidden && K.ticker && K.strike > 0 && K.start === roundOf(now()); },
  fresh() { return KL.live() && KL.ticker === K.ticker && Date.now() - KL.at < 3000; }, // while true, TAKEOFF skips its own check
  take(q, mode) { if (KL.ticker !== K.ticker) return; Object.assign(K, q, { at: Date.now() }); S.feeds.k = KL.at = Date.now(); KL.mode = mode; KL.n++; },
  same(mode) { if (KL.ticker === K.ticker && KL.mode === mode) K.at = S.feeds.k = KL.at = Date.now(); },
  drop(what) { const c = KL[what]; KL[what] = null; if (c) { c.onclose = c.onerror = null; try { c.close(); } catch (e) {} } },
  free() { const t = K.ticker, es = (KL.es = new EventSource("/kalshi/live?ticker=" + encodeURIComponent(t))); es.t = t; es.onmessage = (e) => { if (es === KL.es && !KL.pushing() && !KL.botLive()) KL.take(JSON.parse(e.data), "free"); }; es.addEventListener("same", () => { if (es === KL.es) KL.same("free"); }); },
  // the v48 bot's stream: not tied to one round, it names the round in every message
  fromBot() {
    const b = (KL.bot = new EventSource(KL.v48)), got = (e, same) => { if (b !== KL.bot) return; let q; try { q = JSON.parse(e.data); } catch (x) { return; } if (!q || !q.t || q.t !== K.ticker) return; KL.botAt = Date.now(); if (KL.pushing()) return; const { t, ...p } = q; if (same && KL.mode === "bot" && KL.at) KL.same("bot"); else KL.take(p, "bot"); };
    b.onmessage = (e) => got(e, false); b.addEventListener("same", (e) => got(e, true)); b.onerror = () => { if (b === KL.bot && b.readyState === 2) { KL.drop("bot"); KL.botNext = Date.now() + 15000; } };
  },
  botLive() { return Date.now() - KL.botAt < 3000; },
  pushing() { return KL.ws && KL.ws.readyState === 1 && KL.ws.got && Date.now() - KL.ws.got < 8000; },
  // the key object saved by /nova on this phone: it can sign, it can't be read out
  key() { return new Promise((res) => { try { const r = indexedDB.open("nova-bet", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onerror = () => res(null); r.onsuccess = () => { try { const q = r.result.transaction("kv").objectStore("kv").get("key"); q.onsuccess = () => { r.result.close(); res(q.result || null); }; q.onerror = () => res(null); } catch (e) { res(null); } }; } catch (e) { res(null); } }); },
  async push() {
    const k = await KL.key(); if (!k || !k.key || !k.keyId) { KL.err = "nokey"; return; }
    const ts = String(Date.now()), m = new TextEncoder().encode(ts + "GET/trade-api/ws/v2"), s = await crypto.subtle.sign(k.alg === "ed" ? { name: "Ed25519" } : { name: "RSA-PSS", saltLength: 32 }, k.key, m), sig = btoa(String.fromCharCode(...new Uint8Array(s)));
    KL.drop("ws"); const t = K.ticker, w = (KL.ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/kalshi/ws?${new URLSearchParams({ key: k.keyId, ts, sig })}`)); w.t = t; let id = 1;
    w.onopen = () => w.send(JSON.stringify({ id: id++, cmd: "subscribe", params: { channels: ["ticker"], market_tickers: [t] } }));
    w.onmessage = (e) => { let d; try { d = JSON.parse(e.data); } catch (x) { return; } if (d.type === "error") { KL.err = "refused"; return; } const q = d.msg; if (d.type !== "ticker" || !q || q.market_ticker !== K.ticker) return; const v = (x) => (x == null || x === "" || !isFinite(+x) ? null : +x), yb = v(q.yes_bid_dollars), ya = v(q.yes_ask_dollars), f = (x) => (x == null ? null : Math.round((1 - x) * 1e4) / 1e4); if (yb == null && ya == null) return; w.got = Date.now(); KL.err = ""; KL.tries = 0; KL.take({ yb: yb > 0 ? yb : null, ya: ya > 0 && ya < 1 ? ya : null, nb: ya > 0 && ya < 1 ? f(ya) : null, na: yb > 0 ? f(yb) : null }, "push"); };
    w.onclose = () => { if (KL.ws === w) { KL.ws = null; if (!w.got) KL.err = "refused"; KL.next = Date.now() + Math.min(60000, 2000 * 2 ** KL.tries++); } };
  },
  tick() {
    if (!KL.live()) { if (document.hidden || MKT !== "kalshi") { KL.drop("es"); KL.drop("ws"); KL.drop("bot"); } return; }
    if (KL.ticker !== K.ticker) { KL.ticker = K.ticker; KL.at = 0; KL.drop("es"); KL.drop("ws"); KL.next = 0; } // a new round
    if (KL.on() && !KL.ws && Date.now() >= KL.next) { KL.next = Date.now() + 5000; KL.push().catch(() => { KL.err = "refused"; }); }
    if (!KL.on()) KL.drop("ws");
    if (!KL.bot && Date.now() >= KL.botNext) { KL.fromBot(); KL.botWait = Date.now(); }
    if (KL.pushing() || KL.botLive()) KL.drop("es"); else if (!KL.es && Date.now() - (KL.botWait || 0) > 1500) KL.free();
  },
};
setInterval(KL.tick, 250); document.addEventListener("visibilitychange", KL.tick);
