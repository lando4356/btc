#!/usr/bin/env python3
"""KALSHI ORACLE · KXBTC15M — the owner's "Kalshi 15M BTC Oracle" 6-gate confluence engine on the new 144 fps chart, in place
of the Pre-Apex engine (owner, Dec 19 9:10 PM: "Ok take that chart engine off and do this one" + his file).

His engine is oracle_engine.py, a line-for-line port of his kalshi_oracle.html <script> (bot/test/oracle.check.mjs runs both
on the same tape and checks they make the same calls), fed the way his page was:
  - every Coinbase BTC-USD match -> his Coinbase onmessage (spot, strike = first match of each 15-minute round, trades)
  - Kraken Futures PF_XBTUSD ticker -> his Kraken onmessage (perpPrice = "last")
  - updateEngine() every 250 ms, like his setInterval
Gates: 45-870 s left · spot vs 60s TWAP ±$2 · OFI ±0.28 · Kraken perp lead ±$3 · velocity ≥ 6 tx/s · |spot − strike| < $85.
6/6 -> LONG (BUY YES) or SHORT (BUY NO); a marker + log line when the call changes to one of them.

The window draws what his page drew: his strike (amber dashed), his 60s TWAP (cyan), ▲ LONG / ▼ SHORT at his spot price,
and his cards, call box, gate list and log in the corner. Candles / volume / CVD are the new chart's (16 exchanges).
Look as the PRE-APEX window (big text, opens on the last 2 minutes, 3D-style lines). Display only: no bets, no keys.
"""
import sys
import threading
import time

from datetime import datetime, timezone

import numpy as np
import pyqtgraph as pg
import requests
from pyqtgraph.Qt import QtGui
import finplot as fplt

import one_finplot as B
from oracle_engine import KalshiOracle

B.P = 900  # his WINDOW_SEC: Kalshi's 15-minute rounds
ZOOM = 120          # opens on the last 2 minutes of 1-second candles (scroll / pinch for more)
TXT, BIG, AXIS = 15, 30, 14
O = KalshiOracle()
LK = threading.Lock()   # his engine: one message or one updateEngine at a time (his page ran them one by one)
SL = threading.Lock()   # what the window reads (held only to copy), so a frame never waits on his math
ST = {"snap": None, "strikes": {}, "twap": {}, "calls": [], "seen": {"Coinbase": 0, "Kraken": 0}, "nm": 0, "kalshi": None, "kerr": None}
sys.setswitchinterval(0.002)

GATES = (("g1", "1. Time Window (45s–870s)"), ("g2", "2. Spot vs 60s TWAP"), ("g3", "3. Spot Order Flow (OFI)"),
         ("g4", "4. Kraken Perp Lead-Lag"), ("g5", "5. Tape Velocity (&gt;6 tx/s)"), ("g6", "6. Strike Buffer (&lt;$85)"))  # his labels (HTML-escaped like his page)


def on_match(src, exch_ms, price, size, taker_side):
    """his connectCoinbase onmessage (he turns the maker side into the taker side, so it gets Coinbase's maker side back)"""
    if src != "Coinbase":
        return
    with LK:
        if not ST["seen"]["Coinbase"]:
            O.logEvent("Connected to Coinbase Spot BTC-USD", "#10b981")
        O.on_coinbase({"type": "match", "price": price, "size": size, "side": "sell" if taker_side == "buy" else "buy"})
    with SL:
        ST["seen"]["Coinbase"] = time.time(); ST["nm"] += 1


def on_kraken(m, ws):
    """his connectKraken onmessage"""
    with LK:
        if not ST["seen"]["Kraken"] and m.get("feed") == "ticker":
            O.logEvent("Connected to Kraken Perps PF_XBTUSD", "#10b981")
        O.on_kraken(m)
    if m.get("feed") == "ticker":
        with SL:
            ST["seen"]["Kraken"] = time.time()


def kalshi_loop():
    """Kalshi's REAL strike for the round (owner, Dec 20 8:58 AM: "You have the wrong fucking strike on here and made me lose!").
    His engine locks the strike to the first Coinbase match it sees, so the round the window opened in had the wrong one.
    Every 2 s: the open KXBTC15M market (floor_strike, open_time) straight from Kalshi's public API (no key; was the site's /k);
    when it is this round's market, his engine's strikePrice is set to it (so 'vs Strike' and gate 6 use Kalshi's number).
    The first 30 s of a round his gate 1 is closed anyway, and Kalshi's strike is there within ~2 s."""
    KAL = "https://api.elections.kalshi.com/trade-api/v2/markets"  # Kalshi's public API straight from the Mac (Dec 20: the site's
    while True:                                                     # free 100k requests/day ran out; this keeps the Mac off it)
        try:
            ms = requests.get(KAL, params={"series_ticker": "KXBTC15M", "status": "open", "limit": 5}, timeout=5).json().get("markets") or []
            nowiso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            k = next((m for m in ms if m.get("open_time", "") <= nowiso < m.get("close_time", "")), {})
            ot, fs = k.get("open_time"), k.get("floor_strike")
            if ot and fs:
                start, fs = int(datetime.fromisoformat(ot.replace("Z", "+00:00")).timestamp()), float(fs)
                with LK:
                    if O.currentRound == start and O.strikePrice != fs:
                        O.strikePrice = fs
                with SL:
                    ST["kalshi"] = (start, fs); ST["kerr"] = None
        except Exception as e:
            with SL: ST["kerr"] = str(e)[:60]
        time.sleep(2)


def engine_loop():
    """his setInterval(updateEngine, 250)"""
    while True:
        t = time.time()
        with LK:
            n0 = len(O.markers)
            O.updateEngine()
            snap = {"cards": dict(O.cards), "gates": dict(O.gates), "call": O.call, "sub": O.sub, "log": list(O.log[:5]),
                    "round": O.currentRound, "strike": O.strikePrice, "twap": O.chartPoints[-1]["twap"] if O.chartPoints else None,
                    "new": O.markers[n0:] if len(O.markers) > n0 else []}
        with SL:
            ST["snap"] = snap
            if snap["round"] is not None and snap["strike"]:
                ST["strikes"][snap["round"]] = snap["strike"]
            if snap["twap"] is not None:
                ST["twap"][int(t)] = snap["twap"]
            for mk in snap["new"]:
                ST["calls"].append((mk["t"], mk["type"], mk["price"])); print(snap["log"][0][1], flush=True)
            ST["calls"] = ST["calls"][-100:]
            if int(t) % 60 == 0:
                for k in [k for k in ST["twap"] if k < t - 1200]: del ST["twap"][k]
        time.sleep(max(0.0, 0.25 - (time.time() - t)))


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
        if last is not None and k - last_k <= 5: twap[i] = last
    idx = {k: i for i, k in enumerate(secs)}
    for t, typ, price in calls:
        i = idx.get(int(t))
        if i is not None: (up if typ == "LONG" else dn)[i] = price
    df["beat"], df["twap"], df["callUp"], df["callDn"] = beat, twap, up, dn
    return df


def money(v, sign=False):
    return "—" if v is None else (("+" if sign and v >= 0 else "-" if v < 0 else "") + f"${abs(v):,.2f}")


def main():
    B.TICK_HOOKS.append(on_match)
    B.start_feeds()
    B.feed("Kraken ticker", "wss://futures.kraken.com/ws/v1", [{"event": "subscribe", "feed": "ticker", "product_ids": ["PF_XBTUSD"]}], on_kraken)
    for f in (B.rest_loop, B.sample_loop, kalshi_loop, engine_loop):
        threading.Thread(target=f, daemon=True).start()
    t0 = time.time()
    while (B.S["px"] is None or len(B.S["secs"]) < 3) and time.time() - t0 < 25:
        time.sleep(0.2)
    fplt.foreground = "#000"; fplt.background = "#fff"
    fplt.y_label_width = 95  # finplot's 65 px axis dropped the bigger price numbers
    fplt.legend_fill_color = "#ffffffd8"; fplt.legend_text_color = "#111"; fplt.legend_border_color = "#999"
    ax, axv, axc = fplt.create_plot("KALSHI ORACLE // KXBTC15M LIVE CONFLUENCE ENGINE", rows=3, init_zoom_periods=ZOOM, maximize=True)
    try:
        lay = ax.vb.win.ci.layout
        lay.setRowStretchFactor(0, 6); lay.setRowStretchFactor(1, 2); lay.setRowStretchFactor(2, 2)
    except Exception:
        pass
    f = QtGui.QFont(); f.setPointSize(AXIS)
    for a, side in ((ax, "right"), (ax, "bottom"), (axv, "bottom"), (axc, "bottom")):
        try: a.getAxis(side).setStyle(tickFont=f)
        except Exception: pass
    df = frame(tip=True)
    pl = {
        "px": B.candles(df, ax),
        "twap": fplt.plot(df["time"], df["twap"], ax=ax, color="#06b6d4", width=3),
        "beat": fplt.plot(df["time"], df["beat"], ax=ax, color="#f59e0b", width=3, style="--"),
        "callUp": fplt.plot(df["time"], df["callUp"], ax=ax, color="#10b981", style="^", width=5),
        "callDn": fplt.plot(df["time"], df["callDn"], ax=ax, color="#ef4444", style="v", width=5),
        "buy": fplt.volume_ocv(df[["time", "buy"]].assign(o=0.0, c=1.0)[["time", "o", "c", "buy"]], ax=axv),
        "sell": fplt.volume_ocv(df[["time", "sell"]].assign(o=1.0, c=0.0)[["time", "o", "c", "sell"]], ax=axv),
        "cvd": fplt.plot(df["time"], df["cvd"], ax=axc, color="#6a1b9a", width=3, legend="net CVD (all markets)"),
    }
    for k, w in (("twap", 3), ("beat", 3), ("cvd", 3)):  # 3D-style: thicker lines on a soft shadow
        try: pl[k].setShadowPen(pg.mkPen((0, 0, 0, 60), width=w + 6))
        except Exception: pass
    hud = pg.TextItem(anchor=(0, 0)); hud.setParentItem(ax.vb); hud.setPos(8, 8)  # top-left: the live candles on the right stay clear
    win = ax.vb.win
    fps = B.Fps()
    paint = B.Painter(ax, pl, lambda: frame(tip=True))
    shown = {"html": None, "title": None}

    def update():
        now = time.time()
        with SL:
            sn = ST["snap"]; ncalls = len(ST["calls"]); seen = dict(ST["seen"]); nm = ST["nm"]; kal = ST["kalshi"]; kerr = ST["kerr"]
        paint.step((int(now), ncalls))
        utc = time.strftime("%H:%M:%S", time.gmtime(now))
        dot = lambda ok: f"<b style='color:{'#10b981' if ok else '#ef4444'}'>●</b>"
        head = (f"<b style='color:#0891b2'>KALSHI ORACLE // KXBTC15M LIVE CONFLUENCE ENGINE</b> &nbsp; {dot(now - seen['Coinbase'] < 10)} Coinbase Spot "
                f"{dot(now - seen['Kraken'] < 10)} Kraken Perps &nbsp; <b style='color:#b45309'>{utc} UTC</b><br>")
        if not sn or not sn["cards"].get("spot"):
            call, body = "SCANNING", "Waiting for Coinbase and the round's strike…"
        else:
            c, g = sn["cards"], sn["gates"]
            call = sn["call"]
            col, bg = ("#10b981", "rgba(16,185,129,.14)") if "LONG" in call else (("#ef4444", "rgba(239,68,68,.14)") if "SHORT" in call else ("#111", "transparent"))
            dcol = "#10b981" if c["diff"] >= 0 else "#ef4444"; lcol = "#10b981" if c["lead"] >= 0 else "#ef4444"
            real = kal is not None and kal[0] == sn["round"] and c.get("strike") is not None and abs(c["strike"] - kal[1]) < 0.005
            ktag = ("<b style='color:#10b981'>✓ Kalshi</b>" if real else
                    "<b style='color:#fff;background:#dc2626'>&nbsp;NOT KALSHI'S STRIKE — DON'T TRADE&nbsp;</b>" + (f" ({kerr})" if kerr else ""))
            gates = "".join(
                f"<tr><td>{lbl}</td><td align='right' style='padding-left:14px'>"
                + (f"<b style='color:#10b981'>{g[k][1]}</b>" if g[k][0] else f"<span style='color:#94a3b8'>{g[k][1]}</span>") + "</td></tr>"
                for k, lbl in GATES)
            log = "<br>".join(f"<span style='color:{'#b45309' if colr == '#f59e0b' else '#475569' if colr == '#e2e8f0' else colr}'>[{st}] {msg}</span>"
                              for st, msg, colr in sn["log"])
            body = (f"<table cellspacing='0' cellpadding='1'>"
                    f"<tr><td>Coinbase Spot <b>{money(c['spot'])}</b></td><td style='padding-left:16px'>15m Strike Lock <b style='color:#b45309'>{money(c['strike'])}</b> {ktag}</td>"
                    f"<td style='padding-left:16px'>vs Strike <b style='color:{dcol}'>{money(c['diff'], True)}</b></td></tr>"
                    f"<tr><td>60s TWAP <b style='color:#0891b2'>{money(c['twap'])}</b></td><td style='padding-left:16px'>Kraken Perp Lead <b style='color:{lcol}'>{money(c['lead'], True)}</b></td>"
                    f"<td style='padding-left:16px'>Round Time Left <b>{c.get('timer', '—')}</b></td></tr></table>"
                    f"<div style='background:{bg};padding:2px'><span style='color:#64748b'>6-GATE CONFLUENCE CALL</span> "
                    f"<span style='font-size:{BIG}px;font-weight:800;color:{col}'>{call}</span><br><span style='color:#64748b'>{sn['sub']}</span></div>"
                    f"<table cellspacing='0' cellpadding='1'>{gates}</table>{log}")
        html = (f"<div style='background:rgba(255,255,255,.93);color:#111;font-family:Menlo,monospace;font-size:{TXT}px;padding:6px'>{head}{body}"
                f"<br><span style='color:#94a3b8'>Coinbase matches {nm:,} · {fps.tick():.0f} fps</span></div>")
        if html != shown["html"]:
            shown["html"] = html; hud.setHtml(html)
        left = sn["cards"].get("timer", "") if sn else ""
        title = f"KALSHI ORACLE · {call} · {left}"
        if title != shown["title"]:
            shown["title"] = title
            try: win.setWindowTitle(title)
            except Exception: pass

    fplt.timer_callback(update, 1 / B.FPS)  # 144 fps
    fplt.show()


if __name__ == "__main__":
    main()
