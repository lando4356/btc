"""Live predictor for Kalshi's 15-minute BTC market (KXBTC15M), with paper trading.

It reads public prices only. It has no Kalshi login and contains no code that can place an order.

Usage: python bot.py            run it (Ctrl+C to stop)
       python bot.py --report   show how its predictions and paper trades have done
"""
from __future__ import annotations

import asyncio
import csv
import fcntl
import json
import math
import ssl
import sys
import time
import tomllib
from collections import deque
from datetime import datetime
from pathlib import Path

import certifi
import httpx
import numpy as np
import websockets

from data import COINBASE, KALSHI, SERIES, get, iso, num, ts
from engine import Engine, edges
from features import NEED, Tape
from model import fee, sigmoid

HERE = Path(__file__).parent
PREDICTIONS, TRADES, MEMORY = HERE / "predictions.csv", HERE / "paper_trades.csv", HERE / ".open.json"
PRED_COLS = ["time", "ticker", "minute", "btc", "strike", "quantum", "weighed", "bid", "ask", "result"]
TRADE_COLS = ["time", "ticker", "minute", "side", "shown", "paid", "contracts", "fee", "edge", "result", "pnl"]
STALE_AFTER = 5   # seconds without a word from Coinbase or Kalshi before predictions stop
QUIET = 15        # the same, counted from Coinbase's last trade: a line that is up can still carry a frozen price
SKEW = 5          # predictions stop when this Mac's clock and Coinbase's are further apart than this (seconds)
DEAD = 60         # no trade for this long although the line is up: connect again (seconds)
SILENCE = 300     # nothing heard for this long (Mac asleep, no internet) means prices and strikes have to be loaded again
CHEAPEST, DEAREST = 0.02, 0.98  # no calls outside these prices: they were left out of the tests
EXTRA = 420       # more minutes of history, so the chart can replay the last few hours
FILL_DELAY = 15   # a paper trade pays the price 15 seconds after the call, because a person needs time to act
GIVE_UP = 58      # no usable price this many seconds after the call: it counts as missed
FORGET = 3 * 86400  # unfinished business older than this is dropped at startup
CALL_KEYS = {"t", "ticker", "open", "close", "side", "price", "edge", "minute", "paid", "contracts", "fee", "result", "pnl", "live"}
BASIS_N = 9       # windows used for the usual gap between Coinbase and Kalshi's index
MAX_GAP = 150     # a bigger gap than this (dollars) means the target or the price is wrong


def load_settings() -> dict:
    s = tomllib.loads((HERE / "settings.toml").read_text())
    problems = []
    if not isinstance(s.get("paper_contracts"), int) or not 1 <= s["paper_contracts"] <= 100_000:
        problems.append("paper_contracts must be a whole number, 1 or more")
    if not 0 <= s.get("min_edge", -1) < 0.5:
        problems.append("min_edge must be between 0 and 0.5")
    if not 1 <= s.get("first_minute", 0) <= s.get("last_minute", 0) <= 14:
        problems.append("first_minute and last_minute must be between 1 and 14, in order")
    if problems:
        sys.exit("settings.toml needs fixing:\n  " + "\n  ".join(problems))
    return s


def append(path: Path, cols: list[str], row: list) -> None:
    """Add a row to one of our records. A file with other columns, or one another program has rewritten, is set aside and never deleted."""
    first = last = b""
    if path.exists() and path.stat().st_size:
        with path.open("rb") as f:
            first = f.readline().strip()
            f.seek(-1, 2)
            last = f.read(1)
        if first != ",".join(cols).encode():
            path.rename(path.with_name(f"{path.stem}-old-{int(time.time())}.csv"))
            first = b""
    with path.open("a", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        if not first:
            w.writerow(cols)
        elif last != b"\n":                 # the last row was cut off, for example by a power cut
            f.write("\r\n")
        w.writerow(row)


def records(path: Path, numbers: tuple[str, ...]) -> list[dict]:
    """The finished rows of one of our records. Damaged rows are skipped, so one bad line can't take the page down."""
    good = []
    if path.exists():
        with path.open(encoding="utf-8-sig", errors="replace", newline="") as f:
            try:
                for r in csv.DictReader(f):
                    try:
                        x = {k: float(r[k]) for k in numbers}
                    except (KeyError, TypeError, ValueError):
                        continue
                    if r.get("result") in ("yes", "no") and r.get("ticker") and all(map(math.isfinite, x.values())):
                        good.append(r | x)
            except csv.Error:
                pass
    return good


def order_fee(price: float, contracts: int) -> float:
    """Kalshi's taker fee for one order, rounded up to a hundredth of a cent as Kalshi does for accounts opened on its own app or website.
    (Accounts with a broker are rounded up to a whole cent: docs.kalshi.com/getting_started/fee_rounding)"""
    return math.ceil(round(fee(price) * contracts * 10_000, 4)) / 10_000


class Bot:
    def __init__(self, settings: dict):
        self.s, self.engine = settings, Engine.load()
        self.rows: dict[int, list] = {}      # finished minutes: start -> [start, low, high, open, close, volume]
        self.building: list | None = None    # the minute in progress
        self.closed = 0                      # the last minute finished from the feed
        self.partial = True                  # True until we've listened to a minute from its start
        self.price, self.heard = 0.0, 0.0    # last price, and when Coinbase last sent anything at all
        self.traded, self.lag = 0.0, 0.0     # when the last trade happened, and how long it took to reach us
        self.behind, self.breaks = False, 0  # history has a hole and is being loaded again; how many long silences there have been
        self.done: tuple | None = None       # the last (window, minute) acted on
        self.offline = False                 # Kalshi's window list can't be reached
        self.last_minute: deque = deque()    # (time, price) once a second, for the closing average
        self.market: dict | None = None
        self.strikes: dict[int, float] = {}
        self.unsettled: list[dict] = []      # predictions waiting for a result
        self.note = ""
        # Kept for the chart (chart.py):
        self.view: dict | None = None        # the latest prediction, or None when there isn't one
        self.minutes: dict[int, tuple] = {}  # minute -> (quantum, bid, ask, weighed)
        self.targets: dict[int, float] = {}  # window open -> target
        self.calls: list[dict] = []          # every call. paid is None until it is filled, result until it is settled
        self.settled: list[dict] = []        # windows that have closed, newest 15 hours
        self.reread = ""                     # the window at whose start the strikes before it were read again

    # ---- memory -------------------------------------------------------------------------------------------
    def save(self) -> None:
        """Remember unfinished business, so stopping and starting neither calls a window twice nor forgets a paper trade."""
        live = [c for c in self.calls if c["live"]][-60:]
        spare = MEMORY.with_suffix(".tmp")
        spare.write_text(json.dumps({"calls": live, "unsettled": self.unsettled}))
        spare.replace(MEMORY)

    def load(self) -> None:
        if not MEMORY.exists():
            return
        try:
            d, since = json.loads(MEMORY.read_text()), time.time() - FORGET
            calls = [c for c in d["calls"] if CALL_KEYS <= c.keys() and c["t"] > since]
            self.calls, self.unsettled = calls, [x for x in d["unsettled"] if {"ticker", "close", "row"} <= x.keys() and x["close"] > since]
        except (ValueError, KeyError, TypeError, AttributeError) as e:
            self.say(f"Couldn't read {MEMORY.name} ({type(e).__name__}), so calls made before this start are not remembered.")

    # ---- prices -------------------------------------------------------------------------------------------
    def tick(self, t: float, price: float, size: float) -> None:
        if t >= self.traded:                 # trades can arrive out of order
            self.price, self.traded = price, t
        m = int(t) // 60 * 60
        if m <= self.closed:                 # a straggler from a minute that is already finished
            return
        if self.building and m > self.building[0]:
            if not self.partial:
                self.rows.setdefault(self.building[0], self.building)
            self.closed, self.building, self.partial = self.building[0], None, False
        if self.building is None:
            self.building = [m, price, price, price, price, 0.0]
        elif m < self.building[0]:
            return
        b = self.building
        b[1], b[2], b[4], b[5] = min(b[1], price), max(b[2], price), price, b[5] + size

    def close_minute(self, now: float) -> None:
        """Finish the candle on the clock instead of waiting for the next minute's first trade."""
        if self.building and now >= self.building[0] + 60.5:
            if not self.partial and now - self.heard < 1.5:      # a line that hangs may still hold trades of this minute
                self.rows.setdefault(self.building[0], self.building)
            self.closed, self.building, self.partial = self.building[0], None, False

    async def feed(self) -> None:
        ctx = ssl.create_default_context(cafile=certifi.where())
        sub = json.dumps({"type": "subscribe", "product_ids": ["BTC-USD"], "channels": ["matches", "heartbeat"]})
        while True:
            try:
                async with websockets.connect("wss://ws-feed.exchange.coinbase.com", ssl=ctx) as ws:
                    await ws.send(sub)
                    joined = time.time()
                    async for raw in ws:
                        d, now = json.loads(raw), time.time()
                        if self.heard and now - self.heard > SILENCE:
                            self.behind, self.breaks = True, self.breaks + 1
                        self.heard = now
                        if now - max(joined, self.traded) > DEAD:
                            raise OSError("no trades")
                        if d.get("type") not in ("match", "last_match"):
                            continue
                        t = datetime.fromisoformat(d["time"]).timestamp()
                        if d["type"] == "match":
                            self.lag = self.heard - t
                            self.tick(t, float(d["price"]), float(d["size"]))
                        else:                # the trade before we joined: a price, but not part of a candle we saw
                            self.price, self.traded = float(d["price"]), t
            except (OSError, websockets.WebSocketException, asyncio.TimeoutError) as e:
                self.say(f"   {datetime.now():%H:%M:%S} Coinbase feed dropped ({type(e).__name__}), reconnecting")
            finally:
                self.building, self.partial = None, True  # incomplete minute; the official candle fills it in
            await asyncio.sleep(2)

    async def candles(self, client: httpx.AsyncClient, minutes: int) -> None:
        """Load official candles. They replace the ones built from the live feed, unless they hold less trading than we heard
        ourselves: Coinbase's cache sometimes hands out a candle saved before its minute was over."""
        now = int(time.time()) // 60 * 60
        for start in range(now - minutes * 60, now, 300 * 60):
            for _ in range(3):               # an empty answer is asked for again: it would leave a hole that nothing fills
                got = await get(client, f"{COINBASE}/products/BTC-USD/candles",
                                {"granularity": 60, "start": iso(start), "end": iso(min(start + 299 * 60, now))})
                if got:
                    break
                await asyncio.sleep(2)
            for r in got:
                if r[0] + 60 <= now and r[5] >= self.rows.get(int(r[0]), r)[5]:
                    self.rows[int(r[0])] = list(r)
            await asyncio.sleep(0.2)
        for old in [k for k in self.rows if k < now - (NEED + EXTRA) * 60]:
            del self.rows[old]

    async def refresh_candles(self, client: httpx.AsyncClient) -> None:
        """At 25 seconds past each minute, check the last two hours against the official record. If we didn't hear all of the minute
        that just ended, do it at 4 seconds too. After a long silence, load everything again."""
        ended = int(time.time()) // 60 * 60                      # at the start, look at the minute before it first: it may not have been out yet
        while True:
            for at in (ended + 4, ended + 25):
                while time.time() < at and not self.behind:      # in short steps, because sleep() stands still while the Mac is asleep
                    await asyncio.sleep(min(1.0, max(at - time.time(), 0.05)))
                try:
                    if self.behind:
                        breaks = self.breaks
                        await self.candles(client, NEED + EXTRA)
                        await self.past_strikes(client)
                        self.behind = self.breaks != breaks      # another long silence meanwhile: load once more
                        break                                    # start on the next minute afresh, so its 4-second check isn't skipped
                    elif at > ended + 4 or ended - 60 not in self.rows:
                        await self.candles(client, 120)
                except RuntimeError as e:
                    self.say(f"   {datetime.now():%H:%M:%S} Coinbase candles: {str(e)[:120]}")
                    await asyncio.sleep(3)
            ended = int(time.time()) // 60 * 60 + 60

    # ---- Kalshi -------------------------------------------------------------------------------------------
    async def windows(self, client: httpx.AsyncClient) -> None:
        """Finds the current window and its strike. Never use this listing's prices: Kalshi's cache can leave
        them 40 seconds behind, which looks exactly like a bargain. Prices come from book() instead."""
        while True:
            try:
                d = await get(client, f"{KALSHI}/markets", {"series_ticker": SERIES, "status": "open", "limit": 5})
                now = time.time()
                self.offline = False
                for m in d["markets"]:
                    start, end, strike = ts(m["open_time"]), ts(m["close_time"]), num(m.get("floor_strike"))
                    if not start <= now < end or not 0 < strike < math.inf:
                        continue
                    if not self.market or self.market["ticker"] != m["ticker"]:
                        self.market = {"ticker": m["ticker"], "open": start, "close": end, "strike": strike,
                                       "bid": 0.0, "ask": 1.0, "bid_size": 0.0, "ask_size": 0.0, "seen": 0.0}
                    self.market["strike"] = self.strikes[start] = strike      # every time, in case Kalshi corrects it
            except RuntimeError as e:
                self.offline = True
                self.say(f"   {datetime.now():%H:%M:%S} Kalshi's window list: {str(e)[:120]}")
            await asyncio.sleep(3)

    async def book(self, client: httpx.AsyncClient) -> None:
        """Best live bid and ask for the current window, about once a second."""
        while True:
            m = self.market
            if m and time.time() < m["close"]:
                asked = time.time()
                try:
                    r = await client.get(f"{KALSHI}/markets/{m['ticker']}/orderbook", params={"depth": 1})
                    if r.status_code == 200 and float(r.headers.get("age", 0)) < 2:
                        b = r.json()["orderbook_fp"]
                        yes, no = b.get("yes_dollars") or [], b.get("no_dollars") or []
                        # An offer to buy NO at 40c is the same thing as an offer to sell YES at 60c.
                        got = {"bid": num(yes[-1][0]) if yes else 0.0, "bid_size": num(yes[-1][1]) if yes else 0.0,
                               "ask": round(1 - num(no[-1][0]), 4) if no else 1.0, "ask_size": num(no[-1][1]) if no else 0.0}
                        if all(map(math.isfinite, got.values())):
                            m.update(got, seen=asked)
                    elif r.status_code == 429:
                        await asyncio.sleep(3)
                except (httpx.HTTPError, LookupError, TypeError, AttributeError, ValueError):
                    pass    # no usable answer: the last price turns stale in a few seconds and predictions stop
            await asyncio.sleep(1)

    async def past_strikes(self, client: httpx.AsyncClient) -> None:
        """Strikes of the last 15 hours, which the target needs. Asked for by closing time: for some seconds a window that has just closed isn't
        on Kalshi's list of settled ones, and without its strike the target would be off by a dollar or two for the next nine windows."""
        now = int(time.time())
        d = await get(client, f"{KALSHI}/markets", {"series_ticker": SERIES, "min_close_ts": now - 60 * 900, "max_close_ts": now, "limit": 100})
        self.settled = d["markets"]
        for m in d["markets"]:
            if num(m.get("floor_strike")) > 0:
                self.strikes[ts(m["open_time"])] = num(m["floor_strike"])

    async def look_back(self, client: httpx.AsyncClient) -> None:
        """Reads the strikes before each new window once more, in case one was missed during an outage. A job of its own, so that a slow
        answer never holds up the window itself."""
        while True:
            m = self.market
            if m and self.reread != m["ticker"]:
                await self.past_strikes(client)
                self.reread = m["ticker"]
            await asyncio.sleep(3)

    async def settle(self, client: httpx.AsyncClient) -> None:
        while True:
            await asyncio.sleep(10)
            open_calls = [c for c in self.calls if c["live"] and c["result"] is None]
            for ticker in {x["ticker"] for x in self.unsettled + open_calls if time.time() > x["close"] + 15}:
                try:
                    result = (await get(client, f"{KALSHI}/markets/{ticker}"))["market"]["result"]
                except (RuntimeError, LookupError, TypeError):
                    continue
                if result in ("yes", "no"):
                    self.finish(ticker, result)

    def finish(self, ticker: str, result: str) -> None:
        """Write a finished window into the record."""
        for x in [x for x in self.unsettled if x["ticker"] == ticker]:
            append(PREDICTIONS, PRED_COLS, x["row"] + [result])      # first on disk, then off the list: a full disk must not lose it
            self.unsettled.remove(x)
        for c in self.calls:
            if c["ticker"] != ticker or not c["live"] or c["result"] is not None:
                continue
            if c["paid"] is None:
                c["result"] = "missed"
                continue
            pnl = c["contracts"] * ((c["side"].lower() == result) - c["paid"]) - c["fee"]
            append(TRADES, TRADE_COLS, [f"{datetime.fromtimestamp(c['t']):%Y-%m-%d %H:%M:%S}", ticker, c["minute"], c["side"], f"{c['price']:.3f}",
                                        f"{c['paid']:.3f}", c["contracts"], f"{c['fee']:.4f}", f"{c['edge']:.4f}", result, f"{pnl:.4f}"])
            c["result"], c["pnl"] = result, pnl
            self.say(f"   PAPER RESULT {ticker}: bought {c['side']}, settled {result.upper()}, {'+' if c['pnl'] >= 0 else '-'}${abs(c['pnl']):.2f}")
        self.save()

    # ---- prediction ---------------------------------------------------------------------------------------
    def price_is_live(self, at: float) -> bool:
        return self.price > 0 and at - self.heard <= STALE_AFTER and at - self.traded <= QUIET

    def predict(self, at: float) -> dict | None:
        """Returns the current view, or None (with self.note set) when the inputs can't be trusted."""
        m = self.market
        if self.behind:
            self.note = "catching up after a break"
            return None
        if not m or at >= m["close"]:
            self.note = "can't reach Kalshi, trying again" if self.offline else "waiting for Kalshi to open the next window"
            return None
        if not self.price_is_live(at):
            self.note = "Coinbase price is stale, not predicting"
            return None
        if abs(self.lag) > SKEW:
            self.note = f"this Mac's clock and Coinbase's are {abs(self.lag):.0f} seconds apart, not predicting"
            return None
        if at - m["seen"] > STALE_AFTER:
            self.note = "Kalshi quotes are stale, not predicting"
            return None
        tp = self.tape()
        known = int(at) // 60 * 60
        i = int(tp.index(known))
        fresh = i < tp.n
        if not fresh:  # for the first seconds of a minute, keep showing odds from the minute before, but call nothing from them
            if i > tp.n or at - known > 5:
                self.note = "waiting for the last minute's candle"
                return None
            i, known = i - 1, known - 60
        if i < NEED or not tp.btc.good(i):
            self.note = "not enough recent price history yet"
            return None
        target = self.target_for(tp, m["open"])
        if target is None:
            self.note = "strike doesn't line up with Coinbase, skipping this window"
            return None
        left = m["close"] - at
        expected = self.price
        if left < 60:  # part of the closing average is already fixed
            fixed = [p for t, p in self.last_minute if t >= m["close"] - 60]
            if fixed:
                expected = (np.mean(fixed) * (60 - left) + self.price * left) / 60
        self.note = ""
        return {**m, "left": left, "target": target, "fresh": fresh,
                **self.odds(self.tape(known - 60, self.price), i, at, expected, target, left, m["bid"], m["ask"])}

    def tape(self, minute: int | None = None, price: float = 0.0) -> Tape:
        """Finished candles. Given a minute, its close is moved to the current price, so every signal is up to the second."""
        rows = np.array([self.rows[k] for k in sorted(self.rows)], dtype=float)
        if minute is not None:
            r = rows[rows[:, 0] == minute]
            if len(r):
                rows[rows[:, 0] == minute] = [minute, min(r[0, 1], price), max(r[0, 2], price), r[0, 3], price, r[0, 5]]
        return Tape(rows)

    def target_for(self, tp: Tape, start: int) -> float | None:
        """The window's strike, moved to Coinbase's price level using the usual gap between the two: the middle one of the last nine.
        Strikes that can't be right are passed over. Kalshi has published some that were off by a factor of 10,000."""
        gaps = {}
        for o, strike in sorted(self.strikes.items()):
            j = int(tp.index(o))
            if o <= start and 0 <= j < tp.n and tp.btc.real[j] and abs(strike - tp.btc.mid4[j]) < MAX_GAP:
                gaps[o] = strike - tp.btc.mid4[j]
        return self.strikes[start] - float(np.median(list(gaps.values())[-BASIS_N:])) if start in gaps else None

    def odds(self, tp: Tape, i: int, at: float, expected: float, target: float, left: float, bid: float, ask: float) -> dict:
        r = self.engine.read(tp, i, int(at), math.log(expected / target), left)
        quantum = float(r["quantum"][0])
        two_sided = 0 < bid < ask < 1 and ask - bid <= 0.10
        weighed = float(self.engine.weigh(quantum, (bid + ask) / 2, 15 - left / 60)) if two_sided else None
        p = float(sigmoid(quantum))
        return {"quantum": p, "plain": float(sigmoid(r["plain"][0])), "weighed": weighed, "two_sided": two_sided,
                "push": [float(x) * p * (1 - p) for x in r["push"][0]], "link": [float(x) for x in r["link"][0]],
                "typical": float(r["typical"][0] * expected)}

    def best_side(self, v: dict) -> tuple[str, float, float] | None:
        """The better side to buy at the current prices, with its cost and expected profit after the fee."""
        if not v["two_sided"] or v["weighed"] is None:
            return None
        yes, no = edges(v["weighed"], v["bid"], v["ask"])
        return ("YES", v["ask"], yes) if yes >= no else ("NO", round(1 - v["bid"], 4), no)

    def line(self, v: dict) -> str:
        side = self.best_side(v)
        prob = v["quantum"]
        call = f"UP {prob:.0%}" if prob >= 0.5 else f"DOWN {1 - prob:.0%}"
        odds = f"{v['bid'] * 100:.0f}-{v['ask'] * 100:.0f}c" if v["two_sided"] else "no quote"
        edge = f"{side[0]} {side[2] * 100:+.1f}c" if side else "-"
        return (f"{datetime.now():%H:%M:%S}  {int(v['left'] // 60):2d}:{int(v['left'] % 60):02d} left  "
                f"BTC {self.price:,.0f} vs {v['target']:,.0f}  quantum {call:8s}  Kalshi UP {odds:9s}  best edge {edge}")

    def on_minute(self, v: dict, minute: int) -> None:
        """Runs right after each minute ends, the moment the tests measured. This is where LONG and SHORT are called."""
        now = f"{datetime.now():%Y-%m-%d %H:%M:%S}"
        self.say(self.line(v))
        self.minutes[v["open"] + 60 * minute] = (v["quantum"], v["bid"], v["ask"], v["weighed"])
        weighed = "" if v["weighed"] is None else f"{v['weighed']:.4f}"
        self.unsettled.append({"ticker": v["ticker"], "close": v["close"], "row": [
            now, v["ticker"], minute, f"{self.price:.2f}", v["strike"], f"{v['quantum']:.4f}", weighed, v["bid"], v["ask"]]})
        side, called = self.best_side(v), any(c["live"] and c["ticker"] == v["ticker"] for c in self.calls)
        if (side and not called and side[2] > self.s["min_edge"] and CHEAPEST < side[1] < DEAREST
                and self.s["first_minute"] <= minute <= self.s["last_minute"]):
            call = {"t": time.time(), "ticker": v["ticker"], "open": v["open"], "close": v["close"], "side": side[0], "price": side[1], "edge": side[2],
                    "minute": minute, "paid": None, "contracts": 0, "fee": 0.0, "result": None, "pnl": None, "live": True}
            self.calls.append(call)
            self.say(f"   {'LONG' if side[0] == 'YES' else 'SHORT'}: buy {side[0]} at {side[1] * 100:.1f}c (expected edge {side[2] * 100:.1f}c)")
            self.on_call(call)
        self.save()

    def try_fill(self, v: dict) -> None:
        """Pay for the call at the price showing 15 seconds later, wherever it has moved. That is how the calls were tested."""
        c = next((c for c in reversed(self.calls) if c["live"] and c["paid"] is None and c["result"] is None), None)
        if not c:
            return
        late = v["seen"] - c["t"]
        if v["ticker"] != c["ticker"] or late > GIVE_UP:
            c["result"] = "missed"
            self.save()
            self.say("   No paper trade: Kalshi showed no usable price in time")
            return
        if late < FILL_DELAY or not v["two_sided"]:
            return
        price = v["ask"] if c["side"] == "YES" else round(1 - v["bid"], 4)
        contracts = int(min(self.s["paper_contracts"], v["ask_size"] if c["side"] == "YES" else v["bid_size"]))
        if contracts < 1:
            return
        c.update(paid=price, contracts=contracts, fee=order_fee(price, contracts))
        self.save()
        self.say(f"   PAPER TRADE: {contracts} x {c['side']} at {price * 100:.1f}c, {late:.0f} seconds after the call (fee ${c['fee']:.2f})")

    def on_call(self, call: dict) -> None:
        """Hook for chart.py."""

    # ---- running ------------------------------------------------------------------------------------------
    def say(self, text: str) -> None:
        try:
            print(f"\r\033[K{text}" if sys.stdout.isatty() else text, flush=True)
        except OSError:                      # the log is on a full disk, or nobody is reading it any more
            pass

    async def keep(self, job, *args) -> None:
        """Runs one of the jobs for good. A bad answer from Kalshi or Coinbase must never stop the whole program."""
        while True:
            try:
                await job(*args)
            except Exception as e:           # deliberately everything. Ctrl+C is not an Exception and still stops the program
                if job.__name__ == "loop":
                    self.view, self.note = None, "something went wrong, trying again"
                self.say(f"   {datetime.now():%H:%M:%S} Problem in {job.__name__} ({type(e).__name__}: {str(e)[:120]}). Trying again.")
            await asyncio.sleep(3)

    async def loop(self) -> None:
        while True:
            now = time.time()
            self.close_minute(now)
            if self.price and now - self.heard < 1.5:
                self.last_minute.append((now, self.price))
                while self.last_minute and self.last_minute[0][0] < now - 75:
                    self.last_minute.popleft()
            v = self.view = self.predict(now)
            if v:
                self.targets[v["open"]] = v["target"]
                self.try_fill(v)
            minute = int(now // 60 * 60 - v["open"]) // 60 if v else 0
            # Act once per minute, right after it ends, because that is the moment the tests measured.
            if v and v["fresh"] and 1 <= minute <= 14 and now % 60 < 8 and v["seen"] >= now // 60 * 60 and self.done != (v["ticker"], minute):
                self.done = (v["ticker"], minute)
                self.on_minute(v, minute)
            elif sys.stdout.isatty():
                extra = "  (final minute: not tested)" if v and v["left"] < 60 else ""
                print(f"\r\033[K{self.line(v) + extra if v else self.note}", end="", flush=True)
            await asyncio.sleep(1 - time.time() % 1)

    async def started(self, client: httpx.AsyncClient) -> None:
        """Hook for chart.py, called once history has loaded."""

    async def run(self) -> None:
        self.lock = open(HERE / ".running", "w")
        try:
            fcntl.flock(self.lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            sys.exit("The bot or the chart is already running. Stop that one first, so results aren't recorded twice.")
        self.load()
        async with httpx.AsyncClient(timeout=15) as client:
            self.say("Loading the last 32 hours of BTC prices...")
            while True:
                try:
                    await asyncio.gather(self.candles(client, NEED + EXTRA), self.past_strikes(client))
                    break
                except Exception as e:       # deliberately everything, as in keep()
                    self.note = "can't load past prices, trying again"
                    self.say(f"Couldn't load past prices ({str(e)[:120]}). Trying again.")
                    await asyncio.sleep(10)
            await self.started(client)
            self.say(f"Ready. {len(self.engine.circuits)} simulated {self.engine.circuits[0][0].n}-qubit circuits loaded. "
                     f"PAPER ONLY, no real orders. Ctrl+C to stop.\n")
            async with asyncio.TaskGroup() as g:
                for job, *args in ((self.feed,), (self.refresh_candles, client), (self.windows, client), (self.look_back, client), (self.book, client),
                                   (self.settle, client), (self.loop,)):
                    g.create_task(self.keep(job, *args))


def report() -> None:
    rows = [r for r in records(PREDICTIONS, ("quantum", "bid", "ask")) if r["bid"] > 0 and r["ask"] < 1]
    if not rows:
        sys.exit("No finished predictions yet. Run python bot.py for at least one full window.")
    y = np.array([r["result"] == "yes" for r in rows], float)
    p = np.array([r["quantum"] for r in rows])
    w = np.array([num(r["weighed"]) for r in rows])
    w = np.where(np.isfinite(w), w, p)
    k = np.array([(r["bid"] + r["ask"]) / 2 for r in rows])
    windows = len({r["ticker"] for r in rows})
    print(f"{windows} finished windows, {len(rows)} minute-by-minute predictions")
    print(f"Right side:  quantum {np.mean((p > .5) == y):.1%}   Kalshi's odds {np.mean((k > .5) == y):.1%}   both weighed {np.mean((w > .5) == y):.1%}")
    print(f"Brier score (lower is better):  quantum {np.mean((p - y) ** 2):.4f}   Kalshi's odds {np.mean((k - y) ** 2):.4f}   both weighed {np.mean((w - y) ** 2):.4f}")
    t = [r for r in records(TRADES, ("pnl", "contracts", "paid", "fee")) if r["contracts"] >= 1]
    if t:
        pnl = np.array([r["pnl"] for r in t])
        spent = sum(r["contracts"] * r["paid"] + r["fee"] for r in t)
        each = 100 * pnl / np.array([r["contracts"] for r in t])
        wide = 1.96 * each.std(ddof=1) / len(t) ** 0.5 if len(t) > 1 else float("nan")
        print(f"Paper trades: {len(t)}, won {np.mean([r['side'].lower() == r['result'] for r in t]):.1%}, net ${pnl.sum():+.2f} on ${spent:.2f} spent, fees included")
        print(f"Average per $1 contract: {each.mean():+.1f}c, likely between {each.mean() - wide:+.1f}c and {each.mean() + wide:+.1f}c")
        if len(t) < 3000:
            print("Under about 3,000 trades (three months) this is mostly luck, good or bad.")
    else:
        print("Paper trades: none yet")


if __name__ == "__main__":
    if "--report" in sys.argv:
        report()
    else:
        try:
            asyncio.run(Bot(load_settings()).run())
        except KeyboardInterrupt:
            print("\nStopped.")
