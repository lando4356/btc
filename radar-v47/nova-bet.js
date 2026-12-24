// NOVA bet panel: Buy Up / Buy Down / Sell on Kalshi's current BTC 15-minute round, from the owner's phone.
// The Kalshi private key is imported once into this browser as a non-extractable key and kept in this phone's IndexedDB.
// It is never sent anywhere: each request is signed here (timestamp + method + path, RSA-PSS SHA-256 or Ed25519, as Kalshi
// requires) and the site (/nova/kalshi) only passes the signed request on, because Kalshi refuses calls made straight
// from a web page. Every order asks for a confirm first and is immediate-or-cancel: it fills now at the limit or better,
// or not at all. Used by /nova and /takeoff.
(() => {
  const $b = (id) => document.getElementById(id);
  // On /nova the round comes from nova-app.js (`market`, N()). Another page (TAKEOFF) hands it over in window.betHost.
  const mk = () => (window.betHost ? window.betHost.market : market), nowS = () => (window.betHost ? Date.now() / 1000 : N());
  const BASE = "/trade-api/v2";
  const SLIP = 0.01; // how much worse than the shown price an order may fill
  const enc = new TextEncoder();
  let K = null, cash = null, breakdown = null, pos = null, busy = false, lastPos = 0, lastBal = 0;

  // ---- this phone's key store (IndexedDB holds the CryptoKey object itself; it can't be read back out) ----
  const db = () => new Promise((res, rej) => { const r = indexedDB.open("nova-bet", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const idb = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const tx = d.transaction("kv", mode), st = tx.objectStore("kv"), r = fn(st); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); }); };
  const loadKey = () => idb("readonly", (s) => s.get("key"));
  const saveKey = (v) => idb("readwrite", (s) => s.put(v, "key"));
  const dropKey = () => idb("readwrite", (s) => s.delete("key"));

  // ---- key import: Kalshi's RSA keys are PKCS#1 ("BEGIN RSA PRIVATE KEY"); WebCrypto wants PKCS#8, so wrap it ----
  const derLen = (n) => { if (n < 128) return [n]; const b = []; while (n > 0) { b.unshift(n & 255); n >>= 8; } return [0x80 | b.length, ...b]; };
  const tlv = (tag, bytes) => { const l = derLen(bytes.length), out = new Uint8Array(1 + l.length + bytes.length); out[0] = tag; out.set(l, 1); out.set(bytes, 1 + l.length); return out; };
  const cat = (...a) => { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
  const RSA_ALG = new Uint8Array([0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00]);
  const pkcs1to8 = (der) => tlv(0x30, cat(new Uint8Array([0x02, 0x01, 0x00]), RSA_ALG, tlv(0x04, der)));
  async function importPem(pem) {
    const m = String(pem).match(/-----BEGIN ([A-Z ]+)-----([\s\S]*?)-----END \1-----/);
    if (!m) throw Error("That doesn't look like a private key file (no BEGIN … PRIVATE KEY line).");
    const der = Uint8Array.from(atob(m[2].replace(/[^A-Za-z0-9+/=]/g, "")), (c) => c.charCodeAt(0));
    if (m[1] === "RSA PRIVATE KEY") return { alg: "rsa", key: await crypto.subtle.importKey("pkcs8", pkcs1to8(der), { name: "RSA-PSS", hash: "SHA-256" }, false, ["sign"]) };
    if (m[1] !== "PRIVATE KEY") throw Error("Unsupported key type: " + m[1]);
    try { return { alg: "rsa", key: await crypto.subtle.importKey("pkcs8", der, { name: "RSA-PSS", hash: "SHA-256" }, false, ["sign"]) }; }
    catch { return { alg: "ed", key: await crypto.subtle.importKey("pkcs8", der, { name: "Ed25519" }, false, ["sign"]) }; }
  }
  const b64 = (buf) => { let s = ""; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s); };
  async function signed(k, method, path) {
    const ts = String(Date.now()), msg = enc.encode(ts + method + path.split("?")[0]);
    const sig = k.alg === "ed" ? await crypto.subtle.sign({ name: "Ed25519" }, k.key, msg) : await crypto.subtle.sign({ name: "RSA-PSS", saltLength: 32 }, k.key, msg);
    return { key: k.keyId, ts, sig: b64(sig) };
  }
  async function kreq(method, path, body, k = K, extra = {}) {
    const r = await fetch("/nova/kalshi", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ method, path: BASE + path, body, ...(await signed(k, method, BASE + path)), ...extra }) });
    let j = null; try { j = await r.json(); } catch {}
    const st = j && j.status, d = (j && j.data) || {};
    if (!j || st >= 300) throw Error((d.error && (d.error.message || d.error.code)) || d.message || d.raw || "Kalshi answered " + (st || r.status));
    return d;
  }

  // ---- account ----
  const cents = (x) => "$" + Number(x).toFixed(2);
  async function refreshBalance() {
    const b = await kreq("GET", "/portfolio/balance");
    cash = b.balance != null ? Number(b.balance) / 100 : Number(b.balance_dollars);
    breakdown = Array.isArray(b.balance_breakdown) ? Object.fromEntries(b.balance_breakdown.map((x) => [Number(x.exchange_index) || 0, Number(x.balance)])) : null;
    lastBal = Date.now(); show();
  }
  async function refreshPos() {
    if (!mk().ticker) { pos = null; show(); return; }
    const t = mk().ticker, j = await kreq("GET", `/portfolio/positions?ticker=${encodeURIComponent(t)}&count_filter=position`);
    const p = (j.market_positions || []).find((x) => x.ticker === t), n = p ? Number(p.position_fp ?? p.position) : 0;
    pos = { ticker: t, n, cost: p ? Number(p.market_exposure_dollars ?? (p.market_exposure || 0) / 100) : 0 };
    lastPos = Date.now(); show();
  }
  function show() {
    $b("betCash").textContent = cash == null ? "—" : cents(cash);
    if (!pos || pos.ticker !== mk().ticker || !pos.n) $b("betPos").textContent = "none this round";
    else $b("betPos").textContent = `${Math.abs(pos.n)} ${pos.n > 0 ? "UP" : "DOWN"} · cost ${cents(pos.cost)}`;
    const up = mk().odds && mk().odds.up, dn = mk().odds && mk().odds.down;
    $b("betUp").textContent = up && up.ask ? `BUY UP ${Math.round(up.ask * 100)}¢` : "BUY UP";
    $b("betDown").textContent = dn && dn.ask ? `BUY DOWN ${Math.round(dn.ask * 100)}¢` : "BUY DOWN";
    $b("betSell").disabled = !(pos && pos.ticker === mk().ticker && pos.n);
  }
  const say = (t, color = "") => { const m = $b("betMsg"); m.textContent = t; m.style.color = color; };
  const qty = () => Math.max(1, Math.min(2000, Math.floor(Number($b("betQty").value) || 0)));
  const fee = (n, p) => Math.ceil(0.07 * n * p * (1 - p) * 100 - 1e-9) / 100; // Kalshi taker fee, rounded up to the cent
  const r2 = (x) => Math.round(x * 100) / 100;
  const uuid = () => crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
  const left = () => { const s = Math.max(0, Math.floor((mk().end || 0) - nowS())); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  async function freshMarket() { // the newest Kalshi price before asking to confirm
    try { const m = await (await fetch("/nova/api/market", { cache: "no-store" })).json(); if (m && m.ticker === mk().ticker && m.odds) { mk().odds = Object.fromEntries(Object.entries(m.odds).map(([k, q]) => [k, { ...q, at: q.at / 1000 }])); if (m.exchangeIndex != null) mk().exchangeIndex = m.exchangeIndex; } } catch {}
  }
  function confirmSheet(title, lines, okText, okClass) {
    return new Promise((res) => {
      const w = document.createElement("div"); w.className = "confirm";
      w.innerHTML = `<div><h3></h3>${lines.map(() => "<p></p>").join("")}<div class="bet" style="border:0;padding:0;background:none"><div class="brow"><button class="big ${okClass}" data-ok>${okText}</button></div><div class="brow"><button class="big bsell" data-no>Cancel</button></div></div></div>`;
      w.querySelector("h3").textContent = title; w.querySelectorAll("p").forEach((p, i) => (p.textContent = lines[i]));
      const done = (v) => { w.remove(); res(v); };
      w.querySelector("[data-ok]").onclick = () => done(true); w.querySelector("[data-no]").onclick = () => done(false); w.onclick = (e) => { if (e.target === w) done(false); };
      document.body.appendChild(w);
    });
  }
  async function moveCashTo(shard, need) { // Kalshi keeps cash per exchange section; buys draw only from the market's own
    if (shard == null || !breakdown) return 0;
    const have = breakdown[shard] || 0; if (have >= need) return 0;
    let moved = 0;
    for (const [idx, dollars] of Object.entries(breakdown)) {
      const from = Number(idx), c = Math.floor(dollars * 100); if (from === shard || c < 1) continue;
      await kreq("POST", "/portfolio/intra_exchange_instance_transfer", { source: "event_contract", destination: "event_contract", amount: c * 100, source_exchange_shard: from, destination_exchange_shard: shard, client_transfer_id: uuid() });
      moved += c / 100;
    }
    if (moved) { await new Promise((r) => setTimeout(r, 1500)); await refreshBalance().catch(() => {}); }
    return moved;
  }
  const fills = (o, ourSideIsYes) => {
    const n = Math.round(Number(o.fill_count ?? o.fill_count_fp ?? 0)), avgYes = o.average_fill_price != null ? Number(o.average_fill_price) : null;
    const avg = avgYes == null ? null : ourSideIsYes ? avgYes : 1 - avgYes, f = o.average_fee_paid != null ? Number(o.average_fee_paid) * n : null;
    return { n, avg, f };
  };

  async function buy(dir) {
    if (busy) return; busy = true;
    try {
      if (!mk().ticker || !(mk().end > nowS())) { say("No Kalshi round open right now.", "#f87171"); return; }
      await freshMarket();
      const q = mk().odds && mk().odds[dir], n = qty();
      if (!q || !q.ask) { say(`No ${dir.toUpperCase()} price to buy at right now.`, "#f87171"); return; }
      const limit = Math.min(0.99, r2(q.ask + SLIP)), most = n * limit, f = fee(n, limit);
      if (cash == null) await refreshBalance().catch(() => {});
      const shard = mk().exchangeIndex, need = most + f, onShard = breakdown && shard != null ? breakdown[shard] || 0 : cash;
      const move = breakdown && shard != null && onShard < need && cash >= need ? r2(cash - onShard) : 0;
      const lines = [`${n} contracts at ${Math.round(q.ask * 100)}¢, or up to ${Math.round(limit * 100)}¢ if the price just moved. If it moved more, nothing is bought.`,
        `Most it can cost: ${cents(most)} + about ${cents(f)} fee. Pays $${n.toFixed(2)} if BTC finishes ${dir === "up" ? "at or above" : "below"} the price to beat.`,
        `Round ends in ${left()}. Cash: ${cash == null ? "—" : cents(cash)}.`];
      if (move) lines.push(`First moves ${cents(move)} of your Kalshi cash to the section this market trades in (same account, free).`);
      if (cash != null && cash < need) lines.push("Your cash looks too low for this; Kalshi may refuse it.");
      if (!(await confirmSheet(`Buy ${n} ${dir.toUpperCase()}?`, lines, `Confirm: buy ${dir.toUpperCase()}`, dir === "up" ? "bup" : "bdn"))) { say("Cancelled. Nothing bought."); return; }
      say("Sending…");
      if (move) await moveCashTo(shard, need);
      const body = { ticker: mk().ticker, client_order_id: uuid(), side: dir === "up" ? "bid" : "ask", count: String(n), price: (dir === "up" ? limit : r2(1 - limit)).toFixed(2), time_in_force: "immediate_or_cancel", self_trade_prevention_type: "taker_at_cross" };
      const o = await kreq("POST", "/portfolio/events/orders", body), x = fills(o.order || o, dir === "up");
      if (x.n > 0) say(`Bought ${x.n} ${dir.toUpperCase()} at ${x.avg != null ? Math.round(x.avg * 100) + "¢" : "?"}${x.f != null ? ` (fee ${cents(x.f)})` : ""}${x.n < n ? `. The other ${n - x.n} didn't fill.` : "."}`, "#4ade80");
      else say(`Nothing bought: no one was selling ${dir.toUpperCase()} at ${Math.round(limit * 100)}¢ or less anymore.`, "#fbbf24");
    } catch (e) { say("Not placed: " + e.message, "#f87171"); }
    finally { busy = false; refreshPos().catch(() => {}); refreshBalance().catch(() => {}); }
  }

  async function sell() {
    if (busy) return; busy = true;
    try {
      await refreshPos(); await freshMarket();
      if (!pos || !pos.n || pos.ticker !== mk().ticker) { say("You have nothing in this round to sell.", "#fbbf24"); return; }
      const yes = pos.n > 0, n = Math.floor(Math.abs(pos.n)), q = mk().odds && mk().odds[yes ? "up" : "down"];
      if (!q || !q.bid) { say(`No one is buying ${yes ? "UP" : "DOWN"} right now.`, "#f87171"); return; }
      const floor = Math.max(0.01, r2(q.bid - SLIP)), f = fee(n, q.bid);
      const lines = [`${n} ${yes ? "UP" : "DOWN"} at ${Math.round(q.bid * 100)}¢, or down to ${Math.round(floor * 100)}¢ if the price just moved. Lower than that, nothing is sold.`,
        `You get about ${cents(n * q.bid)} minus about ${cents(f)} fee (you paid ${cents(pos.cost)}).`, `Round ends in ${left()}.`];
      if (!(await confirmSheet(`Sell ${n} ${yes ? "UP" : "DOWN"}?`, lines, "Confirm: sell", "bsell"))) { say("Cancelled. Nothing sold."); return; }
      say("Sending…");
      const body = { ticker: mk().ticker, client_order_id: uuid(), side: yes ? "ask" : "bid", count: String(n), price: (yes ? floor : r2(1 - floor)).toFixed(2), time_in_force: "immediate_or_cancel", self_trade_prevention_type: "taker_at_cross", reduce_only: true };
      const o = await kreq("POST", "/portfolio/events/orders", body), x = fills(o.order || o, yes);
      if (x.n > 0) say(`Sold ${x.n} ${yes ? "UP" : "DOWN"} at ${x.avg != null ? Math.round(x.avg * 100) + "¢" : "?"}${x.f != null ? ` (fee ${cents(x.f)})` : ""}${x.n < n ? `. ${n - x.n} still held.` : "."}`, "#4ade80");
      else say(`Nothing sold: no one was buying at ${Math.round(floor * 100)}¢ or more anymore.`, "#fbbf24");
    } catch (e) { say("Not placed: " + e.message, "#f87171"); }
    finally { busy = false; refreshPos().catch(() => {}); refreshBalance().catch(() => {}); }
  }

  // ---- setup / remove ----
  async function setup() {
    const keyId = $b("betKeyId").value.trim(), file = $b("betKeyFile").files[0];
    const pem = file ? await file.text() : $b("betKeyText").value;
    const st = $b("betSetupMsg");
    if (!keyId) { st.textContent = "Type the Key ID first."; return; }
    try {
      st.textContent = "Checking with Kalshi…";
      const k = { keyId, ...(await importPem(pem)) };
      await kreq("GET", "/portfolio/balance", null, k);
      await saveKey(k); K = k;
      $b("betKeyText").value = ""; $b("betKeyFile").value = ""; st.textContent = "";
      mode(); refreshBalance().catch(() => {}); refreshPos().catch(() => {});
      say("Key saved on this phone. Ready.", "#4ade80");
    } catch (e) { st.textContent = "Didn't work: " + e.message; }
  }
  async function forget() {
    if (!(await confirmSheet("Remove your Kalshi key from this phone?", ["You'll need the key file again to bet from here.", "It also lets a new key take over this page."], "Remove key", "bdn"))) return;
    try { if (K) await kreq("GET", "/portfolio/balance", null, K, { unpin: true }); } catch {}
    await dropKey(); K = null; cash = pos = breakdown = null; mode();
  }
  function mode() { $b("betSetup").hidden = !!K; $b("betMain").hidden = !K; }

  async function tick() {
    if (K && !document.hidden && !busy) {
      if (Date.now() - lastPos > 10000 || (pos && pos.ticker !== mk().ticker)) refreshPos().catch((e) => say(e.message, "#f87171"));
      if (Date.now() - lastBal > 30000) refreshBalance().catch(() => {});
    }
    if (K) show();
  }

  async function init() {
    if (!$b("betBox")) return;
    const st = document.createElement("div"); st.id = "betSetupMsg"; st.className = "msg"; $b("betSetup").appendChild(st);
    $b("betSave").onclick = setup; $b("betUp").onclick = () => buy("up"); $b("betDown").onclick = () => buy("down"); $b("betSell").onclick = sell;
    $b("betForget").onclick = (e) => { e.preventDefault(); forget(); };
    document.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => { $b("betQty").value = b.dataset.q; document.querySelectorAll("[data-q]").forEach((x) => x.classList.toggle("active", x === b)); }));
    $b("betQty").oninput = () => document.querySelectorAll("[data-q]").forEach((x) => x.classList.toggle("active", x.dataset.q === $b("betQty").value));
    try { K = (await loadKey()) || null; } catch { K = null; }
    mode(); setInterval(tick, 1000); tick();
  }
  window.__novaBet = { importPem, signed, pkcs1to8, checkFee: fee };
  init();
})();
