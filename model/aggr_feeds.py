"""aggr.trade's BTC markets (the same 33 as the /one page: 15 spot + 18 perpetual futures), each straight from the
exchange's own public websocket, no keys. Used by model/unified_aggr.py to feed the owner's UNIFIED bot (owner, Dec 21
2026 9:07 AM CT: "like the original pull feed from aggr.trade then collect data from the like 30 something sources").

Every trade is normalized to US dollars (USDT pairs converted with Coinbase's live USDT-USD rate) and handed to
on_trade(name, kind, price_usd, btc, taker_buy, t_seconds), kind = "spot" or "perp". Exchanges that refuse a US
connection (Binance futures, BitMEX, ...) just keep retrying quietly with a growing wait, like the /one page.
Translated line for line from radar-v47/one.html feeds().
"""
import gzip, json, threading, time
from datetime import datetime

import requests
import websocket

VENUES = {"Coinbase": ("spot", "USD"), "Bitstamp": ("spot", "USD"), "Kraken": ("spot", "USD"), "Bitfinex": ("spot", "USD"),
          "Gemini": ("spot", "USD"), "Binance": ("spot", "USDT"), "Binance.US": ("spot", "USDT"), "Gate.io": ("spot", "USDT"),
          "MEXC": ("spot", "USDT"), "Bitget": ("spot", "USDT"), "Bybit spot": ("spot", "USDT"), "OKX spot": ("spot", "USDT"),
          "HTX": ("spot", "USDT"), "Crypto.com": ("spot", "USDT"), "Poloniex": ("spot", "USDT"),
          "Bybit futures": ("perp", "USDT"), "OKX futures": ("perp", "USDT"), "Kraken futures": ("perp", "USD"),
          "Bitget futures": ("perp", "USDT"), "Gate futures": ("perp", "USDT"), "MEXC futures": ("perp", "USDT"),
          "Deribit": ("perp", "USD"), "Binance futures": ("perp", "USDT"), "Binance COIN-M": ("perp", "USD"),
          "Bybit inverse": ("perp", "USD"), "OKX inverse": ("perp", "USD"), "BitMEX": ("perp", "USD"),
          "Bitfinex futures": ("perp", "USDT"), "HTX futures": ("perp", "USDT"), "Crypto.com futures": ("perp", "USD"),
          "Hyperliquid": ("perp", "USD"), "dYdX": ("perp", "USD"), "Phemex": ("perp", "USDT")}

S = {"usdt": 1.0, "last": {}, "seen": {}, "liq_seen": {}}  # last[name] = (price_usd, t); seen[name] = last message time
_hooks, _liq_hooks = [], []


def _iso(s):
    try:
        return datetime.fromisoformat(str(s).replace("Z", "+00:00")).timestamp()
    except Exception:
        return None


def agg(name, p, amt, buy, tms=None, usd_amt=False):
    """one trade: amt in the pair's quote (USD or USDT), or dollars already (inverse contracts); tms = exchange time (ms)"""
    v = VENUES.get(name)
    try:
        p, amt = float(p), float(amt)
    except Exception:
        return
    if not v or not (p > 0) or not (amt > 0):
        return
    r = S["usdt"] if v[1] == "USDT" else 1.0
    px, usd = p * r, (amt if usd_amt else amt * r)
    now = time.time()
    t = tms / 1000.0 if tms and abs(tms / 1000.0 - now) < 60 else now
    S["last"][name] = (px, now); S["seen"][name] = now
    for h in _hooks:
        h(name, v[0], px, usd / px, bool(buy), t)


def liq(name, p, amt, long_liq, tms=None, usd_amt=False):
    """one liquidation (the way aggr.trade gets them: each exchange's own public feed): amt in the pair's quote, or dollars"""
    v = VENUES.get(name)
    try:
        p, amt = float(p), float(amt)
    except Exception:
        return
    if not v or not (p > 0) or not (amt > 0):
        return
    r = S["usdt"] if v[1] == "USDT" else 1.0
    now = time.time()
    t = tms / 1000.0 if tms and abs(tms / 1000.0 - now) < 60 else now
    S["liq_seen"][name] = now
    for h in _liq_hooks:
        h(name, p * r, amt if usd_amt else amt * r, bool(long_liq), t)


def global_px(kind, now=None):
    """one price for a kind (spot / perp): the mean of the venues that traded in the last 10 s, 0.3%+ outliers left out"""
    now = now or time.time()
    xs = sorted(p for n, (p, at) in list(S["last"].items()) if VENUES[n][0] == kind and now - at < 10)
    if not xs:
        return None
    med = xs[len(xs) // 2]
    ok = [x for x in xs if abs(x / med - 1) < 0.003]
    return sum(ok) / len(ok)


def live(now=None):
    now = now or time.time()
    return sorted(n for n, at in list(S["seen"].items()) if now - at < 30)


def feed(name, url, subs, on_msg, ping=None, every=20):
    """one exchange websocket in its own thread, reconnecting (backs off quietly when an exchange refuses the country)"""
    def run():
        fails = 0
        while True:
            try:
                ws = websocket.create_connection(url, timeout=30, skip_utf8_validation=True)
                for m in (subs() if callable(subs) else subs) or []:
                    ws.send(m if isinstance(m, str) else json.dumps(m))
                last = time.time()
                while True:
                    if ping and time.time() - last > every:
                        ws.send(ping if isinstance(ping, str) else json.dumps(ping)); last = time.time()
                    raw = ws.recv()
                    if isinstance(raw, bytes):  # HTX sends gzip
                        try: raw = gzip.decompress(raw).decode()
                        except Exception: continue
                    if raw in ("pong", "PONG"):
                        continue
                    fails = 0; S["seen"].setdefault(name, 0)
                    try:
                        on_msg(json.loads(raw), ws)
                    except Exception:
                        pass
            except Exception:
                fails += 1
                time.sleep(min(60, 3 * 2 ** min(fails, 5)))
    threading.Thread(target=run, daemon=True, name=name).start()


def _rest_loop():
    while True:
        try:
            r = float(requests.get("https://api.exchange.coinbase.com/products/USDT-USD/ticker", timeout=5).json()["price"])
            if 0.97 < r < 1.03:
                S["usdt"] = r
        except Exception:
            pass
        time.sleep(30)


def start(on_trade, on_liq=None):
    """start all 33 feeds + the USDT rate; on_trade(name, kind, price_usd, btc, taker_buy, t_seconds) and
    on_liq(name, price_usd, usd, long_liquidated, t_seconds) are called from feed threads"""
    _hooks.append(on_trade)
    if on_liq:
        _liq_hooks.append(on_liq)
    threading.Thread(target=_rest_loop, daemon=True, name="usdt").start()
    A, L = agg, liq
    f = lambda x: float(x)
    # ---- spot ----
    def cb(m, ws):
        if m.get("type") in ("match", "last_match"):
            A("Coinbase", f(m["price"]), f(m["size"]) * f(m["price"]), m["side"] == "sell", (_iso(m.get("time")) or 0) * 1000)  # maker sell = taker buy
    feed("Coinbase", "wss://ws-feed.exchange.coinbase.com", [{"type": "subscribe", "product_ids": ["BTC-USD"], "channels": ["matches", "heartbeat"]}], cb)
    def bs(m, ws):
        if m.get("event") == "trade":
            d = m["data"] if isinstance(m["data"], dict) else json.loads(m["data"])
            A("Bitstamp", f(d["price"]), f(d["amount"]) * f(d["price"]), int(d["type"]) == 0, int(d.get("microtimestamp") or 0) / 1000 or None)
    feed("Bitstamp", "wss://ws.bitstamp.net", [{"event": "bts:subscribe", "data": {"channel": "live_trades_btcusd"}}], bs)
    def kr(m, ws):
        if m.get("channel") == "trade" and m.get("type") == "update" and m.get("data"):
            for d in m["data"]: A("Kraken", f(d["price"]), f(d["qty"]) * f(d["price"]), d["side"] == "buy", (_iso(d.get("timestamp")) or 0) * 1000)
    feed("Kraken", "wss://ws.kraken.com/v2", [{"method": "subscribe", "params": {"channel": "trade", "symbol": ["BTC/USD"]}}], kr, {"method": "ping"}, 30)
    def bf(name):
        def h(m, ws):
            if isinstance(m, list) and len(m) > 2 and m[1] == "te" and isinstance(m[2], list):
                a, px = f(m[2][2]), f(m[2][3]); A(name, px, abs(a) * px, a > 0, m[2][1])
        return h
    feed("Bitfinex", "wss://api-pub.bitfinex.com/ws/2", [{"event": "subscribe", "channel": "trades", "symbol": "tBTCUSD"}], bf("Bitfinex"))
    def gm(m, ws):
        if m.get("type") == "update" and m.get("events") and (m.get("socket_sequence") or 0) > 0:
            for e in m["events"]:
                if e.get("type") == "trade": A("Gemini", f(e["price"]), f(e["amount"]) * f(e["price"]), e.get("makerSide") == "ask")
    feed("Gemini", "wss://api.gemini.com/v1/marketdata/btcusd?trades=true&bids=false&offers=false&heartbeat=true", None, gm)
    def bn(name):
        def h(d, ws):
            if d.get("e") == "trade": A(name, f(d["p"]), f(d["q"]) * f(d["p"]), not d["m"], d.get("T"))
        return h
    feed("Binance", "wss://data-stream.binance.vision/ws/btcusdt@trade", None, bn("Binance"))
    feed("Binance.US", "wss://stream.binance.us:9443/ws/btcusdt@trade", None, bn("Binance.US"))
    def gt(m, ws):
        if m.get("channel") == "spot.trades" and m.get("event") == "update" and m.get("result"):
            r = m["result"]; A("Gate.io", f(r["price"]), f(r["amount"]) * f(r["price"]), r["side"] == "buy", f(r.get("create_time_ms") or 0))
    feed("Gate.io", "wss://api.gateio.ws/ws/v4/", lambda: [{"time": int(time.time()), "channel": "spot.trades", "event": "subscribe", "payload": ["BTC_USDT"]}], gt, {"time": 0, "channel": "spot.ping"})
    def mx(m, ws):
        d = (m.get("d") or {}).get("deals")
        if isinstance(d, list):
            for x in d: A("MEXC", f(x["p"]), f(x["v"]) * f(x["p"]), x.get("S") == 1, x.get("t"))
    feed("MEXC", "wss://wbs.mexc.com/ws", [{"method": "SUBSCRIPTION", "params": ["spot@public.deals.v3.api@BTCUSDT"]}], mx, {"method": "PING"})
    def bg(name):
        def h(m, ws):
            if (m.get("arg") or {}).get("channel") == "trade" and isinstance(m.get("data"), list) and m.get("action") != "snapshot":
                for d in m["data"]: A(name, f(d["price"]), f(d["size"]) * f(d["price"]), d["side"] == "buy", f(d.get("ts") or 0))
        return h
    feed("Bitget", "wss://ws.bitget.com/v2/ws/public", [{"op": "subscribe", "args": [{"instType": "SPOT", "channel": "trade", "instId": "BTCUSDT"}]}], bg("Bitget"), "ping", 25)
    def by(name, topic, inverse=False):
        def h(m, ws):
            if m.get("topic") == topic and m.get("data"):
                for d in m["data"]: A(name, f(d["p"]), f(d["v"]) if inverse else f(d["v"]) * f(d["p"]), d["S"] == "Buy", d.get("T"), inverse)
        return h
    feed("Bybit spot", "wss://stream.bybit.com/v5/public/spot", [{"op": "subscribe", "args": ["publicTrade.BTCUSDT"]}], by("Bybit spot", "publicTrade.BTCUSDT"), {"op": "ping"})
    def htx(name, qty):
        def h(m, ws):
            if m.get("ping"):
                ws.send(json.dumps({"pong": m["ping"]})); return
            for d in ((m.get("tick") or {}).get("data") or []): A(name, f(d["price"]), qty(d), d.get("direction") == "buy", d.get("ts"))
        return h
    feed("HTX", "wss://api.huobi.pro/ws", [{"sub": "market.btcusdt.trade.detail", "id": "t"}], htx("HTX", lambda d: f(d["amount"]) * f(d["price"])))
    def pl(m, ws):
        if m.get("channel") == "trades" and isinstance(m.get("data"), list):
            for d in m["data"]: A("Poloniex", f(d["price"]), f(d.get("amount") or 0) or f(d["quantity"]) * f(d["price"]), d.get("takerSide") == "buy", d.get("ts"))
    feed("Poloniex", "wss://ws.poloniex.com/ws/public", [{"event": "subscribe", "channel": ["trades"], "symbols": ["BTC_USDT"]}], pl, {"event": "ping"}, 25)
    # ---- perpetual futures ----
    trade_byf = by("Bybit futures", "publicTrade.BTCUSDT")
    def byf(m, ws):
        if m.get("topic") == "allLiquidation.BTCUSDT" and m.get("data"):
            for d in (m["data"] if isinstance(m["data"], list) else [m["data"]]): L("Bybit futures", f(d["p"]), f(d["v"]) * f(d["p"]), d["S"] == "Buy", d.get("T"))  # Buy = a long was liquidated
        else:
            trade_byf(m, ws)
    feed("Bybit futures", "wss://stream.bybit.com/v5/public/linear", [{"op": "subscribe", "args": ["publicTrade.BTCUSDT", "allLiquidation.BTCUSDT"]}], byf, {"op": "ping"})
    def okx(m, ws):
        if not m.get("arg") or not m.get("data"):
            return
        if m["arg"].get("channel") == "liquidation-orders":
            for o in m["data"]:
                if o.get("instId") == "BTC-USDT-SWAP" or o.get("instFamily") == "BTC-USDT":
                    for d in o.get("details") or []:
                        L("OKX futures", f(d["bkPx"]), f(d["sz"]) * 0.01 * f(d["bkPx"]), d.get("posSide") == "long" or (d.get("posSide") == "net" and d.get("side") == "sell"), f(d.get("ts") or 0))
        if m["arg"].get("channel") == "trades":
            fut = m["arg"].get("instId") == "BTC-USDT-SWAP"
            for d in m["data"]: A("OKX futures" if fut else "OKX spot", f(d["px"]), (f(d["sz"]) * 0.01 if fut else f(d["sz"])) * f(d["px"]), d["side"] == "buy", f(d.get("ts") or 0))  # 1 swap contract = 0.01 BTC
    feed("OKX futures", "wss://ws.okx.com:8443/ws/v5/public", [{"op": "subscribe", "args": [{"channel": "trades", "instId": "BTC-USDT-SWAP"}, {"channel": "trades", "instId": "BTC-USDT"}, {"channel": "liquidation-orders", "instType": "SWAP"}]}], okx, "ping", 25)
    def krf(m, ws):
        if m.get("feed") == "trade" and (m.get("price") or 0) > 0: A("Kraken futures", f(m["price"]), f(m["qty"]) * f(m["price"]), m.get("side") == "buy", m.get("time"))
    feed("Kraken futures", "wss://futures.kraken.com/ws/v1", [{"event": "subscribe", "feed": "trade", "product_ids": ["PF_XBTUSD"]}], krf)
    feed("Bitget futures", "wss://ws.bitget.com/v2/ws/public", [{"op": "subscribe", "args": [{"instType": "USDT-FUTURES", "channel": "trade", "instId": "BTCUSDT"}]}], bg("Bitget futures"), "ping", 25)
    def gf(m, ws):
        if m.get("channel") == "futures.trades" and m.get("event") == "update" and isinstance(m.get("result"), list):
            for d in m["result"]: A("Gate futures", f(d["price"]), abs(f(d["size"])) * 0.0001 * f(d["price"]), f(d["size"]) > 0, f(d.get("create_time_ms") or 0))  # 1 contract = 0.0001 BTC
    feed("Gate futures", "wss://fx-ws.gateio.ws/v4/ws/usdt", lambda: [{"time": int(time.time()), "channel": "futures.trades", "event": "subscribe", "payload": ["BTC_USDT"]}], gf, {"time": 0, "channel": "futures.ping"})
    mexc_seen = set()  # per connection: the first push is history (on every reconnect too)
    def mxf(m, ws):
        if m.get("channel") != "push.deal" or not m.get("data"):
            return
        if id(ws) not in mexc_seen:
            mexc_seen.add(id(ws)); return
        for d in (m["data"] if isinstance(m["data"], list) else [m["data"]]): A("MEXC futures", f(d["p"]), f(d["v"]) * 0.0001 * f(d["p"]), d.get("T") == 1, d.get("t"))  # 1 contract = 0.0001 BTC
    feed("MEXC futures", "wss://contract.mexc.com/edge", [{"method": "sub.deal", "param": {"symbol": "BTC_USDT"}}], mxf, {"method": "ping"}, 15)
    def dr(m, ws):
        for d in ((m.get("params") or {}).get("data") or []):
            A("Deribit", f(d["price"]), f(d["amount"]), d["direction"] == "buy", d.get("timestamp"), True)  # amount = dollars
            for w in str(d.get("liquidation") or ""):  # T = taker side liquidated, M = maker side, MT = both (direction is the taker's)
                if w in "TM": L("Deribit", f(d["price"]), f(d["amount"]), (d["direction"] == "sell") if w == "T" else (d["direction"] == "buy"), d.get("timestamp"), True)
    feed("Deribit", "wss://www.deribit.com/ws/api/v2", [{"jsonrpc": "2.0", "id": 1, "method": "public/subscribe", "params": {"channels": ["trades.BTC-PERPETUAL.100ms"]}}], dr)
    def bnf(name, coin_m=False):
        def h(m, ws):
            d = m.get("data") or m
            if d.get("e") == "aggTrade": A(name, f(d["p"]), f(d["q"]) * 100 if coin_m else f(d["q"]) * f(d["p"]), not d["m"], d.get("T"), coin_m)  # COIN-M: 1 contract = $100
            elif d.get("e") == "forceOrder" and d.get("o"):
                o = d["o"]; px = f(o.get("ap") or 0) or f(o["p"])
                if coin_m or o.get("s") == "BTCUSDT": L(name, px, f(o["q"]) * 100 if coin_m else f(o["q"]) * px, o.get("S") == "SELL", o.get("T"), coin_m)
        return h
    feed("Binance futures", "wss://fstream.binance.com/stream?streams=btcusdt@aggTrade/btcusdt@forceOrder", None, bnf("Binance futures"))
    feed("Binance COIN-M", "wss://dstream.binance.com/stream?streams=btcusd_perp@aggTrade/btcusd_perp@forceOrder", None, bnf("Binance COIN-M", True))
    feed("Bybit inverse", "wss://stream.bybit.com/v5/public/inverse", [{"op": "subscribe", "args": ["publicTrade.BTCUSD"]}], by("Bybit inverse", "publicTrade.BTCUSD", True), {"op": "ping"})
    def okxi(m, ws):
        if (m.get("arg") or {}).get("channel") == "trades" and m.get("data"):
            for d in m["data"]: A("OKX inverse", f(d["px"]), f(d["sz"]) * 100, d["side"] == "buy", f(d.get("ts") or 0), True)
    feed("OKX inverse", "wss://ws.okx.com:8443/ws/v5/public", [{"op": "subscribe", "args": [{"channel": "trades", "instId": "BTC-USD-SWAP"}]}], okxi, "ping", 25)
    def bmx(m, ws):
        if m.get("table") == "trade" and m.get("action") == "insert":
            for d in m.get("data") or []: A("BitMEX", f(d["price"]), f(d["size"]), d["side"] == "Buy", (_iso(d.get("timestamp")) or 0) * 1000, True)
        elif m.get("table") == "liquidation" and m.get("action") == "insert":
            for d in m.get("data") or []: L("BitMEX", f(d["price"]), f(d.get("leavesQty") or 0), d.get("side") == "Sell", None, True)
    feed("BitMEX", "wss://ws.bitmex.com/realtime?subscribe=trade:XBTUSD,liquidation:XBTUSD", None, bmx)
    feed("Bitfinex futures", "wss://api-pub.bitfinex.com/ws/2", [{"event": "subscribe", "channel": "trades", "symbol": "tBTCF0:USTF0"}], bf("Bitfinex futures"))
    feed("HTX futures", "wss://api.hbdm.com/linear-swap-ws", [{"sub": "market.BTC-USDT.trade.detail", "id": "t"}],
         htx("HTX futures", lambda d: f(d.get("trade_turnover") or 0) or (f(d.get("quantity") or 0) or f(d["amount"]) * 0.001) * f(d["price"])))
    cdc = {}
    def cdx(m, ws):
        if m.get("method") == "public/heartbeat":
            ws.send(json.dumps({"id": m.get("id"), "method": "public/respond-heartbeat"})); return
        r = m.get("result") or {}
        if not isinstance(r.get("data"), list):
            return
        inst = r.get("instrument_name"); perp = inst == "BTCUSD-PERP"; last = cdc.get(inst)
        nw = lambda a, b: len(a) > len(b) if len(a) != len(b) else a > b
        # each (re)subscribe starts with the last 50 trades: only trade IDs newer than the newest already seen count
        for d in r["data"]:
            i = str(d.get("d") or "")
            if last is not None and i and nw(i, last):
                A("Crypto.com futures" if perp else "Crypto.com", f(d["p"]), f(d["q"]) * f(d["p"]), d.get("s") == "BUY", d.get("t"))
            if i and (cdc.get(inst) is None or nw(i, cdc[inst])):
                cdc[inst] = i
    feed("Crypto.com", "wss://stream.crypto.com/exchange/v1/market", [{"id": 1, "method": "subscribe", "params": {"channels": ["trade.BTC_USDT", "trade.BTCUSD-PERP"]}}], cdx)
    hl_seen = set()  # per connection: the first push is a snapshot of recent trades (on every reconnect too, or it would count twice)
    def hl(m, ws):
        if m.get("channel") != "trades" or not isinstance(m.get("data"), list):
            return
        if id(ws) not in hl_seen:
            hl_seen.add(id(ws)); return
        for d in m["data"]: A("Hyperliquid", f(d["px"]), f(d["sz"]) * f(d["px"]), d.get("side") == "B", d.get("time"))
    feed("Hyperliquid", "wss://api.hyperliquid.xyz/ws", [{"method": "subscribe", "subscription": {"type": "trades", "coin": "BTC"}}], hl, {"method": "ping"}, 50)
    def dy(m, ws):
        if m.get("type") == "channel_data" and isinstance((m.get("contents") or {}).get("trades"), list):
            for d in m["contents"]["trades"]: A("dYdX", f(d["price"]), f(d["size"]) * f(d["price"]), d.get("side") == "BUY", (_iso(d.get("createdAt")) or 0) * 1000)
    feed("dYdX", "wss://indexer.dydx.trade/v4/ws", [{"type": "subscribe", "channel": "v4_trades", "id": "BTC-USD"}], dy)
    def ph(m, ws):
        if isinstance(m.get("trades_p"), list) and m.get("type") == "incremental":
            for d in m["trades_p"]: A("Phemex", f(d[2]), f(d[3]) * f(d[2]), d[1] == "Buy", f(d[0]) / 1e6)
    feed("Phemex", "wss://ws.phemex.com", [{"id": 1, "method": "trade_p.subscribe", "params": ["BTCUSDT"]}], ph, {"id": 0, "method": "server.ping", "params": []}, 20)
