#!/usr/bin/env python3
"""STEP 3, signal and execution engine (owner, Dec 23 2026 6:17 AM CT: "Step 3: Signal & execution engine (combining Step 1 and Step 2)").

FAKE MONEY. Paper is the only way it can buy: there is no order code and no key in here.

Signal (Step 1's Coinbase trades -> 5-minute candles), once a round, 2 seconds after it starts:
  the last candle closed more than 2 ATR(14) under the 20 EMA -> UP, more than 2 ATR over it -> DOWN, else no call.
Execution (Step 2's order book):
  - buys only in the round's first minute, with this round's strike posted, at 55c or less. The calls were right about 57% of the time, so
    a dearer contract loses even when the signal works.
  - fills on the NEXT pull, about a second later, at the ask then, and only as many as are for sale. $50 a bet, one bet a round.
  - held to the end and paid on Kalshi's own result, Kalshi's taker fee taken off.
Kraken's trades come in with Step 1 but the signal doesn't use them: it was tested on Coinbase candles only.

    python3 model/engine.py [folder]     runs until Ctrl-C; bets are kept in folder/trades.jsonl (default ~/btc-engine)
"""
import json
import math
import os
import sys
import threading
import time
from datetime import datetime

import requests

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import market as M
import ticks as T

BAR, STRETCH, N_EMA, N_ATR = 300, 2.0, 20, 14
WAIT, WINDOW, MAX_ASK = 2.0, 60, 0.55
START, BET = 500.0, 50.0


def say(at, text):
    print(f"{datetime.fromtimestamp(at):%H:%M:%S}  {text}", flush=True)


def fee(n, p):
    """Kalshi's taker fee, rounded up to the cent"""
    return math.ceil(round(7 * n * p * (1 - p), 6)) / 100


def distance(candles):
    """how many ATR the last close is from the 20 EMA (minus = under). candles = [open, high, low, close], oldest first"""
    if len(candles) < 100:
        return None
    c = [x[3] for x in candles]
    tr = [candles[0][1] - candles[0][2]] + [max(h, p) - min(l, p) for (_, h, l, _), p in zip(candles[1:], c)]
    ema, atr = sum(c[:N_EMA]) / N_EMA, sum(tr[:N_ATR]) / N_ATR
    for x in c[N_EMA:]:
        ema += (x - ema) * 2 / (N_EMA + 1)
    for x in tr[N_ATR:]:
        atr += (x - atr) / N_ATR
    return (c[-1] - ema) / atr if atr > 0 else None


class Signal:
    """5-minute Coinbase candles, kept up to date by Step 1's trades"""

    def __init__(self):
        self.lock, self.bars, self.since, self.last = threading.Lock(), {}, None, 0.0

    def on_tick(self, x):
        if x.exchange != "Coinbase":
            return
        t = int(x.time // BAR) * BAR
        with self.lock:
            self.since, self.last = self.since or x.time, time.time()
            b = self.bars.get(t)
            if b is None:
                self.bars[t] = [x.price] * 4
            else:
                b[1], b[2], b[3] = max(b[1], x.price), min(b[2], x.price), x.price

    def history(self):
        """Coinbase's official closed candles (the last 25 hours)"""
        r = requests.get("https://api.exchange.coinbase.com/products/BTC-USD/candles", params={"granularity": BAR}, timeout=6)
        r.raise_for_status()
        now = time.time()
        with self.lock:
            self.bars.update({t: [o, h, l, c] for t, l, h, o, c, _ in r.json() if t + BAR <= now})
            for t in sorted(self.bars)[:-400]:
                del self.bars[t]

    def read(self, opens):
        """distance for the round that starts at `opens`, or None when the candles aren't complete"""
        end = int(opens) - BAR
        with self.lock:
            fresh = time.time() - self.last < 10
            whole = self.since is not None and self.since <= end and end in self.bars
        if not fresh:
            return None
        if not whole:  # started in the middle of that candle: take the official one
            self.history()
        with self.lock:
            run, t = [], end
            while t in self.bars:
                run.append(self.bars[t]); t -= BAR
        return distance(run[::-1])


class Paper:
    """the fake account; every bet is written down, so a restart carries on where it was"""

    def __init__(self, folder):
        os.makedirs(folder, exist_ok=True)
        self.file, self.cash, self.open, self.rounds, self.won, self.n = os.path.join(folder, "trades.jsonl"), START, {}, set(), 0, 0
        if os.path.exists(self.file):
            for line in open(self.file):
                if line.strip():
                    self.book(json.loads(line))

    def book(self, e):
        if e["what"] == "buy":
            self.cash -= e["cost"]; self.open[e["ticker"]] = e; self.rounds.add(e["ticker"])
        else:
            self.cash += e["paid"]; self.open.pop(e["ticker"], None); self.n += 1; self.won += e["won"]

    def write(self, e):
        with open(self.file, "a") as f:
            f.write(json.dumps(e) + "\n")
        self.book(e)

    def buy(self, q, side, z):
        ask, size = (q.up_ask, q.up_size) if side == "UP" else (q.down_ask, q.down_size)
        n = min(int(min(BET, self.cash) / (ask + 0.07 * ask * (1 - ask)) + 1e-9), int(size))
        if n < 1:
            return None
        e = {"what": "buy", "at": round(q.time, 1), "ticker": q.ticker, "side": side, "n": n, "ask": ask, "fee": fee(n, ask),
             "cost": round(n * ask + fee(n, ask), 2), "strike": q.strike, "closes": q.closes, "atr": round(z, 2)}
        self.write(e)
        return e

    def settle(self, ticker, result):
        b = self.open[ticker]
        won = result == ("yes" if b["side"] == "UP" else "no")
        e = {"what": "result", "at": round(time.time(), 1), "ticker": ticker, "result": result, "won": won, "paid": float(b["n"] if won else 0),
             "profit": round((b["n"] if won else 0) - b["cost"], 2)}
        self.write(e)
        return e


class Engine:
    def __init__(self, folder):
        self.signal, self.paper = Signal(), Paper(folder)
        self.round, self.side, self.z, self.ready, self.told = None, None, None, False, None

    def why(self, q):
        """None = buy; else what stops it"""
        ask = q.up_ask if self.side == "UP" else q.down_ask
        if q.strike is None:
            return "Kalshi hasn't posted the strike"
        if ask is None:
            return f"nobody is selling {self.side}"
        if ask > MAX_ASK:
            return f"{self.side} costs {ask * 100:.0f}¢, the limit is {MAX_ASK * 100:.0f}¢"
        return None

    def on_quote(self, q):
        age = q.time - q.opens
        if q.ticker != self.round:
            if age < WAIT:
                return
            self.round, self.side, self.ready, self.told = q.ticker, None, False, None
            if q.ticker in self.paper.rounds:
                return
            if age > WINDOW:
                say(q.time, "joined in the middle of a round, waiting for the next one")
                return
            self.z = self.signal.read(q.opens)
            if self.z is None:
                say(q.time, "no call: Coinbase's candles aren't complete")
                return
            self.side = "UP" if self.z < -STRETCH else "DOWN" if self.z > STRETCH else None
            say(q.time, f"{'CALL ' + self.side if self.side else 'no call'}: closed {abs(self.z):.1f} ATR {'over' if self.z > 0 else 'under'} the middle (needs {STRETCH:g})")
            return  # a call buys at a later pull, never at the price it was made on
        if not self.side or q.ticker in self.paper.rounds:
            return
        if age > WINDOW:
            say(q.time, "no bet: " + (self.told or "out of time")); self.side = None
            return
        stop = self.why(q)
        if stop:
            if stop.split(" costs")[0] != (self.told or "").split(" costs")[0]:
                say(q.time, f"waiting: {stop}")
            self.told = stop
            return
        b = self.paper.buy(q, self.side, self.z)
        if b:
            say(q.time, f"PAPER BUY {b['side']}: {b['n']} at {b['ask'] * 100:.0f}¢ = ${b['cost']:.2f} with the fee, strike ${q.strike:,.2f}")

    def settle_loop(self):
        while True:
            for t, b in list(self.paper.open.items()):
                if time.time() < b["closes"] + 3:
                    continue
                try:
                    r = requests.get(f"{M.API}/markets/{t}", timeout=5)
                    r.raise_for_status()
                    result = r.json()["market"].get("result")
                    if result in ("yes", "no"):
                        e, p = self.paper.settle(t, result), self.paper
                        say(time.time(), f"{'WON' if e['won'] else 'LOST'} ${abs(e['profit']):.2f} on {b['side']}. Fake balance ${p.cash:,.2f}, {p.won} of {p.n} right")
                except Exception as x:
                    M.note(f"result: {type(x).__name__}, trying again")
            time.sleep(5)

    def start(self):
        for n in range(5):
            try:
                self.signal.history()
                break
            except Exception as x:
                M.note(f"candles: {type(x).__name__}, trying again"); time.sleep(2)
        T.start(self.signal.on_tick)
        M.start(self.on_quote)
        threading.Thread(target=self.settle_loop, daemon=True, name="results").start()


if __name__ == "__main__":
    E = Engine(os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else "~/btc-engine"))
    say(time.time(), f"FAKE MONEY. Balance ${E.paper.cash:,.2f}, {E.paper.won} of {E.paper.n} right so far")
    E.start()
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        pass
