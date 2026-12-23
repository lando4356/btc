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

B.P = 900  # the 15-minute market (B's market, price-to-beat and MICRO code read this)


def speak_fast(msg: str):
    if sys.platform == "darwin":
        subprocess.Popen(["say", "-r", "235", msg], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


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
ENG = ApexTakeoffEngine()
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
        return f"<span style='color:#777'>AI AGENTS: {AG['err'] or 'warming up…'}</span><br>"
    row = lambda k, col: f"<b style='color:{col}'>{k.upper()}</b> {L.get(k, '—')}<br>"
    return ("<div style='border-top:1px solid #ccc;margin-top:3px;padding-top:2px'><b>AI AGENTS</b> <span style='color:#777'>"
            f"({int(age)}s ago · commentary, not the engine's call){' · ' + AG['err'] if AG['err'] else ''}</span><br>"
            + row("whale", "#6a1b9a") + row("trend", "#0a5fb4") + row("exit", "#b26a00") + "</div>")


def frame(tip=False):
    df = B.frame(tip=tip)
    up = np.full(len(df), np.nan); dn = np.full(len(df), np.nan)
    idx = {int(t.value // 10**9): i for i, t in enumerate(df["time"])}
    with ELOCK:
        marks = list(ENG.chart_markers)
    for ts, px, side, tag in marks:
        i = idx.get(int(ts))
        if i is not None:
            (up if side == "LONG" else dn)[i] = px
    df["entUp"], df["entDn"] = up, dn
    return df


def main():
    B.HOOKS.append(on_trade)
    B.start_feeds()
    for f in (B.rest_loop, B.market_loop, B.sample_loop, B.clob_loop):
        threading.Thread(target=f, daemon=True).start()
    seed()
    t0 = time.time()
    while (B.S["px"] is None or len(B.S["secs"]) < 3) and time.time() - t0 < 25:
        time.sleep(0.2)
    ax, axv, axc = fplt.create_plot("TAKEOFF · BTC 15m · finplot", rows=3, init_zoom_periods=B.SHOW, maximize=False)
    try:
        lay = ax.vb.win.ci.layout
        lay.setRowStretchFactor(0, 5); lay.setRowStretchFactor(1, 2); lay.setRowStretchFactor(2, 2)
    except Exception:
        pass
    df = frame(tip=True)
    pl = {
        "px": B.candles(df, ax),
        "lead": fplt.plot(df["time"], df["lead"], ax=ax, color="#0a8f4e", width=2, legend="Fast Lead"),
        "beat": fplt.plot(df["time"], df["beat"], ax=ax, color="#e3b341", width=3, legend="Price to beat (15m)"),
        "entUp": fplt.plot(df["time"], df["entUp"], ax=ax, color="#26a69a", style="^", width=3, legend="BUY LONG (Up)"),
        "entDn": fplt.plot(df["time"], df["entDn"], ax=ax, color="#ef5350", style="v", width=3, legend="BUY SHORT (Down)"),
        "buy": fplt.volume_ocv(df[["time", "buy"]].assign(o=0.0, c=1.0)[["time", "o", "c", "buy"]], ax=axv),
        "sell": fplt.volume_ocv(df[["time", "sell"]].assign(o=1.0, c=0.0)[["time", "o", "c", "sell"]], ax=axv),
        "liq": fplt.plot(df["time"], df["liq"], ax=axv, color="#b000ff", style="|", width=4, legend="liquidation"),
        "cvd": fplt.plot(df["time"], df["cvd"], ax=axc, color="#6a1b9a", width=2, legend="net CVD (all markets)"),
    }
    hud = pg.TextItem(anchor=(1, 0)); hud.setParentItem(ax.vb); B.place_hud(hud, ax)
    win = ax.vb.win
    fps = B.Fps()
    orig_key = win.keyPressEvent

    def key(ev):
        k = (ev.text() or "").lower()
        mk = B.S["mk"]
        if k in ("y", "n"):
            side = "UP" if k == "y" else "DOWN"; bk = mk.get("up" if side == "UP" else "down") or {}
            POS["pos"] = {"side": side, "entry": bk.get("ask"), "slug": mk.get("slug")}; speak_fast(f"holding {side}")
        elif k == "c":
            POS["pos"] = None; speak_fast("closed")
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
        sig = pk["signal"]; side_txt = "UP" if sig == "LONG" else "DOWN"
        cents = pk["ask_long"] if sig == "LONG" else pk["ask_short"]
        call = "WAIT" if sig == "WAIT" else f"BUY {side_txt} @ {cents}¢"
        col = "#555" if sig == "WAIT" else ("#0a8f4e" if sig == "LONG" else "#c62828")
        K = B.S["ptb"][1] if B.S["ptb"][0] == r else None
        p = B.S["pos"] if False else POS["pos"]
        if p:
            bk = mk.get("up" if p["side"] == "UP" else "down") or {}; bid = bk.get("bid")
            posline = f"holding {p['side']} @ {c(p['entry'])}¢ · bid {c(bid)}¢" + (f" · {c(bid) - c(p['entry']):+d}¢" if bid is not None and p.get("entry") is not None else "") if p["slug"] == mk.get("slug") else f"{p['side']} round over · press c"
        else:
            posline = "no position · y = bought UP · n = bought DOWN · c = closed"
        live = sum(1 for k in B.VENUES if now - B.S["feeds"].get(k, 0) < 30)
        upb = round(pk["up"]); bar = "█" * round(upb / 5) + "░" * (20 - round(upb / 5))
        html = (f"<div style='background:rgba(255,255,255,.92);color:#111;font-family:Menlo,monospace;font-size:12px;padding:4px'>"
                f"<span style='font-size:22px;font-weight:800;color:{col}'>{call}</span>&nbsp;&nbsp;<b>⏱ {int(left) // 60:02d}:{int(left) % 60:02d}</b>"
                + (f"&nbsp; beat {K:,.2f}" if K else "") + f"&nbsp; BTC {B.S['px']:,.2f}<br>{pk['reason']}<br>"
                f"<b style='color:#0a8f4e'>UP {upb}%</b> {bar} <b style='color:#c62828'>{100 - upb}% DOWN</b> (consensus)<br>"
                f"Vol 15s: <b style='color:#0a8f4e'>Buy {pk['buy']:.0f}%</b> / <b style='color:#c62828'>Sell {pk['sell']:.0f}%</b> · CVD 15s {pk['cvd15'] / 1000:+,.0f}k · Momentum {pk['mom']:+.2f} $/s<br>"
                f"Up {c(u.get('bid'))}/{c(u.get('ask'))}¢ · Down {c(d.get('bid'))}/{c(d.get('ask'))}¢<br>{posline}<br>"
                + agents_html() +
                f"<span style='color:#777'>AGGR {live}/{len(B.VENUES)} live · {mk.get('title') or mk.get('slug') or ''} · {fps.tick():.0f} fps</span></div>")
        if html != state["html"]:  # HUD text only when it changed
            state["html"] = html; hud.setHtml(html)
        B.place_hud(hud, ax)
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
