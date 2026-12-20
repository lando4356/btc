"""The owner's "Kalshi 15M BTC Oracle" engine (kalshi_oracle.html, sent Dec 19 9:10-9:11 PM CT) in Python, line for line,
so it runs inside the finplot window. Same names, same numbers, same order as his <script>:
  - Coinbase BTC-USD matches -> spotPrice, round start from the clock, strike = first match of each 15-minute round,
    trades kept 120 s (his connectCoinbase onmessage)
  - Kraken PF_XBTUSD ticker -> perpPrice = its "last" (his connectKraken onmessage)
  - updateEngine() every 250 ms: 60 s TWAP, 15 s OFI + velocity, the 6 gates, the call, a marker + log line when the call
    changes to LONG / SHORT (his updateEngine)
Only his drawing (canvas) and DOM writes are left out: the window draws the same things from this object's fields.
bot/test/oracle.check.mjs runs his JS and this file on the same trades and checks they make the same calls.
"""
import math
import time
from datetime import datetime, timezone

WINDOW_SEC = 900


class KalshiOracle:
    def __init__(self):
        self.spotPrice = None
        self.perpPrice = None
        self.strikePrice = None
        self.currentRound = None
        self.lastSignal = "SCANNING"
        self.trades = []       # { t, price, size, side }
        self.chartPoints = []  # { t, spot, twap }
        self.markers = []      # { t, price, type }
        self.log = []          # his log box, newest first: (stamp, msg, color)
        # what his DOM showed (cards, gates, signal box)
        self.cards = {}
        self.gates = {k: (False, "WAIT") for k in ("g1", "g2", "g3", "g4", "g5", "g6")}
        self.call, self.sub = "SCANNING", "Waiting for 6/6 gate alignment"

    def getRoundInfo(self, nowSec):
        start = math.floor(nowSec / WINDOW_SEC) * WINDOW_SEC
        left = max(0, (start + WINDOW_SEC) - nowSec)
        return start, left

    def logEvent(self, msg, color="#e2e8f0", now=None):
        stamp = datetime.fromtimestamp(time.time() if now is None else now, tz=timezone.utc).strftime("%H:%M:%S")
        self.log.insert(0, (stamp, msg, color))
        del self.log[200:]

    # 1. Coinbase Spot WebSocket: his ws.onmessage
    def on_coinbase(self, data, now=None):
        if data.get("type") == "match":
            p = float(data["price"])
            s = float(data["size"])
            side = "buy" if data["side"] == "sell" else "sell"  # taker side
            now = time.time() if now is None else now
            self.spotPrice = p

            start, _ = self.getRoundInfo(now)
            if self.currentRound != start:
                self.currentRound = start
                self.strikePrice = p
                self.markers.clear()
                self.lastSignal = "SCANNING"
                self.logEvent(f"New 15m Round! Strike Locked @ ${p:.2f}", "#f59e0b", now)

            self.trades.append({"t": now, "price": p, "size": s, "side": side})
            while self.trades and now - self.trades[0]["t"] > 120:
                self.trades.pop(0)

    # 2. Kraken Perpetual Futures WebSocket (Lead-Lag Oracle): his ws.onmessage
    def on_kraken(self, data):
        if data.get("feed") == "ticker" and data.get("last"):
            self.perpPrice = float(data["last"])

    def setGate(self, id, passed, label):
        self.gates[id] = (bool(passed), label)

    def updateEngine(self, now=None):
        now = time.time() if now is None else now

        if not self.spotPrice or not self.strikePrice:
            return

        _, left = self.getRoundInfo(now)
        self.cards["timer"] = f"{math.floor(left / 60):02d}:{math.floor(left % 60):02d}"

        # 60s Rolling TWAP
        twapTrades = [x for x in self.trades if now - x["t"] <= 60]
        twap60 = sum(x["price"] for x in twapTrades) / len(twapTrades) if twapTrades else self.spotPrice

        # 15s Order Flow Imbalance & Velocity
        recent = [x for x in self.trades if now - x["t"] <= 15]
        buyVol, sellVol = 0.0, 0.0
        for x in recent:
            if x["side"] == "buy": buyVol += x["size"]
            else: sellVol += x["size"]
        ofi = (buyVol - sellVol) / (buyVol + sellVol) if (buyVol + sellVol) > 0 else 0
        velocity = len(recent) / 15

        diff = self.spotPrice - self.strikePrice
        perpLead = (self.perpPrice - self.spotPrice) if self.perpPrice else 0

        # Update Metric Cards
        self.cards.update(spot=self.spotPrice, strike=self.strikePrice, diff=diff, twap=twap60, lead=perpLead,
                          ofi=ofi, velocity=velocity, left=left)

        # 6-Gate Confluence Logic
        g1 = left > 45 and left < 870
        g2Long = self.spotPrice > twap60 + 2
        g2Short = self.spotPrice < twap60 - 2
        g3Long = ofi > 0.28
        g3Short = ofi < -0.28
        g4Long = perpLead > 3
        g4Short = perpLead < -3
        g5 = velocity >= 6.0
        g6 = abs(diff) < 85
        self.setGate("g1", g1, "ACTIVE" if g1 else "LOCKED")
        self.setGate("g2", g2Long or g2Short, "ABOVE" if g2Long else ("BELOW" if g2Short else "FLAT"))
        self.setGate("g3", g3Long or g3Short, f"{ofi * 100:.0f}%")
        self.setGate("g4", g4Long or g4Short, f"{'+' if perpLead >= 0 else ''}${perpLead:.1f}")
        self.setGate("g5", g5, f"{velocity:.1f} tx/s")
        self.setGate("g6", g6, f"${abs(diff):.0f}")
        call = "SCANNING"
        if g1 and g5 and g6:
            if g2Long and g3Long and g4Long: call = "LONG (BUY YES)"
            elif g2Short and g3Short and g4Short: call = "SHORT (BUY NO)"
        self.call = call
        if "LONG" in call:
            self.sub = f"6/6 Bullish Gates @ ${self.spotPrice:.2f}"
        elif "SHORT" in call:
            self.sub = f"6/6 Bearish Gates @ ${self.spotPrice:.2f}"
        else:
            self.sub = "Waiting for 6/6 gate alignment"
        if call != "SCANNING" and call != self.lastSignal:
            self.markers.append({"t": now, "price": self.spotPrice, "type": "LONG" if "LONG" in call else "SHORT"})
            self.logEvent(f"SIGNAL: {call} @ ${self.spotPrice:.2f}", "#10b981" if "LONG" in call else "#ef4444", now)
        self.lastSignal = call
        # Push chart point
        self.chartPoints.append({"t": now, "spot": self.spotPrice, "twap": twap60})
        while len(self.chartPoints) > 300: self.chartPoints.pop(0)
        return call
