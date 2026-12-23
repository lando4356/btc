#!/usr/bin/env python3
"""STEP 2, market fetcher only (owner, Dec 23 2026 5:39 AM CT: "Step 2: Market fetcher only (pulling active Kalshi contract strikes and
order book asks)").

Kalshi's live Bitcoin 15-minute round (KXBTC15M), from Kalshi's public API, no key: its strike, the time left, and what it costs to buy
each side right now, with how many contracts are for sale at that price. No Bitcoin price, no indicator, no calls, no orders.

  - Asks come from the order book, never from the market list (its prices run behind). The book only holds bids, so
    the UP (YES) ask = $1 - the best DOWN (NO) bid, and the other way round.
  - The strike is only ever this round's own. Until Kalshi has posted it, it is None, never the last round's.
  - The next round is looked up before it opens (Kalshi's "open" list shows it 10+ s late); its strike comes about 5 s in.
  - One pull a second. If a pull fails, nothing is handed on: an old price is never passed off as a live one.

    python3 model/market.py     prints a line each time something changes, until Ctrl-C
    market.start(f)             for the next steps: calls f(quote) after every good pull
"""
import sys
import threading
import time
from collections import namedtuple
from datetime import datetime

import requests

API = "https://api.elections.kalshi.com/trade-api/v2"
SERIES = "KXBTC15M"
EVERY = 1.0  # seconds between pulls

# asks in dollars, None = nobody is selling that side; time = when the book was read, opens / closes = the round, all in seconds
Quote = namedtuple("Quote", "time ticker strike opens closes up_ask up_size down_ask down_size")


def note(text):
    print(f"-- {text}", file=sys.stderr, flush=True)


def seconds(stamp):
    return datetime.fromisoformat(stamp.replace("Z", "+00:00")).timestamp()


def pick(markets, now):
    """the round being played right now, or None between rounds"""
    live = [m for m in markets if seconds(m["open_time"]) <= now < seconds(m["close_time"])]
    return min(live, key=lambda m: m["close_time"]) if live else None


def asks(book):
    """order book -> ((up ask, size), (down ask, size)); each ask is the other side's best bid turned around"""
    def best(rows):
        rows = [(float(p), float(n)) for p, n in rows or [] if float(n) > 0]
        return max(rows) if rows else None
    b = book["orderbook_fp"]
    yes, no = best(b.get("yes_dollars")), best(b.get("no_dollars"))
    turn = lambda bid: (round(1 - bid[0], 4), bid[1]) if bid else (None, 0.0)
    return turn(no), turn(yes)


class Fetcher:
    def __init__(self, on_quote):
        self.on_quote, self.web, self.known = on_quote, requests.Session(), []

    def get(self, path, **params):
        r = self.web.get(API + path, params=params, timeout=5)
        r.raise_for_status()
        return r.json()

    def pull(self):
        now = time.time()
        if not any(seconds(m["open_time"]) > now for m in self.known):  # this round and the next: Kalshi's "open" list shows a new round 10+ s late
            self.known = self.get("/markets", series_ticker=SERIES, min_close_ts=int(now), max_close_ts=int(now) + 1900, limit=20)["markets"]
        m = pick(self.known, now)
        if m is None:
            return
        if m.get("floor_strike") is None:
            m.update(self.get(f"/markets/{m['ticker']}")["market"])
        up, down = asks(self.get(f"/markets/{m['ticker']}/orderbook"))
        strike, now = m.get("floor_strike"), time.time()
        if now < seconds(m["close_time"]):
            self.on_quote(Quote(now, m["ticker"], None if strike is None else float(strike), seconds(m["open_time"]), seconds(m["close_time"]), *up, *down))

    def run(self):
        wait = EVERY
        while True:
            t = time.time()
            try:
                self.pull()
                wait = EVERY
            except Exception as e:
                wait = min(30, wait * 2)  # slow down when Kalshi says no
                note(f"Kalshi: {type(e).__name__} {str(e)[:90]}; next try in {wait:.0f} s")
            time.sleep(max(0, wait - (time.time() - t)))


def start(on_quote):
    threading.Thread(target=Fetcher(on_quote).run, daemon=True, name="Kalshi").start()


def show(q, last=[None]):
    if q[1:] == last[0]:
        return
    last[0] = q[1:]
    left = int(q.closes - q.time)
    side = lambda ask, n: "none for sale" if ask is None else f"{ask * 100:4.1f}¢ x {n:,.0f}"
    strike = "not posted yet" if q.strike is None else f"${q.strike:,.2f}"
    print(f"{datetime.fromtimestamp(q.time):%H:%M:%S}  {left // 60:2d}:{left % 60:02d} left  strike {strike}  UP {side(q.up_ask, q.up_size)}  DOWN {side(q.down_ask, q.down_size)}", flush=True)


if __name__ == "__main__":
    start(show)
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        pass
