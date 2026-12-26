#!/usr/bin/env python3
"""STEP 1, data only (owner, Dec 23 2026 5:22 AM CT: "Step 1: Data ingestion only (Coinbase/Kraken WebSockets printing clean ticks)").

Live Bitcoin trades from Coinbase (BTC-USD) and Kraken (BTC/USD, its regular market, not futures), straight from each exchange's own
public websocket, no keys. One line per trade: time, exchange, BUY or SELL, price, size in BTC. No candles, no indicator, no calls.

Clean = every trade once, in order, none missing. Both exchanges number their trades: a number already seen is dropped, and when
numbers are skipped (the connection dropped for a moment) the missing trades are fetched from that exchange's trade list and printed
first. BUY = the buyer crossed the spread (Coinbase labels the resting order instead, so its label is flipped). Times are the
exchange's clock, not this computer's. Notes about the connection go to stderr, so stdout holds nothing but ticks.

    python3 model/ticks.py      prints until Ctrl-C
    ticks.start(f)              for the next steps: calls f(tick) for every clean trade, one at a time
"""
import json
import sys
import threading
import time
from collections import namedtuple
from datetime import datetime, timezone

import requests
import websocket

Tick = namedtuple("Tick", "time exchange side price size id")  # time = seconds on the exchange's clock
LOCK = threading.Lock()


def note(text):
    print(f"-- {text}", file=sys.stderr, flush=True)


def seconds(stamp):
    """2026-12-23T11:25:13.104177Z -> seconds, with any number of decimals"""
    whole, _, part = stamp.rstrip("Z").partition(".")
    return datetime.strptime(whole, "%Y-%m-%dT%H:%M:%S").replace(tzinfo=timezone.utc).timestamp() + float(f"0.{part or 0}")


class Stream:
    """one exchange: keeps its trades in number order, drops repeats, fetches skipped ones"""

    def __init__(self, name, url, subscribe, read, trade_list, on_tick):
        self.name, self.url, self.subscribe, self.read = name, url, subscribe, read
        self.trade_list, self.on_tick = trade_list, on_tick
        self.last, self.wait = None, 1

    def out(self, x):
        self.last, self.wait = x, 1
        with LOCK:
            self.on_tick(x)

    def take(self, x):
        if self.last and x.id <= self.last.id:
            return
        if self.last and x.id > self.last.id + 1:
            self.fill(x)
        self.out(x)

    def replay(self, xs):
        """trades the exchange repeats when a connection opens; the very first time they only mark where to start"""
        if self.last is None:
            self.last = xs[-1]
        else:
            for x in xs:
                self.take(x)

    def fill(self, x):
        """numbers were skipped before x: get those trades and hand them on first"""
        before, found = self.last, {}
        missing = x.id - before.id - 1
        for _ in range(4):  # the list can run a moment behind the live stream
            try:
                found.update((y.id, y) for y in self.trade_list(before, x) if before.id < y.id < x.id)
            except Exception as e:
                note(f"{self.name}: trade list failed ({type(e).__name__})")
            if len(found) == missing:
                break
            time.sleep(0.5)
        for i in sorted(found):
            self.out(found[i])
        note(f"{self.name}: {missing} trades skipped, {len(found)} recovered")

    def run(self):
        while True:
            ws = None
            try:
                ws = websocket.create_connection(self.url, timeout=10)  # both send a heartbeat every second: 10 s of silence = dead
                ws.send(json.dumps(self.subscribe))
                note(f"{self.name}: connected")
                while True:
                    self.read(self, json.loads(ws.recv()))
            except Exception as e:
                note(f"{self.name}: {type(e).__name__} {e}; reconnecting in {self.wait} s")
            finally:
                if ws:
                    ws.shutdown()
            time.sleep(self.wait)
            self.wait = min(30, self.wait * 2)  # back to 1 with the next trade


# ---------------- Coinbase ----------------
def coinbase_tick(m):
    return Tick(seconds(m["time"]), "Coinbase", "BUY" if m["side"] == "sell" else "SELL", float(m["price"]), float(m["size"]), int(m["trade_id"]))


def read_coinbase(s, m):
    kind = m.get("type")
    if kind == "match":
        s.take(coinbase_tick(m))
    elif kind == "last_match":
        s.replay([coinbase_tick(m)])
    elif kind == "error":
        raise RuntimeError(m.get("message"))


def coinbase_list(before, x):
    """newest first, 1000 a page, going back from trade x"""
    out, page = [], x.id
    for _ in range(10):
        r = requests.get("https://api.exchange.coinbase.com/products/BTC-USD/trades", params={"after": page, "limit": 1000}, timeout=8)
        r.raise_for_status()
        rows = [coinbase_tick(m) for m in r.json()]
        out += rows
        if not rows or rows[-1].id <= before.id + 1:
            break
        page = rows[-1].id
    return out


# ---------------- Kraken ----------------
def kraken_tick(m):
    return Tick(seconds(m["timestamp"]), "Kraken", m["side"].upper(), float(m["price"]), float(m["qty"]), int(m["trade_id"]))


def read_kraken(s, m):
    if m.get("channel") == "trade":
        xs = sorted(map(kraken_tick, m["data"]), key=lambda x: x.id)
        if m["type"] != "snapshot":
            for x in xs:
                s.take(x)
        elif xs:
            s.replay(xs)
    elif m.get("success") is False:
        raise RuntimeError(m.get("error"))


def kraken_list(before, x):
    """oldest first, up to 1000 trades from just before the last one seen"""
    r = requests.get("https://api.kraken.com/0/public/Trades", params={"pair": "XBTUSD", "since": int((before.time - 1) * 1e9), "count": 1000}, timeout=8)
    r.raise_for_status()
    rows = next(v for k, v in r.json()["result"].items() if k != "last")
    return [Tick(float(t), "Kraken", "BUY" if side == "b" else "SELL", float(p), float(q), int(n)) for p, q, t, side, _, _, n in rows]


EXCHANGES = (
    ("Coinbase", "wss://ws-feed.exchange.coinbase.com",
     {"type": "subscribe", "product_ids": ["BTC-USD"], "channels": ["matches", "heartbeat"]}, read_coinbase, coinbase_list),
    ("Kraken", "wss://ws.kraken.com/v2",
     {"method": "subscribe", "params": {"channel": "trade", "symbol": ["BTC/USD"], "snapshot": True}}, read_kraken, kraken_list),
)


def start(on_tick):
    for exchange in EXCHANGES:
        threading.Thread(target=Stream(*exchange, on_tick).run, daemon=True, name=exchange[0]).start()


def show(x):
    at = datetime.fromtimestamp(x.time).strftime("%H:%M:%S.%f")[:-3]
    print(f"{at}  {x.exchange:<8}  {x.side:<4}  {x.price:>9,.2f}  {x.size:.8f}", flush=True)


if __name__ == "__main__":
    start(show)
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        pass
