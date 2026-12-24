#!/usr/bin/env python3
"""ZONES · BTC 5-minute candles with Kalshi's price and strike (owner, Dec 24 2026: "Build this on a finplot chart 5 min
candles with kalshi price and strike", with the TradingView idea "BTCUSDT | Daily Bearish Structure Major Sell Zones and
Downside" by Struxora-Algo).

Demand / supply zones, BUY / SELL and TP / SL are the owner's Takeoff chart rules (zone_calls), and the middle pane is
TradingView's RCI Ribbon, as on the phone page /zones.

From the idea: its price levels (LEVELS below, typed from its text) and its way of reading the chart, worked out here on the
5-minute candles: swing highs / lows, BOS, CHoCH, EQH / EQL and the descending trendline.

Top pane: Coinbase BTC-USD 5-minute candles + Kalshi's strike (yellow). Bottom pane: Kalshi's YES ask in cents, as
5-minute candles, from the moment the window opens (the site keeps no history of it).
Display only: no bets, no keys. The calls are NOT tested against Kalshi results.
"""
import threading
import time
from datetime import datetime

SITE = "https://btc.landomando-2020.workers.dev"
CB = "https://api.exchange.coinbase.com/products/BTC-USD"
P = 300
SWING = 3           # candles each side that make a swing high / low
EQ_TOL = 0.0004     # two swings within 0.04% = equal highs / lows
STALE = 10          # seconds: older Kalshi numbers are not shown

# the idea's levels: (low, high, name, kind)  low == high -> one line
LEVELS = (
    (85000, 87000, "Major swing resistance / supply", "sell"),
    (80000, 81000, "Major breakdown level", "sell"),
    (72973.85, 72973.85, "Major sell entry", "sell"),
    (65291.27, 65291.27, "Immediate resistance", "sell"),
    (60000, 62000, "Minor supply", "sell"),
    (51186.05, 51186.05, "Critical support", "support"),
    (40379, 40379, "Downside target 1", "target"),
    (35606, 35606, "Downside target 2", "target"),
    (30544, 30544, "Downside target 3", "target"),
)
SELL_REGION = (50000, 65000)  # "Watch the 50K-65K supply and resistance region for a potential SELL"


def structure(c):
    """c = closed candles [(t, o, h, l, c), ...] oldest first -> what the idea draws, on these candles.
    A swing is only known SWING candles after it, and every mark uses only candles up to its own, so marks don't repaint."""
    out = {"trend": None, "breaks": [], "equals": [], "zones": [], "sells": [], "buys": [], "trendline": None}
    highs, lows = [], []            # swings: (index, price)
    live_hi, live_lo = None, None   # the swing not broken yet
    zones = out["zones"]            # supply: [from_index, low, high, broken_at or None]
    for i, (_, o, h, l, cl) in enumerate(c):
        j = i - SWING
        if j >= SWING:
            win = c[j - SWING:i + 1]
            if c[j][2] == max(x[2] for x in win) and not (highs and highs[-1][0] >= j - SWING and highs[-1][1] == c[j][2]):
                if highs and abs(c[j][2] - highs[-1][1]) <= EQ_TOL * c[j][2]:
                    out["equals"].append((highs[-1][0], j, c[j][2], "EQH"))
                highs.append((j, c[j][2])); live_hi = highs[-1]
            if c[j][3] == min(x[3] for x in win) and not (lows and lows[-1][0] >= j - SWING and lows[-1][1] == c[j][3]):
                if lows and abs(c[j][3] - lows[-1][1]) <= EQ_TOL * c[j][3]:
                    out["equals"].append((lows[-1][0], j, c[j][3], "EQL"))
                lows.append((j, c[j][3])); live_lo = lows[-1]
        for z in zones:
            if z[3] is None and cl > z[2]:
                z[3] = i
        if live_hi and cl > live_hi[1]:
            kind = "CHoCH" if out["trend"] == "bear" else "BOS"
            out["breaks"].append((live_hi[0], i, live_hi[1], kind, "up"))
            if kind == "CHoCH":
                out["buys"].append((i, l))
            out["trend"], live_hi = "bull", None
        elif live_lo and cl < live_lo[1]:
            kind = "CHoCH" if out["trend"] == "bull" else "BOS"
            out["breaks"].append((live_lo[0], i, live_lo[1], kind, "down"))
            # supply = the last up candle before the drop that broke the low
            for k in range(i - 1, max(live_lo[0] - 1, -1), -1):
                if c[k][4] > c[k][1]:
                    if cl < c[k][3] and not any(z[0] == k for z in zones):
                        zones.append([k, c[k][3], c[k][2], None])
                    break
            out["trend"], live_lo = "bear", None
        elif out["trend"] == "bear" and cl < o:
            # bearish rejection: poked into an unbroken supply zone and closed back under it
            if any(z[3] is None and z[0] < i - 1 and h >= z[1] and cl < z[1] for z in zones):
                out["sells"].append((i, h))
    if len(highs) >= 2:  # descending trendline: the newest swing high and the last one above it
        b = highs[-1]
        a = next((x for x in reversed(highs[:-1]) if x[1] > b[1]), None)
        if a:
            out["trendline"] = (a, b)
    return out


def zone_calls(c):
    """DEMAND / SUPPLY zones, BUY / SELL through them, TP / SL: the owner's Takeoff chart rules on closed 5m candles, the
    same as zoneCalls() in radar-v47/zones-core.js (bot/test/zones-page.check.mjs compares them)"""
    nan = float("nan")
    n = len(c)
    atr, sh, sl, zones, calls = [nan] * n, [nan] * n, [nan] * n, [], []
    s, last_sh, last_sl = 0.0, nan, nan
    for i, (t, o, h, l, cl) in enumerate(c):
        tr = max(h - l, abs(h - c[i - 1][4]), abs(l - c[i - 1][4])) if i else h - l
        if i < 14:
            s += tr
            if i == 13:
                s /= 14
                atr[i] = s
        else:
            s = (s * 13 + tr) / 14
            atr[i] = s
        p = i - 2
        if p - 2 >= 0:  # swings 2 / 2
            before, after = c[p - 2:p], c[p + 1:i + 1]
            if all(x[2] < c[p][2] for x in before) and all(x[2] <= c[p][2] for x in after):
                last_sh = c[p][2]
            if all(x[3] > c[p][3] for x in before) and all(x[3] >= c[p][3] for x in after):
                last_sl = c[p][3]
        sh[i], sl[i] = last_sh, last_sl
        for z in zones:
            if z["end"] is None and (cl < z["bot"] if z["dir"] > 0 else cl > z["top"]):
                z["end"] = t
        if i > 0 and atr[i] > 0:
            rng = h - l
            big = rng > 0 and abs(cl - o) / rng >= 0.6 and rng >= 1.2 * atr[i]
            up = big and cl > o and cl > sh[i] and c[i - 1][4] <= sh[i]
            dn = big and cl < o and cl < sl[i] and c[i - 1][4] >= sl[i]
            if up or dn:
                d = 1 if up else -1
                k0 = i - 1
                for k in range(i - 1, max(0, i - 4) - 1, -1):
                    if (c[k][4] < c[k][1]) if d > 0 else (c[k][4] > c[k][1]):
                        k0 = k
                        break
                qt, qo, qh, ql, qc = c[k0]
                top, bot = (max(qo, qc), ql) if d > 0 else (qh, min(qo, qc))
                zones.append({"dir": d, "from": k0, "t": qt, "top": top, "bot": bot, "born": i + 1, "end": None})
    called = set()
    for i in range(1, n):
        t, _, h, l, cl = c[i]
        prev = c[i - 1][4]
        for call in calls:
            if call["res"] == "open":
                d = call["d"]
                hs = l <= call["sl"] if d > 0 else h >= call["sl"]
                ht = h >= call["tp"] if d > 0 else l <= call["tp"]
                if hs or ht:
                    call["res"], call["done"] = ("sl" if hs else "tp"), i
        for zi, z in enumerate(zones):
            if zi in called or i < z["born"] or (z["end"] is not None and t > z["end"]):
                continue
            if (prev <= z["top"] < cl) if z["dir"] < 0 else (prev >= z["bot"] > cl):
                called.add(zi)
                if not atr[i] > 0:
                    continue
                d, a = -z["dir"], atr[i]
                sw = sl[i] if d > 0 else sh[i]
                base = sw if sw == sw and (sw - cl) * d < 0 else min(l, cl) if d > 0 else max(h, cl)
                risk = min(max((cl - (base - d * 0.2 * a)) * d, 0.3 * a), 3 * a)
                calls.append({"i": i, "d": d, "entry": cl, "sl": cl - d * risk, "tp": cl + d * 1.5 * risk,
                              "res": "open", "done": None})
    return {"zones": zones, "calls": calls}


RCI = ((10, "#2962ff"), (30, "#ff5252"), (50, "#00c853"))  # short, middle, long


def rci(closes, n):
    """RCI Ribbon (tradingview.com/support/solutions/43000765571): price rank against bar order, x100; None until n bars"""
    out, mid = [], (n - 1) / 2
    for i in range(len(closes)):
        if i < n - 1:
            out.append(None)
            continue
        win = closes[i - n + 1:i + 1]
        order = sorted(win)
        xy = xx = yy = 0.0
        for k in range(n):
            first = order.index(win[k])
            x, y = k - mid, first + (order.count(win[k]) - 1) / 2 - mid
            xy, xx, yy = xy + x * y, xx + x * x, yy + y * y
        out.append(100 * xy / (xx * yy) ** 0.5 if yy else 0)
    return out


def nearest(price):
    """(the idea's next level above, the next one below) as (price, name) or None"""
    above = [(lo, n) for lo, hi, n, _ in LEVELS if lo > price]
    below = [(hi, n) for lo, hi, n, _ in LEVELS if hi < price]
    return (min(above) if above else None), (max(below) if below else None)


def kalshi_round(k, now):
    """the site's /k answer -> the round that is open right now, or None (an old or next round's strike is never shown)"""
    try:
        start = datetime.fromisoformat(k["open_time"].replace("Z", "+00:00")).timestamp()
        end = datetime.fromisoformat(k["close_time"].replace("Z", "+00:00")).timestamp()
        strike = float(k["floor_strike"])
    except (KeyError, TypeError, ValueError, AttributeError):
        return None
    if not (start <= now < end) or strike <= 0:
        return None

    def cents(key):
        try:
            v = round(float(k[key]) * 100, 1)
        except (KeyError, TypeError, ValueError):
            return None
        return v if 0 < v < 100 else None

    return {"start": int(start), "end": int(end), "strike": strike,
            **{n: cents(n + "_dollars") for n in ("yes_bid", "yes_ask", "no_bid", "no_ask")}}


def bucket(bars, t, v):
    """add one reading to {bar start: [o, h, l, c]}"""
    b = int(t // P) * P
    x = bars.get(b)
    if x:
        x[1], x[2], x[3] = max(x[1], v), min(x[2], v), v
    else:
        bars[b] = [v, v, v, v]


# ---------------- live data ----------------
LK = threading.Lock()
S = {"candles": {}, "yes": {}, "strikes": {}, "k": None, "k_at": 0.0, "px": None, "px_at": 0.0, "err": {}}


def candle_loop(get):
    """Coinbase's last 300 5-minute candles (25 hours), again every 20 s"""
    while True:
        try:
            rows = get(CB + "/candles?granularity=300")  # [t, low, high, open, close, volume], newest first
            with LK:
                for r in rows:
                    S["candles"][int(r[0])] = [r[3], r[2], r[1], r[4]]
                for t in sorted(S["candles"])[:-600]:
                    del S["candles"][t]
                S["err"].pop("candles", None)
        except Exception as e:
            S["err"]["candles"] = str(e)[:60]
        time.sleep(20)


def price_loop(get):
    while True:
        try:
            px, t = float(get(CB + "/ticker")["price"]), time.time()
            with LK:
                S["px"], S["px_at"] = px, t
                bucket(S["candles"], t, px)
                S["err"].pop("price", None)
        except Exception as e:
            S["err"]["price"] = str(e)[:60]
        time.sleep(1)


def kalshi_loop(get):
    while True:
        try:
            k = kalshi_round(get(SITE + "/k"), time.time())
            with LK:
                S["err"].pop("kalshi", None)
                if k:
                    S["k"], S["k_at"] = k, time.time()
                    for b in range(k["start"], k["end"], P):
                        S["strikes"][b] = k["strike"]
                    if k["yes_ask"] is not None:
                        bucket(S["yes"], time.time(), k["yes_ask"])
        except Exception as e:
            S["err"]["kalshi"] = str(e)[:60]
        time.sleep(2)


# ---------------- the window ----------------
def main():
    import numpy as np
    import pandas as pd
    import pyqtgraph as pg
    import requests
    from pyqtgraph.Qt import QtCore, QtGui
    import finplot as fplt

    session = {}

    def get(url):
        s = session.setdefault(threading.get_ident(), requests.Session())
        r = s.get(url, timeout=6)
        r.raise_for_status()
        return r.json()

    for f in (candle_loop, price_loop, kalshi_loop):
        threading.Thread(target=f, args=(get,), daemon=True).start()
    t0 = time.time()
    while len(S["candles"]) < 50 and time.time() - t0 < 15:
        time.sleep(0.2)
    if not S["candles"]:
        raise SystemExit("No candles from Coinbase: " + S["err"].get("candles", "no answer"))

    fplt.foreground, fplt.background = "#d8d8d8", "#000000"  # black chart (owner: "Make the background black on the chart")
    fplt.odd_plot_background = fplt.background
    fplt.cross_hair_color = "#ffffff88"
    fplt.legend_fill_color, fplt.legend_text_color, fplt.legend_border_color = "#000000cc", "#d8d8d8", "#555555"
    # brighter candles; rising ones stay hollow
    fplt.candle_bull_color, fplt.candle_bull_body_color = "#00e6a8", "#000000"
    fplt.candle_bear_color = fplt.candle_bear_body_color = "#ff5252"
    fplt.y_label_width = 95
    fplt.right_margin_candles = 22  # empty space on the right so the price tags never cover the newest candles
    ax, axr, axk = fplt.create_plot("ZONES · BTC 5m · Kalshi", rows=3, init_zoom_periods=120, maximize=True)
    try:
        lay = ax.vb.win.ci.layout
        lay.setRowStretchFactor(0, 4); lay.setRowStretchFactor(1, 1.3); lay.setRowStretchFactor(2, 1)
    except Exception:
        pass

    def frame():
        with LK:
            ts = sorted(S["candles"])
            rows = [[t * 1000, *S["candles"][t], S["strikes"].get(t, np.nan), *S["yes"].get(t, [np.nan] * 4)] for t in ts]
        df = pd.DataFrame(rows, columns=["time", "o", "h", "l", "c", "strike", "yo", "yh", "yl", "yc"])
        df["time"] = pd.to_datetime(df["time"], unit="ms")
        closes = [float(v) for v in df["c"]]
        for n, _ in RCI:
            df[f"rci{n}"] = [np.nan if v is None else v for v in rci(closes, n)]
        return ts, df

    ts, df = frame()
    px_plot = fplt.candlestick_ochl(df[["time", "o", "c", "h", "l"]], ax=ax)
    strike_plot = fplt.plot(df["time"], df["strike"], ax=ax, color="#f59e0b", width=4)  # named by its tag and the info box
    yes_plot = fplt.candlestick_ochl(df[["time", "yo", "yc", "yh", "yl"]], ax=axk)
    rci_plots = [fplt.plot(df["time"], df[f"rci{n}"], ax=axr, color=col, width=2, legend=f"RCI {n}") for n, col in RCI]
    for v in (80, 0, -80):
        axr.vb.addItem(pg.InfiniteLine(pos=v, angle=0, pen=pg.mkPen("#777777", style=QtCore.Qt.PenStyle.DashLine)), ignoreBounds=True)
    fplt.add_legend("Kalshi YES ask (¢), since the window opened", ax=axk)

    # the idea's daily levels: far from price they are off screen (scroll the price axis), so they never squash the candles
    ink = {"sell": (255, 82, 82), "support": (77, 171, 255), "target": (0, 230, 168)}
    for lo, hi, name, kind in LEVELS:
        col = ink[kind]
        if lo != hi:
            band = pg.LinearRegionItem((lo, hi), orientation="horizontal", movable=False, brush=pg.mkBrush(*col, 40),
                                       pen=pg.mkPen(*col, 120))
            band.setZValue(-20); ax.vb.addItem(band, ignoreBounds=True)
        text = f"{name} {lo:,.0f}" + (f"–{hi:,.0f}" if hi != lo else "")
        line = pg.InfiniteLine(pos=hi, angle=0, pen=pg.mkPen(*col, 180, width=1, style=QtCore.Qt.PenStyle.DashLine),
                               label=text, labelOpts={"position": 0.12, "color": col, "fill": (0, 0, 0, 220)})
        ax.vb.addItem(line, ignoreBounds=True)

    def tag_line(color, style, at):
        it = pg.InfiniteLine(pos=0, angle=0, pen=pg.mkPen(color, width=2, style=style), label="",
                             labelOpts={"position": at, "color": "#000", "fill": color})
        it.hide(); ax.vb.addItem(it, ignoreBounds=True)
        return it

    live = tag_line("#9ad0ff", QtCore.Qt.PenStyle.DotLine, 0.92)
    beat = tag_line("#ffd166", QtCore.Qt.PenStyle.DashLine, 0.92)
    hud = pg.TextItem(anchor=(0, 0)); hud.setParentItem(ax.vb); hud.setPos(8, 8)
    marks, drawn = [], {"sig": None, "s": None}

    def add(item):
        ax.vb.addItem(item, ignoreBounds=True)
        marks.append(item)

    def label(x, y, text, color, anchor):
        t = pg.TextItem(text, color=color, anchor=anchor)
        t.setPos(x, y); add(t)

    def seg(x0, y0, x1, y1, color, width=1, dash=False):
        style = QtCore.Qt.PenStyle.DashLine if dash else QtCore.Qt.PenStyle.SolidLine
        add(pg.PlotCurveItem([x0, x1], [y0, y1], pen=pg.mkPen(color, width=width, style=style)))

    def draw_structure(closed):
        for it in marks:
            ax.vb.removeItem(it)
        marks.clear()
        s = structure(closed)
        n = len(closed)
        z5 = zone_calls(closed)
        for z in [z for z in z5["zones"] if z["end"] is None][-6:]:  # demand green, supply red
            k, lo, hi, end = z["from"], z["bot"], z["top"], n + 6
            col = (31, 209, 160) if z["dir"] > 0 else (255, 82, 82)
            box = pg.QtWidgets.QGraphicsRectItem(QtCore.QRectF(k - 0.5, lo, end - k + 0.5, hi - lo))
            box.setPen(pg.mkPen(*col, 130)); box.setBrush(pg.mkBrush(*col, 55))
            box.setZValue(-10); add(box)
            label(n + 6, (lo + hi) / 2, "DEMAND" if z["dir"] > 0 else "SUPPLY", "#1fd1a0" if z["dir"] > 0 else "#ff5252", (1, 0.5))
        if z5["calls"]:  # the newest call's TP / SL
            c = z5["calls"][-1]
            end = c["done"] if c["done"] is not None else n + 6
            for y, name, col in ((c["tp"], "TP", "#00e6a8"), (c["sl"], "SL", "#ff5252"), (c["entry"], "entry", "#aaaaaa")):
                seg(c["i"], y, end, y, col, width=2, dash=name == "entry")
                label(c["i"], y, f"{name} {y:,.0f}", col, (0, 1))
        for a, b, price, kind, way in s["breaks"][-14:]:
            col = "#00e6a8" if way == "up" else "#ff5252"
            seg(a, price, b, price, col, dash=True)
            label((a + b) / 2, price, kind, col, (0.5, 1) if way == "up" else (0.5, 0))
        for a, b, price, kind in s["equals"][-6:]:
            seg(a, price, b, price, "#b388ff", dash=True)
            label((a + b) / 2, price, kind, "#b388ff", (0.5, 1) if kind == "EQH" else (0.5, 0))
        if s["trendline"]:
            (ia, pa), (ib, pb) = s["trendline"]
            end = n + 6
            seg(ia, pa, end, pa + (pb - pa) / (ib - ia) * (end - ia), "#ffffff", width=2)
        for c in z5["calls"][-10:]:
            if c["d"] > 0:
                label(c["i"], closed[c["i"]][3], "▲\nBUY", "#00e6a8", (0.5, 0))
            else:
                label(c["i"], closed[c["i"]][2], "SELL\n▼", "#ff5252", (0.5, 1))
        drawn["s"] = s

    def money(v):
        return "—" if v is None else f"${v:,.2f}"

    def cent(v):
        return "—" if v is None else f"{v:g}¢"

    def update():
        now = time.time()
        ts, df = frame()
        px_plot.update_data(df[["time", "o", "c", "h", "l"]], gfx=False)
        strike_plot.update_data(df[["time", "strike"]], gfx=False)
        yes_plot.update_data(df[["time", "yo", "yc", "yh", "yl"]], gfx=False)
        for (n, _), p in zip(RCI, rci_plots):
            p.update_data(df[["time", f"rci{n}"]], gfx=False)
        for p in (px_plot, strike_plot, yes_plot, *rci_plots):
            p.update_gfx()
        closed = [(t, *(df.iloc[i][["o", "h", "l", "c"]])) for i, t in enumerate(ts) if t + P <= now]
        sig = (len(closed), closed[-1] if closed else None)
        if sig != drawn["sig"]:
            drawn["sig"] = sig
            draw_structure(closed)

        with LK:
            k = S["k"] if now - S["k_at"] < STALE and S["k"] and now < S["k"]["end"] else None
            px = S["px"] if now - S["px_at"] < STALE else None
            errs = dict(S["err"])
        live.setVisible(px is not None)
        if px is not None:
            live.setPos(px); live.label.setFormat(f"BTC {px:,.2f}")
        beat.setVisible(k is not None)
        if k:
            beat.setPos(k["strike"]); beat.label.setFormat(f"STRIKE {k['strike']:,.2f}")

        if px is not None and k:
            for it, high in ((live, px >= k["strike"]), (beat, px < k["strike"])):
                it.label.anchors = [(0.5, 1 if high else 0)] * 2
                it.label.updatePosition()

        trend = {"bear": "<b style='color:#ff5252'>BEARISH</b>", "bull": "<b style='color:#00e6a8'>BULLISH</b>",
                 None: "—"}[drawn["s"]["trend"] if drawn["s"] else None]
        html = "<div style='background:rgba(0,0,0,.85);color:#e8e8e8;font-family:Menlo,monospace;font-size:14px;padding:5px'>"
        if k:
            left = max(0, int(k["end"] - now))
            gap = "" if px is None else (f" &nbsp;BTC is <b style='color:{'#00e6a8' if px >= k['strike'] else '#ff5252'}'>"
                                         f"${abs(px - k['strike']):,.0f} {'ABOVE' if px >= k['strike'] else 'BELOW'}</b>")
            html += (f"<span style='font-size:22px'><b>STRIKE {money(k['strike'])}</b> &nbsp;⏱ {left // 60:02d}:{left % 60:02d}</span><br>"
                     f"Kalshi YES <b>{cent(k['yes_bid'])} / {cent(k['yes_ask'])}</b> &nbsp;NO <b>{cent(k['no_bid'])} / {cent(k['no_ask'])}</b> (bid / ask)<br>")
        else:
            html += "<span style='font-size:18px'><b style='color:#ff5252'>NO LIVE KALSHI ROUND</b></span><br>"
        html += f"BTC (Coinbase) <b>{money(px)}</b>{gap if k else ''}<br>5m structure: {trend}"
        if px is not None:
            if SELL_REGION[0] <= px <= SELL_REGION[1]:
                html += " &nbsp;· in the idea's 50K–65K sell region"
            for tag, lv in zip(("next level up", "next level down"), nearest(px)):
                if lv:
                    html += f"<br>{tag}: {lv[1]} {money(lv[0])} ({lv[0] - px:+,.0f})"
        for name, e in errs.items():
            html += f"<br><b style='color:#ff5252'>{name}: {e}</b>"
        hud.setHtml(html + "</div>")

    fplt.timer_callback(update, 0.5)
    fplt.show()


if __name__ == "__main__":
    main()
