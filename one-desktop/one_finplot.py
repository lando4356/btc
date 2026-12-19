#!/usr/bin/env python3
"""ONE · BTC 5m — the finplot desktop app (owner, Dec 19: "I want finplot chart" -> "Yes build it").

The real finplot (highfestiva/finplot, PyQtGraph / OpenGL) in its own window on the Mac, fed live by the same data as the
/one web page: the aggr.trade exchange websockets (every USDT price and amount converted with Coinbase's USDT-USD rate)
-> one global BTC price, 5-second candles, the Fast Futures Lead (0.40 OKX + 0.35 Bybit + 0.25 Coinbase), the rolling
60-second TWAP, Polymarket's 5-minute price to beat (from the site's /one/market), buy / sell volume + CVD, and the
owner's MICRO engine (AggrSignalEngine rules, unchanged) with its UP % / DOWN % and Micro Fair vs Polymarket's ask.
Display only: it places no bets, needs no keys and stores nothing.
"""
import json, math, threading, time, gzip
from collections import deque

import numpy as np
import pandas as pd
import requests
import websocket
import finplot as fplt
import pyqtgraph as pg

SITE = "https://btc.landomando-2020.workers.dev"
P = 300            # a Polymarket round: 5 minutes
CS = 5             # candle seconds
SHOW = 150         # candles kept on screen (12.5 minutes)

lock = threading.Lock()
S = {"usdt": 1.0, "last": {}, "px": None, "cb": None, "okx": None, "by": None, "lead": None,
     "trades": deque(), "secs": deque(maxlen=1800), "ob": {}, "bk": {}, "mk": {}, "feeds": {}, "c1": [], "ptb": (0, None, None)}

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
        k = int(t // (CS * 1000)) * CS * 1000
        b = S["bk"].setdefault(k, [0.0, 0.0])
        b[0 if buy else 1] += usd
        S["last"][src] = {"p": p, "at": time.time()}
        S["feeds"][src] = time.time()
        if src == "Coinbase":
            S["cb"] = p
        elif src == "OKX futures":
            S["okx"] = p
        elif src == "Bybit futures":
            S["by"] = p
        g = global_px()
        if g is not None:
            S["px"] = g
            c = S["ob"].get(k)
            if c is None:
                S["ob"][k] = [g, g, g, g]
            else:
                c[1] = max(c[1], g); c[2] = min(c[2], g); c[3] = g
        parts = [(S["okx"], 0.40, "OKX futures"), (S["by"], 0.35, "Bybit futures"), (S["cb"], 0.25, "Coinbase")]
        parts = [(v, w) for v, w, f in parts if v is not None and time.time() - S["feeds"].get(f, 0) < 15]
        if parts:
            S["lead"] = sum(v * w for v, w in parts) / sum(w for _, w in parts)
        micro_tick(p, usd / p, buy, VENUES[src][0] == "spot", t)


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
                ws = websocket.create_connection(url, timeout=30)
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
    def bys(m, ws):
        if m.get("topic") == "publicTrade.BTCUSDT":
            for d in m["data"]: A("Bybit spot", float(d["p"]), float(d["v"]) * float(d["p"]), d["S"] == "Buy", d["T"])
    feed("Bybit spot", "wss://stream.bybit.com/v5/public/spot", [{"op": "subscribe", "args": ["publicTrade.BTCUSDT"]}], bys, {"op": "ping"})
    def byf(m, ws):
        if m.get("topic") == "publicTrade.BTCUSDT":
            for d in m["data"]: A("Bybit futures", float(d["p"]), float(d["v"]) * float(d["p"]), d["S"] == "Buy", d["T"])
    feed("Bybit futures", "wss://stream.bybit.com/v5/public/linear", [{"op": "subscribe", "args": ["publicTrade.BTCUSDT"]}], byf, {"op": "ping"})
    def okx(m, ws):
        a = m.get("arg") or {}
        if a.get("channel") == "trades":
            fut = a.get("instId") == "BTC-USDT-SWAP"
            for d in m.get("data") or []:
                px = float(d["px"]); A("OKX futures" if fut else "OKX spot", px, float(d["sz"]) * (0.01 if fut else 1) * px, d["side"] == "buy", int(d["ts"]))
    feed("OKX", "wss://ws.okx.com:8443/ws/v5/public", [{"op": "subscribe", "args": [{"channel": "trades", "instId": "BTC-USDT-SWAP"}, {"channel": "trades", "instId": "BTC-USDT"}]}], okx, "ping", 25)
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
            m = requests.get(SITE + "/one/market", params={"start": r}, timeout=4).json()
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
                        for k in range(q[-1][0] + 1, t): q.append([k, q[-1][1], q[-1][2]])
                    q.append([t, px, None])
                xs = [x[1] for x in q if x[0] > t - 60]
                q[-1][2] = sum(xs) / len(xs)
                r = t // P * P
                mk = S["mk"]
                if mk.get("start") == r and mk.get("beat"):
                    S["ptb"] = (r, float(mk["beat"]), "Polymarket")
                elif S["ptb"][0] != r:
                    full = q[0][0] <= t - 60
                    S["ptb"] = (r, q[-1][2] if full else px, "own lock (est.)")
            cut = now_ms() - 120000
            while S["trades"] and S["trades"][0][0] < cut: S["trades"].popleft()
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


# ---------------- the finplot window ----------------
def frame():
    """5-second rows: candles, lines and volume for the last SHOW candles"""
    with lock:
        now_k = int(now_ms() // (CS * 1000)) * CS * 1000
        ks = [now_k - i * CS * 1000 for i in range(SHOW - 1, -1, -1)]
        secs = {x[0]: x for x in S["secs"]}
        rows, prev, cvd, rr = [], None, 0.0, None
        for k in ks:
            c = S["ob"].get(k)
            if c is None:
                p = prev if prev is not None else (S["px"] or 0)
                c = [p, p, p, p]
            prev = c[3]
            s = secs.get(k // 1000 + CS - 1) or secs.get(k // 1000)
            tw = s[2] if s else np.nan
            b, sl = S["bk"].get(k, [0.0, 0.0])
            r = (k // 1000) // P * P
            if r != rr: cvd, rr = 0.0, r
            cvd += b - sl
            beat = S["ptb"][1] if S["ptb"][0] == r else np.nan
            rows.append((k, c[0], c[3], c[1], c[2], np.nan, tw, beat, b + sl, b, cvd))
        if S["lead"] is not None and rows:
            k = rows[-1]; rows[-1] = k[:5] + (S["lead"],) + k[6:]
    df = pd.DataFrame(rows, columns=["time", "open", "close", "high", "low", "lead", "twap", "beat", "vol", "buy", "cvd"])
    df["time"] = pd.to_datetime(df["time"], unit="ms")
    return df


LEAD_HIST = {}


def main():
    start_feeds()
    for f in (rest_loop, market_loop, sample_loop):
        threading.Thread(target=f, daemon=True).start()
    t0 = time.time()
    while S["px"] is None and time.time() - t0 < 20:
        time.sleep(0.2)
    # finplot's own look (its defaults), one window: price on top, volume under it
    fplt.candle_bull_color = "#26a69a"; fplt.candle_bear_color = "#ef5350"; fplt.candle_bull_body_color = "#fff"
    fplt.volume_bull_color = "#92d2cc"; fplt.volume_bear_color = "#f7a9a7"
    ax, axv = fplt.create_plot("ONE · BTC 5m · finplot", rows=2, init_zoom_periods=SHOW, maximize=False)
    try:
        ax.vb.win.ci.layout.setRowStretchFactor(0, 3)
    except Exception:
        pass
    df = frame()
    for k, row in df.iterrows():
        LEAD_HIST[row["time"]] = row["lead"]
    plots = {
        "candles": fplt.candlestick_ochl(df[["time", "open", "close", "high", "low"]], ax=ax),
        "lead": fplt.plot(df["time"], df["lead"], ax=ax, color="#0a8f4e", width=2, legend="Fast Lead"),
        "twap": fplt.plot(df["time"], df["twap"], ax=ax, color="#00a6c7", width=2, style="--", legend="60s TWAP"),
        "beat": fplt.plot(df["time"], df["beat"], ax=ax, color="#c99a00", width=2, style="--", legend="Price to beat"),
        "vol": fplt.volume_ocv(df[["time", "open", "close", "vol"]].assign(open=1.0, close=0.0), ax=axv),   # all volume (red)
        "buy": fplt.volume_ocv(df[["time", "open", "close", "buy"]].assign(open=0.0, close=1.0), ax=axv),   # its buy part (green)
    }
    axc = axv.overlay()
    plots["cvd"] = fplt.plot(df["time"], df["cvd"], ax=axc, color="#6a1b9a", width=2, legend="CVD (round)")
    info = pg.TextItem(anchor=(0, 0)); info.setParentItem(ax.vb); info.setPos(8, 28)

    def update():
        df = frame()
        last = df["time"].iloc[-1]
        LEAD_HIST[last] = df["lead"].iloc[-1]
        for k in list(LEAD_HIST):
            if k < df["time"].iloc[0]: del LEAD_HIST[k]
        df["lead"] = [LEAD_HIST.get(t, np.nan) for t in df["time"]]
        plots["candles"].update_data(df[["time", "open", "close", "high", "low"]])
        for k in ("lead", "twap", "beat"):
            plots[k].update_data(df[["time", k]])
        plots["vol"].update_data(df[["time", "open", "close", "vol"]].assign(open=1.0, close=0.0))
        plots["buy"].update_data(df[["time", "open", "close", "buy"]].assign(open=0.0, close=1.0))
        plots["cvd"].update_data(df[["time", "cvd"]])
        fr = fair(); mk = S["mk"]; r, K, src = S["ptb"]
        left = max(0, int(r + P - time.time()))
        live = sum(1 for k in VENUES if time.time() - S["feeds"].get(k, 0) < 30)
        txt = f"<b>BTC 5m</b> · ⏱ {left // 60:02d}:{left % 60:02d} · beat {K:,.2f} ({src}) · lead {S['lead'] or 0:,.2f}" if K else "waiting for prices…"
        if fr:
            p, lk, br, _ = fr; side = lk or ("UP" if p >= 0.5 else "DOWN"); ps = p if side == "UP" else 1 - p
            bk = (mk.get("up") if side == "UP" else mk.get("down")) or {}
            ask = bk.get("ask"); gap = round(ps * 100) - round(ask * 100) if ask else None
            col = "#0a8f4e" if lk == "UP" else "#c62828" if lk == "DOWN" else "#555"
            txt += (f"<br><b style='color:{col}'>MICRO {lk or '—'}</b> · <b>UP {round(p * 100)}% | {100 - round(p * 100)}% DOWN</b>"
                    f" · Micro Fair {round(ps * 100)}¢ vs Poly Ask {round(ask * 100) if ask else '—'}¢"
                    + (f" (Gap {gap:+d}¢){' · <b>STALE QUOTE</b>' if lk == side and gap >= 8 and left >= 45 else ''}" if gap is not None else "")
                    + f"<br>Aggr Vol 15s: Buy {round(br * 100)}% vs Sell {100 - round(br * 100)}% · AGGR {live}/{len(VENUES)} live · USDT {S['usdt']:.4f}")
        info.setHtml(f"<div style='background:rgba(255,255,255,.85);color:#111;font-size:12px'>{txt}</div>")
        try:
            ax.vb.win.setWindowTitle(f"ONE · BTC 5m · {left // 60:02d}:{left % 60:02d} · MICRO {fr[1] if fr and fr[1] else '—'}")
        except Exception:
            pass

    fplt.timer_callback(update, 0.5)
    fplt.show()


if __name__ == "__main__":
    main()
