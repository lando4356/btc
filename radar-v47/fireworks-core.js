// FIREWORKS, the bets (owner, Dec 23 2026: "attache yes and no buys to the head of the line on the chart it constantly buys and sales the whole time", "still keeps buying updated downs
// waiting for the profit sign to change", "attach it to twap line", "it would need to buy at new percents to actually work", "It needs to know profit from that actually spot").
// One YES and one NO ride the tip of the line, 2,000 contracts each, on paper. The one that is losing is bought again every time it gets cheaper, so its profit always counts from the
// newest high or low. The moment the line comes back far enough to pay both fees, that one turns green, and the other is bought again right there: only one can be green at a time.
// Stays green `wait` seconds ("wait to see if it really starts turning") with volume behind it (owner: "You have to back that side with volume") = the call. Fake money follows the calls: buys the called side at `max` cents or less, sells once it is
// green and volume turns against it ("top"), when the other side is called ("turn"), or never ("hold": Kalshi's result), then takes the next turn. No drawing, no network, and nothing in here can place an order.
(function (root) {
  "use strict";
  const CONTRACTS = 2000, SPAN = 900, STEP = 25, TAP = 0.9, LAST = 20, AGAINST = 70, JUMP = 15, FAST = 10, HEAVY = 250000; // contracts a bet; seconds in a window; dollars between fireworks; a tap lands on the next look, a second later; no new fake buys in the last 20 s
  const fee = (c) => 7 * (c / 100) * (1 - c / 100), net = (paid, now) => now - fee(now) - paid - fee(paid), usd = (c) => (c * CONTRACTS) / 100; // cents a contract after both fees; dollars a bet
  const ask = (q, s) => (s === "YES" ? q.ya : q.na), bid = (q, s) => (s === "YES" ? q.yb : q.nb), other = (s) => (s === "YES" ? "NO" : "YES"), SIDES = ["YES", "NO"];

  class Avg { // the TWAP: one price a second, the last 60 seconds. Kalshi pays on this average at the bell
    constructor() { this.at = 0; this.v = []; }
    add(sec, px) { if (!this.v.length || sec - this.at > 90) this.v = [px]; else { for (let i = this.at; i < sec; i++) this.v.push(this.v[this.v.length - 1]); if (sec >= this.at) this.v[this.v.length - 1] = px; } this.at = Math.max(this.at, sec); if (this.v.length > 60) this.v = this.v.slice(-60); }
    get twap() { return this.v.reduce((a, b) => a + b, 0) / this.v.length; }
  }
  // the minutes before the page was opened, from Coinbase's one-minute candles [time, low, high, open, close]: a straight line inside each minute
  const past = (candles, from, now) => { const avg = new Avg(), out = []; for (const [t, , , o, c] of [...candles].sort((x, y) => x[0] - y[0])) { if (t < from - 120 || t >= now) continue; const n = Math.min(60, now - t); for (let i = 0; i < n; i++) { const px = o + ((c - o) * i) / Math.max(1, n - 1); avg.add(t + i, px); if (t + i >= from && i % 2 === 0) out.push([t + i, avg.twap, px]); } } return { avg, out }; };

  // is real money behind the side? Coinbase takers: `vol` % of the coins traded over BOTH the last 5 and the last 60 seconds went its way (buys for YES, sells for NO)
  class Tape {
    constructor() { this.v = []; this.from = this.id = null; }
    seed(old) { const v = old.filter(([t, , , id]) => this.id == null || id < this.id).sort((a, b) => a[0] - b[0]).map((x) => x.slice(0, 3)); if (!v.length) return; this.v = [...v, ...this.v]; this.from = Math.min(v[0][0], this.from ?? Infinity); } // Coinbase's last trades [t, size, buy, id]: the minute before the page opened
    add(t, size, buy, id) { if (this.id == null && id) this.id = id; if (this.from == null) this.from = t; this.v.push([t, size, buy]); while (this.v[0][0] <= t - 60) this.v.shift(); }
    read(t) { if (this.from == null || t - this.from < 60) return null; const share = (sec) => { let b = 0, n = 0; for (const [at, size, buy] of this.v) if (at > t - sec) { n += size; if (buy) b += size; } return n ? b / n : 0.5; }; return { s5: share(5), s60: share(60) }; } // the buys' share, 0 to 1
  }
  const backed = (v, side, need) => !need || (!!v && [v.s5, v.s60].every((s) => (side === "YES" ? s : 1 - s) * 100 >= need - 1e-9));

  // no live call? say which way it is heading: volume and Bitcoin's last 30 s must agree. Words only, nothing is bought on it
  const lean = (v, move, need) => (move > 0 && backed(v, "YES", need) ? "YES" : move < 0 && backed(v, "NO", need) ? "NO" : null);

  const fought = (v, side) => !!v && (v.liq || 0) * (side === "YES" ? 1 : -1) <= -HEAVY; // heavy forced selling against a YES, forced buying against a NO

  class Ride {
    constructor(kept = {}) { this.set = { wait: 0, max: 98, exit: kept.set?.hold ? "hold" : "top", vol: 60, ...kept.set }; delete this.set.hold; this.scores = kept.scores || {}; this.due = kept.due || []; this.round = kept.round || null; this.fresh(); Object.assign(this, kept.now); }
    fresh() { Object.assign(this, { pair: null, lead: null, green: false, since: 0, call: null, called: 0, own: null, done: false, out: null, sat: null, hot: null, tips: 0, tap: null }); }
    keep() { const { pair, lead, green, since, call, called, own, done, tips, sat, hot } = this; return { set: this.set, scores: this.scores, due: this.due, round: this.round, now: { pair, lead, green, since, call, called, own, done, tips, sat, hot } }; }
    get key() { const { wait, max, exit, vol } = this.set; return [wait, max, { top: "t", turn: "s", hold: "h" }[exit], ...(vol ? ["v" + vol] : [])].join("|"); } // every setting keeps its own score
    get score() { return this.scores[this.key] || { n: 0, won: 0, made: 0 }; }
    zero() { delete this.scores[this.key]; this.due = this.due.filter((d) => d.key !== this.key); if (this.own && this.own.key === this.key) { this.own = null; this.done = true; } }
    book(key, cents) { const s = (this.scores[key] ||= { n: 0, won: 0, made: 0 }); s.n++; if (cents > 0) s.won++; s.made += usd(cents); }

    start(name) { if (name === this.round) return; if (this.own) this.due.push({ round: this.round, key: this.own.key, side: this.own.side, paid: this.own.paid }); this.round = name; this.fresh(); }
    settle(name, result) { for (const d of this.due.filter((x) => x.round === name)) this.book(d.key, (d.side.toLowerCase() === result ? 100 : 0) - d.paid - fee(d.paid)); this.due = this.due.filter((x) => x.round !== name); } // "yes" | "no"

    bet(side, q, t) { this.tips++; const paid = ask(q, side), n = net(paid, bid(q, side)); return { side, paid, t, low: Math.min(n, -0.5), net: n, up: 0, top: 0 }; }
    look(q) { if (this.pair && this.pair.YES) for (const s of SIDES) { const b = this.pair[s]; b.net = net(b.paid, bid(q, s)); b.up = 1 - b.net / b.low; } if (this.own) this.own.net = net(this.own.paid, bid(q, this.own.side)); } // the money between looks: decides nothing
    // one look at the market, once a second like the recorded windows it was tested on (every flicker in between would look like a turn). t = seconds, q = {yb, ya, nb, na} in cents, left = seconds left. Returns what just happened.
    step(t, q, left, vol) {
      const ev = [], p = this.pair || (this.pair = {}), real = (s) => ask(q, s) >= 1 && ask(q, s) <= 99;
      if (!p.YES) { if (!real("YES") || !real("NO")) return ev; for (const s of SIDES) { p[s] = this.bet(s, q, t); ev.push({ k: "buy", side: s }); } }
      for (const s of SIDES) {
        if (s !== this.lead && real(s) && ask(q, s) < p[s].paid) { p[s] = this.bet(s, q, t); ev.push({ k: "buy", side: s }); }
        const b = p[s]; b.net = net(b.paid, bid(q, s)); b.up = 1 - b.net / b.low; // 0 = as bought, 1 = green after fees, under 0 = worse than that
      }
      const turned = SIDES.find((s) => s !== this.lead && p[s].net >= 0), o = turned && other(turned);
      if (turned) { this.lead = turned; this.green = true; this.since = t; p[turned].top = Math.floor(usd(p[turned].net) / STEP); if (real(o)) p[o] = this.bet(o, q, t); ev.push({ k: "turn", side: turned }, { k: "buy", side: o }); }
      const L = this.lead; if (!L) return ev; const b = p[L], g = b.net >= 0; if (g && !this.green) { this.since = t; b.top = 0; } this.green = g;
      const n = Math.floor(usd(b.net) / STEP); if (g && n > b.top) { b.top = n; ev.push({ k: "gain", side: L, usd: n * STEP }); }
      if (g && b.net >= JUMP && t - this.since <= FAST) this.hot = this.since; // wait 0 = "Jump": only a turn that shoots up counts, a weak one is left alone
      const ok = g && (this.set.wait ? t - this.since >= this.set.wait : this.hot === this.since) && backed(vol, L, this.set.vol) && !fought(vol, L); if (ok && this.call !== L) { this.call = L; this.called = t; ev.push({ k: "call", side: L }); }
      // the fake money, one tap late. "top": a green trade is also sold the moment the last 5 seconds of volume turn 70% against it, and that turn is not bought again
      const hold = this.set.exit === "hold", me = this.own, a = ask(q, L);
      if (me && this.set.exit === "top" && this.out == null && vol && net(me.paid, bid(q, me.side)) > 0 && backed({ s5: vol.s5, s60: vol.s5 }, other(me.side), AGAINST)) this.out = t + TAP;
      const sold = () => { const now = bid(q, me.side), c = net(me.paid, now); this.book(me.key, c); this.own = null; this.out = null; ev.push({ k: "sold", side: me.side, now, usd: usd(c) }); };
      if (me && this.out != null && t >= this.out) { sold(); if (me.side === L) this.sat = this.since; this.tap = null; return ev; }
      const sell = !!me && !hold && ok && me.side !== L, buy = ok && (!me || sell) && left > LAST && !(hold && this.done) && this.since !== this.sat && a >= 2 && a <= this.set.max;
      if (!sell && !buy) this.tap = null; else if (this.tap == null) this.tap = t + TAP;
      else if (t >= this.tap) { this.tap = null; if (sell) sold(); if (buy) { this.own = { side: L, paid: a, t, key: this.key }; this.done = true; ev.push({ k: "own", side: L, paid: a }); } }
      if (this.own) this.own.net = net(this.own.paid, bid(q, this.own.side)); return ev;
    }
    total() { return this.score.made + (this.own && this.own.key === this.key ? usd(this.own.net ?? 0) : 0); }
  }

  // Kalshi names a round by its closing time in New York: KXBTC15M-26DEC230930-30
  const nameOf = (close) => { const p = {}; for (const x of new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "2-digit", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(close))) p[x.type] = x.value; return `KXBTC15M-${p.year}${p.month.toUpperCase()}${p.day}${p.hour}${p.minute}-${p.minute}`; };
  const FW = { JUMP, FAST, HEAVY, fought, Ride, Avg, Tape, backed, lean, past, nameOf, fee, net, usd, other, CONTRACTS, SPAN, STEP, TAP, LAST };
  if (typeof module !== "undefined" && module.exports) module.exports = FW; else root.FW = FW;
})(typeof self !== "undefined" ? self : globalThis);
