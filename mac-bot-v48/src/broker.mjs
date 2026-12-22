// Fake-money broker. Waits the order delay, then fills against the REAL Kalshi book at that moment (walking price levels, never better than
// the book), and charges Kalshi's fee formula. The real-order broker was removed on Dec 22 2026: v48 trades fake money only.
import { takerFeeDollars, makerFeeDollars } from "./fees.mjs";
import { sleep } from "./util.mjs";

const levelFee = (fills, feeFn) => { // Kalshi computes the fee per fill; sum then round per order
  let raw = 0; for (const [px, q] of fills) raw += feeFn(px, q, { roundStep: 1e-9 });
  return Math.ceil(raw * 10000 - 1e-6) / 10000;
};

export class PaperBroker {
  constructor({ kalshi, startBalance = 100, delayMs = null, feeOpts = {}, saved = null }) {
    this.kind = "paper"; this.k = kalshi; this.cash = saved?.cash ?? startBalance; this.start = saved?.start ?? startBalance;
    this.fixedDelay = delayMs; this.feeOpts = feeOpts; this.open = saved?.open || {}; // ticker -> { yes: n, no: n }
  }
  delay() { if (this.fixedDelay != null) return this.fixedDelay; const l = this.k.latency(); return Math.round(l.postMedianMs ?? l.getMedianMs ?? 150); }
  balance() { return this.cash; }
  _pos(t, side, d) { const p = this.open[t] || (this.open[t] = { yes: 0, no: 0 }); p[side] += d; }
  async buy({ ticker, side, count, limitCents }) {
    const delayMs = this.delay(); await sleep(delayMs);
    const b = this.k.book(ticker), f = b.fillBuy(side, count, limitCents);
    if (!f.filled) return { filled: 0, avg: null, feeDollars: 0, delayMs, simulated: true };
    const fee = levelFee(f.fills, (p, q, o) => takerFeeDollars(p, q, { ...this.feeOpts, ...o }));
    const cost = (f.avg * f.filled) / 100 + fee;
    if (cost > this.cash) return { filled: 0, avg: null, feeDollars: 0, delayMs, simulated: true, why: "paper cash too low" };
    this.cash -= cost; this._pos(ticker, side, f.filled);
    return { filled: f.filled, avg: f.avg, feeDollars: fee, delayMs, simulated: true, fills: f.fills };
  }
  async sell({ ticker, side, count, limitCents }) {
    const delayMs = this.delay(); await sleep(delayMs);
    const have = this.open[ticker]?.[side] || 0; count = Math.min(count, have);
    const b = this.k.book(ticker), f = b.fillSell(side, count, limitCents);
    if (!f.filled) return { filled: 0, avg: null, feeDollars: 0, delayMs, simulated: true };
    const fee = levelFee(f.fills, (p, q, o) => takerFeeDollars(p, q, { ...this.feeOpts, ...o }));
    this.cash += (f.avg * f.filled) / 100 - fee; this._pos(ticker, side, -f.filled);
    return { filled: f.filled, avg: f.avg, feeDollars: fee, delayMs, simulated: true, fills: f.fills };
  }
  // Resting post-only buy. Simulated fill only if the book TRADES THROUGH our price (the best ask for our side
  // drops to our price or lower) before the timeout. Queue position is ignored, so this is optimistic; it is labeled.
  async buyMaker({ ticker, side, count, priceCents, timeoutMs, stillWanted }) {
    const t0 = Date.now(); const b = this.k.book(ticker);
    const ask0 = b.asks(side, 1)[0]?.[0];
    if (ask0 != null && ask0 <= priceCents) return { filled: 0, why: "would cross (post-only rejected)", simulated: true };
    while (Date.now() - t0 < timeoutMs) {
      await sleep(200);
      if (stillWanted && !stillWanted()) return { filled: 0, why: "edge gone, canceled", simulated: true };
      const ask = b.asks(side, 1)[0]?.[0];
      if (ask != null && ask < priceCents) { // traded through: assume we were filled at our price
        const fee = makerFeeDollars(priceCents, count, this.feeOpts), cost = (priceCents * count) / 100 + fee;
        if (cost > this.cash) return { filled: 0, why: "paper cash too low", simulated: true };
        this.cash -= cost; this._pos(ticker, side, count);
        return { filled: count, avg: priceCents, feeDollars: fee, delayMs: Date.now() - t0, simulated: true, maker: true, optimistic: true };
      }
    }
    return { filled: 0, why: "not filled before timeout, canceled", simulated: true };
  }
  settle(ticker, result) { // result "yes" | "no": pays $1 per winning contract
    const p = this.open[ticker]; if (!p) return 0;
    const pay = (result === "yes" ? p.yes : p.no) * 1; this.cash += pay; delete this.open[ticker]; return pay;
  }
  toJSON() { return { cash: this.cash, start: this.start, open: this.open }; }
}
