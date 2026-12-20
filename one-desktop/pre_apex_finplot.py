#!/usr/bin/env python3
"""PRE-APEX · KALSHI 15M — the owner's "KALSHI 15M BTC — PRE-APEX TICK & TWAP CHART" engine on the new 144 fps chart
(owner, Dec 19 8:39-8:43 PM: "The first time I put the chart up that made the yes and no calls I want that code with
absolutely nothing extra done to it" / "I want that engine on the new chart").

His file is pre_apex_chart.py, unchanged except its paste-mangled Coinbase address (FIX line). His Kalshi15mChart class runs
the way his own loop runs it: every Coinbase BTC-USD match -> chart.on_trade(price, size, taker side, time.time()), then
chart.compute_metrics() (his loop re-rendered after every match, and rendering is what computes). Coinbase only, his
numbers only: strike locked at each :00 / :15 / :30 / :45, 60s TWAP, OFI + tape speed over 15 s, LONG (BUY YES) /
SHORT (BUY NO) between 870 and 45 s left.

The window only draws what his class computes: his strike (yellow), his 60s TWAP (cyan dashed), ▲ LONG (BUY YES) /
▼ SHORT (BUY NO) at his spot price when a call goes into his Recent Entry Calls, and his panel in the corner. The candles,
buy / sell volume and CVD are the new chart's (16 exchanges). Display only: no bets, no keys.
"""
import sys
import threading
import time

import numpy as np
import pyqtgraph as pg
from pyqtgraph.Qt import QtGui
import finplot as fplt

import one_finplot as B
from pre_apex_chart import Kalshi15mChart

B.P = 900  # his WINDOW_SEC: Kalshi's 15-minute rounds
ZOOM = 120  # owner, 9:01 PM: "You can't even tell they are candles it's a blurr" -> opens on the last 2 minutes of 1-second candles (scroll / pinch for more)
TXT, BIG, AXIS = 17, 32, 14  # owner, Dec 19 8:59 PM on his 144 Hz monitor: "It's just really small" -> panel / LIVE CALL / axis numbers (px, px, pt)
CH = Kalshi15mChart()
LK = threading.Lock()   # his class: on_trade + compute_metrics, one match at a time
SL = threading.Lock()   # what the window reads (held only to copy), so a frame never waits on his math
ST = {"m": None, "strikes": {}, "twap": {}, "calls": [], "n": 0, "hist": []}
sys.setswitchinterval(0.002)  # hand the window the GIL more often while his math runs on busy tape


def on_match(src, exch_ms, price, size, taker_side):
    """his stream_coinbase loop body: on_trade with time.time(), then compute (what his render_ui did after every match)"""
    if src != "Coinbase":
        return
    with LK:
        CH.on_trade(price, size, taker_side, time.time())
        before = CH.last_signal
        m = CH.compute_metrics()
        now = time.time()
        new_call = m is not None and CH.last_signal != before and m["signal"] in ("LONG (BUY YES)", "SHORT (BUY NO)")  # his list just got a new call
        rid, strike, hist = CH.current_round_id, CH.strike_price, list(CH.signal_history)
    with SL:
        ST["m"] = m; ST["n"] += 1; ST["hist"] = hist
        if rid is not None:
            ST["strikes"][rid] = strike
        if m:
            ST["twap"][int(now)] = m["twap_60s"]
            if new_call:
                ST["calls"].append((now, m["signal"], m["spot"]))
                ST["calls"] = ST["calls"][-100:]
        if ST["n"] % 2000 == 0:  # keep 20 minutes of his TWAP line
            for k in [k for k in ST["twap"] if k < now - 1200]: del ST["twap"][k]
    if new_call:
        print(hist[0], flush=True)


def frame(tip=False):
    """the new chart's rows (candles, volume, CVD) + his strike, his TWAP and his calls, one row per second"""
    df = B.frame(tip=tip)
    secs = [int(t.value // 10**9) for t in df["time"]]
    n = len(df)
    beat, twap, up, dn = np.full(n, np.nan), np.full(n, np.nan), np.full(n, np.nan), np.full(n, np.nan)
    with SL:
        strikes = dict(ST["strikes"]); tw = dict(ST["twap"]); calls = list(ST["calls"])
    last, last_k = None, None
    for i, k in enumerate(secs):
        s = strikes.get(k // 900 * 900)
        if s is not None: beat[i] = s
        if k in tw: last, last_k = tw[k], k
        if last is not None and k - last_k <= 10: twap[i] = last  # his TWAP updates on every match: held between them
    idx = {k: i for i, k in enumerate(secs)}
    for t, sig, spot in calls:
        i = idx.get(int(t))
        if i is not None: (up if sig.startswith("LONG") else dn)[i] = spot
    df["beat"], df["twap"], df["callUp"], df["callDn"] = beat, twap, up, dn
    return df


def main():
    B.TICK_HOOKS.append(on_match)
    B.start_feeds()
    for f in (B.rest_loop, B.sample_loop):
        threading.Thread(target=f, daemon=True).start()
    t0 = time.time()
    while (B.S["px"] is None or len(B.S["secs"]) < 3) and time.time() - t0 < 25:
        time.sleep(0.2)
    fplt.foreground = "#000"; fplt.background = "#fff"
    fplt.y_label_width = 95  # finplot's 65 px axis dropped the bigger price numbers
    fplt.legend_fill_color = "#ffffffd8"; fplt.legend_text_color = "#111"; fplt.legend_border_color = "#999"  # readable legend boxes
    ax, axv, axc = fplt.create_plot("KALSHI 15M BTC — PRE-APEX TICK & TWAP CHART", rows=3, init_zoom_periods=ZOOM, maximize=True)
    try:
        lay = ax.vb.win.ci.layout
        lay.setRowStretchFactor(0, 5); lay.setRowStretchFactor(1, 2); lay.setRowStretchFactor(2, 2)
    except Exception:
        pass
    f = QtGui.QFont(); f.setPointSize(AXIS)
    for a, side in ((ax, "right"), (ax, "bottom"), (axv, "bottom"), (axc, "bottom")):  # bigger price / time numbers
        try: a.getAxis(side).setStyle(tickFont=f)   # (volume / CVD numbers keep their size: bigger ones didn't fit and vanished)
        except Exception: pass
    df = frame(tip=True)
    pl = {
        "px": B.candles(df, ax),
        "twap": fplt.plot(df["time"], df["twap"], ax=ax, color="#00b8d4", width=2, style="--", legend="60s TWAP (his)"),
        "beat": fplt.plot(df["time"], df["beat"], ax=ax, color="#e3b341", width=3, legend="15m Strike (his lock)"),
        "callUp": fplt.plot(df["time"], df["callUp"], ax=ax, color="#26a69a", style="^", width=5, legend="LONG (BUY YES)"),
        "callDn": fplt.plot(df["time"], df["callDn"], ax=ax, color="#ef5350", style="v", width=5, legend="SHORT (BUY NO)"),
        "buy": fplt.volume_ocv(df[["time", "buy"]].assign(o=0.0, c=1.0)[["time", "o", "c", "buy"]], ax=axv),
        "sell": fplt.volume_ocv(df[["time", "sell"]].assign(o=1.0, c=0.0)[["time", "o", "c", "sell"]], ax=axv),
        "cvd": fplt.plot(df["time"], df["cvd"], ax=axc, color="#6a1b9a", width=2, legend="net CVD (all markets)"),
    }
    for k, w in (("twap", 3), ("beat", 4), ("cvd", 3)):  # owner, 9:00 PM: "The chart line you can make them almost 3d" -> thicker lines on a soft shadow
        try:
            it = pl[k]; pen = pg.mkPen(it.opts["pen"]); pen.setWidth(w); it.setPen(pen)
            it.setShadowPen(pg.mkPen((0, 0, 0, 60), width=w + 6))
        except Exception:
            pass
    hud = pg.TextItem(anchor=(1, 0)); hud.setParentItem(ax.vb); B.place_hud(hud, ax)
    win = ax.vb.win
    fps = B.Fps()
    paint = B.Painter(ax, pl, lambda: frame(tip=True))
    shown = {"html": None, "title": None}

    def update():
        now = time.time()
        with SL:
            m = dict(ST["m"]) if ST["m"] else None; ncalls = len(ST["calls"]); hist = ST["hist"]; nm = ST["n"]
        paint.step((int(now), ncalls))
        _, left = CH.get_round_info(now)  # his round clock (pure function)
        mins, secs = divmod(left, 60)
        if not m:
            html = (f"<div style='background:rgba(255,255,255,.92);color:#111;font-family:Menlo,monospace;font-size:{TXT}px;padding:6px'>"
                    f"<b>Kalshi KXBTC15M Live Chart</b><br>Connecting to Coinbase live BTC-USD feed... · ⏱ {mins:02d}:{secs:02d}</div>")
            sig = "WAIT"
        else:
            sig = m["signal"]
            sc = "#0a8f4e" if "LONG" in sig else ("#c62828" if "SHORT" in sig else "#b08800")
            dc = "#0a8f4e" if m["diff"] >= 0 else "#c62828"
            calls = "<br>".join(hist) if hist else "Waiting for high-velocity order flow trigger..."
            html = (f"<div style='background:rgba(255,255,255,.92);color:#111;font-family:Menlo,monospace;font-size:{TXT}px;padding:6px'>"
                    "<b style='color:#00838f'>KALSHI 15M BTC — PRE-APEX TICK &amp; TWAP CHART</b><br>"
                    f"LIVE CALL: <span style='font-size:{BIG}px;font-weight:800;color:{sc}'>{sig}</span>&nbsp;&nbsp;Time Left: <b style='color:#00838f'>{mins:02d}:{secs:02d}</b><br>"
                    f"BTC Spot: <b>${m['spot']:,.2f}</b> &nbsp; 15m Strike: <b style='color:#b08800'>${m['strike']:,.2f}</b> &nbsp; vs Strike: <b style='color:{dc}'>{m['diff']:+.2f}</b><br>"
                    f"60s TWAP: ${m['twap_60s']:,.2f} &nbsp; Tape Speed: {m['velocity']:.1f} tx/s &nbsp; Order Flow: {m['ofi']:+.2f}<br>"
                    f"<b><u>Recent Entry Calls:</u></b><br>{calls}<br>"
                    f"<span style='color:#777'>Coinbase matches {nm:,} · {fps.tick():.0f} fps</span></div>")
        if html != shown["html"]:
            shown["html"] = html; hud.setHtml(html)
        B.place_hud(hud, ax)
        title = f"PRE-APEX · KALSHI 15M · {sig} · {mins:02d}:{secs:02d}"
        if title != shown["title"]:
            shown["title"] = title
            try: win.setWindowTitle(title)
            except Exception: pass

    fplt.timer_callback(update, 1 / B.FPS)  # 144 fps
    fplt.show()


if __name__ == "__main__":
    main()
