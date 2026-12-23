#!/usr/bin/env python3
"""TAKEOFF · BTC 15m · finplot — the owner's ApexTakeoffEngine on Polymarket's 15-minute market, in a finplot window on the Mac.

Owner, Dec 19 10:01 AM: "Make this for poly market 15 min" (his ApexTakeoffEngine file), 10:05 AM: "Do all this on my
computer". His class is below as he sent it. His file stopped at "PRIORITY 2: 15-SECOND TAKEOFF SURGE"; that step and
_packet() are filled in from the settings his engine sets up top (consensus 75%+, 15-s volume 62%+, momentum
$1.20/s+, the same 32-78c price band), marked FILLED IN.

Feeds, the global price, Polymarket's 15-minute round (btc-updown-15m-<start>: Up = LONG, Down = SHORT, best ask
from the site's /one/market?tf=15 + Polymarket's order-book stream) and the price to beat come from one_finplot.py
(same folder). Every exchange trade goes into his on_trade() at the global price; his evaluate_call() runs 10 times a
second. Window: HUD + 3 panes (price with Fast Lead / price to beat / his LONG-SHORT marks, buy-sell volume
+ liquidations, net CVD). Keys: y = bought UP, n = bought DOWN, c = closed. Voice: his speak_fast (macOS `say`).
No TWAP line on the chart (owner, Dec 22 6:27 PM CT: "take twap off of it"). AI AGENTS box (owner, Dec 22 6:54 PM CT: "Can you add ai
agents on it"): every 20 s the live numbers go to the site's /takeoff/agents and three agents (WHALE, TREND, EXIT) each answer one line.
They are commentary from Cloudflare's AI, not a tested signal; the engine's BUY call is unchanged.
Display only: no keys, no bets.
"""
import time
import subprocess
import sys
import threading
from collections import deque
from datetime import datetime, timezone

import numpy as np
import pandas as pd
import pyqtgraph as pg
import finplot as fplt

import one_finplot as B
from pyqtgraph.Qt import QtCore, QtGui, QtWidgets

B.P = 900  # the 15-minute market (B's market, price-to-beat and MICRO code read this)


def speak_fast(msg: str):
    t = TR["t"]  # one trade at a time: a repeat of the call he already has is not said again, a call the other way starts with the sell
    if t and not t["exit"] and "Buy " in msg:
        if f"Buy {'LONG' if t['side'] == 'UP' else 'SHORT'} " in msg:
            return
        msg = f"Sell {t['side']}. It turned"
    elif "Buy " in msg and not may_buy("UP" if "Buy LONG" in msg else "DOWN", B.S["px"] or 0):
        return
    if sys.platform == "darwin":
        subprocess.Popen(["say", "-r", "235", msg], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


OPEN_WAIT = 60  # no buy in the first minute of a round (owner, Dec 22 10:24 PM CT: "Don't call at the start of a round you have to wait a minute")
TR = {"t": None, "seen": None, "repeat": set()}  # the trade his last call opened; its rules are below ("one trade at a time")


class ApexTakeoffEngine:
    """
    Instant Whale Sweep + Takeoff Engine for finplot:
    Fires IMMEDIATE LONG/SHORT calls on large buy/sell orders & 3s sweeps
    capable of moving BTC $30+, confirmed by live Consensus % & Momentum.
    """

    def __init__(
        self,
        min_consensus_pct=75.0,     # 3/4 (75%) or 4/4 (100%) live consensus
        min_vol_ratio_pct=62.0,     # 62%+ aggressive buy/sell share for standard takeoff
        min_momentum_usd_s=1.20,    # Minimum $/sec velocity for standard takeoff
        cooldown_sec=20.0,          # Short cooldown so rapid $30+ waves aren't missed
        min_seconds_left=45.0       # Blocks late-round traps (<45s left)
    ):
        self.min_consensus_pct = min_consensus_pct
        self.min_vol_ratio_pct = min_vol_ratio_pct
        self.min_momentum_usd_s = min_momentum_usd_s
        self.cooldown_sec = cooldown_sec
        self.min_seconds_left = min_seconds_left

        # Rolling trade & price buffers
        self.trades_3s = deque()        # Fast 3-second sweep window
        self.trades_15s = deque()       # 15-second takeoff window
        self.price_ticks = deque()      # (ts, price)
        self.candles_1m = deque(maxlen=240)

        # Live Metrics for finplot HUD
        self.consensus_up_pct = 50.0
        self.consensus_down_pct = 50.0
        self.buy_vol_pct = 50.0
        self.sell_vol_pct = 50.0
        self.net_cvd_15s = 0.0
        self.momentum_usd_s = 0.0

        # Instant Whale / Sweep Flag (armed on the exact tick a huge order hits)
        self.instant_trigger = None     # Dict with side, tag, usd_val, ts

        # Call & Chart Marker State
        self.last_call_ts = 0.0
        self.active_signal = "WAIT"
        self.signal_reason = "Watching for large buys/sells & takeoff flow..."
        self.chart_markers = deque(maxlen=200)  # Stores (ts, price, 'LONG'/'SHORT', label)

    def seed_1m_candles(self, candles):
        self.candles_1m.clear()
        for c in candles[-240:]:
            self.candles_1m.append(dict(c))

    def on_trade(self, price: float, size_btc: float, is_buy: bool, ts: float = None):
        """
        Feed every incoming trade tick here.
        Immediately arms an instant call if a single whale print or 3-second sweep hits.
        """
        now = ts or time.time()
        usd_vol = price * size_btc
        side = 1 if is_buy else -1

        self.trades_3s.append((now, price, usd_vol, side))
        self.trades_15s.append((now, price, usd_vol, side))
        self.price_ticks.append((now, price))

        # Update rolling 1m candle live
        minute_bucket = int(now // 60) * 60
        if not self.candles_1m or self.candles_1m[-1]["t"] != minute_bucket:
            self.candles_1m.append({
                "t": minute_bucket,
                "o": price, "h": price, "l": price, "c": price,
                "v": size_btc
            })
        else:
            c = self.candles_1m[-1]
            c["h"] = max(c["h"], price)
            c["l"] = min(c["l"], price)
            c["c"] = price
            c["v"] += size_btc

        self._trim_windows(now)
        self._update_metrics(price)
        self._check_instant_whale_or_sweep(now, price, usd_vol, is_buy)

    def _trim_windows(self, now: float):
        while self.trades_3s and (now - self.trades_3s[0][0]) > 3.0:
            self.trades_3s.popleft()
        while self.trades_15s and (now - self.trades_15s[0][0]) > 15.0:
            self.trades_15s.popleft()
        while self.price_ticks and (now - self.price_ticks[0][0]) > 10.0:
            self.price_ticks.popleft()

    def _check_instant_whale_or_sweep(self, now: float, price: float, usd_vol: float, is_buy: bool):
        """Detects single whale prints ($150k+) or 3s order-book sweeps ($350k+) right away."""
        is_weekend = datetime.now(timezone.utc).weekday() >= 5
        whale_min = 150_000.0 if is_weekend else 250_000.0
        sweep_min = 350_000.0 if is_weekend else 550_000.0

        # 1. Single Massive Whale Order
        if usd_vol >= whale_min:
            if is_buy and self.consensus_up_pct >= self.min_consensus_pct:
                self.instant_trigger = {
                    "side": "LONG",
                    "tag": f"WHALE BUY ${usd_vol/1000:.0f}k",
                    "price": price,
                    "ts": now
                }
                return
            elif not is_buy and self.consensus_down_pct >= self.min_consensus_pct:
                self.instant_trigger = {
                    "side": "SHORT",
                    "tag": f"WHALE SELL ${usd_vol/1000:.0f}k",
                    "price": price,
                    "ts": now
                }
                return

        # 2. Rapid 3-Second Order-Book Sweep (multiple orders hitting at once)
        buy_3s = sum(t[2] for t in self.trades_3s if t[3] == 1)
        sell_3s = sum(t[2] for t in self.trades_3s if t[3] == -1)
        tot_3s = buy_3s + sell_3s

        if tot_3s >= sweep_min:
            buy_pct_3s = (buy_3s / tot_3s) * 100.0
            if buy_pct_3s >= 70.0 and self.consensus_up_pct >= self.min_consensus_pct:
                self.instant_trigger = {
                    "side": "LONG",
                    "tag": f"3S BUY SWEEP ${buy_3s/1000:.0f}k ({buy_pct_3s:.0f}%)",
                    "price": price,
                    "ts": now
                }
            elif (100.0 - buy_pct_3s) >= 70.0 and self.consensus_down_pct >= self.min_consensus_pct:
                self.instant_trigger = {
                    "side": "SHORT",
                    "tag": f"3S SELL SWEEP ${sell_3s/1000:.0f}k ({100-buy_pct_3s:.0f}%)",
                    "price": price,
                    "ts": now
                }

    def _compute_live_consensus(self, current_price: float):
        if len(self.candles_1m) < 15:
            return 50.0, 50.0

        closes = np.array([c["c"] for c in self.candles_1m], dtype=float)
        highs = np.array([c["h"] for c in self.candles_1m], dtype=float)
        lows = np.array([c["l"] for c in self.candles_1m], dtype=float)
        vols = np.array([c["v"] for c in self.candles_1m], dtype=float)

        votes_up = 0
        if current_price > np.mean(closes[-3:]):
            votes_up += 1
        if current_price > np.mean(closes[-10:]):
            votes_up += 1
        if current_price > np.mean(closes[-min(30, len(closes)):]):
            votes_up += 1

        lb60 = min(60, len(closes))
        tp = (highs[-lb60:] + lows[-lb60:] + closes[-lb60:]) / 3.0
        vwap = np.sum(tp * vols[-lb60:]) / max(1e-8, np.sum(vols[-lb60:]))
        if current_price > vwap:
            votes_up += 1

        up_pct = (votes_up / 4.0) * 100.0
        return up_pct, 100.0 - up_pct

    def _update_metrics(self, current_price: float):
        self.consensus_up_pct, self.consensus_down_pct = self._compute_live_consensus(current_price)

        buy_usd = sum(t[2] for t in self.trades_15s if t[3] == 1)
        sell_usd = sum(t[2] for t in self.trades_15s if t[3] == -1)
        total_usd = buy_usd + sell_usd

        if total_usd > 0:
            self.buy_vol_pct = (buy_usd / total_usd) * 100.0
            self.sell_vol_pct = (sell_usd / total_usd) * 100.0
        else:
            self.buy_vol_pct = 50.0
            self.sell_vol_pct = 50.0

        self.net_cvd_15s = buy_usd - sell_usd

        if len(self.price_ticks) >= 2:
            dt = max(0.5, self.price_ticks[-1][0] - self.price_ticks[0][0])
            dp = self.price_ticks[-1][1] - self.price_ticks[0][1]
            self.momentum_usd_s = dp / dt
        else:
            self.momentum_usd_s = 0.0

    def evaluate_call(self, current_price: float, seconds_left: float, ask_long_cents: int, ask_short_cents: int, spread_cents: int = 2):
        """
        Call inside finplot.timer_callback (e.g. every 100ms / 10fps).
        Immediately fires & records chart markers for Whale/Sweep $30+ moves or Takeoff surges.
        """
        now = time.time()

        # Clear expired instant trigger (> 2.5s old)
        if self.instant_trigger and (now - self.instant_trigger["ts"]) > 2.5:
            self.instant_trigger = None

        if seconds_left < self.min_seconds_left:
            self.active_signal = "WAIT"
            self.signal_reason = f"Round closing guard ({int(seconds_left)}s left)"
            return self._packet(ask_long_cents, ask_short_cents)

        if spread_cents > 4:
            self.active_signal = "WAIT"
            self.signal_reason = f"Spread too wide ({spread_cents}c)"
            return self._packet(ask_long_cents, ask_short_cents)

        if (now - self.last_call_ts) < self.cooldown_sec:
            return self._packet(ask_long_cents, ask_short_cents)

        # PRIORITY 1: INSTANT WHALE PRINT OR 3-SECOND $30+ SWEEP
        if self.instant_trigger:
            trig = self.instant_trigger
            self.instant_trigger = None
            side = trig["side"]
            cents = ask_long_cents if side == "LONG" else ask_short_cents

            if 32 <= cents <= 78:
                self.last_call_ts = now
                self.active_signal = side
                self.signal_reason = f"{trig['tag']} -> BUY {side} @ {cents}c | Cons {self.consensus_up_pct if side=='LONG' else self.consensus_down_pct:.0f}%"
                self.chart_markers.append((now, current_price, side, trig["tag"]))
                speak_fast(f"{trig['tag']}. Buy {side} at {cents} cents now")
                return self._packet(ask_long_cents, ask_short_cents)

        # PRIORITY 2: 15-SECOND TAKEOFF SURGE (Consensus + Volume Ratio + Momentum)
        is_weekend = datetime.now(timezone.utc).weekday() >= 5
        # ---- FILLED IN (his file stopped here): the settings from the top of his engine ----
        for side in ("LONG", "SHORT"):
            up = side == "LONG"
            cons = self.consensus_up_pct if up else self.consensus_down_pct
            vol = self.buy_vol_pct if up else self.sell_vol_pct
            mom = self.momentum_usd_s if up else -self.momentum_usd_s
            cents = ask_long_cents if up else ask_short_cents
            if cons >= self.min_consensus_pct and vol >= self.min_vol_ratio_pct and mom >= self.min_momentum_usd_s and 32 <= cents <= 78:
                tag = f"TAKEOFF {'UP' if up else 'DOWN'} {vol:.0f}% vol ${abs(self.momentum_usd_s):.2f}/s"
                self.last_call_ts = now
                self.active_signal = side
                self.signal_reason = f"{tag} -> BUY {side} @ {cents}c | Cons {cons:.0f}%"
                self.chart_markers.append((now, current_price, side, tag))
                speak_fast(f"Takeoff. Buy {side} at {cents} cents now")
                return self._packet(ask_long_cents, ask_short_cents)
        return self._packet(ask_long_cents, ask_short_cents)

    def _packet(self, ask_long_cents, ask_short_cents):
        """FILLED IN: what the HUD shows"""
        return {"signal": self.active_signal, "reason": self.signal_reason, "up": self.consensus_up_pct, "down": self.consensus_down_pct,
                "buy": self.buy_vol_pct, "sell": self.sell_vol_pct, "cvd15": self.net_cvd_15s, "mom": self.momentum_usd_s,
                "ask_long": ask_long_cents, "ask_short": ask_short_cents}


# ---------------- glue: every trade into his engine; the window ----------------
class QuickEngine(ApexTakeoffEngine):
    """His engine with the same answers, minus the re-adding: his class adds up every trade of the last 15 seconds and all 240 candles again on each
    trade, which slowed the chart to a crawl exactly when the market got busy. This keeps running totals instead (added up fresh every second)."""
    def __init__(self, *a, **k):
        super().__init__(*a, **k); self.q15, self.q3, self.fresh, self.ck, self.cv = {1: 0.0, -1: 0.0}, {1: 0.0, -1: 0.0}, 0.0, None, None

    def on_trade(self, price, size_btc, is_buy, ts=None):
        ts = ts or time.time(); s, u = 1 if is_buy else -1, price * size_btc; self.q15[s] += u; self.q3[s] += u
        super().on_trade(price, size_btc, is_buy, ts)

    def _trim_windows(self, now):
        for d, q, w in ((self.trades_3s, self.q3, 3.0), (self.trades_15s, self.q15, 15.0)):
            while d and (now - d[0][0]) > w:
                t = d.popleft(); q[t[3]] -= t[2]
            if abs(now - self.fresh) >= 1:
                for s in (1, -1): q[s] = sum(t[2] for t in d if t[3] == s)
        if abs(now - self.fresh) >= 1: self.fresh = now
        while self.price_ticks and (now - self.price_ticks[0][0]) > 10.0:
            self.price_ticks.popleft()

    def _check_instant_whale_or_sweep(self, now, price, usd_vol, is_buy):
        if usd_vol >= 150_000.0 or self.q3[1] + self.q3[-1] >= 349_000.0:  # below both of his limits nothing can fire
            super()._check_instant_whale_or_sweep(now, price, usd_vol, is_buy)

    def _compute_live_consensus(self, px):
        c = self.candles_1m
        if len(c) < 15:
            return 50.0, 50.0
        k = (len(c), c[-1]["t"], c[-2]["c"])
        if k != self.ck:  # everything but the live candle only changes once a minute
            old = list(c)[-60:-1]; self.ck = k
            self.cv = ([(sum(x["c"] for x in old[-(n - 1):]), n) for n in (3, 10, min(30, len(c)))], sum((x["h"] + x["l"] + x["c"]) / 3 * x["v"] for x in old), sum(x["v"] for x in old))
        means, pv, v = self.cv; e = c[-1]
        up = sum(px > (s + e["c"]) / n for s, n in means) + (px > (pv + (e["h"] + e["l"] + e["c"]) / 3 * e["v"]) / max(1e-8, v + e["v"]))
        return up / 4 * 100.0, 100.0 - up / 4 * 100.0

    def _update_metrics(self, px):
        self.consensus_up_pct, self.consensus_down_pct = self._compute_live_consensus(px)
        b, s = max(0.0, self.q15[1]), max(0.0, self.q15[-1]); tot = b + s
        self.buy_vol_pct, self.sell_vol_pct = (b / tot * 100.0, s / tot * 100.0) if tot > 1e-6 else (50.0, 50.0)
        self.net_cvd_15s = b - s; p = self.price_ticks
        self.momentum_usd_s = (p[-1][1] - p[0][1]) / max(0.5, p[-1][0] - p[0][0]) if len(p) >= 2 else 0.0


ENG = QuickEngine()
B.micro_tick = lambda *a: None  # ONE's MICRO engine, not used here: it re-read 3 minutes of trades on every trade
ELOCK = threading.Lock()
POS = {"pos": None}


def on_trade(px, usd, buy, t_ms):
    with ELOCK:
        ENG.on_trade(px, usd / px, buy, t_ms / 1000)


def seed():
    try:
        j = B.requests.get("https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60", timeout=8).json()
        with ELOCK:
            ENG.seed_1m_candles([{"t": r[0], "l": r[1], "h": r[2], "o": r[3], "c": r[4], "v": r[5]} for r in reversed(j)])
    except Exception:
        pass


# ---- one trade at a time: BUY, then HOLD, then SELL at the line (owner, Dec 22 2026 8:26 PM CT: "Instead of buy no 3 times just now it should of just
# said hold after the first one and we need the supply and demand lines or we won't know where to sell"). His engine above is unchanged. Same zone and
# TP / SL rules as the website's TAKEOFF (his Bucko settings: 1-minute candles, ATR 14, swings 2 / 2; stop 0.2 ATR past the last swing, target 1.5x the
# stop, or the edge of a supply / demand zone when one is in the way first).
ZN = {"c": [], "zones": [], "atr": None, "hi": None, "lo": None}


def zones_take(rows, now):
    c = [dict(zip("tlhoc", r)) for r in reversed(rows) if r[0] + 60 <= now and r[1] > 0]
    zones, atr, acc, hi, lo = [], None, 0.0, None, None
    for i, b in enumerate(c):
        tr = max(b["h"] - b["l"], abs(b["h"] - c[i - 1]["c"]), abs(b["l"] - c[i - 1]["c"])) if i else b["h"] - b["l"]
        if i < 14:
            acc += tr; atr = acc / 14 if i == 13 else None
        else:
            atr = (atr * 13 + tr) / 14
        p = i - 2
        if p >= 2:
            q = c[p]
            if all(k["h"] < q["h"] for k in c[p - 2:p]) and all(k["h"] <= q["h"] for k in c[p + 1:i + 1]): hi = q["h"]
            if all(k["l"] > q["l"] for k in c[p - 2:p]) and all(k["l"] >= q["l"] for k in c[p + 1:i + 1]): lo = q["l"]
        zones = [z for z in zones if not (b["c"] < z["bot"] if z["dir"] > 0 else b["c"] > z["top"])]
        size = b["h"] - b["l"]
        if not i or not atr or size <= 0 or abs(b["c"] - b["o"]) < 0.6 * size or size < 1.2 * atr:
            continue
        up = b["c"] > b["o"] and hi is not None and b["c"] > hi >= c[i - 1]["c"]
        dn = b["c"] < b["o"] and lo is not None and b["c"] < lo <= c[i - 1]["c"]
        if up or dn:
            q = next((k for k in reversed(c[max(0, i - 4):i]) if (k["c"] < k["o"] if up else k["c"] > k["o"])), c[i - 1])
            zones.append({"dir": 1, "top": max(q["o"], q["c"]), "bot": q["l"]} if up else {"dir": -1, "top": q["h"], "bot": min(q["o"], q["c"])})
    ZN.update(c=c, zones=zones, atr=atr, hi=hi, lo=lo)


def zones_loop():
    while True:
        try:
            r = B.requests.get(f"https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60&_={int(time.time() * 1000)}", timeout=8).json()  # new address each time: copies can be 5 minutes old
            if r and time.time() - r[0][0] < 180: zones_take(r[1:], time.time())  # the newest one is still moving
        except Exception as e:
            print("zones:", e, flush=True)
        time.sleep(10)


def near_zones(px):
    return [z for d in (-1, 1) for z in sorted((z for z in ZN["zones"] if z["dir"] == d), key=lambda z: abs((z["top"] + z["bot"]) / 2 - (px or 0)))[:2]]


def lines_for(side, px):
    a, c, d = ZN["atr"], ZN["c"], 1 if side == "UP" else -1
    if not a or not c or px is None:
        return {"tp": None, "sl": None, "nm": ""}
    sw = ZN["lo"] if d > 0 else ZN["hi"]
    base = sw if sw is not None and (sw - px) * d < 0 else min(c[-1]["l"], px) if d > 0 else max(c[-1]["h"], px)
    risk = min(max((px - (base - d * 0.2 * a)) * d, 0.3 * a), 3 * a); tp, nm = px + d * 1.5 * risk, ""
    for z in ZN["zones"]:
        e = (z["bot"] if d > 0 else z["top"]) - d * 0.1 * a  # sell just before the line
        if z["dir"] == -d and (e - px) * d >= 0.3 * a and (e - tp) * d < 0:
            tp, nm = e, "supply" if d > 0 else "demand"
    return {"tp": tp, "sl": px - d * risk, "nm": nm}


def trade_open(side, ask, px, now):
    TR["t"] = {"side": side, "ask": ask, "px": px, "at": now, "round": int(now // 900) * 900, "exit": None, "exit_at": 0, "out": None, "held": False, **lines_for(side, px)}


def trade_now(t):
    """(what it sells for now, cents gained after both fees)"""
    b = (B.S["mk"].get("up" if t["side"] == "UP" else "down") or {}).get("bid")
    if b is None or not t["ask"]:
        return None
    f = lambda p: 0.05 * p * (1 - p)
    return b, (b - t["ask"] - f(t["ask"]) - f(b)) * 100


def trade_sell(t, why, now):
    """after a sell, a new buy waits until the price crosses a line (his rule, Dec 22 9:08 PM CT)"""
    p = B.S["px"] or t["px"]; up = [z["top"] for z in ZN["zones"] if z["dir"] < 0 and z["top"] > p]; dn = [z["bot"] for z in ZN["zones"] if z["dir"] > 0 and z["bot"] < p]
    gate = None if why == "you" else (min(up) if up else max(p, ZN["hi"] or p), max(dn) if dn else min(p, ZN["lo"] or p))
    t.update(exit=why, exit_at=now, out=trade_now(t), gate=gate)


def may_buy(side, px):
    if time.time() % 900 < OPEN_WAIT:
        return False
    t = TR["t"]
    return not (t and t["exit"] and t.get("gate") and t["round"] == int(time.time() // 900) * 900) or (px > t["gate"][0] if side == "UP" else px < t["gate"][1])


def trade_step(now, px):
    t, r = TR["t"], int(now // 900) * 900
    if t and t["round"] != r:
        t = TR["t"] = None
    m = ENG.chart_markers[-1] if ENG.chart_markers else None
    if m and m[0] != TR["seen"]:
        TR["seen"] = m[0]; side = "UP" if m[2] == "LONG" else "DOWN"
        if t and not t["exit"] and t["side"] == side:
            TR["repeat"].add(m[0])
        elif t and not t["exit"]:  # a call the other way = sell; the next buy waits for a line
            TR["repeat"].add(m[0]); trade_sell(t, "flip", now); return
        elif not may_buy(side, m[1]):
            TR["repeat"].add(m[0])
        else:
            trade_open(side, (B.S["mk"].get("up" if side == "UP" else "down") or {}).get("ask"), m[1], now); t = TR["t"]
    if not t or t["exit"] or px is None:
        return
    if t["tp"] is None:
        t.update(lines_for(t["side"], t["px"]))
    d = 1 if t["side"] == "UP" else -1
    if t["tp"] is not None:
        if (px - t["tp"]) * d >= 0: trade_sell(t, "tp", now)
        elif (px - t["sl"]) * d <= 0: trade_sell(t, "sl", now)
    if t["exit"]:
        speak_fast(f"Sell {t['side']}. {'Right before the line' if t['exit'] == 'tp' else 'Hit the stop'}")
    elif not t["held"] and now - t["at"] > 20:
        t["held"] = True; speak_fast(f"Hold {t['side']}." + (f" Sell at {t['tp']:.0f}" if t["tp"] else ""))


def trade_banner(now):
    """(words, color, line under it), or None when there is no trade"""
    t = TR["t"]
    if not t or t["round"] != int(now // 900) * 900:
        return None
    gain = lambda q: f"{q[1]:+.0f}¢ after fees"
    where = f"sell at {t['tp']:,.0f}{' (' + t['nm'] + ')' if t['nm'] else ''} · get out {t['sl']:,.0f}" if t["tp"] is not None else "no sell line yet"
    col, q = "#1fd1a0" if t["side"] == "UP" else "#ff4d5e", trade_now(t)
    ask = f"{t['ask'] * 100:.0f}¢" if t["ask"] else "—"
    if t["exit"]:
        if now - t["exit_at"] > 20 or t["exit"] == "you":
            return "WAIT", "#c9d1d9", f"Sold. Buys again over {t['gate'][0]:,.0f} or under {t['gate'][1]:,.0f}" if t.get("gate") else "Watching for the next one"
        return f"SELL {t['side']}" + (f" @ {t['out'][0] * 100:.0f}¢" if t["out"] else ""), "#facc15", {"tp": "Sold before the line", "flip": "It turned the other way"}.get(t["exit"], "Hit the stop") + (f" · {gain(t['out'])}" if t["out"] else "")
    if now - t["at"] < 20:
        return f"BUY {t['side']} @ {ask}", col, where
    return f"HOLD {t['side']}", col, f"in {ask}" + (f", now {q[0] * 100:.0f}¢ ({gain(q)})" if q else "") + " · " + where


DEEP = r"""
import json, sys, time, requests
s = requests.Session()
while True:
    t = time.time()
    try:
        b = s.get("https://api.exchange.coinbase.com/products/BTC-USD/book?level=2", timeout=5).json(); mid = (float(b["bids"][0][0]) + float(b["asks"][0][0])) / 2
        lo = int((mid - 300) // 5) * 5; v = [0.0] * 121
        for side in ("bids", "asks"):
            for p, q, *_ in b[side]:
                i = int((float(p) - lo) // 5)
                if not 0 <= i < 121: break
                v[i] += float(p) * float(q)
        print(json.dumps([int(time.time()), lo, [round(x) for x in v]]), flush=True)
    except BrokenPipeError: sys.exit()
    except Exception as e: print(e, file=sys.stderr, flush=True)
    time.sleep(max(0.2, 1 - (time.time() - t)))
"""


def deep_loop():
    """Coinbase's order book is a megabyte a read: a small helper process reads it once a second and adds it up, so the chart keeps its 120-140 fps"""
    while True:
        p = subprocess.Popen([sys.executable, "-c", DEEP], stdout=subprocess.PIPE, text=True)
        for line in p.stdout:
            t, lo, v = B.json.loads(line); B.S["deep"] = (t, lo, np.array(v, float))
        p.wait(); time.sleep(3)


class LiqArt:
    """liquidity across the chart (owner, Dec 22 2026 8:32 PM CT: "Add animation liquidity across chart the one on my computer"): the orders waiting in
    Coinbase's book, $5 steps, one column a second. Dark blue = little, light blue = more, gold and white = the big walls; light runs along the biggest ones."""
    STOPS = np.array([0, .3, .55, .78, 1.0]); RGBA = np.array([[10, 20, 40, 0], [18, 60, 120, 120], [24, 140, 190, 170], [245, 190, 60, 210], [255, 250, 225, 245]], float)

    def __init__(self, ax):
        self.ax, self.cols, self.last, self.ref, self.walls, self.n = ax, {}, 0, 0.0, [], 0
        self.img = pg.ImageItem(axisOrder="row-major"); self.img.setZValue(-60); ax.addItem(self.img, ignoreBounds=True)
        self.img.setCacheMode(self.img.CacheMode.DeviceCoordinateCache)  # painted once a second, then only copied
        self.comet, self.look, self.runs = {}, {}, []  # the running light: 18 small ready-made pictures that only change place
        for up, c in ((True, (255, 150, 120)), (False, (110, 255, 205))):
            m = QtGui.QPixmap(60, 8); m.fill(QtCore.Qt.GlobalColor.transparent); q = QtGui.QPainter(m); g = QtGui.QLinearGradient(0, 0, 60, 0)
            g.setColorAt(0, QtGui.QColor(*c, 0)); g.setColorAt(0.93, QtGui.QColor(*c, 235)); g.setColorAt(1, QtGui.QColor(*c, 0)); q.fillRect(0, 0, 60, 8, g); q.end(); self.comet[up] = m
        for _ in range(18):
            it = QtWidgets.QGraphicsPixmapItem(); it.setTransform(QtGui.QTransform().scale(0.5, 0.5)); it.setZValue(-15); it.hide(); ax.addItem(it, ignoreBounds=True); self.runs.append(it)
        self.lab = [pg.TextItem("", anchor=(1, 0.5), color="#bfe3ff", fill=pg.mkBrush(11, 31, 51, 225)) for _ in range(2)]
        for t in self.lab: t.setZValue(45); t.hide(); ax.addItem(t, ignoreBounds=True)

    def column(self, now, px):
        d = B.S.get("deep"); sec = int(now)
        if not d or px is None or sec == self.last or now - d[0] > 20:
            return
        self.last = sec; _, lo, v = d; top = np.percentile(v[v > 0], 97) if (v > 0).any() else 1.0
        self.ref = self.ref + (top - self.ref) * 0.1 if self.ref else top
        self.cols[sec] = (lo, v); [self.cols.pop(k) for k in [k for k in self.cols if k < sec - B.SHOW]]
        base = min(q[0] for q in self.cols.values()); rows = (max(q[0] for q in self.cols.values()) - base) // 5 + 121
        a = np.zeros((rows, B.SHOW)); 
        for k, (l, w) in self.cols.items():
            i = (l - base) // 5; a[i:i + 121, B.SHOW - 1 - (sec - k)] = w
        old = max(0, B.SHOW - 1 - (sec - min(self.cols))); i = (lo - base) // 5; a[i:i + 121, :old] = v[:, None]  # before it was recorded: what waits now, faint
        x = np.clip(np.sqrt(a / self.ref), 0, 1); rgba = np.stack([np.interp(x, self.STOPS, self.RGBA[:, c]) for c in range(4)], axis=-1); rgba[:, :old, 3] *= 0.4; rgba = (rgba[..., :3] * rgba[..., 3:] / 255).astype(np.ubyte)  # already mixed with the black: solid pictures draw faster
        self.img.setImage(rgba, autoLevels=False); self.img.setRect(QtCore.QRectF(-0.5, base, B.SHOW, rows * 5))
        mid = lo + 5 * np.arange(121) + 2.5; self.walls = []; y0, y1 = self.ax.vb.viewRange()[1]
        for up in (True, False):
            idx = np.where(((mid > px + 5) if up else (mid < px - 5)) & (mid > y0) & (mid < y1))[0]; idx = idx[np.argsort(-v[idx])][:3]  # the biggest on screen
            self.walls += [(float(mid[i]), float(v[i]), up) for i in idx if v[i] > self.ref * 0.25]
        for t, up in zip(self.lab, (True, False)):
            w = [q for q in self.walls if q[2] == up and y0 < q[0] < y1]
            t.setVisible(bool(w))
            if w: t.setText(f"${w[0][1] / 1e6:.1f}M waiting" if w[0][1] >= 1e6 else f"${w[0][1] / 1e3:.0f}k waiting"); t.setPos(B.SHOW - 14, w[0][0])

    def draw(self, now, px):
        self.column(now, px); self.n += 1
        if self.n % 2 or not self.walls:
            return
        for k, it in enumerate(self.runs):
            w, i = divmod(k, 3)
            if w >= len(self.walls):
                it.hide(); continue
            p, _, up = self.walls[w]
            if self.look.get(k) != up:
                self.look[k] = up; it.setPixmap(self.comet[up])
            it.setPos(((now * 0.05 + i / 3 + p * 0.137) % 1) * (B.SHOW + 30) - 30, p - 2); it.show()


class ZoneArt:
    """supply (red) / demand (green) bands and the TP / SL lines, behind the candles; they never stretch the price scale"""
    def __init__(self, ax):
        self.ax, self.key, self.said = ax, None, {}
        self.bands = []
        for _ in range(4):
            z = pg.LinearRegionItem(orientation="horizontal", movable=False); z.setZValue(-20); z.hide(); ax.addItem(z, ignoreBounds=True)
            lab = pg.TextItem("", anchor=(0, 0.5)); lab.setZValue(40); lab.hide(); ax.addItem(lab, ignoreBounds=True); self.bands.append((z, lab))
        self.edge = {s: pg.TextItem("", anchor=(0, 0)) for s in (1, -1)}  # lines past the top or bottom of the picture are named there
        for it in self.edge.values(): it.setParentItem(ax.vb); it.setZValue(60)
        self.lines = {}
        for k, c, n in (("tp", "#1fd1a0", "TP sell here"), ("sl", "#ff4d5e", "SL get out")):
            ln = pg.InfiniteLine(angle=0, pen=pg.mkPen(c, width=2), label=n + " {value:,.0f}", labelOpts={"position": 0.8, "color": "#fff", "fill": c, "movable": False}); ln.hide(); ax.addItem(ln, ignoreBounds=True); self.lines[k] = ln

    def draw(self, px):
        t = TR["t"]; on = t if t and not t["exit"] and t["tp"] is not None else None
        zs = near_zones(px); y0, y1 = self.ax.vb.viewRange()[1]; edge = {1: [], -1: []}
        for p, n, c in ([(on["tp"], "TP sell here", "#1fd1a0"), (on["sl"], "SL get out", "#ff4d5e")] if on else []) + [(z["top"] if z["dir"] > 0 else z["bot"], "DEMAND" if z["dir"] > 0 else "SUPPLY", "#1fd1a0" if z["dir"] > 0 else "#ff4d5e") for z in zs]:
            if p > y1 or p < y0: edge[1 if p > y1 else -1].append(f"<span style='color:{c}'>{'↑' if p > y1 else '↓'} {n} {p:,.0f}</span>")
        for s, it in self.edge.items():
            now = ("&nbsp;&nbsp; ".join(edge[s]), int(self.ax.vb.width()), int(self.ax.vb.height()))
            if now != self.said.get(s):  # only when it changed: laying out text every frame is slow
                self.said[s] = now; it.setHtml(f"<b style='font-size:12px'>{now[0]}</b>"); it.setPos(now[1] * 0.6, 4 if s > 0 else now[2] - 24)
        key = ([(z["dir"], z["top"], z["bot"]) for z in zs], on and (on["tp"], on["sl"]))
        if key == self.key:
            return
        self.key = key
        for i, (band, lab) in enumerate(self.bands):
            if i >= len(zs):
                band.hide(); lab.hide(); continue
            z = zs[i]; rgb = (31, 209, 160) if z["dir"] > 0 else (255, 77, 94)
            band.setBrush(pg.mkBrush(*rgb, 60))
            for ln in band.lines: ln.setPen(pg.mkPen(*rgb, 170, width=1))
            band.setRegion((z["bot"], z["top"])); band.show()
            lab.setText("DEMAND" if z["dir"] > 0 else "SUPPLY", color=rgb); lab.setPos(300, (z["top"] + z["bot"]) / 2); lab.show()
        for k, ln in self.lines.items():
            ln.setVisible(bool(on))
            if on: ln.setValue(on[k])


AGENT_EVERY = 20  # seconds between AI agent updates (the site caps them at 6 a minute, 1,200 a day)
AG = {"lines": {}, "at": 0.0, "err": None}


def agent_snap(pk):
    """the live numbers the AI agents read: only what the chart already shows"""
    now = time.time(); r = int(now // 900) * 900; mk = B.S["mk"]; u = mk.get("up") or {}; d = mk.get("down") or {}
    c = lambda v: None if v is None else round(v * 100)
    px = B.S["px"]; K = B.S["ptb"][1] if B.S["ptb"][0] == r else None
    secs = list(B.S["secs"]); ago = lambda s: next((q for q in reversed(secs) if q[0] <= now - s), None)  # [t, price, twap, cvd, lead]
    chg = {f"{m}m": round(px - q[1], 1) for m in (1, 5) for q in [ago(m * 60)] if q and q[1] is not None}
    liq = [q for q in list(B.S["liqs"]) if q[0] >= now - 60]
    with ELOCK:
        trig = dict(ENG.instant_trigger) if ENG.instant_trigger else None
    p = POS["pos"]
    return {"btc": round(px, 1), "priceToBeat": round(K, 1) if K else None, "btcMinusBeat": round(px - K, 1) if K else None,
            "secondsLeft": int(r + 900 - now), "upBidAsk": [c(u.get("bid")), c(u.get("ask"))], "downBidAsk": [c(d.get("bid")), c(d.get("ask"))],
            "engineCall": pk["signal"], "engineReason": pk["reason"], "consensusUpPct": round(pk["up"]), "buyVol15sPct": round(pk["buy"]),
            "sellVol15sPct": round(pk["sell"]), "cvd15sUsd": round(pk["cvd15"]), "momentumUsdPerSec": round(pk["mom"], 2), "priceChange": chg,
            "whaleTrigger": {"tag": trig.get("tag"), "side": trig.get("side")} if trig else None,
            "liquidations60s": {"longsUsd": round(sum(q[1] for q in liq if q[2])), "shortsUsd": round(sum(q[1] for q in liq if not q[2]))},
            "position": ({"side": p["side"], "entryCents": c(p.get("entry")), "bidNowCents": c((mk.get("up" if p["side"] == "UP" else "down") or {}).get("bid"))}
                         if p and p.get("slug") == mk.get("slug") else None)}


def ask_agents(pk):
    j = B.requests.post(B.SITE + "/takeoff/agents", json={"snap": agent_snap(pk)}, timeout=15).json()
    if j.get("agents"):
        return {"lines": j["agents"], "at": time.time(), "err": None}
    return {"err": j.get("error") or "no answer"}


def agents_html():
    L = AG["lines"]; age = time.time() - AG["at"] if AG["at"] else None
    if not L:
        return f"<span style='color:#8b95a1'>AI AGENTS: {AG['err'] or 'warming up…'}</span><br>"
    row = lambda k, col: f"<b style='color:{col}'>{k.upper()}</b> {L.get(k, '—')}<br>"
    return ("<div style='border-top:1px solid #333;margin-top:3px;padding-top:2px'><b>AI AGENTS</b> <span style='color:#8b95a1'>"
            f"({int(age)}s ago · commentary, not the engine's call){' · ' + AG['err'] if AG['err'] else ''}</span><br>"
            + row("whale", "#c084fc") + row("trend", "#60a5fa") + row("exit", "#facc15") + "</div>")


def frame(tip=False):
    df = B.frame(tip=tip)
    up = np.full(len(df), np.nan); dn = np.full(len(df), np.nan)
    idx = {int(t.value // 10**9): i for i, t in enumerate(df["time"])}
    with ELOCK:
        marks = list(ENG.chart_markers)
    for ts, px, side, tag in marks:
        if ts in TR["repeat"]:
            continue  # a repeat of the call he already has: HOLD, not another BUY mark
        i = idx.get(int(ts))
        if i is not None:
            (up if side == "LONG" else dn)[i] = px
    df["entUp"], df["entDn"] = up, dn
    lo, hi = np.nanmin(df[["l", "lead", "beat"]].to_numpy()), np.nanmax(df[["h", "lead", "beat"]].to_numpy()); s0, px = max(hi - lo, 60), B.S["px"] or (lo + hi) / 2
    def fit(a, b, m):
        nonlocal lo, hi
        if max(hi, b) - min(lo, a) <= s0 * m: lo, hi = min(lo, a), max(hi, b)
    t = TR["t"]
    if t and not t["exit"] and t["tp"] is not None:
        for p in sorted((t["tp"], t["sl"]), key=lambda p: abs(p - px)): fit(p, p, 2.2)
    for z in near_zones(px): fit(z["bot"], z["top"], 1.8)
    df["rLo"], df["rHi"] = min(lo, px - 30), max(hi, px + 30)
    return df


def main():
    B.HOOKS.append(on_trade)
    B.start_feeds()
    for f in (B.rest_loop, B.market_loop, B.sample_loop, B.clob_loop, deep_loop, zones_loop):
        threading.Thread(target=f, daemon=True).start()
    seed()
    t0 = time.time()
    while (B.S["px"] is None or len(B.S["secs"]) < 3) and time.time() - t0 < 25:
        time.sleep(0.2)
    fplt.foreground = "#c9d1d9"; fplt.background = "#000"; fplt.odd_plot_background = "#0b0f14"  # black like his TAKEOFF page, so the liquidity shows
    fplt.candle_bull_color = fplt.candle_bull_body_color = "#1fd1a0"; fplt.candle_bear_color = fplt.candle_bear_body_color = "#ff4d5e"; fplt.candle_bull_body_color = "#000"
    fplt.legend_fill_color = "#262626e6"; fplt.legend_text_color = "#e6e6e6"; fplt.legend_border_color = "#444"
    ax, axv, axc = fplt.create_plot("TAKEOFF · BTC 15m · finplot", rows=3, init_zoom_periods=B.SHOW, maximize=False)
    try:
        lay = ax.vb.win.ci.layout
        lay.setRowStretchFactor(0, 5); lay.setRowStretchFactor(1, 2); lay.setRowStretchFactor(2, 2)
    except Exception:
        pass
    df = frame(tip=True)
    pl = {
        "px": B.candles(df, ax),
        "lead": fplt.plot(df["time"], df["lead"], ax=ax, color="#2ee67a", width=2, legend="Fast Lead"),
        "beat": fplt.plot(df["time"], df["beat"], ax=ax, color="#facc15", width=3, legend="Price to beat (15m)"),
        "rLo": fplt.plot(df["time"], df["rLo"], ax=ax, color="#00000000"),
        "rHi": fplt.plot(df["time"], df["rHi"], ax=ax, color="#00000000"),
        "entUp": fplt.plot(df["time"], df["entUp"], ax=ax, color="#26a69a", style="^", width=3, legend="BUY LONG (Up)"),
        "entDn": fplt.plot(df["time"], df["entDn"], ax=ax, color="#ef5350", style="v", width=3, legend="BUY SHORT (Down)"),
        "buy": fplt.volume_ocv(df[["time", "buy"]].assign(o=0.0, c=1.0)[["time", "o", "c", "buy"]], ax=axv),
        "sell": fplt.volume_ocv(df[["time", "sell"]].assign(o=1.0, c=0.0)[["time", "o", "c", "sell"]], ax=axv),
        "liq": fplt.plot(df["time"], df["liq"], ax=axv, color="#b000ff", style="|", width=4, legend="liquidation"),
        "cvd": fplt.plot(df["time"], df["cvd"], ax=axc, color="#c084fc", width=2, legend="net CVD (all markets)"),
    }
    hud = pg.TextItem(anchor=(0, 0)); hud.setParentItem(ax.vb); hud.setZValue(70); hud.setPos(190, 6); hud.textItem.setTextWidth(600)  # next to the legend: on the right it sat on the live candles
    win = ax.vb.win
    fps = B.Fps(); art, liq = ZoneArt(ax), LiqArt(ax)
    orig_key = win.keyPressEvent

    def key(ev):
        k = (ev.text() or "").lower()
        mk = B.S["mk"]
        if k in ("y", "n"):
            side = "UP" if k == "y" else "DOWN"; bk = mk.get("up" if side == "UP" else "down") or {}
            POS["pos"] = {"side": side, "entry": bk.get("ask"), "slug": mk.get("slug")}; speak_fast(f"holding {side}")
            if not TR["t"] or TR["t"]["exit"] or TR["t"]["side"] != side: trade_open(side, bk.get("ask"), B.S["px"], time.time())
        elif k == "c":
            POS["pos"] = None; speak_fast("closed")
            if TR["t"] and not TR["t"]["exit"]: trade_sell(TR["t"], "you", time.time())
        else:
            orig_key(ev)
    win.keyPressEvent = key
    state = {"last_eval": 0.0, "pk": None, "html": None, "title": None}
    paint = B.Painter(ax, pl, lambda: frame(tip=True))  # finplot once a second / on a new mark, the live tip every frame

    def engine_loop():  # his evaluate_call 10x a second, same as before, in its own thread so the window never waits on it
        while True:
            now = time.time()
            mk = B.S["mk"]; u = mk.get("up") or {}; d = mk.get("down") or {}
            c = lambda v: None if v is None else round(v * 100)
            r = int(now // 900) * 900; left = r + 900 - now
            if B.S["px"] is not None:
                sp = (c(u.get("ask")) - c(u.get("bid"))) if u.get("ask") is not None and u.get("bid") is not None else 99
                try:
                    with ELOCK:
                        ENG._update_metrics(B.S["px"])
                        if ENG.active_signal == "WAIT":
                            ENG.signal_reason = "Watching for large buys/sells & takeoff flow..."  # a guard's message only while it holds
                        state["pk"] = ENG.evaluate_call(B.S["px"], left, c(u.get("ask")) or 0, c(d.get("ask")) or 0, sp)
                    trade_step(time.time(), B.S["px"])
                except Exception as e:
                    print("engine:", e, flush=True)
            time.sleep(max(0.0, 0.1 - (time.time() - now)))
    threading.Thread(target=engine_loop, daemon=True, name="takeoff-engine").start()

    def agents_loop():  # the 3 AI agents: every 20 s, in their own thread so the chart never waits on them
        while True:
            try:
                pk = state["pk"]
                if pk and B.S["px"] is not None:
                    AG.update(ask_agents(pk))
            except Exception as e:
                AG["err"] = str(e)[:80]
            time.sleep(AGENT_EVERY)
    threading.Thread(target=agents_loop, daemon=True, name="takeoff-agents").start()

    def update():
        now = time.time()
        mk = B.S["mk"]; u = mk.get("up") or {}; d = mk.get("down") or {}
        c = lambda v: None if v is None else round(v * 100)
        r = int(now // 900) * 900; left = r + 900 - now
        with ELOCK:
            nm = len(ENG.chart_markers)
        paint.step((int(now), nm, len(B.S["liqs"])))
        pk = state["pk"]
        if not pk:
            return
        tb = trade_banner(now); call, col, note = tb or ("WAIT", "#c9d1d9", f"New round. No buys for {OPEN_WAIT - now % 900:.0f}s" if now % 900 < OPEN_WAIT else pk["reason"]); art.draw(B.S["px"]); liq.draw(now, B.S["px"])
        K = B.S["ptb"][1] if B.S["ptb"][0] == r else None
        p = B.S["pos"] if False else POS["pos"]
        if p:
            bk = mk.get("up" if p["side"] == "UP" else "down") or {}; bid = bk.get("bid")
            posline = f"holding {p['side']} @ {c(p['entry'])}¢ · bid {c(bid)}¢" + (f" · {c(bid) - c(p['entry']):+d}¢" if bid is not None and p.get("entry") is not None else "") if p["slug"] == mk.get("slug") else f"{p['side']} round over · press c"
        else:
            posline = "no position · y = bought UP · n = bought DOWN · c = closed"
        live = sum(1 for k in B.VENUES if now - B.S["feeds"].get(k, 0) < 30)
        upb = round(pk["up"]); bar = "█" * round(upb / 5) + "░" * (20 - round(upb / 5))
        html = (f"<div style='background:rgba(6,9,13,.82);color:#e6e6e6;font-family:Menlo,monospace;font-size:12px;padding:4px'>"
                f"<span style='font-size:22px;font-weight:800;color:{col}'>{call}</span>&nbsp;&nbsp;<b>⏱ {int(left) // 60:02d}:{int(left) % 60:02d}</b>"
                + (f"&nbsp; beat {K:,.2f}" if K else "") + f"&nbsp; BTC {B.S['px']:,.2f}<br><b>{note}</b><br>{pk['reason'] if tb else ''}<br>"
                f"<b style='color:#1fd1a0'>UP {upb}%</b> {bar} <b style='color:#ff4d5e'>{100 - upb}% DOWN</b> (consensus)<br>"
                f"Vol 15s: <b style='color:#1fd1a0'>Buy {pk['buy']:.0f}%</b> / <b style='color:#ff4d5e'>Sell {pk['sell']:.0f}%</b> · CVD 15s {pk['cvd15'] / 1000:+,.0f}k · Momentum {pk['mom']:+.2f} $/s<br>"
                f"Up {c(u.get('bid'))}/{c(u.get('ask'))}¢ · Down {c(d.get('bid'))}/{c(d.get('ask'))}¢<br>{posline}<br>"
                + agents_html() +
                f"<span style='color:#8b95a1'>AGGR {live}/{len(B.VENUES)} live · {mk.get('title') or mk.get('slug') or ''} · {fps.tick():.0f} fps</span></div>")
        if html != state["html"]:  # HUD text only when it changed
            state["html"] = html; hud.setHtml(html)
        title = f"TAKEOFF · BTC 15m · {call} · {int(left) // 60:02d}:{int(left) % 60:02d}"
        if title != state["title"]:
            state["title"] = title
            try:
                win.setWindowTitle(title)
            except Exception:
                pass

    fplt.timer_callback(update, 1 / B.FPS)  # 144 fps (B.FPS)
    fplt.show()


if __name__ == "__main__":
    main()
