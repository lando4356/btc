#!/usr/bin/env python3
"""KALSHI 15M COCKPIT: local, no API keys, display and paper trades only (it cannot place an order).

    pip install fastapi "uvicorn[standard]" aiohttp certifi
    python engine.py            then open http://localhost:8000

Feeds:  Coinbase spot (matches + level2_batch), Kraken perpetual trades, Kalshi's public KXBTC15M market (polled every 1.5 s).
Output: 20 updates a second on ws://localhost:8000/ws, drawn by index.html (same folder).
"""
import asyncio, json, math, os, ssl, statistics, time, webbrowser
from bisect import bisect_left, insort
from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path

import aiohttp, certifi, uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse

HERE = Path(__file__).resolve().parent
PORT = int(os.environ.get("PORT", 8000))
COINBASE = "wss://ws-feed.exchange.coinbase.com"
KRAKEN, PERP = "wss://futures.kraken.com/ws/v1", "PF_XBTUSD"  # PI_XBTUSD, the older contract, is refused as an invalid product since 2026
CANDLES = "https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60"  # 1-minute candles for the supply / demand zones
KALSHI = "https://api.elections.kalshi.com/trade-api/v2/markets?series_ticker=KXBTC15M&status=open"

MIN_EV, MIN_LEFT, MAX_LEFT, LOCK = 0.045, 45, 780, 20.0   # signal gate: net edge, seconds left, seconds a signal stays locked
W4, W3 = (0.30, 0.30, 0.20, 0.20), (0.40, 0.35, 0.25)     # lead-lag, CVD, book, model; without a model file: the first three
SPOOF_VANISH, SPOOF_KEEP, SPOOF_HALF_LIFE = 0.45, 0.35, 3.0
DRIFT = 0.15       # a full +1.0 alpha tilts the expected settlement by 0.15 standard deviations: deliberately small, alpha is unproven
STAKE = 50.0       # dollars per paper trade
# Added next to the owner's spec ("Anything you see fit to add?"): a second paper trader that mixes our chance with Kalshi's own price, and a score for both.
BLEND_EDGE, BLEND_MIN, BLEND_MAX, BLEND_LEFT = 0.02, 55, 93, 60  # smaller edge, but only 55-93 cent sides (the research's rule); the 50/50 mix is a starting guess
MARKS = (600, 300, 120)  # seconds left when our chance and Kalshi's price are written down, to see whose was closer
PAPER = Path(os.environ.get("COCKPIT_PAPER", HERE / "paper_trades.json"))

clamp = lambda x, lo, hi: max(lo, min(hi, x))
logit = lambda q: math.log(clamp(q, 0.005, 0.995) / (1 - clamp(q, 0.005, 0.995)))
cdf = lambda z: 0.5 * (1.0 + math.erf(z / math.sqrt(2.0)))
fee = lambda p: math.ceil(round(7 * p * (1 - p), 9)) / 100  # Kalshi taker fee on one contract, rounded up to the cent


class Ticks:
    """Trade prices with time stamps. twap(a, b) weights every price by how long it was the last price."""
    def __init__(self): self.t, self.p = deque(), deque()
    def add(self, t, p):
        if self.t and t < self.t[-1]: t = self.t[-1]
        self.t.append(t); self.p.append(p)
        while len(self.t) > 2 and self.t[1] < t - 150: self.t.popleft(); self.p.popleft()
    def twap(self, a, b):
        """(average, share of the window covered) over [a, b]"""
        total = held = 0.0; end = b
        for t, p in zip(reversed(self.t), reversed(self.p)):
            if t >= end: continue
            s = max(t, a); total += p * (end - s); held += end - s; end = s
            if t <= a: break
        return (total / held if held > 0 else None), (held / (b - a) if b > a else 0.0)


class Book:
    """Coinbase level 2: sizes by price plus sorted price lists, so the top 5 is always a quick read."""
    def __init__(self): self.reset()
    def reset(self): self.size = {"buy": {}, "sell": {}}; self.px = {"buy": [], "sell": []}; self.ready = False
    def snapshot(self, bids, asks):
        self.reset()
        for side, rows in (("buy", bids), ("sell", asks)):
            self.size[side] = {float(p): float(q) for p, q in rows if float(q) > 0}; self.px[side] = sorted(self.size[side])
        self.ready = True
    def update(self, side, price, qty):
        d, l = self.size[side], self.px[side]
        if qty > 0:
            if price not in d: insort(l, price)
            d[price] = qty
        elif d.pop(price, None) is not None:
            i = bisect_left(l, price)
            if i < len(l) and l[i] == price: l.pop(i)
    def depth(self, px, step=5, reach=300):
        """[first price, [resting dollars per $5 step, in thousands]]: what the liquidity picture on the chart is made of"""
        if not self.ready: return None
        lo = int((px - reach) // step) * step; out = [0.0] * (2 * reach // step + 1)
        for side in ("buy", "sell"):
            l, d = self.px[side], self.size[side]
            for p in l[bisect_left(l, lo):bisect_left(l, lo + step * len(out))]: out[int((p - lo) // step)] += p * d[p] / 1000
        return [lo, [round(v) for v in out]]
    def top5(self):
        if not self.ready: return None
        b, a = self.px["buy"][-5:], self.px["sell"][:5]
        return (sum(self.size["buy"][p] for p in b), sum(self.size["sell"][p] for p in a)) if len(b) == 5 and len(a) == 5 else None


class Zones:
    """Supply / demand zones and TP / SL by the owner's Bucko settings, the same rules as his TAKEOFF chart (zonesTake / levels in radar-v47/takeoff.html):
    1-minute candles, ATR 14, swings 2 / 2. Demand = the last red candle (within 4) before a big green one (body 60%+, range 1.2+ ATR) that closes over the
    last swing high; supply is the mirror; a zone is gone once a candle closes through it. Stop 0.2 ATR past the last swing (0.3 to 3 ATR away), target 1.5x."""
    def __init__(self): self.c, self.zones, self.atr, self.hi, self.lo, self.at = [], [], None, None, None, 0.0

    def take(self, rows, now):
        """Coinbase rows, newest first: [time, low, high, open, close, volume]"""
        c = [dict(zip("tlhoc", r)) for r in reversed(rows) if r[0] + 60 <= now and r[1] > 0]; self.at = now
        if not c or (self.c and c[-1]["t"] == self.c[-1]["t"]): return
        zones, atr, acc, hi, lo = [], None, 0.0, None, None
        for i, b in enumerate(c):
            tr = max(b["h"] - b["l"], abs(b["h"] - c[i - 1]["c"]), abs(b["l"] - c[i - 1]["c"])) if i else b["h"] - b["l"]
            if i < 14: acc += tr; atr = acc / 14 if i == 13 else None
            else: atr = (atr * 13 + tr) / 14
            p = i - 2
            if p >= 2:
                q = c[p]
                if all(k["h"] < q["h"] for k in c[p - 2:p]) and all(k["h"] <= q["h"] for k in c[p + 1:i + 1]): hi = q["h"]
                if all(k["l"] > q["l"] for k in c[p - 2:p]) and all(k["l"] >= q["l"] for k in c[p + 1:i + 1]): lo = q["l"]
            zones = [z for z in zones if not (b["c"] < z["bot"] if z["dir"] > 0 else b["c"] > z["top"])]
            size = b["h"] - b["l"]
            if not i or not atr or size <= 0 or abs(b["c"] - b["o"]) < 0.6 * size or size < 1.2 * atr: continue
            up = b["c"] > b["o"] and hi is not None and b["c"] > hi >= c[i - 1]["c"]; dn = b["c"] < b["o"] and lo is not None and b["c"] < lo <= c[i - 1]["c"]
            if up or dn:
                q = next((k for k in reversed(c[max(0, i - 4):i]) if (k["c"] < k["o"] if up else k["c"] > k["o"])), c[i - 1])
                zones.append({"dir": 1, "top": max(q["o"], q["c"]), "bot": q["l"], "t": q["t"]} if up else {"dir": -1, "top": q["h"], "bot": min(q["o"], q["c"]), "t": q["t"]})
        self.c, self.zones, self.atr, self.hi, self.lo = c, zones, atr, hi, lo

    def near(self, px):
        """the two closest open zones of each kind"""
        return [z for d in (-1, 1) for z in sorted((z for z in self.zones if z["dir"] == d), key=lambda z: abs((z["top"] + z["bot"]) / 2 - px))[:2]]

    def levels(self, d, px, now):
        """(sell here, its name, get out here) for a trade that wants the price to go up (d = 1) or down (-1). The target is the Bucko one,
        or the edge of a supply / demand zone when one is in the way first, since that is where the price tends to turn."""
        a = self.atr
        if not a or now - self.c[-1]["t"] > 240: return None, None, None
        sw = self.lo if d > 0 else self.hi
        base = sw if sw is not None and (sw - px) * d < 0 else min(self.c[-1]["l"], px) if d > 0 else max(self.c[-1]["h"], px)
        risk = clamp((px - (base - d * 0.2 * a)) * d, 0.3 * a, 3 * a); tp, name = px + d * 1.5 * risk, "target"
        for z in self.zones:
            edge = z["bot"] if d > 0 else z["top"]
            if z["dir"] == -d and (edge - px) * d >= 0.3 * a and (edge - tp) * d < 0: tp, name = edge, "supply" if d > 0 else "demand"
        return round(tp, 2), name, round(px - d * risk, 2)


class Engine:
    def __init__(self):
        self.ticks, self.book = Ticks(), Book()
        self.spot = self.perp = None; self.spot_at = self.perp_at = self.kalshi_at = 0.0
        self.flow = deque()                      # (time, signed dollars) of the last 60 s
        self.secs = deque(maxlen=1800)           # one (second, price, twap) per second: the chart, and volatility
        self.c1, self.c1_full = {}, False       # 1-minute candles {minute: [open, high, low, close]}: five hours from Coinbase, the live one from every trade
        self.liq = deque(maxlen=900)             # one (second, first price, dollars per $5 step) per second: the liquidity picture
        self.basis_mid = None; self.depth = None; self.spoof_at = 0.0
        self.mk = None; self.zn = Zones()
        self.model, self.model_note = self.load_model()
        self.paper = self.load_paper(); self.finals, self.pend = {}, {}; self.errors = {}; self.state = {}

    # ---- optional LightGBM model ----
    @staticmethod
    def load_model():
        f = HERE / "btc_15m_lgbm.joblib"
        if not f.exists(): return None, "no model file, 3 factors"
        try:
            import joblib
            return joblib.load(f), "model loaded, 4 factors"
        except Exception as e:
            return None, f"model not loaded ({type(e).__name__}), 3 factors"

    def model_score(self, x):
        """features in order: lead-lag, CVD, book, seconds left, distance to strike in standard deviations, volatility"""
        if self.model is None: return None
        try:
            m = self.model; p = m.predict_proba([x])[0][1] if hasattr(m, "predict_proba") else m.predict([x])[0]
            return clamp(2 * float(p) - 1, -1, 1)
        except Exception as e:
            self.model, self.model_note = None, f"model failed ({type(e).__name__}), 3 factors"; return None

    # ---- feed handlers ----
    def on_trade(self, now, price, size, taker_buy):
        self.spot, self.spot_at = price, now; self.ticks.add(now, price)
        k = self.c1.setdefault(int(now // 60) * 60, [price] * 4); k[1], k[2], k[3] = max(k[1], price), min(k[2], price), price
        self.flow.append((now, price * size * (1 if taker_buy else -1)))

    def on_candles(self, rows, now):
        """Coinbase's own candles replace ours once a minute is closed (ours miss the trades from before the start)"""
        n = self.zn.c[-1]["t"] if self.zn.c else 0; live = int(now // 60) * 60
        if not rows or rows[0][0] < max(n, live - 180): raise RuntimeError("Coinbase sent old candles")
        self.zn.take([r for r in rows if r[0] < rows[0][0] or r[0] == live], now)  # its newest candle may have been copied half-way: wait for the next one
        for t, lo, hi, op, cl, *_ in rows:
            if t < rows[0][0] or t not in self.c1: self.c1[t] = [op, hi, lo, cl]
            else: k = self.c1[t]; k[0], k[1], k[2] = op, max(k[1], hi), min(k[2], lo)
        for t in [t for t in self.c1 if t < live - 18000]: del self.c1[t]
        if self.zn.c and self.zn.c[-1]["t"] != n: self.c1_full = True

    def candles(self): return [[t, *self.c1[t]] for t in sorted(self.c1)]

    def on_book(self, now):
        """a big share of the top-5 size vanishing between two updates looks like a pulled (spoof) order"""
        d = self.book.top5()
        if d and self.depth and sum(self.depth) > 0 and 1 - sum(d) / sum(self.depth) > SPOOF_VANISH: self.spoof_at = now
        self.depth = d or self.depth

    def on_market(self, now, markets):
        live = []
        for m in markets:
            try:
                o, c = (datetime.fromisoformat(m[k].replace("Z", "+00:00")).timestamp() for k in ("open_time", "close_time"))
                if o <= now < c: live.append((c, o, m))
            except (KeyError, ValueError, AttributeError): continue
        if not live: return
        close, opened, m = min(live, key=lambda q: q[0])
        def cents(k):
            v = m.get(k + "_dollars"); v = float(v) * 100 if v not in (None, "") else m.get(k)
            return round(float(v), 2) if v is not None and 0 < float(v) < 100 else None
        strike = m.get("floor_strike")
        self.mk = {"ticker": m["ticker"], "open": opened, "close": close, "strike": float(strike) if strike else None, **{k: cents(k) for k in ("yes_bid", "yes_ask", "no_bid", "no_ask")}}
        self.kalshi_at = now
        if strike:  # a round's strike is the last round's official final average: use it to settle
            self.finals[opened] = float(strike)
            for k in [k for k in self.finals if k < now - 7200]: del self.finals[k]

    # ---- the four factors, each -1..+1 ----
    def lead_lag(self, now):
        if not self.perp or not self.spot or now - self.perp_at > 20: return 0.0, None
        bps = (self.perp / self.spot - 1) * 1e4
        # the perpetual always sits a little off spot; only the move away from its own 5-minute normal is a lead
        self.basis_mid = bps if self.basis_mid is None else self.basis_mid + (bps - self.basis_mid) * (0.05 / 300)
        return math.tanh((bps - self.basis_mid) / 3), bps

    def cvd(self, now):
        while self.flow and self.flow[0][0] < now - 60: self.flow.popleft()
        net, gross = sum(v for _, v in self.flow), sum(abs(v) for _, v in self.flow)
        return (net / gross if gross else 0.0), net

    def imbalance(self, now):
        if not self.depth or sum(self.depth) <= 0: return 0.0, 0.0
        raw = (self.depth[0] - self.depth[1]) / sum(self.depth)
        pull = (1 - SPOOF_KEEP) * 0.5 ** ((now - self.spoof_at) / SPOOF_HALF_LIFE)  # full penalty when it happens, fading over seconds
        return raw * (1 - pull), pull

    # ---- volatility and the chance ----
    def sigma(self):
        """dollars per square-root second: realized over the last 60 one-second steps, never below 60% of the last 10 minutes
        (one quiet minute would otherwise make every chance look like a sure thing)"""
        p = [q[1] for q in self.secs]
        rms = lambda v: math.sqrt(sum((b - a) ** 2 for a, b in zip(v, v[1:])) / (len(v) - 1)) if len(v) > 1 else 0.0
        return max(rms(p[-61:]), 0.6 * rms(p[-601:]), self.spot * 2e-6) if len(p) >= 45 else None

    def chance(self, now, strike, left, sig, alpha):
        """P(average of the last 60 seconds >= strike). Before the last minute that average behaves like the price with 40 fewer seconds to go;
        inside it, the part already averaged is locked in and only the rest can still move."""
        if left >= 60: mean, sd = self.spot, sig * math.sqrt(left - 40)
        else:
            done, _ = self.ticks.twap(now - (60 - left), now); done = self.spot if done is None else done
            mean, sd = ((60 - left) * done + left * self.spot) / 60, sig * math.sqrt(max(left, 0.01) ** 3 / 10800)
        z = (mean - strike) / max(sd, 1e-6)
        return cdf(z + DRIFT * alpha), z

    # ---- 20 times a second ----
    def step(self, now):
        sec = int(now)
        if self.spot and now - self.spot_at < 15 and (not self.secs or self.secs[-1][0] < sec):
            tw, cover = self.ticks.twap(now - 60, now); self.secs.append((sec, self.spot, tw if cover > 0.95 else None))
        if self.spot and (not self.liq or self.liq[-1][0] < sec):
            q = self.book.depth(self.spot)
            if q: self.liq.append((sec, *q))
        m, s = self.mk, {"t": now, "spot": self.spot, "perp": self.perp, "model": self.model_note}
        f1, bps = self.lead_lag(now); f2, net = self.cvd(now); f3, spoof = self.imbalance(now)
        tw, cover = self.ticks.twap(now - 60, now) if self.spot else (None, 0)
        sig = self.sigma() if self.spot else None; left = m["close"] - now if m else None
        ready = bool(m and m["strike"] and sig and left > 0); z0 = self.chance(now, m["strike"], left, sig, 0)[1] if ready else 0.0
        f4 = self.model_score([f1, f2, f3, left or 0, z0, sig or 0]) if ready else None
        alpha = clamp(sum(w * f for w, f in zip(W4, (f1, f2, f3, f4))) if f4 is not None else sum(w * f for w, f in zip(W3, (f1, f2, f3))), -1, 1)
        s.update(twap=tw if cover > 0.95 else None, alpha=alpha, f=[f1, f2, f3, f4], bps=bps, cvd=net, spoof=spoof, sigma=sig, left=left)
        p = evy = evn = pb = by = bn = None
        if m: s["market"] = m
        if ready:
            p = self.chance(now, m["strike"], left, sig, alpha)[0]
            ev = lambda q, ask: None if ask is None else q - ask / 100 - fee(ask / 100)
            evy, evn = ev(p, m["yes_ask"]), ev(1 - p, m["no_ask"])
            if m["yes_bid"] and m["yes_ask"]:
                mid = (m["yes_bid"] + m["yes_ask"]) / 200; pb = 1 / (1 + math.exp(-(logit(mid) + logit(p)) / 2)); by, bn = ev(pb, m["yes_ask"]), ev(1 - pb, m["no_ask"])
                for k in MARKS:
                    if k - 5 < left <= k and now - self.kalshi_at < 5: self.pend.setdefault(f"{m['close']}:{k}", {"close": m["close"], "strike": m["strike"], "p": round(p, 4), "mid": round(mid, 4)})
        s.update(p=p, ev_yes=evy, ev_no=evn, blend=pb, blend_ev=[by, bn]); self.manage(now); s["signal"], s["why"], s["lock"] = self.decide(now, left, evy, evn, sig)
        self.paper_step(now, s); self.grade(now); age = lambda t: round(now - t, 1) if t else None
        s["feeds"] = {"Coinbase": age(self.spot_at), "Kraken perp": age(self.perp_at), "Kalshi": age(self.kalshi_at), "Zones": age(self.zn.at)}; s["trade"] = self.trade_view(); s["c1"] = self.candles()[-1:] if not self.c1_full else self.candles(); self.c1_full = False; s["zones"] = self.zn.near(self.spot) if self.spot else []; s["errors"] = {k: v for k, v in self.errors.items() if v}
        s["bar"] = self.secs[-1] if self.secs else None; s["liq"] = self.liq[-1] if self.liq and self.liq[-1][0] == sec and now - sec < 0.2 else None; s["paper"] = self.paper_view(); self.state = s
        return s

    def this_round(self):
        """(open trade, finished trade) of the signal's own account in the current round"""
        a, k = self.paper["lines"], self.mk["ticker"] if self.mk else None
        return a["open"] if a["open"] and a["open"]["ticker"] == k else None, next((t for t in a["trades"][-3:] if t["ticker"] == k), None)

    def bid(self, side): return self.mk["yes_bid" if side == "YES" else "no_bid"] if self.mk else None

    @staticmethod
    def sold_pnl(t, bid): return round(t["count"] * ((bid - t["ask"]) / 100 - fee(t["ask"] / 100) - fee(bid / 100)), 2)

    def manage(self, now):
        """the sell: at the target once the contract is green after both fees, or at the stop. Filled at the first Kalshi price that arrives after the call."""
        t, _ = self.this_round()
        if not t: return
        d, bid = 1 if t["side"] == "YES" else -1, self.bid(t["side"])
        if not t["exit"] and now - self.spot_at < 10:
            if t["tp"] and (self.spot - t["tp"]) * d >= 0: t["touched"] = True
            if t["touched"] and bid and self.sold_pnl(t, bid) > 0: t.update(exit="tp", exit_at=now)
            elif t["sl"] and (self.spot - t["sl"]) * d <= 0: t.update(exit="sl", exit_at=now)
        if t["exit"] and bid and self.kalshi_at > t["exit_at"]:
            pnl = self.sold_pnl(t, bid); t.update(sold=bid, sold_at=now, sold_spot=self.spot, pnl=pnl, result="won" if pnl > 0 else "lost", official=True)
            self.paper["lines"]["trades"].append(t); self.paper["lines"]["open"] = None; self.save_paper()

    def trade_view(self):
        t = next((q for q in self.this_round() if q), None)
        if not t: return None
        bid = t.get("sold") or self.bid(t["side"])
        return {**{k: t.get(k) for k in ("side", "ask", "count", "at", "spot", "tp", "tp_name", "sl", "exit", "touched", "sold", "sold_at", "sold_spot", "result")}, "bid": bid, "pnl": t.get("pnl", self.sold_pnl(t, bid) if bid else None)}

    def decide(self, now, left, evy, evn, sig):
        """one trade a round: BUY (shown for 20 seconds, it can't flicker), then HOLD, then SELL at a line. No second buy in the same round."""
        t, done = self.this_round(); x = t or done
        if x and x.get("exit") and now < x["exit_at"] + LOCK: return f"SELL {x['side']}", "It hit the target" if x["exit"] == "tp" else "It hit the stop", x["exit_at"] + LOCK - now
        if t:
            if t["exit"]: return f"SELL {t['side']}", "Waiting for a buyer on Kalshi", 0
            return (f"BUY {t['side']}", t["why"], t["at"] + LOCK - now) if now < t["at"] + LOCK else (f"HOLD {t['side']}", "", 0)
        wait = lambda why: ("WAIT", why, 0)
        if left is None: return wait("Waiting for Kalshi")
        if done: return wait("Done with this round. The next buy comes in the next one")
        if now - self.kalshi_at > 8 or left <= 0: return wait("Kalshi's price is old")
        if now - self.spot_at > 10: return wait("Coinbase's price is old")
        if sig is None: return wait("Warming up, needs 45 seconds of prices")
        if left < MIN_LEFT: return wait("Under 45 seconds left, no new buys")
        if left > MAX_LEFT: return wait(f"Round just opened, first signal in {int(left - MAX_LEFT)}s")
        side, ev = max((("BUY YES", evy), ("BUY NO", evn)), key=lambda q: -9 if q[1] is None else q[1])
        if ev is None or ev < MIN_EV: return wait("No price is cheap enough after the fee")
        return side, f"{ev * 100:.1f}¢ edge per contract after the fee", LOCK

    # ---- paper trades: each trader takes one a round. Settled at the bell on our own 60-second average, then corrected to Kalshi's official number ----
    @staticmethod
    def load_paper():
        new = {**{k: {"open": None, "trades": []} for k in ("spec", "lines", "blend")}, "grades": []}  # lines = the signal's own trades, sold at the lines
        try:
            d = {**new, **json.loads(PAPER.read_text())}
            return d if all(isinstance(d[k]["trades"], list) for k in ("spec", "lines", "blend")) and isinstance(d["grades"], list) else new
        except (OSError, ValueError, KeyError, TypeError): return new

    def save_paper(self):
        tmp = PAPER.with_suffix(".tmp"); tmp.write_text(json.dumps(self.paper)); tmp.replace(PAPER)

    @staticmethod
    def settle(o, avg, official):
        if avg is None: o.update(result="void", pnl=0.0); return  # asleep or offline at the end: no guess
        won = (avg >= o["strike"]) == (o["side"] == "YES")
        o.update(settle=round(avg, 2), official=official, result="won" if won else "lost", pnl=round(o["count"] * ((1.0 if won else 0.0) - o["ask"] / 100 - fee(o["ask"] / 100)), 2))

    def paper_step(self, now, s):
        m, dirty = s.get("market"), False
        for name in ("spec", "lines", "blend"):
            a = self.paper[name]; o = a["open"]
            if o and now >= o["close"]:
                avg, cover = self.ticks.twap(o["close"] - 60, o["close"]); self.settle(o, avg if cover > 0.95 and now - o["close"] < 60 else None, False)
                a["trades"].append(o); a["open"] = o = None; dirty = True
            for t in a["trades"][-3:]:
                if not t.get("official") and t["close"] in self.finals: self.settle(t, self.finals[t["close"]], True); dirty = True
            if o or not m or any(t["ticker"] == m["ticker"] for t in a["trades"][-3:]): continue
            if name != "blend":
                if not s["signal"].startswith("BUY"): continue
                side = s["signal"][4:]; ev = s["ev_yes"] if side == "YES" else s["ev_no"]; q = s["p"]; need = MIN_EV; ask = m["yes_ask"] if side == "YES" else m["no_ask"]
            else:
                if s["blend"] is None or not BLEND_LEFT <= s["left"] <= MAX_LEFT or now - self.kalshi_at > 5 or now - self.spot_at > 5: continue
                side, ev, ask = max((("YES", s["blend_ev"][0], m["yes_ask"]), ("NO", s["blend_ev"][1], m["no_ask"])), key=lambda x: -9 if x[1] is None else x[1]); q, need = s["blend"], BLEND_EDGE
                if ask is None or not BLEND_MIN <= ask <= BLEND_MAX: continue
            if ask is None or ev is None or q is None or ev < need: continue
            a["open"] = {"ticker": m["ticker"], "close": m["close"], "strike": m["strike"], "side": side, "ask": ask, "count": max(1, int(STAKE / (ask / 100 + fee(ask / 100)))), "p": round(q if side == "YES" else 1 - q, 4), "ev": round(ev, 4), "at": now}; dirty = True
            if name == "lines":
                tp, tp_name, sl = self.zn.levels(1 if side == "YES" else -1, self.spot, now); a["open"].update(spot=self.spot, tp=tp, tp_name=tp_name, sl=sl, why=s["why"], exit=None, touched=False)
        if dirty: self.save_paper()

    def grade(self, now):
        """our chance and Kalshi's price at the same moments, scored once Kalshi's official result is in"""
        done = [k for k, g in self.pend.items() if g["close"] in self.finals or now > g["close"] + 120]
        for k in done:
            g = self.pend.pop(k); f = self.finals.get(g["close"])
            if f is not None: self.paper["grades"].append([g["p"], g["mid"], int(f >= g["strike"])])
        if done: self.paper["grades"] = self.paper["grades"][-3000:]; self.save_paper()

    def paper_view(self):
        out = {}
        for name in ("spec", "lines", "blend"):
            a = self.paper[name]; t = [x for x in a["trades"] if x["result"] != "void"]; won = sum(x["result"] == "won" for x in t)
            out[name] = {"open": a["open"], "n": len(t), "won": won, "rate": won / len(t) if t else None, "need": statistics.fmean(x["ask"] / 100 + fee(x["ask"] / 100) for x in t) if t else None, "pnl": round(sum(x["pnl"] for x in t), 2), "last": a["trades"][-6:][::-1]}
        g = self.paper["grades"]; n = len(g)
        out["score"] = {"n": n, "us": sum((p - y) ** 2 for p, _, y in g) / n if n else None, "kalshi": sum((q - y) ** 2 for _, q, y in g) / n if n else None}
        return out


E = Engine()
TLS = ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE") or certifi.where())


async def socket_loop(name, url, subs, handle):
    """keeps one websocket alive: subscribe, read, and reconnect with a growing pause"""
    pause = 1
    while True:
        try:
            async with aiohttp.ClientSession(trust_env=True) as http, http.ws_connect(url, ssl=TLS, heartbeat=20, max_msg_size=0) as ws:
                for q in subs: await ws.send_json(q)
                async for msg in ws:
                    if msg.type != aiohttp.WSMsgType.TEXT: break
                    d = json.loads(msg.data)
                    if d.get("type") == "error" or d.get("event") == "alert": raise RuntimeError(d.get("reason") or d.get("message") or "refused")
                    handle(d, time.time()); pause = 1; E.errors[name] = None
            E.errors[name] = "disconnected, reconnecting"
        except asyncio.CancelledError: raise
        except Exception as e: E.errors[name] = f"{type(e).__name__}: {e}"[:120]
        if name == "Coinbase": E.book.reset(); E.depth = None
        await asyncio.sleep(pause); pause = min(pause * 2, 20)


def on_coinbase(d, now):
    k = d.get("type")
    if k == "match": E.on_trade(now, float(d["price"]), float(d["size"]), d["side"] == "sell")  # Coinbase names the resting side: it sold, so someone bought
    elif k == "l2update":
        for side, p, q in d["changes"]: E.book.update(side, float(p), float(q))
        E.on_book(now)
    elif k == "snapshot": E.book.snapshot(d["bids"], d["asks"]); E.depth = E.book.top5()


def on_kraken(d, now):
    if d.get("feed") == "trade" and d.get("product_id") == PERP: E.perp, E.perp_at = float(d["price"]), now
    elif d.get("feed") == "trade_snapshot" and d.get("trades"):
        q = max(d["trades"], key=lambda x: x["time"]); E.perp, E.perp_at = float(q["price"]), q["time"] / 1000


async def kalshi_loop():
    async with aiohttp.ClientSession(trust_env=True, timeout=aiohttp.ClientTimeout(total=6), headers={"User-Agent": "local-cockpit"}) as http:
        while True:
            wait = 1.5
            try:
                async with http.get(KALSHI, ssl=TLS) as r:
                    if r.status == 429: wait = 6
                    r.raise_for_status(); E.on_market(time.time(), (await r.json()).get("markets") or []); E.errors["Kalshi"] = None
            except asyncio.CancelledError: raise
            except Exception as e: E.errors["Kalshi"] = f"{type(e).__name__}: {e}"[:120]
            await asyncio.sleep(wait)


async def candle_loop():
    async with aiohttp.ClientSession(trust_env=True, timeout=aiohttp.ClientTimeout(total=8), headers={"User-Agent": "local-cockpit"}) as http:
        while True:
            try:
                async with http.get(f"{CANDLES}&_={int(time.time() * 1000)}", ssl=TLS) as r:  # a new address each time: Coinbase otherwise hands back copies up to 5 minutes old
                    r.raise_for_status(); E.on_candles(await r.json(), time.time()); E.errors["Zones"] = None
            except asyncio.CancelledError: raise
            except Exception as e: E.errors["Zones"] = f"{type(e).__name__}: {e}"[:120]
            await asyncio.sleep(10)


CLIENTS = set()


async def beat():
    """computes once per beat and sends the same frame to every open page"""
    while True:
        t = time.perf_counter()
        try:
            frame = json.dumps(E.step(time.time()), separators=(",", ":"))
            for ws in list(CLIENTS):
                try: await asyncio.wait_for(ws.send_text(frame), 1)
                except Exception: CLIENTS.discard(ws)
            E.errors["Engine"] = None
        except Exception as e: E.errors["Engine"] = f"{type(e).__name__}: {e}"[:120]
        await asyncio.sleep(max(0.0, 0.05 - (time.perf_counter() - t)))


@asynccontextmanager
async def lifespan(_):
    jobs = [asyncio.create_task(c) for c in (
        socket_loop("Coinbase", COINBASE, [{"type": "subscribe", "product_ids": ["BTC-USD"], "channels": ["matches", "level2_batch"]}], on_coinbase),
        socket_loop("Kraken perp", KRAKEN, [{"event": "subscribe", "feed": "trade", "product_ids": [PERP]}], on_kraken), kalshi_loop(), candle_loop(), beat())]
    if os.environ.get("OPEN", "1") == "1": asyncio.get_running_loop().call_later(1, webbrowser.open, f"http://localhost:{PORT}")
    yield
    for j in jobs: j.cancel()
    await asyncio.gather(*jobs, return_exceptions=True)


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/")
async def page(): return FileResponse(HERE / "index.html", headers={"Cache-Control": "no-store"})


@app.websocket("/ws")
async def stream(ws: WebSocket):
    if ws.headers.get("origin") not in (None, f"http://localhost:{PORT}", f"http://127.0.0.1:{PORT}"): await ws.close(1008); return  # only this Mac's own page
    await ws.accept(); await ws.send_text(json.dumps({"history": list(E.secs), "liq": list(E.liq), "c1": E.candles(), "v": (HERE / "index.html").stat().st_mtime})); CLIENTS.add(ws)
    try:
        while True: await ws.receive_text()
    except WebSocketDisconnect: pass
    finally: CLIENTS.discard(ws)


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
