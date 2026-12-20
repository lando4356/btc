#!/usr/bin/env python3
"""ONE · BTC 5m — the finplot desktop app (owner, Dec 19: "I want finplot chart" -> "Yes build it").

The real finplot (highfestiva/finplot, PyQtGraph / OpenGL) in its own window on the Mac, fed live by the same data as the
/one web page: the aggr.trade exchange websockets (every USDT price and amount converted with Coinbase's USDT-USD rate)
-> one global BTC price, 5-second candles, the Fast Futures Lead (0.40 OKX + 0.35 Bybit + 0.25 Coinbase), the rolling
60-second TWAP, Polymarket's 5-minute price to beat (from the site's /one/market), buy / sell volume + CVD, and the
owner's MICRO engine (AggrSignalEngine rules, unchanged) with its UP % / DOWN % and Micro Fair vs Polymarket's ask.
Display only: it places no bets, needs no keys and stores nothing.

Layout (owner, Dec 19 9:02 AM): a HUD with ONE call (WAIT / BUY UP @ Xc / BUY DOWN @ Xc), the UP % | DOWN % tug of war,
8 s flow, Micro Fair vs Poly Ask and 1x / 2x; pane 1 price (Fast Lead, cyan 60s TWAP, yellow price to beat, 5-s
candles, L2 liquidity walls within $40 from Coinbase + OKX depth, entry triangles and cash-out marks); pane 2 taker
buy / sell $ per 5 s + purple liquidation marks; pane 3 the running net CVD. Keys: y = bought UP, n = bought DOWN,
c = closed; macOS `say` speaks the countdown and the alerts. Every feed runs in its own thread and writes under one
lock; events go through a queue; the window reads it all in finplot.timer_callback 144 times a second (since Dec 19 8 PM,
his monitor is 144 Hz; 60 from 7 PM, 20 before), with 1-second candles of the global price whose last candle moves with
every trade. Speed: finplot redraws its items only when the second turns (one item per frame), the live candle + the
Fast Lead's tip are drawn on top every frame (LiveTip), the HUD text only when it changed, and the engine keeps its 60
checks a second.
"""
import json, math, threading, time, gzip, queue, subprocess, sys
from datetime import datetime
from collections import deque

import numpy as np
import pandas as pd
import requests
import websocket
import finplot as fplt
import pyqtgraph as pg
from pyqtgraph.Qt import QtCore, QtWidgets

SITE = "https://btc.landomando-2020.workers.dev"
P = 300            # a Polymarket round: 5 minutes
SHOW = 480         # seconds on screen (8 minutes, 1-second rows)
FPS = 144          # window refresh (owner, Dec 19 8:09 PM: his monitor runs at 144 Hz; 60 before, "the 60fps everything")
ENGINE_HZ = 60     # the engine (evaluate / decide / exits) keeps its pace of 60 a second; only the drawing follows FPS

lock = threading.Lock()
HOOKS = []  # other engines that want every trade: f(global_price, usd, buy, t_ms) (the Takeoff app uses this)
TICK_HOOKS = []  # every raw Coinbase BTC-USD match: f(src, exch_ms, price, btc_size, taker_side) (the PRE-APEX window feeds his chart class with it)
EVQ = queue.Queue()  # calls, alerts, liquidations -> the window
S = {"liqs": deque(maxlen=500), "cbH": deque(maxlen=600), "futH": deque(maxlen=600), "walls": [], "asks": {"up": deque(maxlen=400), "down": deque(maxlen=400)},
     "leadH": deque(maxlen=2400), "cvd": 0.0, "usdt": 1.0, "last": {}, "px": None, "cb": None, "okx": None, "by": None, "lead": None,
     "trades": deque(), "secs": deque(maxlen=1800), "ob": {}, "c1s": {}, "bk": {}, "mk": {}, "feeds": {}, "c1": [], "ptb": (0, None, None)}

# ---------------- venues (aggr.trade's list, the ones that answer a US connection) ----------------
VENUES = {"Coinbase": ("spot", "USD"), "Bitstamp": ("spot", "USD"), "Kraken": ("spot", "USD"), "Bitfinex": ("spot", "USD"),
          "Binance.US": ("spot", "USDT"), "Gate.io": ("spot", "USDT"), "Bitget": ("spot", "USDT"), "Bybit spot": ("spot", "USDT"),
          "OKX spot": ("spot", "USDT"), "Bybit futures": ("perp", "USDT"), "OKX futures": ("perp", "USDT"), "Kraken futures": ("perp", "USD"),
          "Bitget futures": ("perp", "USDT"), "Gate futures": ("perp", "USDT"), "MEXC futures": ("perp", "USDT"), "Deribit": ("perp", "USD")}


def now_ms():
    return time.time() * 1000


def agg(name, p, amt, buy, tms=None, usd_amt=False):
    """one trade from one exchange: amt in its quote (USD or USDT), or dollars already (inverse contracts)"""
    v = VENUES.get(name)
    if not v or not (p > 0) or not (amt > 0):
        return
    r = S["usdt"] if v[1] == "USDT" else 1.0
    trade(name, p * r, amt if usd_amt else amt * r, buy, tms)


def global_px():
    n = time.time()
    xs = sorted(x["p"] for x in S["last"].values() if n - x["at"] < 10)
    if not xs:
        return None
    med = xs[len(xs) // 2]
    ok = [x for x in xs if abs(x / med - 1) < 0.003]
    return sum(ok) / len(ok)


def trade(src, p, usd, buy, tms=None):
    t = tms if tms and abs(tms - now_ms()) < 60000 else now_ms()
    with lock:
        S["trades"].append((t, usd, buy, src))
        k = int(t // 5000) * 5000   # 5-second buy / sell buckets
        b = S["bk"].setdefault(k, [0.0, 0.0])
        b[0 if buy else 1] += usd
        S["last"][src] = {"p": p, "at": time.time()}
        S["feeds"][src] = time.time()
        S["cvd"] += usd if buy else -usd
        if src == "Coinbase":
            S["cb"] = p; S["cbH"].append((t, p))
        elif src == "OKX futures":
            S["okx"] = p
        elif src == "Bybit futures":
            S["by"] = p
        g = global_px()
        if g is not None:
            S["px"] = g
            c1 = S["c1s"].get(int(t // 1000))  # 1-second candles of the global price
            if c1 is None:
                S["c1s"][int(t // 1000)] = [g, g, g, g]
            else:
                c1[1] = max(c1[1], g); c1[2] = min(c1[2], g); c1[3] = g
        parts = [(S["okx"], 0.40, "OKX futures"), (S["by"], 0.35, "Bybit futures"), (S["cb"], 0.25, "Coinbase")]
        parts = [(v, w) for v, w, f in parts if v is not None and time.time() - S["feeds"].get(f, 0) < 15]
        if parts:
            S["lead"] = sum(v * w for v, w in parts) / sum(w for _, w in parts)
            if not S["leadH"] or t - S["leadH"][-1][0] >= 50:
                S["leadH"].append((t, S["lead"]))
        if src in ("OKX futures", "Bybit futures"):
            f = [v for v in (S["okx"], S["by"]) if v is not None]
            S["futH"].append((t, sum(f) / len(f)))
        micro_tick(p, usd / p, buy, VENUES[src][0] == "spot", t)
        if S["px"] is not None:
            for h in HOOKS:
                h(S["px"], usd, buy, t)


# ---------------- MICRO: the owner's AggrSignalEngine, his rules exactly (as on Sweaty Hands / ONE) ----------------
M = {"ticks": deque(), "vol": deque(maxlen=240), "twap": None, "dist": None, "buy": 50.0, "vel": 1.0, "dir": None, "round": 0}


def micro_tick(price, size, buy, spot, tms):
    t = tms / 1000
    T = M["ticks"]
    T.append((t, price, size, buy, spot))
    while T and t - T[0][0] > 960:
        T.popleft()
    r = int(t // P) * P
    left = max(0.0, r + P - t)
    ss = sn = b = s = 0.0
    for x in reversed(T):
        a = t - x[0]
        if a > 180:
            break
        if x[4] and a <= 60:
            ss += x[1]; sn += 1
        if a <= 15:
            if x[3]: b += x[2]
            else: s += x[2]
    twap = ss / sn if sn else price
    pr = S["ptb"]
    strike = pr[1] if pr[0] == r and pr[1] else twap
    dist = twap - strike
    tot = b + s
    bp = b / tot * 100 if tot > 0 else 50.0
    M["vol"].append(tot)
    avg = sum(M["vol"]) / len(M["vol"])
    vel = tot / avg if avg > 0 else 1.0
    M.update(twap=twap, dist=dist, buy=bp, vel=vel)
    if M["round"] != r:
        M["round"] = r; M["dir"] = None
    if abs(dist) > left * 0.45 or vel > 4.5:
        return
    if bp >= 66 and vel >= 1.6 and dist > -15:
        M["dir"] = "UP"
    elif bp <= 34 and vel >= 1.6 and dist < 15:
        M["dir"] = "DOWN"


# ---------------- exchange websockets ----------------
def feed(name, url, subs, on_msg, ping=None, every=20):
    def run():
        while True:
            try:
                ws = websocket.create_connection(url, timeout=30, skip_utf8_validation=True)
                for m in subs or []:
                    ws.send(m if isinstance(m, str) else json.dumps(m))
                last = time.time()
                while True:
                    if ping and time.time() - last > every:
                        ws.send(ping if isinstance(ping, str) else json.dumps(ping)); last = time.time()
                    raw = ws.recv()
                    if isinstance(raw, bytes):
                        try: raw = gzip.decompress(raw).decode()
                        except Exception: continue
                    if raw in ("pong", "PONG"):
                        continue
                    try:
                        on_msg(json.loads(raw), ws)
                    except Exception:
                        pass
            except Exception:
                time.sleep(5)
    threading.Thread(target=run, daemon=True, name=name).start()


def start_feeds():
    A = agg
    def cb(m, ws):
        if m.get("type") in ("match", "last_match"):
            A("Coinbase", float(m["price"]), float(m["size"]) * float(m["price"]), m["side"] == "sell")  # maker sell = taker buy
            if TICK_HOOKS and m.get("type") == "match":  # the raw match: exchange time, price, size, taker side
                ex = datetime.fromisoformat(m["time"].replace("Z", "+00:00")).timestamp() * 1000.0
                for h in TICK_HOOKS: h("Coinbase", ex, float(m["price"]), float(m["size"]), "buy" if m["side"] == "sell" else "sell")
    feed("Coinbase", "wss://ws-feed.exchange.coinbase.com", [{"type": "subscribe", "product_ids": ["BTC-USD"], "channels": ["matches"]}], cb)
    def bs(m, ws):
        if m.get("event") == "trade":
            d = m["data"]; A("Bitstamp", float(d["price"]), float(d["amount"]) * float(d["price"]), int(d["type"]) == 0)
    feed("Bitstamp", "wss://ws.bitstamp.net", [{"event": "bts:subscribe", "data": {"channel": "live_trades_btcusd"}}], bs)
    def kr(m, ws):
        if m.get("channel") == "trade" and m.get("type") == "update":
            for d in m["data"]: A("Kraken", float(d["price"]), float(d["qty"]) * float(d["price"]), d["side"] == "buy")
    feed("Kraken", "wss://ws.kraken.com/v2", [{"method": "subscribe", "params": {"channel": "trade", "symbol": ["BTC/USD"]}}], kr, {"method": "ping"}, 30)
    def bf(m, ws):
        if isinstance(m, list) and len(m) > 2 and m[1] == "te":
            a, px = float(m[2][2]), float(m[2][3]); A("Bitfinex", px, abs(a) * px, a > 0)
    feed("Bitfinex", "wss://api-pub.bitfinex.com/ws/2", [{"event": "subscribe", "channel": "trades", "symbol": "tBTCUSD"}], bf)
    def bnu(d, ws):
        if d.get("e") == "trade": A("Binance.US", float(d["p"]), float(d["q"]) * float(d["p"]), not d["m"], d["T"])
    feed("Binance.US", "wss://stream.binance.us:9443/ws/btcusdt@trade", None, bnu)
    def gt(m, ws):
        if m.get("channel") == "spot.trades" and m.get("event") == "update":
            r = m["result"]; A("Gate.io", float(r["price"]), float(r["amount"]) * float(r["price"]), r["side"] == "buy")
    feed("Gate.io", "wss://api.gateio.ws/ws/v4/", [{"time": int(time.time()), "channel": "spot.trades", "event": "subscribe", "payload": ["BTC_USDT"]}], gt, {"time": 0, "channel": "spot.ping"})
    def bg(inst, name):
        def f(m, ws):
            if (m.get("arg") or {}).get("channel") == "trade" and m.get("action") != "snapshot":
                for d in m.get("data") or []: A(name, float(d["price"]), float(d["size"]) * float(d["price"]), d["side"] == "buy")
        feed(name, "wss://ws.bitget.com/v2/ws/public", [{"op": "subscribe", "args": [{"instType": inst, "channel": "trade", "instId": "BTCUSDT"}]}], f, "ping", 25)
    bg("SPOT", "Bitget"); bg("USDT-FUTURES", "Bitget futures")
    # Bitget has no public liquidation stream; its forced orders show up only in its trades
    def bys(m, ws):
        if m.get("topic") == "publicTrade.BTCUSDT":
            for d in m["data"]: A("Bybit spot", float(d["p"]), float(d["v"]) * float(d["p"]), d["S"] == "Buy", d["T"])
    feed("Bybit spot", "wss://stream.bybit.com/v5/public/spot", [{"op": "subscribe", "args": ["publicTrade.BTCUSDT"]}], bys, {"op": "ping"})
    def byf(m, ws):
        if m.get("topic") == "publicTrade.BTCUSDT":
            for d in m["data"]: A("Bybit futures", float(d["p"]), float(d["v"]) * float(d["p"]), d["S"] == "Buy", d["T"])
        elif m.get("topic") == "allLiquidation.BTCUSDT":
            for d in (m["data"] if isinstance(m["data"], list) else [m["data"]]): liq("Bybit", float(d["p"]) * float(d["v"]) * S["usdt"], d["S"] == "Buy", d.get("T"))
    feed("Bybit futures", "wss://stream.bybit.com/v5/public/linear", [{"op": "subscribe", "args": ["publicTrade.BTCUSDT", "allLiquidation.BTCUSDT"]}], byf, {"op": "ping"})
    def okx(m, ws):
        a = m.get("arg") or {}
        if a.get("channel") == "trades":
            fut = a.get("instId") == "BTC-USDT-SWAP"
            for d in m.get("data") or []:
                px = float(d["px"]); A("OKX futures" if fut else "OKX spot", px, float(d["sz"]) * (0.01 if fut else 1) * px, d["side"] == "buy", int(d["ts"]))
        elif a.get("channel") == "liquidation-orders":
            for o in m.get("data") or []:
                if o.get("instId") == "BTC-USDT-SWAP" or o.get("instFamily") == "BTC-USDT":
                    for d in o.get("details") or []:
                        liq("OKX", float(d["bkPx"]) * float(d["sz"]) * 0.01 * S["usdt"], d.get("posSide") == "long" or (d.get("posSide") == "net" and d.get("side") == "sell"), int(d["ts"]))
    feed("OKX", "wss://ws.okx.com:8443/ws/v5/public", [{"op": "subscribe", "args": [{"channel": "trades", "instId": "BTC-USDT-SWAP"}, {"channel": "trades", "instId": "BTC-USDT"}, {"channel": "liquidation-orders", "instType": "SWAP"}]}], okx, "ping", 25)
    def kf(m, ws):
        if m.get("feed") == "trade" and float(m.get("price") or 0) > 0:
            A("Kraken futures", float(m["price"]), float(m["qty"]) * float(m["price"]), m["side"] == "buy", m.get("time"))
    feed("Kraken futures", "wss://futures.kraken.com/ws/v1", [{"event": "subscribe", "feed": "trade", "product_ids": ["PF_XBTUSD"]}], kf)
    def gf(m, ws):
        if m.get("channel") == "futures.trades" and m.get("event") == "update":
            for d in m["result"]: A("Gate futures", float(d["price"]), abs(d["size"]) * 0.0001 * float(d["price"]), d["size"] > 0)
    feed("Gate futures", "wss://fx-ws.gateio.ws/v4/ws/usdt", [{"time": int(time.time()), "channel": "futures.trades", "event": "subscribe", "payload": ["BTC_USDT"]}], gf, {"time": 0, "channel": "futures.ping"})
    first = {"x": True}
    def mx(m, ws):
        if m.get("channel") != "push.deal":
            return
        if first["x"]:
            first["x"] = False; return
        for d in (m["data"] if isinstance(m["data"], list) else [m["data"]]):
            A("MEXC futures", float(d["p"]), float(d["v"]) * 0.0001 * float(d["p"]), d["T"] == 1)
    feed("MEXC futures", "wss://contract.mexc.com/edge", [{"method": "sub.deal", "param": {"symbol": "BTC_USDT"}}], mx, {"method": "ping"}, 15)
    def dr(m, ws):
        for d in ((m.get("params") or {}).get("data") or []):
            A("Deribit", float(d["price"]), float(d["amount"]), d["direction"] == "buy", d["timestamp"], usd_amt=True)
    feed("Deribit", "wss://www.deribit.com/ws/api/v2", [{"jsonrpc": "2.0", "id": 1, "method": "public/subscribe", "params": {"channels": ["trades.BTC-PERPETUAL.100ms"]}}], dr)


def liq(src, usd, long_liq, tms=None):
    t = float(tms) if tms and abs(float(tms) - now_ms()) < 60000 else now_ms()
    with lock:
        S["liqs"].append((t, usd, long_liq, src))
    EVQ.put(("liq", t, usd, long_liq, src))


# ---------------- Polymarket: the round's CLOB websocket (best ask + its size, for the sweep check) ----------------
def clob_loop():
    while True:
        mk = S["mk"]
        up, dn = mk.get("upToken"), mk.get("downToken")
        if not up:
            time.sleep(1); continue
        slug = mk.get("slug")
        try:
            ws = websocket.create_connection("wss://ws-subscriptions-clob.polymarket.com/ws/market", timeout=10, skip_utf8_validation=True)
            ws.send(json.dumps({"assets_ids": [up, dn], "type": "market"}))
            levels = {up: {}, dn: {}}; last = time.time()
            while S["mk"].get("slug") == slug:
                if time.time() - last > 10:
                    ws.send("PING"); last = time.time()
                try:
                    raw = ws.recv()
                except websocket.WebSocketTimeoutException:
                    continue
                if raw == "PONG":
                    continue
                for ev in (lambda d: d if isinstance(d, list) else [d])(json.loads(raw)):
                    if ev.get("event_type") == "book" and ev.get("asset_id") in levels:
                        levels[ev["asset_id"]] = {float(x["price"]): float(x["size"]) for x in (ev.get("asks") or ev.get("sells") or [])}
                    elif ev.get("event_type") == "price_change":
                        for c in ev.get("price_changes") or [ev]:
                            if c.get("asset_id") in levels and str(c.get("side", "")).upper() == "SELL":
                                lv = levels[c["asset_id"]]; px, sz = float(c["price"]), float(c["size"])
                                if sz > 0: lv[px] = sz
                                else: lv.pop(px, None)
                    for tok, k in ((up, "up"), (dn, "down")):
                        lv = levels[tok]
                        if lv:
                            a = min(lv); bid = None
                            with lock:
                                S["asks"][k].append((time.time(), a, lv[a]))
                                cur = S["mk"].get(k) or {}
                                S["mk"][k] = {"bid": cur.get("bid"), "ask": a}
                S["feeds"]["Polymarket"] = time.time()
            ws.close()
        except Exception:
            time.sleep(2)


def sweep(k):
    """SMART MONEY SWEEP: the best-ask size drops 40%+ within 3 s (or the level is taken and the ask moves up)"""
    H = list(S["asks"][k]); t = time.time()
    if not H: return False
    L = H[-1]
    for i, h in enumerate(H[:-1]):
        nxt = H[i + 1]
        if h[0] < t - 3 and nxt[0] < t - 3: continue
        if h[1] == L[1] and h[2] > 0 and L[2] <= h[2] * 0.6: return True
        if L[1] > h[1] and h[2] > 0: return True
    return False


def ask_peak(k, sec):
    t = time.time(); H = list(S["asks"][k]); m = None
    for i, h in enumerate(H):
        live = h[0] >= t - sec or (i + 1 < len(H) and H[i + 1][0] > t - sec)
        if live and (m is None or h[1] > m): m = h[1]
    return m


# ---------------- L2 liquidity walls within $40 of spot (Coinbase + OKX depth, every 2 s) ----------------
def walls_loop():
    while True:
        try:
            spot = S["px"]
            if spot:
                lv = {}
                try:
                    b = requests.get("https://api.exchange.coinbase.com/products/BTC-USD/book?level=2", timeout=5).json()
                    for side in ("bids", "asks"):
                        for x in b.get(side, [])[:2000]:
                            px, sz = float(x[0]), float(x[1])
                            if abs(px - spot) <= 40: lv[(side, int(px // 5) * 5)] = lv.get((side, int(px // 5) * 5), 0) + px * sz
                except Exception:
                    pass
                try:
                    o = requests.get("https://www.okx.com/api/v5/market/books", params={"instId": "BTC-USDT-SWAP", "sz": 400}, timeout=5).json()["data"][0]
                    for side in ("bids", "asks"):
                        for x in o[side]:
                            px, sz = float(x[0]) * S["usdt"], float(x[1]) * 0.01
                            if abs(px - spot) <= 40: lv[(side, int(px // 5) * 5)] = lv.get((side, int(px // 5) * 5), 0) + px * sz
                except Exception:
                    pass
                if lv:
                    med = sorted(lv.values())[len(lv) // 2]
                    ws = [(side, lo, usd) for (side, lo), usd in lv.items() if usd >= 2 * med and usd >= 250000]  # a wall: twice the usual $5 band within $40, $250k+
                    with lock:
                        S["walls"] = ws; S["wallMed"] = med
        except Exception:
            pass
        time.sleep(2)


# ---------------- REST: USDT rate, candles (for the volatility), Polymarket's round ----------------
def rest_loop():
    last_c1 = 0
    while True:
        try:
            r = float(requests.get("https://api.exchange.coinbase.com/products/USDT-USD/ticker", timeout=5).json()["price"])
            if 0.97 < r < 1.03: S["usdt"] = r
        except Exception:
            pass
        if time.time() - last_c1 > 120:
            try:
                j = requests.get("https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60", timeout=8).json()
                S["c1"] = [row[4] for row in reversed(j)][-61:]; last_c1 = time.time()
            except Exception:
                pass
        time.sleep(30)


def market_loop():
    while True:
        try:
            r = int(time.time() // P) * P
            m = requests.get(SITE + "/one/market", params={"start": r, **({"tf": 15} if P == 900 else {})}, timeout=4).json()
            if m.get("slug"):
                m["at"] = time.time(); S["mk"] = m; S["feeds"]["Polymarket"] = time.time()
        except Exception:
            pass
        time.sleep(1)


def sample_loop():
    """every 0.25 s: the per-second global price + 60-s TWAP; the round's price to beat"""
    while True:
        with lock:
            px = S["px"]
            if px is not None:
                t = int(time.time())
                q = S["secs"]
                if q and q[-1][0] == t:
                    q[-1][1] = px
                else:
                    if q:
                        for k in range(q[-1][0] + 1, t): q.append([k, q[-1][1], q[-1][2], q[-1][3], q[-1][4]])
                    q.append([t, px, None, S["cvd"], S["lead"]])
                xs = [x[1] for x in q if x[0] > t - 60]
                q[-1][2] = sum(xs) / len(xs); q[-1][3] = S["cvd"]; q[-1][4] = S["lead"]
                r = t // P * P
                mk = S["mk"]
                if mk.get("start") == r and mk.get("beat"):
                    S["ptb"] = (r, float(mk["beat"]), "Polymarket")
                elif S["ptb"][0] != r:
                    full = q[0][0] <= t - 60
                    S["ptb"] = (r, q[-1][2] if full else px, "own lock (est.)")
            cut = now_ms() - 120000
            while S["trades"] and S["trades"][0][0] < cut: S["trades"].popleft()
            for k in [k for k in S["bk"] if k < now_ms() - 1200000]: del S["bk"][k]
            for k in [k for k in S["c1s"] if k < time.time() - 1200]: del S["c1s"][k]
        time.sleep(0.25)


def vol(sec):
    t0 = now_ms() - sec * 1000; b = s = 0.0
    for t, u, buy, _ in S["trades"]:
        if t >= t0:
            if buy: b += u
            else: s += u
    return b, s


def phi(z):
    return 0.5 * (1 + math.erf(z / math.sqrt(2)))


def fair():
    """MICRO's win chance, as on ONE: Fast Lead vs the price to beat with the seconds left, MICRO's tilt and the volume"""
    q = S["secs"]; r, K, _ = S["ptb"]
    if not q or K is None or S["lead"] is None:
        return None
    t = time.time(); left = r + P - t; tw = q[-1][2]; lead = S["lead"]
    m = lead if left >= 60 else (tw * (60 - left) + lead * left) / 60
    v = max(3, left - 30) if left >= 60 else max(1, left * left / 180)
    c = S["c1"]
    if len(c) > 20:
        rs = [math.log(c[i] / c[i - 1]) for i in range(1, len(c))]
        sd = max(math.sqrt(sum(x * x for x in rs) / len(rs)) / math.sqrt(60) * (S["px"] or c[-1]), 0.5)
    else:
        sd = (S["px"] or 1e5) * 0.0004
    lk = M["dir"] if M["round"] == r else None
    mt = (0.5 if lk == "UP" else -0.5 if lk == "DOWN" else 0) + max(-1, min(1, (M["buy"] - 50) / 16)) * min(M["vel"] / 1.6, 1) * 0.3
    b15, s15 = vol(15); b60, s60 = vol(60)
    br = b15 / (b15 + s15) if b15 + s15 > 0 else 0.5
    z = (m - K) / (sd * math.sqrt(v)) + 0.35 * mt / 0.8 + 0.30 * (2 * br - 1) + 0.15 * ((b60 - s60) / (b60 + s60) if b60 + s60 > 0 else 0)
    return min(0.97, max(0.03, phi(z))), lk, br, left


# ---------------- the ONE engine (as on the /one page): MICRO decides the side ----------------
ENG = {"active": None, "cd": None, "last": 0.0, "round": 0, "calls": 0, "marks": [], "pos": None, "ex": {}, "bias": None, "E": None, "cash": []}
FEE = 0.07


def say(txt):
    """macOS voice (the `say` command); elsewhere nothing"""
    if sys.platform != "darwin":
        return
    try:
        if ENG.get("voice") and ENG["voice"].poll() is None: ENG["voice"].terminate()
        ENG["voice"] = subprocess.Popen(["say", "-r", "230", txt])
    except Exception:
        pass


def lead_hilo(sec):
    t = now_ms() - sec * 1000; xs = [v for (tt, v) in S["leadH"] if tt >= t]
    return (max(xs), min(xs)) if xs else (None, None)


def evaluate():
    fr = fair()
    if not fr:
        return None
    p_up, lk, br, left = fr
    mk = S["mk"]; E = {"pUp": p_up, "lock": lk, "br": br, "left": left, "cands": []}
    hi30, lo30 = lead_hilo(30); lead = S["lead"]
    for side, k, p in (("UP", "up", p_up), ("DOWN", "down", 1 - p_up)):
        bk = mk.get(k) or {}; a, b = bk.get("ask"), bk.get("bid")
        if a is None or b is None:
            continue
        spread = round((a - b) * 100); ev = p - a - FEE * a * (1 - a); fair_c = round(p * 100); gap = fair_c - round(a * 100)
        match = lk == side; vr = br if side == "UP" else 1 - br
        pull = (hi30 - lead) if side == "UP" and hi30 else (lead - lo30) if lo30 else 0
        peak = ask_peak(k, 30); disc = round((peak - a) * 100) if peak else 0
        kind = "dip" if match and 15 <= pull <= 45 and disc >= 6 else "stale" if match and gap >= 8 else "edge" if match and p >= 0.58 and ev >= 0.015 else None
        kel = max(0.0, (p - a) / (1 - a)) / 4; sw = match and sweep(k)
        block = f"spread {spread}¢" if spread > 4 else (f"MICRO is {lk}" if lk else "no MICRO consensus") if not match else f"{'buy' if side == 'UP' else 'sell'} volume {round(vr * 100)}% < 56%" if vr < 0.56 else None
        E["cands"].append(dict(side=side, ask=a, bid=b, p=p, ev=ev, fair=fair_c, gap=gap, disc=disc, kind=kind, block=block, sweep=sw, size="2x" if sw or kel >= 0.06 else "1x"))
    rank = {"dip": 3, "stale": 2, "edge": 1}
    ok = [c for c in E["cands"] if c["kind"] and not c["block"]]
    E["best"] = max(ok, key=lambda c: (rank[c["kind"]], c["ev"])) if ok else None
    E["lead_c"] = next((c for c in E["cands"] if c["side"] == lk), None) or (max(E["cands"], key=lambda c: c["ev"]) if E["cands"] else None)
    E["bias"] = lk or ("UP" if p_up >= 0.5 else "DOWN")
    return E


TAG = {"stale": "STALE QUOTE STRIKE", "dip": "MICRO DIP BUY", "edge": "MICRO EDGE"}


def fire(b, t):
    c = dict(b, at=t, px=S["lead"] or S["px"], round=int(t // P) * P)
    c["tag"] = "MICRO POP SHORT" if c["kind"] == "dip" and c["side"] == "DOWN" else TAG[c["kind"]]
    ENG["active"] = c; ENG["cd"] = None; ENG["last"] = t; ENG["calls"] += 1; ENG["marks"].append((t, c["px"], c["side"]))
    say(f"{c['tag'].lower()}. {'smart money sweep, double size. ' if c['sweep'] else ''}Buy {c['side']} at {round(c['ask'] * 100)} cents now")


def decide(E):
    t = time.time(); r = int(t // P) * P
    if ENG["round"] != r:
        ENG.update(round=r, calls=0, active=None, cd=None)
    if E is None:
        return
    if E["left"] < 45:
        ENG["active"] = None; ENG["cd"] = None; return
    b = E["best"]; A = ENG["active"]
    if A:
        still = b and b["side"] == A["side"]
        A["gone"] = 0 if still else (A.get("gone") or t)
        if not still and t - A["gone"] > 4: ENG["active"] = None
        if ENG["active"]: return
    if ENG["cd"]:
        cd = ENG["cd"]
        if not b or b["side"] != cd["side"]:
            ENG["cd"] = None; return
        n = 3 - int(t - cd["at"])
        if n != cd["n"]:
            cd["n"] = n
            if n > 0: say(str(n))
        if t - cd["at"] >= 3: fire(b, t)
        return
    if not b or ENG["calls"] >= 3 or t - ENG["last"] < 25:
        return
    prev = ENG["marks"][-1] if ENG["marks"] else None
    if prev and int(prev[0] // P) * P == r and prev[2] != b["side"] and t - prev[0] < 60:
        return  # no scalping: no flip within a minute
    if b["kind"] in ("stale", "dip"):
        fire(b, t)
    else:
        ENG["cd"] = {"side": b["side"], "at": t, "n": 3}; say(f"{b['side']}. 3")


def hist_ago(H, sec):
    t = now_ms() - sec * 1000
    for tt, v in reversed(H):
        if tt <= t: return v
    return H[0][1] if H else None


def pos_check(E):
    """+12c lock; CASH OUT only after 3 s under 49% (or < 42% on 2.5x volume), Coinbase confirming, outside the TWAP cushion,
    and with your side's share of the last 15 s of volume under 45% (as on /one)"""
    P_ = ENG["pos"]
    if not P_ or E is None:
        return None
    if P_["slug"] != S["mk"].get("slug"):
        return (f"{P_['side']} round over · press c", False)
    t = time.time(); U = P_["side"] == "UP"; bk = S["mk"].get("up" if U else "down") or {}; bid = bk.get("bid")
    p = E["pUp"] if U else 1 - E["pUp"]; gain = bid - P_["entry"] if bid is not None and P_.get("entry") is not None else None
    X = ENG["ex"]; a = note = None
    if gain is not None and gain >= 0.12:
        a = f"SELL · +{round(gain * 100)}¢ PROFIT LOCK"
    else:
        if p < 0.49:
            X.setdefault("below", t)
        elif p > 0.50 and X.get("below"):
            if t - X["below"] < 3: X["absorbed"] = t
            X.pop("below", None)
        crash = p < 0.42 and M["vel"] >= 2.5; held = X.get("below") and t - X["below"] >= 3
        if crash or held:
            sg = 1 if U else -1
            fm = (S["futH"][-1][1] - hist_ago(S["futH"], 5)) * sg if S["futH"] else 0
            sm = (S["cbH"][-1][1] - hist_ago(S["cbH"], 5)) * sg if S["cbH"] else 0
            cbflow = sum((u if buy else -u) for (tt, u, buy, src) in S["trades"] if src == "Coinbase" and tt >= now_ms() - 10000) * sg
            r, K, _ = S["ptb"]; tw = S["secs"][-1][2] if S["secs"] else None
            wick = fm <= -8 and (sm > -5 or sm > fm / 3) and cbflow > 0
            cushion = E["left"] < 90 and tw and K and (tw - K) * sg >= 25 and ((S["cb"] or S["px"]) - K) * sg >= 25
            b15, s15 = vol(15); vr = (b15 if U else s15) / ((b15 + s15) or 1)
            if wick: note = "HOLD — FUTURES WICK ONLY"
            elif cushion: note = "HOLD — TWAP CUSHION"
            elif vr >= 0.45: note = f"HOLD — VOLUME STILL {round(vr * 100)}% {'BUY' if U else 'SELL'}"
            else: a = f"CASH OUT {P_['side']} NOW"
        elif X.get("below"):
            note = f"watching: under 49% for {t - X['below']:.1f}s"
        elif X.get("absorbed") and t - X["absorbed"] < 6:
            note = "HOLDING — SHAKEOUT ABSORBED"
    if a and P_.get("alerted") != a:
        P_["alerted"] = a; say(a.replace("·", "").replace("+", ""))
        if a.startswith("CASH OUT"): ENG["cash"].append((t, S["lead"] or S["px"]))
    if not a and (P_.get("alerted") or "").startswith("CASH OUT"):
        P_["alerted"] = None
    base = f"{P_['side']} @ {round(P_['entry'] * 100) if P_.get('entry') is not None else '—'}¢ · bid {round(bid * 100) if bid is not None else '—'}¢ · win {round(p * 100)}%"
    return ((a + f" (bid {round(bid * 100) if bid is not None else '—'}¢)") if a else (note + " · " + base) if note else "holding " + base, bool(a))


def take(side):
    bk = S["mk"].get("up" if side == "UP" else "down") or {}
    ENG["pos"] = {"side": side, "entry": bk.get("ask"), "slug": S["mk"].get("slug"), "at": time.time()}; ENG["ex"] = {}
    say(f"holding {side}")


# ---------------- the finplot window: HUD + 3 panes, FPS (144) frames a second ----------------
def frame(tip=False):
    """one row per second for the last SHOW seconds (read under the lock: the feeds write from their own threads).
    tip=True: the live second's candle and Fast Lead are left empty, LiveTip draws them every frame"""
    with lock:
        t1 = int(time.time()); ks = list(range(t1 - SHOW + 1, t1 + 1))
        secs = {x[0]: x for x in S["secs"]}
        r_now = t1 // P * P; K = S["ptb"][1] if S["ptb"][0] == r_now else None
        lead_at = {}
        for tt, v in S["leadH"]: lead_at[int(tt // 1000)] = v
        marks = list(ENG["marks"]); cash = list(ENG["cash"]); liqs = list(S["liqs"]); bk = dict(S["bk"]); c1s = dict(S["c1s"]); pxnow = S["px"]
        rows, lastlead = [], None
        ohlc, prev = [], None
        for k in ks:  # 1-second candles; a second with no trade = flat at the last close; the live one closes at the price right now
            c = c1s.get(k)
            if c: c = list(c); prev = c[3]
            elif prev is not None: c = [prev] * 4
            if k == t1 and c and pxnow is not None:
                c[3] = pxnow; c[1] = max(c[1], pxnow); c[2] = min(c[2], pxnow)
            ohlc.append([np.nan] * 4 if tip and k == t1 else c or [np.nan] * 4)
        for k in ks:
            s = secs.get(k)
            lv = lead_at.get(k, lastlead if k < t1 else S["lead"])
            if lv is not None: lastlead = lv
            b5 = bk.get(k * 1000) if k % 5 == 0 else None  # 5-s bars at their start second
            rows.append([k * 1000, lv if lv is not None and not (tip and k == t1) else np.nan, s[2] if s else np.nan,
                         (K if k >= r_now else np.nan) if K else np.nan, b5[0] if b5 else 0.0, -(b5[1]) if b5 else 0.0,
                         s[3] if s else np.nan, np.nan, np.nan, np.nan, np.nan])
        idx = {k: i for i, k in enumerate(ks)}
        for (t, px, side) in marks:
            i = idx.get(int(t))
            if i is not None: rows[i][7 if side == "UP" else 8] = px
        for (t, px) in cash:
            i = idx.get(int(t))
            if i is not None: rows[i][9] = px
        top = max([abs(r[4]) for r in rows] + [abs(r[5]) for r in rows] + [1.0])
        for (t, usd, long_liq, src) in liqs:
            i = idx.get(int(t // 1000))
            if i is not None: rows[i][10] = top * 0.95
    df = pd.DataFrame(rows, columns=["time", "lead", "twap", "beat", "buy", "sell", "cvd", "entUp", "entDn", "cash", "liq"])
    o = np.array(ohlc, dtype=float); df["o"], df["h"], df["l"], df["c"] = o[:, 0], o[:, 1], o[:, 2], o[:, 3]
    df["time"] = pd.to_datetime(df["time"], unit="ms")
    return df


class Fps:
    """frames drawn per second, for the HUD"""
    def __init__(self):
        self.n, self.t, self.v = 0, time.time(), 0.0

    def tick(self):
        self.n += 1; now = time.time()
        if now - self.t >= 1:
            self.v = self.n / (now - self.t); self.n, self.t = 0, now
        return self.v


class LiveTip:
    """the moving tip, drawn every frame without asking finplot to redraw all 480 candles: the live 1-second candle (same
    rule and look as finplot's: open <= close = hollow #26a69a, else solid #ef5350, wick high-low, width 0.8) and the
    Fast Lead's last stretch (previous second -> right now)."""
    def __init__(self, ax, lead_item):
        self.ax = ax
        self.wick, self.body = QtWidgets.QGraphicsLineItem(), QtWidgets.QGraphicsRectItem()
        try: pen = lead_item.opts["pen"]
        except Exception: pen = pg.mkPen("#0a8f4e", width=2)
        self.lead = pg.PlotCurveItem(pen=pen)
        self.has_lead = lead_item is not None  # the APEX window has no Fast Lead line
        self.look = {up: (pg.mkPen(fplt.candle_bull_color if up else fplt.candle_bear_color),
                          pg.mkBrush(fplt.candle_bull_body_color if up else fplt.candle_bear_body_color)) for up in (True, False)}
        for it in (self.lead, self.wick, self.body):
            it.setZValue(50); ax.addItem(it)

    def draw(self, df):
        with lock:
            t1 = int(time.time()); c = S["c1s"].get(t1); px = S["px"]; ld = S["lead"]
            if c: c = list(c)
            else:  # no trade yet this second: flat at the last close, like frame()
                for k in range(t1 - 1, t1 - SHOW, -1):
                    if k in S["c1s"]:
                        c = [S["c1s"][k][3]] * 4; break
        if c and px is not None:
            c[3] = px; c[1] = max(c[1], px); c[2] = min(c[2], px)
        try: sf = self.ax.vb.yscale.scalef or 1.0
        except Exception: sf = 1.0
        x = len(df) - 1
        if not c:
            self.wick.hide(); self.body.hide()
        else:
            o, h, l, cl = (v / sf for v in c)
            pen, brush = self.look[o <= cl]
            self.wick.setPen(pen); self.wick.setLine(x, l, x, h); self.wick.setVisible(h > l)
            self.body.setPen(pen); self.body.setBrush(brush); self.body.setRect(QtCore.QRectF(x - 0.4, o, 0.8, cl - o)); self.body.show()
        prev = df["lead"].iloc[-2] if len(df) > 1 and self.has_lead else np.nan
        if ld is not None and prev == prev:
            self.lead.setData([x - 1, x], [prev / sf, ld / sf]); self.lead.show()
        else:
            self.lead.hide()


class Painter:
    """feeds the finplot items without stalling a frame: when the second turns (or a mark / liquidation arrives) the whole
    picture is rebuilt once and the candles + Fast Lead get it right away; the other items get it one per frame after
    that. Every frame in between only moves the LiveTip, so the window can keep up with FPS."""
    ORDER = ("entUp", "entDn", "cash", "twap", "beat", "buy", "sell", "liq", "cvd")

    def __init__(self, ax, pl, frame_fn):
        self.pl, self.frame_fn, self.tip = pl, frame_fn, LiveTip(ax, pl.get("lead"))
        self.sig, self.df, self.todo = None, None, []

    def push(self, k):
        df, it = self.df, self.pl[k]
        if k == "buy": it.update_data(df[["time", "buy"]].assign(o=0.0, c=1.0)[["time", "o", "c", "buy"]])
        elif k == "sell": it.update_data(df[["time", "sell"]].assign(o=1.0, c=0.0)[["time", "o", "c", "sell"]])
        else: it.update_data(df[["time", k]])

    def step(self, sig):
        if sig != self.sig or self.df is None:
            self.sig = sig; self.df = df = self.frame_fn()
            self.pl["px"].update_data(df[["time", "o", "c", "h", "l"]])
            if "lead" in self.pl: self.pl["lead"].update_data(df[["time", "lead"]])
            self.todo = [k for k in self.ORDER if k in self.pl] + [k for k in self.pl if k not in self.ORDER and k not in ("px", "lead")]
        elif self.todo:
            self.push(self.todo.pop(0))
        self.tip.draw(self.df)
        return self.df


def candles(df, ax):
    """real finplot candles of the global price: hollow #26a69a up, solid #ef5350 down (finplot's default look)"""
    return fplt.candlestick_ochl(df[["time", "o", "c", "h", "l"]], ax=ax, candle_width=0.8)


def place_hud(hud, ax):
    """the info box in the top-right corner, clear of the legend (top-left)"""
    try:
        hud.setPos(ax.vb.width() - 8, 8)
    except Exception:
        pass


def bar(p):
    n = 20; u = round(p * n)
    return "█" * u + "░" * (n - u)


def main():
    start_feeds()
    for f in (rest_loop, market_loop, sample_loop, clob_loop, walls_loop):
        threading.Thread(target=f, daemon=True).start()
    t0 = time.time()
    while (S["px"] is None or len(S["secs"]) < 3) and time.time() - t0 < 25:
        time.sleep(0.2)
    fplt.foreground = "#000"; fplt.background = "#fff"
    ax, axv, axc = fplt.create_plot("ONE · BTC 5m · finplot", rows=3, init_zoom_periods=SHOW, maximize=False)
    try:
        lay = ax.vb.win.ci.layout
        lay.setRowStretchFactor(0, 5); lay.setRowStretchFactor(1, 2); lay.setRowStretchFactor(2, 2)
    except Exception:
        pass
    df = frame(tip=True)
    pl = {
        "px": candles(df, ax),
        "lead": fplt.plot(df["time"], df["lead"], ax=ax, color="#0a8f4e", width=2, legend="Fast Lead (0.40 OKX + 0.35 Bybit + 0.25 Coinbase)"),
        "twap": fplt.plot(df["time"], df["twap"], ax=ax, color="#00b8d4", width=2, style="--", legend="60s TWAP"),
        "beat": fplt.plot(df["time"], df["beat"], ax=ax, color="#e3b341", width=3, legend="Price to beat"),
        "entUp": fplt.plot(df["time"], df["entUp"], ax=ax, color="#26a69a", style="^", width=3, legend="BUY UP"),
        "entDn": fplt.plot(df["time"], df["entDn"], ax=ax, color="#ef5350", style="v", width=3, legend="BUY DOWN"),
        "cash": fplt.plot(df["time"], df["cash"], ax=ax, color="#000", style="x", width=3, legend="CASH OUT"),
        "buy": fplt.volume_ocv(df[["time", "buy"]].assign(o=0.0, c=1.0)[["time", "o", "c", "buy"]], ax=axv),
        "sell": fplt.volume_ocv(df[["time", "sell"]].assign(o=1.0, c=0.0)[["time", "o", "c", "sell"]], ax=axv),
        "liq": fplt.plot(df["time"], df["liq"], ax=axv, color="#b000ff", style="|", width=4, legend="liquidation"),
        "cvd": fplt.plot(df["time"], df["cvd"], ax=axc, color="#6a1b9a", width=2, legend="net CVD (all markets)"),
    }
    hud = pg.TextItem(anchor=(1, 0)); hud.setParentItem(ax.vb); place_hud(hud, ax)
    win = ax.vb.win
    fps = Fps()
    paint = Painter(ax, pl, lambda: frame(tip=True))
    eng = {"t": 0.0, "pos": None}
    shown = {"html": None, "title": None}
    wall_items = []
    last_walls = [0.0]

    orig_key = win.keyPressEvent
    def key(ev):
        k = (ev.text() or "").lower()
        if k == "y": take("UP")
        elif k == "n": take("DOWN")
        elif k == "c": ENG["pos"] = None; ENG["ex"] = {}; say("closed")
        else: orig_key(ev)
    win.keyPressEvent = key

    def update():
        # the engine: evaluate / decide / exit checks at most ENGINE_HZ (60) times a second, as before; drawing runs at FPS
        if time.time() - eng["t"] >= 1 / ENGINE_HZ - 0.001 or ENG.get("E") is None:
            eng["t"] = time.time()
            while not EVQ.empty():
                try: EVQ.get_nowait()
                except queue.Empty: break
            E = evaluate(); decide(E); ENG["E"] = E
            eng["pos"] = pos_check(E)
        E = ENG["E"]
        # finplot gets the full picture once a second / on a new mark (spread over the next frames); the live tip every frame
        df = paint.step((int(time.time()), len(ENG["marks"]), len(ENG["cash"]), len(S["liqs"])))
        # liquidity walls: green bids / red asks within $40, redrawn every 2 s across the last 90 s
        if time.time() - last_walls[0] > 2:
            last_walls[0] = time.time()
            for it in wall_items:
                try: fplt.remove_primitive(it)
                except Exception: pass
            wall_items.clear()
            with lock:
                ws = list(S["walls"]); med = S.get("wallMed") or 1
            t_end = df["time"].iloc[-1]; t_start = df["time"].iloc[-90]
            for side, lo, usd in ws:
                a = min(0.45, 0.10 + 0.05 * usd / med)
                col = f"rgba(38,166,154,{a})" if side == "bids" else f"rgba(239,83,80,{a})"
                try: wall_items.append(fplt.add_rect((t_start, lo + 5), (t_end, lo), color=pg.mkColor(col), interactive=False, ax=ax))
                except Exception: pass
        # HUD
        b8, s8 = vol(8); tot = b8 + s8 or 1
        r, K, src = S["ptb"]; left = max(0, int(r + P - time.time()))
        A = ENG["active"]; cd = ENG["cd"]
        if A:
            call, col = f"BUY {A['side']} @ {round(A['ask'] * 100)}¢", ("#0a8f4e" if A["side"] == "UP" else "#c62828")
            sub = f"{A['tag']}{' · SMART MONEY SWEEP' if A['sweep'] else ''} · win {round(A['p'] * 100)}% · {A['size']} · call {ENG['calls']}/3"
        elif cd:
            call, col, sub = f"BUY {cd['side']} in {max(1, cd['n'])}…", "#b08800", "3-second countdown: the setup has to hold"
        elif E and E["left"] < 45:
            call, col, sub = "WAIT", "#555", f"NEXT 5M BIAS: {E['bias']} · no new calls in the last 45 s"
        else:
            L = E and E["lead_c"]
            call, col = "WAIT", "#555"
            sub = (f"MICRO {E['lock'] or '—'} · {L['side']} {round(L['ask'] * 100)}¢ · win {round(L['p'] * 100)}%" + (f" · {L['block']}" if L['block'] else "")) if L else "waiting for Polymarket prices"
        F = (A and next((c for c in E["cands"] if c["side"] == A["side"]), None)) if E else None
        F = F or (E and E["lead_c"])
        pos = eng["pos"]
        pu = E["pUp"] if E else 0.5
        live = sum(1 for k in VENUES if time.time() - S["feeds"].get(k, 0) < 30)
        html = (f"<div style='background:rgba(255,255,255,.92);color:#111;font-family:Menlo,monospace;font-size:12px;padding:4px'>"
                f"<span style='font-size:22px;font-weight:800;color:{col}'>{call}</span>&nbsp;&nbsp;<b>⏱ {left // 60:02d}:{left % 60:02d}</b>"
                f"&nbsp; beat {K:,.2f} ({src}) &nbsp;lead {S['lead'] or 0:,.2f}<br>{sub}<br>" if K else "<div>waiting for prices…<br>")
        html += (f"<b style='color:#0a8f4e'>UP {round(pu * 100)}%</b> {bar(pu)} <b style='color:#c62828'>{100 - round(pu * 100)}% DOWN</b><br>"
                 f"8s Flow: <b style='color:#0a8f4e'>BUY ${b8 / 1000:,.0f}k ({round(b8 / tot * 100)}%)</b> vs <b style='color:#c62828'>SELL ${s8 / 1000:,.0f}k ({round(s8 / tot * 100)}%)</b><br>")
        if F:
            html += f"Micro Fair: <b>{F['fair']}¢</b> vs Poly Ask: <b>{round(F['ask'] * 100)}¢</b> (Gap {F['gap']:+d}¢) {F['side']} · Size: <b>{(A or F)['size']}</b><br>"
        html += (f"<b style='color:#c62828'>{pos[0]}</b>" if pos and pos[1] else (pos[0] if pos else "no position · y = bought UP · n = bought DOWN · c = closed"))
        html += f"<br><span style='color:#777'>AGGR {live}/{len(VENUES)} live · PM {'●' if time.time() - S['feeds'].get('Polymarket', 0) < 15 else '○'} · walls {len(S['walls'])} · {fps.tick():.0f} fps</span></div>"
        if html != shown["html"]:  # laying out the HUD text is the costly part: only when it changed
            shown["html"] = html; hud.setHtml(html)
        place_hud(hud, ax)
        title = f"ONE · BTC 5m · {call} · {left // 60:02d}:{left % 60:02d}"
        if title != shown["title"]:
            shown["title"] = title
            try: win.setWindowTitle(title)
            except Exception: pass

    fplt.timer_callback(update, 1 / FPS)
    fplt.show()


if __name__ == "__main__":
    main()
