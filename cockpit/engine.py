#!/usr/bin/env python3
"""KALSHI 15M COCKPIT: local, no API keys, display and paper trades only (it cannot place an order).

    pip install fastapi "uvicorn[standard]" aiohttp certifi
    python engine.py            then open http://localhost:8000

Feeds:  Coinbase spot (matches + level2_batch), Kraken perpetual trades, Kalshi's live order book for the open KXBTC15M round (every 0.7 s).
Output: 20 updates a second on ws://localhost:8000/ws, drawn by index.html (same folder).
"""
import ast, asyncio, importlib, importlib.util, json, math, os, ssl, statistics, subprocess, sys, threading, time, urllib.request, webbrowser
from bisect import bisect_left, insort
from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import aiohttp, certifi, uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse

HERE = Path(__file__).resolve().parent
PORT = int(os.environ.get("PORT", 8000))
COINBASE = "wss://ws-feed.exchange.coinbase.com"
KRAKEN, PERP = "wss://futures.kraken.com/ws/v1", "PF_XBTUSD"  # PI_XBTUSD, the older contract, is refused as an invalid product since 2026
CANDLES = "https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity="
# + the round's name = its target and times, + /orderbook = the live prices (owner, Dec 23 2026: "Put in the live price on it"). Never the market list
# (markets?series_ticker=...): its prices only refresh about every 30 s, and paper trades filled at them looked far better than they could have been.
KALSHI = "https://api.elections.kalshi.com/trade-api/v2/markets/"

MAX_LEFT, LOCK = 780, 20.0   # seconds left when a round is old enough for the Blend trader, seconds a BUY or SELL stays on screen
W4, W3 = (0.30, 0.30, 0.20, 0.20), (0.40, 0.35, 0.25)     # lead-lag, CVD, book, model; without a model file: the first three
SPOOF_VANISH, SPOOF_KEEP, SPOOF_HALF_LIFE = 0.45, 0.35, 3.0
DRIFT = 0.15       # a full +1.0 alpha tilts the expected settlement by 0.15 standard deviations: deliberately small, alpha is unproven
STAKE = 50.0       # dollars per paper trade
# cash-out rules tried on every Blend bet side by side, to see whether any beats holding: (name, cents up to sell at, cents down to cut at)
EXITS = (("Sell at +10¢", 10, None), ("Sell at +20¢", 20, None), ("Sell at +30¢", 30, None), ("Cut at -20¢", None, 20), ("Sell at +20¢ or cut at -20¢", 20, 20))
# Added next to the owner's spec ("Anything you see fit to add?"): a second paper trader that mixes our chance with Kalshi's own price, and a score for both.
BLEND_EDGE, BLEND_MIN, BLEND_MAX, BLEND_LEFT = 0.02, 55, 93, 60  # smaller edge, but only 55-93 cent sides (the research's rule); the 50/50 mix is a starting guess
# The calls (owner, Dec 22 2026 9:04-9:08 PM CT: "add some buy and sell logic instead of buying every second, actually call it because it's set up for that call",
# "Always sell before you hit a supply demand line", "wait for it to cross the line before you buy again"). Checked on 1,896 real Kalshi rounds (Nov 26 to Dec 17):
# 5-minute calls 119 trades, 68% green, +$1.76 per $50; candles closing past a 5-minute line 19 trades, 74% green; 1-minute calls, quick scalps off a line and calls
# right at the open all lost money, so they are left out. Small samples: not proven.
ASK_MIN, ASK_MAX, CALL_LEFT, ROOM, SHY = 20, 80, 120, 0.6, 0.1  # cents to pay, seconds left, room to the sell line and how far before it to sell (in 1-minute ATRs)
MARKS = (600, 300, 120)  # seconds left when our chance and Kalshi's price are written down, to see whose was closer
PAPER = Path(os.environ.get("COCKPIT_PAPER", HERE / "paper_trades.json"))

# Blend + everything (owner, Dec 24 2026: "let that one do its thing but actually add everything to it"): a second Blend that makes the same bet, but skips
# it when more of the other signals point against the side than for it. Plain Blend is untouched next to it. The limits are first guesses, NOT TESTED.
RAW = "https://raw.githubusercontent.com/lando4356/btc/main/"
WINDOW, VOL_SHARE, WHALE, WHALE_NET, LIQ_NET, LEAD, BOOK_LEAN, TAKEOFF_HOLD = 60, 0.60, 100_000, 100_000, 100_000, 0.25, 0.20, 90

clamp = lambda x, lo, hi: max(lo, min(hi, x))
SIG_NAMES = ("Order flow score", "Absorption / divergence", "Support / resistance blocks", "Supply / demand call", "VWAP 5-min", "Flip learner")  # model/blend_signals.py
lean = lambda x, k: 1 if x >= k else -1 if x <= -k else 0
logit = lambda q: math.log(clamp(q, 0.005, 0.995) / (1 - clamp(q, 0.005, 0.995)))
cdf = lambda z: 0.5 * (1.0 + math.erf(z / math.sqrt(2.0)))
fee = lambda p: math.ceil(round(7 * p * (1 - p), 9)) / 100  # Kalshi taker fee on one contract, rounded up to the cent


def round_name(close):
    """Kalshi names a round by its closing time in New York: KXBTC15M-26DEC231030-30"""
    d = datetime.fromtimestamp(close, ZoneInfo("America/New_York")); return f"KXBTC15M-{d:%y%b%d%H%M}-{d:%M}".upper()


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


def ema(v, n):
    out, e = [None] * len(v), None
    for i, x in enumerate(v):
        if i == n - 1: e = sum(v[:n]) / n
        elif i >= n: e += (x - e) * 2 / (n + 1)
        out[i] = e
    return out


def read_chart(c, h):
    """The owner's Bucko settings on closed 5-minute candles, the same rules as his /calls page (BK.run in radar-v47/calls.html).
    LONG / SHORT: the close breaks the last swing, not already 2.5 ATR past the 21 line. REV: a sweep of the last swing that closes back inside, or a
    stretched candle with a rejection wick. Each scored out of 11; C is 6 or more, B 8, A 10. c = 5-minute, h = 1-hour candles, oldest first."""
    n = len(c); C = [x["c"] for x in c]; e1, e2, e3, e4 = (ema(C, k) for k in (8, 13, 21, 34)); he = ema([x["c"] for x in h], 50)
    atrs, acc, sh, sl, hk, zones, gaps, calls, last = [], 0.0, None, None, -1, [], [], [], {}
    for i, b in enumerate(c):
        O, H, L, K, V, t = b["o"], b["h"], b["l"], b["c"], b["v"], b["t"]; pc = C[i - 1] if i else K
        tr = max(H - L, abs(H - pc), abs(L - pc)) if i else H - L
        if i < 14: acc += tr; a = acc / 14 if i == 13 else None
        else: a = (atrs[-1] * 13 + tr) / 14
        atrs.append(a)
        while hk + 1 < len(h) and h[hk + 1]["t"] <= t: hk += 1
        j = hk - 1; hour = 0 if j < 0 or he[j] is None else (h[j]["c"] > he[j]) - (h[j]["c"] < he[j])
        psh, psl, p = sh, sl, i - 2
        if p >= 2:
            q = c[p]
            if all(k["h"] < q["h"] for k in c[p - 2:p]) and all(k["h"] <= q["h"] for k in c[p + 1:i + 1]): sh = q["h"]
            if all(k["l"] > q["l"] for k in c[p - 2:p]) and all(k["l"] >= q["l"] for k in c[p + 1:i + 1]): sl = q["l"]
        crossed = [z for z in zones if (K < z["bot"] if z["dir"] > 0 else K > z["top"])]; zones = [z for z in zones if z not in crossed]
        gaps = [g for g in gaps if not (L <= g[1] if g[0] > 0 else H >= g[2])]
        if i < 2 or not a or e4[i] is None: continue
        p2 = c[i - 2]
        if L > p2["h"] and L - p2["h"] >= .15 * a: gaps.append((1, p2["h"], L, i))
        if H < p2["l"] and p2["l"] - H >= .15 * a: gaps.append((-1, H, p2["l"], i))
        w = [x for x in atrs[max(0, i - 100):i]]; chop = len(w) == 100 and w[0] is not None and sum(x <= a for x in w) < 20
        size, body = H - L, abs(K - O); pos = (K - L) / size if size else .5; vs = sum(x["v"] for x in c[i - 19:i + 1]) / 20 if i >= 19 else 0
        stack = 1 if e1[i] > e2[i] > e3[i] > e4[i] else -1 if e1[i] < e2[i] < e3[i] < e4[i] else 0
        big = size > 0 and body / size >= .6 and size >= 1.2 * a; hr = datetime.fromtimestamp(t, timezone.utc).hour; best = None
        for d in (1, -1):
            sw, ps = (sh, psl) if d > 0 else (sl, psh); wick = min(O, K) - L if d > 0 else H - max(O, K); ext = (K - e3[i]) * d / a; stretch = (e3[i] - L if d > 0 else H - e3[i]) / a
            brk = sw is not None and (K - sw) * d > 0 and (pc - sw) * d <= 0
            cont = brk and ext <= 2.5
            sweep = ps is not None and ((L < ps < K) if d > 0 else (H > ps > K)) and (K - O) * d > 0
            tired = stretch >= 1.5 and wick >= 1.2 * body and (K - O) * d >= 0
            if brk and big and (K - O) * d > 0:
                k = next((x for x in range(i - 1, max(0, i - 4) - 1, -1) if (C[x] - c[x]["o"]) * d < 0), i - 1); z = c[k]
                zones.append({"dir": 1, "top": max(z["o"], z["c"]), "bot": z["l"], "t": z["t"], "made": t} if d > 0 else {"dir": -1, "top": z["h"], "bot": min(z["o"], z["c"]), "t": z["t"], "made": t})
            if not (cont or sweep or tired): continue
            pts = sum((stack == d, hour == d, True, big and (K - O) * d > 0, pos >= .7 if d > 0 else pos <= .3, V >= vs or not vs, vs > 0 and V >= 1.5 * vs, not chop, ext <= 2.5 if cont else stretch >= 1, 7 <= hr < 21, any(g[0] == d and g[3] >= i - 2 for g in gaps)))
            if pts < 6 or chop or (best and best["score"] >= pts and not (best["score"] == pts)): continue
            if best and best["score"] == pts: best = None; break
            swing = sl if d > 0 else sh; edge = L if d > 0 else H; base = edge if not cont or swing is None or (swing - K) * d >= 0 else swing
            risk = clamp((K - (base - d * .2 * a)) * d, .3 * a, 3 * a)
            best = {"t": t + 300, "d": d, "kind": "break of structure" if cont else "liquidity sweep" if sweep else "rejection", "score": pts, "grade": "A" if pts >= 10 else "B" if pts >= 8 else "C", "px": K, "sl": K - d * risk, "tp": K + d * 1.5 * risk}
        if best: calls.append(best)
        last = {"t": t + 300, "stack": stack, "hour": hour, "chop": chop, "crossed": crossed, "call": best, "atr": a}
    return {"calls": calls, "zones": zones, "last": last}


def ut_side(bars):
    """the UT Bot line (key 1, ATR 10) as radar-v47/pro-mine.js draws it: +1 after its last BUY, -1 after its last SELL. bars = closed [open, high, low, close]"""
    trs, atr, trail, side = [], None, 0.0, 0
    for i, (_, hi, lo, cl) in enumerate(bars):
        pc = bars[i - 1][3] if i else None; trs.append(hi - lo if pc is None else max(hi - lo, abs(hi - pc), abs(lo - pc)))
        if i < 9: continue
        had, was = atr is not None, trail; atr = sum(trs[-10:]) / 10 if atr is None else (atr * 9 + trs[i]) / 10
        trail = max(was, cl - atr) if cl > was and pc > was else min(was, cl + atr) if cl < was and pc < was else cl - atr if cl > was else cl + atr
        if had and cl > trail and pc <= was: side = 1
        elif had and cl < trail and pc >= was: side = -1
    return side


class Extra:
    """aggr.trade's 33 markets (model/aggr_feeds.py): the last minute's buying and selling, whale orders and liquidations, plus the owner's TAKEOFF engine.
    Fed from the feed threads, read from the main loop: everything goes through one lock."""
    def __init__(self, takeoff=None):
        self.lock, self.secs, self.last, self.runs = threading.Lock(), {}, {}, {}
        self.at, self.eng, self.call, self.seeded = 0.0, takeoff, None, False

    def seed(self, rows):
        """five hours of Coinbase 1-minute candles [t, low, high, open, close, volume], newest first, into his engine, keeping the live one"""
        with self.lock:
            live = list(self.eng.candles_1m)
            old = [{"t": int(r[0]), "l": r[1], "h": r[2], "o": r[3], "c": r[4], "v": r[5]} for r in reversed(rows)]
            self.eng.seed_1m_candles([c for c in old if not live or c["t"] < live[0]["t"]] + live); self.seeded = True

    def add(self, now, i, usd):
        k = int(now); row = self.secs.get(k)
        if row is None:
            row = self.secs[k] = [0.0, 0.0, 0.0, 0.0]  # bought, sold, whales net, liquidations net (up is +)
            for old in [t for t in self.secs if t < k - WINDOW - 5]: del self.secs[old]
        row[i] += usd

    def price(self, now):
        xs = sorted(p for p, at in self.last.values() if now - at < 10)
        if not xs: return None
        ok = [x for x in xs if abs(x / xs[len(xs) // 2] - 1) < 0.003]; return sum(ok) / len(ok)

    def on_trade(self, name, kind, px, btc, buy, t, now=None):
        now = now or time.time(); usd = px * btc
        with self.lock:
            self.at = now; self.last[name] = (px, now); self.add(now, 0 if buy else 1, usd)
            r = self.runs.get((name, buy))  # one exchange's same-side fills within 150 ms are one order
            if r is None or t - r[0] > 0.15 or t < r[0]: r = self.runs[(name, buy)] = [t, 0.0, False]
            r[1] += usd
            if r[1] >= WHALE:
                self.add(now, 2, (usd if r[2] else r[1]) * (1 if buy else -1)); r[2] = True
            if self.eng:
                p = self.price(now); self.eng.on_trade(p, usd / p, buy, now)  # our clock: exchanges' clocks disagree, which made his minute candles restart

    def on_liq(self, name, px, usd, long_liquidated, t, now=None):
        with self.lock: self.add(now or time.time(), 3, -usd if long_liquidated else usd)  # longs liquidated = forced selling

    def takeoff(self, now, left, yes_ask, no_ask, spread):
        """his evaluate_call() on Kalshi's prices; a call counts for 90 seconds"""
        with self.lock:
            p = self.price(now)
            if not self.eng or not p: return
            before = self.eng.last_call_ts; self.eng._update_metrics(p); self.eng.evaluate_call(p, left, yes_ask or 0, no_ask or 0, spread)
            if self.eng.last_call_ts != before: self.call = (now, 1 if self.eng.chart_markers[-1][2] == "LONG" else -1)

    def votes(self, now):
        with self.lock:
            rows = [v for k, v in self.secs.items() if k > now - WINDOW]; live = now - self.at < 10
            buy, sell, whales, liqs = (sum(r[i] for r in rows) for i in range(4))
            call = self.call[1] if self.call and now - self.call[0] < TAKEOFF_HOLD else 0
        if not live or buy + sell <= 0: return {"All-exchange volume": None, "Whales": None, "Liquidations": None, "TAKEOFF": None}
        share = buy / (buy + sell)
        return {"All-exchange volume": 1 if share >= VOL_SHARE else -1 if share <= 1 - VOL_SHARE else 0, "Whales": lean(whales, WHALE_NET), "Liquidations": lean(liqs, LIQ_NET), "TAKEOFF": call if self.seeded else None}


def repo_file(rel):
    """a file from the repo; on the Mac (only the cockpit folder is there) it is downloaded next to this one, or the last download is used"""
    f = HERE.parent / rel
    if HERE.name == "cockpit" and f.exists(): return f
    f = HERE / rel.rsplit("/", 1)[1]
    try:
        with urllib.request.urlopen(RAW + rel, timeout=15, context=TLS) as r: f.write_bytes(r.read())
    except Exception:
        if not f.exists(): raise
    return f


def start_extra(engine):
    """loads the 33 exchange feeds and the TAKEOFF engine (run in a thread: the first time on the Mac it adds three Python packages)"""
    try:  # the chart indicators and the flip learner: they need no extra packages
        sys.path.insert(0, str(repo_file("model/blend_signals.py").parent)); engine.sig = importlib.import_module("blend_signals").Signals(TLS)
    except Exception as e:
        print("Blend + everything: chart signals not loaded:", type(e).__name__, e, flush=True)
    try:
        missing = [pkg for mod, pkg in (("websocket", "websocket-client"), ("requests", "requests"), ("numpy", "numpy")) if importlib.util.find_spec(mod) is None]
        if missing:
            print("Blend + everything: adding", ", ".join(missing), "(first time only)", flush=True)
            subprocess.run([sys.executable, "-m", "pip", "install", "-q", *missing], check=True, timeout=600); importlib.invalidate_caches()
        for k in ("SSL_CERT_FILE", "WEBSOCKET_CLIENT_CA_BUNDLE"): os.environ.setdefault(k, certifi.where())  # a python.org Python on a Mac has no certificates of its own
        sys.path.insert(0, str(repo_file("model/aggr_feeds.py").parent))
        feeds = importlib.import_module("aggr_feeds"); takeoff = None
        try:  # his class out of the desktop app's file (importing that file would need a screen)
            import numpy as np
            tree = ast.parse(repo_file("one-desktop/takeoff_finplot.py").read_text(encoding="utf-8"))  # QuickEngine: his rules, without re-adding every trade each time
            nodes = [n for n in tree.body if isinstance(n, ast.ClassDef) and n.name in ("ApexTakeoffEngine", "QuickEngine")]
            g = {"np": np, "deque": deque, "datetime": datetime, "timezone": timezone, "time": time, "speak_fast": lambda m: None}
            exec(compile(ast.Module(nodes, []), "takeoff_finplot.py", "exec"), g); takeoff = g["QuickEngine"]()
        except Exception as e:
            print("Blend + everything: TAKEOFF engine not loaded:", type(e).__name__, e, flush=True)
        x = Extra(takeoff); feeds.start(x.on_trade, x.on_liq); engine.extra = x; engine.errors["33 exchanges"] = None
    except Exception as e:
        engine.errors["33 exchanges"] = f"{type(e).__name__}: {e}"[:120]


class Engine:
    def __init__(self):
        self.ticks, self.book = Ticks(), Book()
        self.spot = self.perp = None; self.spot_at = self.perp_at = self.kalshi_at = 0.0
        self.flow = deque()                      # (time, signed dollars) of the last 60 s
        self.secs = deque(maxlen=1800)           # one (second, price, twap) per second: the chart, and volatility
        self.c1, self.c1_full = {}, False       # 1-minute candles {minute: [open, high, low, close]}: five hours from Coinbase, the live one from every trade
        self.liq = deque(maxlen=900)             # one (second, first price, dollars per $5 step) per second: the liquidity picture
        self.basis_mid = None; self.depth = None; self.spoof_at = 0.0
        self.mk = None; self.zn = Zones(); self.chart, self.hours, self.used = {}, [], 0; self.skip = self.go = None; self.chart_new = False
        self.model, self.model_note = self.load_model()
        self.paper = self.load_paper(); self.finals, self.pend = {}, {}; self.errors = {}; self.state = {}
        self.extra, self.sig, self.ut, self.ut_at, self.quiet_until = None, None, 0, 0, 0.0  # quiet_until: no paper buys before this (the GitHub runner's warm-up)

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
    def on_trade(self, now, price, size, taker_buy, at=None):  # at = the exchange's own time of the trade
        self.spot, self.spot_at = price, now; self.ticks.add(now, price)
        k = self.c1.setdefault(int(now // 60) * 60, [price] * 4); k[1], k[2], k[3] = max(k[1], price), min(k[2], price), price
        self.flow.append((now, price * size * (1 if taker_buy else -1)))
        if self.sig: self.sig.trade(at or now, price, size, taker_buy)

    def on_candles(self, rows, now):
        """Coinbase's own candles replace ours once a minute is closed (ours miss the trades from before the start)"""
        n = self.zn.c[-1]["t"] if self.zn.c else 0; live = int(now // 60) * 60
        if not rows or rows[0][0] < max(n, live - 180): raise RuntimeError("Coinbase sent old candles")
        self.zn.take([r for r in rows if r[0] < rows[0][0] or r[0] == live], now)  # its newest candle may have been copied half-way: wait for the next one
        for t, lo, hi, op, cl, *_ in rows:
            if t < rows[0][0] or t not in self.c1: self.c1[t] = [op, hi, lo, cl]
            else: k = self.c1[t]; k[0], k[1], k[2] = op, max(k[1], hi), min(k[2], lo)
        for t in [t for t in self.c1 if t < live - 18000]: del self.c1[t]
        if self.extra and self.extra.eng and not self.extra.seeded and len(rows) > 60: self.extra.seed(rows)
        self.ut = ut_side([self.c1[t] for t in sorted(self.c1) if t < live]); self.ut_at = now
        if self.sig: self.sig.candles(rows, now)
        if self.zn.c and self.zn.c[-1]["t"] != n: self.c1_full = True

    def candles(self): return [[t, *self.c1[t]] for t in sorted(self.c1)]

    def on_book(self, now):
        """a big share of the top-5 size vanishing between two updates looks like a pulled (spoof) order"""
        d = self.book.top5()
        if d and self.depth and sum(self.depth) > 0 and 1 - sum(d) / sum(self.depth) > SPOOF_VANISH: self.spoof_at = now
        self.depth = d or self.depth

    def on_market(self, now, m):
        """the round's target and times. Its own prices are left out: on_prices brings the live ones"""
        try: opened, close = (datetime.fromisoformat(m[k].replace("Z", "+00:00")).timestamp() for k in ("open_time", "close_time"))
        except (KeyError, ValueError, AttributeError, TypeError): return
        if not opened <= now < close: return
        old = self.mk if self.mk and self.mk["ticker"] == m["ticker"] else {}; strike = m.get("floor_strike")
        self.mk = {"ticker": m["ticker"], "open": opened, "close": close, "strike": float(strike) if strike else None, **{k: old.get(k) for k in ("yes_bid", "yes_ask", "no_bid", "no_ask")}}
        if strike:  # a round's strike is the last round's official final average: use it to settle
            self.finals[opened] = float(strike)
            for k in [k for k in self.finals if k < now - 7200]: del self.finals[k]

    def on_prices(self, now, book):
        """the live order book. It lists bids only: a YES costs 100 minus the best NO bid"""
        best = lambda k: max((float(p) * 100 for p, size in book.get(k) or [] if float(size) > 0), default=None); y, n = best("yes_dollars"), best("no_dollars")
        cents = lambda v: round(v, 2) if v is not None and 0 < v < 100 else None
        self.mk.update(yes_bid=cents(y), yes_ask=None if n is None else cents(100 - n), no_bid=cents(n), no_ask=None if y is None else cents(100 - y)); self.kalshi_at = now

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

    def votes(self, now, lead, book, left):
        """each other signal: +1 says up, -1 says down, 0 says nothing, None = that feed is off"""
        m, x = self.mk, self.extra
        if x and m and left and left > 0 and None not in (m["yes_ask"], m["yes_bid"]) and now - self.kalshi_at < 5: x.takeoff(now, left, m["yes_ask"], m["no_ask"], m["yes_ask"] - m["yes_bid"])
        out = x.votes(now) if x else {"All-exchange volume": None, "Whales": None, "Liquidations": None, "TAKEOFF": None}
        out["Futures lead"] = lean(lead, LEAD) if self.perp and now - self.perp_at <= 20 else None
        out["Order book"] = lean(book, BOOK_LEAN) if self.depth else None
        out["UT Bot line"] = self.ut if now - self.ut_at < 120 else None
        out["Chart trend"] = (self.chart.get("last") or {}).get("stack")
        out.update(self.sig.votes(now, self.spot, m["strike"] if m else None) if self.sig else dict.fromkeys(SIG_NAMES))
        return out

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
        s["votes"] = self.votes(now, f1, f3, left)
        s.update(p=p, ev_yes=evy, ev_no=evn, blend=pb, blend_ev=[by, bn]); self.manage(now); s["signal"], s["why"], s["lock"] = self.decide(now, left, sig)
        self.paper_step(now, s); self.grade(now); age = lambda t: round(now - t, 1) if t else None
        s["feeds"] = {"Coinbase": age(self.spot_at), "Kraken perp": age(self.perp_at), "Kalshi": age(self.kalshi_at), "Zones": age(self.zn.at), "33 exchanges": age(self.extra.at if self.extra else 0)}; s["trade"] = self.trade_view(); s["c1"] = self.candles()[-1:] if not self.c1_full else self.candles(); self.c1_full = False; s["zones"] = self.near(self.spot) if self.spot else []; s["read"] = self.read()
        if self.chart_new: s["calls"] = self.calls(); self.chart_new = False
        s["errors"] = {k: v for k, v in self.errors.items() if v}
        s["bar"] = self.secs[-1] if self.secs else None; s["liq"] = self.liq[-1] if self.liq and self.liq[-1][0] == sec and now - sec < 0.2 else None; s["paper"] = self.paper_view(); self.state = s
        return s

    def this_round(self):
        """(open trade, finished trade) of the signal's own account in the current round"""
        a, k = self.paper["lines"], self.mk["ticker"] if self.mk else None
        return a["open"] if a["open"] and a["open"]["ticker"] == k else None, next((t for t in a["trades"][:-4:-1] if t["ticker"] == k), None)

    def bid(self, side): return self.mk["yes_bid" if side == "YES" else "no_bid"] if self.mk else None

    @staticmethod
    def sold_pnl(t, bid): return round(t["count"] * ((bid - t["ask"]) / 100 - fee(t["ask"] / 100) - fee(bid / 100)), 2)

    def lines(self): return self.zn.zones + self.chart.get("zones", [])

    def near(self, px):
        """the two closest open zones of each kind, 5-minute and 1-minute"""
        out = []
        for d in (-1, 1):
            for z in sorted((z for z in self.lines() if z["dir"] == d), key=lambda z: abs((z["top"] + z["bot"]) / 2 - px)):
                if sum(o["dir"] == d for o in out) < 2 and all(z["bot"] > o["top"] or z["top"] < o["bot"] for o in out if o["dir"] == d): out.append(z)
        return out

    def next_call(self, now, left):
        """once per closed 5-minute candle inside the round: a graded call, or a close past a 5-minute line. After a sell only a crossed line counts."""
        z, m = self.chart.get("last"), self.mk
        if not z or z["t"] == self.used or not m or not m["strike"] or z["t"] < m["open"] + 300 or now - z["t"] > 60 or now - self.kalshi_at > 5 or now - self.spot_at > 5 or not self.zn.atr: return None
        self.used = z["t"]; px, a = self.spot, self.zn.atr; sold = self.this_round()[1]; q = None if sold else z["call"]
        if not q:
            for line in z["crossed"]:
                d = -line["dir"]; edge, back = (line["top"], line["bot"]) if d > 0 else (line["bot"], line["top"])
                inside = [k for t, k in self.c1.items() if t >= m["open"]]
                if not any((k[2] <= edge if d > 0 else k[1] >= edge) for k in inside): continue  # it was already past the line when the round opened
                risk = clamp((px - back) * d, 0.6 * a, 1.5 * a); q = {"d": d, "kind": f"closed past {'supply' if d > 0 else 'demand'} {edge:,.0f}", "grade": "", "score": None, "sl": px - d * risk, "tp": px + d * 1.5 * risk}
        if not q: return None
        d, side = q["d"], "YES" if q["d"] > 0 else "NO"; ask, tp, name = m["yes_ask" if d > 0 else "no_ask"], q["tp"], "target"
        label = f"{q['grade']} setup, {q['kind']} ({q['score']}/11)" if q["score"] else f"5-minute candle {q['kind']}"
        for k in self.lines():
            if k["dir"] == -d:
                edge = k["bot"] if d > 0 else k["top"]
                if k["bot"] <= px <= k["top"]: tp = px
                elif (edge - px) * d > 0 and (edge - d * SHY * a - tp) * d < 0: tp, name = edge - d * SHY * a, "supply" if d > 0 else "demand"
        bad = "under 2 minutes left" if left < CALL_LEFT else "no price on Kalshi" if ask is None else f"{side} costs {ask:.0f}¢" if not ASK_MIN <= ask <= ASK_MAX else "too close to the next line" if (tp - px) * d < ROOM * a else None
        if bad: self.skip = (now, f"{'LONG' if d > 0 else 'SHORT'} {label}. Skipped: {bad}"); return None
        self.skip = None; self.go = {"side": side, "ask": ask, "spot": px, "tp": round(tp, 2), "tp_name": name, "sl": round(q["sl"], 2), "why": label[0].upper() + label[1:]}
        return self.go

    def manage(self, now):
        """sell just before the line (or at the stop). Filled at the first Kalshi price that arrives after the call."""
        t, _ = self.this_round()
        if not t or not t.get("tp"): return
        d, bid = 1 if t["side"] == "YES" else -1, self.bid(t["side"])
        if not t["exit"] and now - self.spot_at < 10:
            if (self.spot - t["tp"]) * d >= 0: t.update(exit="tp", exit_at=now)
            elif (self.spot - t["sl"]) * d <= 0: t.update(exit="sl", exit_at=now)
        if t["exit"] and bid and self.kalshi_at > t["exit_at"]:
            pnl = self.sold_pnl(t, bid); t.update(sold=bid, sold_at=now, sold_spot=self.spot, pnl=pnl, result="won" if pnl > 0 else "lost", official=True)
            self.paper["lines"]["trades"].append(t); self.paper["lines"]["open"] = None; self.save_paper()

    def trade_view(self):
        t = next((q for q in self.this_round() if q), None)
        if not t: return None
        bid = t.get("sold") or self.bid(t["side"])
        return {**{k: t.get(k) for k in ("side", "ask", "count", "at", "spot", "tp", "tp_name", "sl", "exit", "why", "sold", "sold_at", "sold_spot", "result")}, "bid": bid, "pnl": t.get("pnl", self.sold_pnl(t, bid) if bid else None)}

    def decide(self, now, left, sig):
        """BUY (shown for 20 seconds, it can't flicker), then HOLD, then SELL. Between trades: what it is waiting for."""
        t, done = self.this_round(); x = t or done; self.go = None
        if x and x.get("exit") and now < x["exit_at"] + LOCK: return f"SELL {x['side']}", "Sold before the line" if x["exit"] == "tp" else "It hit the stop", x["exit_at"] + LOCK - now
        if t:
            if t["exit"]: return f"SELL {t['side']}", "Waiting for a buyer on Kalshi", 0
            return (f"BUY {t['side']}", t["why"], t["at"] + LOCK - now) if now < t["at"] + LOCK else (f"HOLD {t['side']}", t["why"], 0)
        wait = lambda why: ("WAIT", why, 0)
        if left is None: return wait("Waiting for Kalshi")
        if left <= 0: return wait("Waiting for the next round to open")
        if now - self.kalshi_at > 8: return wait("Kalshi's price is old")
        if now - self.spot_at > 10: return wait("Coinbase's price is old")
        if not self.chart: return wait("Reading the chart")
        go = self.next_call(now, left)
        if go: return f"BUY {go['side']}", go["why"], LOCK
        if self.skip and now - self.skip[0] < 60: return wait(self.skip[1])
        nxt = 300 - now % 300; clock = f"{int(nxt // 60)}:{int(nxt % 60):02d}"
        if left - nxt < CALL_LEFT: return wait("Sold. No more buys this round" if done else "No setup this round. Next one starts soon")
        if done:
            up = min((z["top"] for z in self.lines() if z["dir"] < 0 and z["top"] > self.spot), default=None); dn = max((z["bot"] for z in self.lines() if z["dir"] > 0 and z["bot"] < self.spot), default=None)
            return wait("Sold. Buys again only if a candle closes " + " or ".join(q for q in (up and f"over {up:,.0f}", dn and f"under {dn:,.0f}") if q))
        return wait(f"No setup yet. Next 5-minute candle closes in {clock}")

    def read(self):
        """one line on what the chart looks like"""
        z = self.chart.get("last")
        if not z or not self.spot: return ""
        w = {1: "up", -1: "down", 0: "mixed"}; up = min((q["bot"] for q in self.lines() if q["dir"] < 0 and q["bot"] > self.spot), default=None); dn = max((q["top"] for q in self.lines() if q["dir"] > 0 and q["top"] < self.spot), default=None)
        return f"5-minute trend {w[z['stack']]}, 1-hour {w[z['hour']]}" + (", choppy" if z["chop"] else "") + (f". Supply {up:,.0f}" if up else "") + (f". Demand {dn:,.0f}" if dn else "")

    def calls(self): return [[q["t"], q["d"], q["grade"], q["score"], q["px"]] for q in self.chart.get("calls", [])[-60:]]

    def on_chart(self, five, now):
        """the last closed 5-minute candle is in: read the chart again"""
        c = [dict(zip("tlhocv", r)) for r in reversed(five) if r[0] + 300 <= now]
        self.chart = read_chart(c, self.hours); self.chart_new = True

    # ---- paper trades: each trader takes one a round. Settled at the bell on our own 60-second average, then corrected to Kalshi's official number ----
    @staticmethod
    def load_paper():
        new = {**{k: {"open": None, "trades": []} for k in ("spec", "lines", "blend", "plus")}, "grades": [], "rules": 3}  # lines = the calls sold at the lines, spec = the same calls held to the end. 3 = live prices
        try:
            d = json.loads(PAPER.read_text())
            if d.get("rules") != 3: return {**new, "before": {k: d.get(k) for k in ("rules", "spec", "lines", "blend", "grades", "before")}}  # new rules, new score; the old one is kept
            d.setdefault("plus", {"open": None, "trades": []})  # added Dec 24: the other scores carry on
            return d if all(isinstance(d[k]["trades"], list) for k in ("spec", "lines", "blend", "plus")) and isinstance(d["grades"], list) else new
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
        for name in ("spec", "lines", "blend", "plus"):
            a = self.paper[name]; o = a["open"]
            if o and now >= o["close"]:
                avg, cover = self.ticks.twap(o["close"] - 60, o["close"]); self.settle(o, avg if cover > 0.95 and now - o["close"] < 60 else None, False)
                a["trades"].append(o); a["open"] = o = None; dirty = True
            for t in a["trades"][-3:]:
                if not t.get("official") and t["close"] in self.finals: self.settle(t, self.finals[t["close"]], True); dirty = True
            if name == "blend" and o and m and "exits" in o and o["ticker"] == m["ticker"] and now < o["close"] and now - self.kalshi_at < 5:
                bid = self.bid(o["side"])  # the real price it could be sold at right now; each rule takes the first one that meets it
                for rule, up, down in EXITS:
                    if bid and rule not in o["exits"] and ((up and bid >= o["ask"] + up) or (down and bid <= o["ask"] - down)): o["exits"][rule] = bid; dirty = True
            if name == "plus" or o or not m or now < self.quiet_until or (name != "lines" and any(t["ticker"] == m["ticker"] for t in a["trades"][-3:])): continue
            if name != "blend":  # both take the same calls: lines sells at the line, spec holds to the end
                if not self.go: continue
                side, ask = self.go["side"], self.go["ask"]; q, ev = s["p"], s["ev_yes" if side == "YES" else "ev_no"]
            else:
                if s["blend"] is None or not BLEND_LEFT <= s["left"] <= MAX_LEFT or now - self.kalshi_at > 5 or now - self.spot_at > 5: continue
                side, ev, ask = max((("YES", s["blend_ev"][0], m["yes_ask"]), ("NO", s["blend_ev"][1], m["no_ask"])), key=lambda x: -9 if x[1] is None else x[1]); q = s["blend"]
                if ask is None or not BLEND_MIN <= ask <= BLEND_MAX or ev is None or q is None or ev < BLEND_EDGE: continue
            a["open"] = {"ticker": m["ticker"], "close": m["close"], "strike": m["strike"], "side": side, "ask": ask, "count": max(1, int(STAKE / (ask / 100 + fee(ask / 100)))), "p": None if q is None else round(q if side == "YES" else 1 - q, 4), "ev": None if ev is None else round(ev, 4), "at": now}; dirty = True
            if name == "blend": a["open"]["votes"] = s["votes"]; self.plus_step(a["open"]); a["open"]["exits"] = {}  # what the others said, to see later which of them matter
            if name == "lines": a["open"].update(self.go, exit=None)
        if dirty: self.save_paper()

    def plus_step(self, bet):
        """Blend + everything decides at the very moment Blend buys: the same bet, or none for that round. Without the 33 exchanges it sits out."""
        a, v = self.paper["plus"], bet["votes"]
        if a["open"]: return
        off = v["All-exchange volume"] is None
        if off or sum(x or 0 for x in v.values()) * (1 if bet["side"] == "YES" else -1) < 0:
            k = "off" if off else "skips"; a[k] = (a.get(k, []) + [bet["ticker"]])[-3000:]
        else:
            a["open"] = dict(bet)

    def grade(self, now):
        """our chance and Kalshi's price at the same moments, scored once Kalshi's official result is in"""
        done = [k for k, g in self.pend.items() if g["close"] in self.finals or now > g["close"] + 120]
        for k in done:
            g = self.pend.pop(k); f = self.finals.get(g["close"])
            if f is not None: self.paper["grades"].append([g["p"], g["mid"], int(f >= g["strike"])])
        if done: self.paper["grades"] = self.paper["grades"][-3000:]; self.save_paper()

    def cash_out(self, now):
        """the Cash out button (owner, Dec 23 2026: "Make a cash out button I can do manually from the page"): sells the open Blend bet at Kalshi's live price. Only he can press it"""
        a = self.paper["blend"]; t = a["open"]; bid = self.bid(t["side"]) if t and self.mk and t["ticker"] == self.mk["ticker"] and now < t["close"] and now - self.kalshi_at < 5 else None
        if not bid: return False
        pnl = self.sold_pnl(t, bid); t.update(sold=bid, exit="you", at_sold=now, official=True, result="won" if pnl > 0 else "lost", pnl=pnl); a["trades"].append(t); a["open"] = None; self.save_paper(); return True

    def paper_view(self):
        out, was = {}, self.paper.get("before") or {}; was = was if was.get("rules") == 2 else {}
        for name in ("spec", "lines", "blend", "plus"):
            a = self.paper[name]; b = [x for x in (was.get(name) or {}).get("trades", []) if x.get("result") in ("won", "lost")]; t = [x for x in a["trades"] if x["result"] != "void"]; won = sum(x["result"] == "won" for x in t)
            out[name] = {"open": a["open"], "n": len(t), "won": won, "rate": won / len(t) if t else None, "need": statistics.fmean(x["ask"] / 100 + fee(x["ask"] / 100) for x in t) if t else None, "pnl": round(sum(x["pnl"] for x in t), 2), "last": a["trades"][-6:][::-1], "before": {"n": len(b), "won": sum(x["result"] == "won" for x in b), "pnl": round(sum(x["pnl"] for x in b), 2)} if b else None}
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
    if k == "match":
        at = datetime.fromisoformat(d["time"].replace("Z", "+00:00")).timestamp() if d.get("time") else None
        E.on_trade(now, float(d["price"]), float(d["size"]), d["side"] == "sell", at)  # Coinbase names the resting side: it sold, so someone bought
    elif k == "l2update":
        for side, p, q in d["changes"]: E.book.update(side, float(p), float(q))
        E.on_book(now)
    elif k == "snapshot": E.book.snapshot(d["bids"], d["asks"]); E.depth = E.book.top5()


def on_kraken(d, now):
    if d.get("feed") == "trade" and d.get("product_id") == PERP: E.perp, E.perp_at = float(d["price"]), now
    elif d.get("feed") == "trade_snapshot" and d.get("trades"):
        q = max(d["trades"], key=lambda x: x["time"]); E.perp, E.perp_at = float(q["price"]), q["time"] / 1000


async def kalshi_loop():
    """the live prices every 0.7 s; the round's target as soon as Kalshi posts it (about 5 s into the round), then a look every minute"""
    async with aiohttp.ClientSession(trust_env=True, timeout=aiohttp.ClientTimeout(total=6), headers={"User-Agent": "local-cockpit"}) as http:
        async def get(path):
            async with http.get(KALSHI + path, ssl=TLS) as r:
                if r.status == 404: return {}  # the new round is not up yet
                r.raise_for_status(); return await r.json()
        looked = 0.0
        while True:
            wait = 0.7
            try:
                now = time.time(); name = round_name((now // 900 + 1) * 900); here = lambda: E.mk is not None and E.mk["ticker"] == name
                if now - looked >= (60 if here() and E.mk["strike"] else 1.4): looked = now; E.on_market(time.time(), (await get(name)).get("market"))
                if here():
                    book = (await get(name + "/orderbook?depth=1")).get("orderbook_fp")
                    if book: E.on_prices(time.time(), book)
                E.errors["Kalshi"] = None
            except aiohttp.ClientResponseError as e: wait = 2.5 if e.status == 429 else 1.5; E.errors["Kalshi"] = "asked to slow down" if e.status == 429 else f"HTTP {e.status}"
            except asyncio.CancelledError: raise
            except Exception as e: E.errors["Kalshi"] = f"{type(e).__name__}: {e}"[:120]
            await asyncio.sleep(wait)


async def candle_loop():
    """1-minute candles every 10 seconds; the 5-minute chart as soon as each candle is closed; the 1-hour ones for the trend"""
    async with aiohttp.ClientSession(trust_env=True, timeout=aiohttp.ClientTimeout(total=8), headers={"User-Agent": "local-cockpit"}) as http:
        async def get(size):  # a new address each time: Coinbase otherwise hands back copies up to 5 minutes old
            async with http.get(f"{CANDLES}{size}&_={int(time.time() * 1000)}", ssl=TLS) as r: r.raise_for_status(); return await r.json()
        minute = hour = done = 0
        while True:
            try:
                now = time.time(); five = int(now // 300) * 300
                if five != done and now - five >= 2:
                    if int(now // 3600) != hour: E.hours = [dict(zip("tlhocv", r)) for r in reversed(await get(3600))]; hour = int(now // 3600)
                    rows = await get(300)
                    if rows and (rows[0][0] >= five or (rows[0][0] == five - 300 and now - five > 12)): E.on_chart(rows, time.time()); done = five
                if now - minute >= 10: E.on_candles(await get(60), time.time()); minute = now
                E.errors["Zones"] = None
            except asyncio.CancelledError: raise
            except Exception as e: E.errors["Zones"] = f"{type(e).__name__}: {e}"[:120]
            await asyncio.sleep(1.5)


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
    threading.Thread(target=start_extra, args=(E,), daemon=True, name="extra").start()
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
    await ws.accept(); await ws.send_text(json.dumps({"history": list(E.secs), "liq": list(E.liq), "c1": E.candles(), "calls": E.calls(), "v": (HERE / "index.html").stat().st_mtime})); CLIENTS.add(ws)
    try:
        while True:
            if await ws.receive_text() == "cash out": E.cash_out(time.time())
    except WebSocketDisconnect: pass
    finally: CLIENTS.discard(ws)


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
