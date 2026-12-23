#!/usr/bin/env python3
"""SNAPBACK 5m: the finplot window (owner, Dec 23 2026 5:11-5:15 AM CT: "Just build a better one it's just a indicator and 5 min
candles" / "Honestly if you can make one on finplot at 30 fps using aggr.trade fast feed").

The same indicator as tradingview/snapback-5m.pine, on 5-minute Bitcoin candles:
  - middle = 20 EMA of the closes, band = 2 x ATR(14) (Wilder) above and below it
  - a 5-minute candle that closes outside the band and ends right at a 15-minute round start = a call back toward the middle
    (UP under the band, DOWN over it); a stretched close inside a round is only a small dot
Closed candles are Coinbase BTC-USD (what the rule was tested on). The candle that is still forming moves with the FAST price:
aggr.trade's 33 BTC markets (model/aggr_feeds.py), each lined up to Coinbase's level by its own slow average gap, newest trades
counting most. The window draws 30 frames a second. Kalshi's target and prices come from the site's /k. Display only: no bets, no keys.
"""
import math
import os
import sys
import threading
import time
from datetime import datetime, timezone

import numpy as np
import pandas as pd
import requests

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(os.path.dirname(HERE), "model")]  # the Mac folder has the files side by side, the repo keeps the feed in model/
import aggr_feeds as F

SITE = "https://btc.landomando-2020.workers.dev"
FPS = 30
BAR, ROUND = 300, 900
STRETCH, N_EMA, N_ATR = 2.0, 20, 14
KEEP, ZOOM = 1200, 100   # closed candles kept (4 days) / shown when it opens (about 8 hours)
UP, DN, MID, TGT = "#35d6a4", "#ff5d73", "#8fa3b0", "#ffd34d"
BG, INK, SOFT = "#0b1013", "#e8eef1", "#8fa3b0"


# ---------------- the indicator (closed candles only) ----------------
def indicator(c):
    """c = rows of t, open, high, low, close (oldest first) -> middle, atr, distance in ATR; NaN until there is enough history"""
    cl, hi, lo = c[:, 4], c[:, 2], c[:, 3]
    n = len(c)
    mid, atr = np.full(n, np.nan), np.full(n, np.nan)
    tr = np.empty(n)
    tr[0] = hi[0] - lo[0]
    tr[1:] = np.maximum(hi[1:] - lo[1:], np.maximum(abs(hi[1:] - cl[:-1]), abs(lo[1:] - cl[:-1])))
    if n >= N_EMA:  # both start from a plain average, like TradingView
        mid[N_EMA - 1] = cl[:N_EMA].mean()
        for i in range(N_EMA, n):
            mid[i] = mid[i - 1] + (cl[i] - mid[i - 1]) * 2 / (N_EMA + 1)
    if n >= N_ATR:
        atr[N_ATR - 1] = tr[:N_ATR].mean()
        for i in range(N_ATR, n):
            atr[i] = atr[i - 1] + (tr[i] - atr[i - 1]) / N_ATR
    return mid, atr, (cl - mid) / atr


def calls(c, z):
    """side of every closed candle (1 = stretched low, -1 = stretched high, 0 = normal) and whether it ends at a round start"""
    side = np.where(z < -STRETCH, 1, np.where(z > STRETCH, -1, 0))
    return side, (c[:, 0].astype(np.int64) + BAR) % ROUND == 0


def score(c, side, start):
    """round-start calls against the close 15 minutes later: (right, total)"""
    right = total = 0
    for i in np.flatnonzero((side != 0) & start):
        if i + 3 < len(c) and c[i + 3, 0] == c[i, 0] + 3 * BAR and c[i + 3, 4] != c[i, 4]:
            total += 1
            right += (c[i + 3, 4] - c[i, 4]) * side[i] > 0
    return int(right), total


def zones(c, atr):
    """nearest supply and nearest demand, same rules as the TradingView one: the last opposite candle before a big break of a swing;
    gone once a candle closes through it. Each = (start second, top, bottom) or None"""
    o, h, l, cl = c[:, 1], c[:, 2], c[:, 3], c[:, 4]
    sh = sl = np.nan
    zs = []
    for i in range(5, len(c)):
        j = i - 2  # a swing counts once 2 candles after it are closed
        if h[j] > max(h[j - 2], h[j - 1]) and h[j] >= max(h[j + 1], h[j + 2]): sh = h[j]
        if l[j] < min(l[j - 2], l[j - 1]) and l[j] <= min(l[j + 1], l[j + 2]): sl = l[j]
        zs = [z for z in zs if not (cl[i] < z[2] if z[3] > 0 else cl[i] > z[1])]
        big = abs(cl[i] - o[i]) >= 0.6 * (h[i] - l[i]) and h[i] - l[i] >= 1.2 * atr[i]
        up = big and cl[i] > o[i] and cl[i] > sh and cl[i - 1] <= sh
        dn = big and cl[i] < o[i] and cl[i] < sl and cl[i - 1] >= sl
        if up or dn:
            k = next((n for n in range(i - 1, i - 5, -1) if (cl[n] < o[n] if up else cl[n] > o[n])), i - 1)
            zs.append((c[k, 0], max(o[k], cl[k]), l[k], 1) if up else (c[k, 0], h[k], min(o[k], cl[k]), -1))
            zs = zs[-60:]
    sup, dem = [z for z in zs if z[3] < 0], [z for z in zs if z[3] > 0]
    return (min(sup, key=lambda z: z[2]) if sup else None), (max(dem, key=lambda z: z[1]) if dem else None)


# ---------------- live data ----------------
class Live:
    def __init__(self):
        self.lock = threading.Lock()
        self.bars = {}        # closed Coinbase candles: start second -> [t, o, h, l, c]
        self.ver = 0          # goes up whenever a closed candle changes
        self.cb = None        # last Coinbase trade (price, time)
        self.cbar = None      # Coinbase's own candle of the current 5 minutes: decides the call
        self.bar = None       # the same candle drawn with the fast price
        self.off, self.last = {}, {}   # each market's average gap to Coinbase; its last lined-up price and time
        self.kalshi = None    # (round start, target, up ask, down ask, read time)

    def on_trade(self, name, kind, px, btc, buy, t):
        now = time.time()
        with self.lock:
            if name == "Coinbase":
                self.cb = (px, now)
                self.roll(now)
                self.cbar = self.grow(self.cbar, int(now // BAR) * BAR, px)
            if self.cb is None or now - self.cb[1] > 15 or abs(px / self.cb[0] - 1) > 0.004:
                return
            gap = px - self.cb[0]
            o = self.off.get(name)
            if o is None:
                self.off[name] = [gap, now, now]
            else:
                k = 1 - math.exp(-(now - o[1]) / min(60.0, 3.0 + now - o[2]))  # settles fast at first, then a 60-second average
                o[0] += (gap - o[0]) * k
                o[1] = now
            self.last[name] = (px - self.off[name][0], now)

    @staticmethod
    def grow(b, start, px):
        if b is None or b[0] != start:
            return [start, px, px, px, px]
        b[2], b[3], b[4] = max(b[2], px), min(b[3], px), px
        return b

    def roll(self, now):
        """the 5 minutes ended: Coinbase's candle is closed (its official one replaces it a few seconds later)"""
        if self.cbar and self.cbar[0] + BAR <= now:
            self.bars[self.cbar[0]] = list(self.cbar)
            self.cbar = None
            self.ver += 1

    def fast(self, now):
        """the 33 markets' price at Coinbase's level: newest trades count most (1.5-second half-life)"""
        s = w = 0.0
        for p, at in self.last.values():
            k = 0.5 ** ((now - at) / 1.5)
            if now - at < 15:
                s += p * k; w += k
        return s / w if w > 1e-3 else (self.cb[0] if self.cb else None)

    def tick(self):
        """once per frame: moves the forming candle to the fast price"""
        now = time.time()
        with self.lock:
            self.roll(now)
            px = self.fast(now)
            if px is None or now - self.cb[1] > 30:
                return None, self.ver
            start = int(now // BAR) * BAR
            if (self.bar is None or self.bar[0] != start) and self.cbar and self.cbar[0] == start:
                self.bar = list(self.cbar)
            self.bar = self.grow(self.bar, start, px)
            return list(self.bar), self.ver

    def rest(self, end=None):
        """Coinbase's official candles, 300 at a time"""
        q = {"granularity": BAR}
        if end:
            iso = lambda t: datetime.fromtimestamp(t, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            q.update(start=iso(end - 299 * BAR), end=iso(end))
        r = requests.get("https://api.exchange.coinbase.com/products/BTC-USD/candles", params=q, timeout=8)
        r.raise_for_status()
        now = time.time()
        with self.lock:
            for t, lo, hi, op, cl, _ in r.json():
                b = [t, op, hi, lo, cl]
                if t + BAR <= now:
                    if self.bars.get(t) != b:
                        self.bars[t] = b; self.ver += 1
                elif self.cbar is None or self.cbar[0] != t:
                    self.cbar = b
                else:  # opened in the middle of a candle: take its real open, high and low
                    self.cbar[1], self.cbar[2], self.cbar[3] = op, max(self.cbar[2], hi), min(self.cbar[3], lo)
                    if self.bar and self.bar[0] == t:
                        self.bar[1], self.bar[2], self.bar[3] = op, max(self.bar[2], hi), min(self.bar[3], lo)
            for t in sorted(self.bars)[:-KEEP]:
                del self.bars[t]

    def candle_loop(self):
        while True:
            try:
                self.rest()
                time.sleep(4 if time.time() % BAR < 25 else 20)  # right after a close: get the official candle quickly
            except Exception:
                time.sleep(5)

    def kalshi_loop(self):
        while True:
            try:
                k = requests.get(SITE + "/k", timeout=5).json()
                f = lambda x: float(x) if x not in (None, "") and float(x) > 0 else None
                start = int(datetime.fromisoformat(k["close_time"].replace("Z", "+00:00")).timestamp()) - ROUND
                with self.lock:
                    self.kalshi = (start, f(k.get("floor_strike")), f(k.get("yes_ask_dollars")), f(k.get("no_ask_dollars")), time.time())
            except Exception:
                pass
            time.sleep(1.5)

    def closed(self):
        """the closed candles as one array, the longest run without a hole up to now"""
        with self.lock:
            ts = sorted(self.bars)
            i = len(ts) - 1
            while i > 0 and ts[i] - ts[i - 1] == BAR:
                i -= 1
            return np.array([self.bars[t] for t in ts[i:]], dtype=float).reshape(-1, 5)

    def start(self):
        for k in range(KEEP // 300, 0, -1):
            for _ in range(3):
                try:
                    self.rest(int(time.time() // BAR) * BAR - (k - 1) * 300 * BAR)
                    break
                except Exception:
                    time.sleep(1)
        F.start(self.on_trade)
        for f in (self.candle_loop, self.kalshi_loop):
            threading.Thread(target=f, daemon=True).start()


# ---------------- the window ----------------
def main():
    import finplot as fplt
    import pyqtgraph as pg
    from pyqtgraph.Qt import QtCore, QtGui, QtWidgets

    L = Live()
    L.start()
    t0 = time.time()
    while (L.cb is None or len(L.bars) < 60) and time.time() - t0 < 30:
        time.sleep(0.1)

    fplt.foreground, fplt.background = SOFT, BG
    fplt.cross_hair_color = "#ffffff66"
    fplt.candle_bull_color = fplt.candle_bull_body_color = UP
    fplt.candle_bear_color = fplt.candle_bear_body_color = DN
    fplt.right_margin_candles = 8
    fplt.y_label_width = 90
    fplt.display_timezone = datetime.now().astimezone().tzinfo
    ax = fplt.create_plot("Snapback 5m", init_zoom_periods=ZOOM, maximize=True)
    ax.set_visible(xgrid=False, ygrid=True)
    font = QtGui.QFont(); font.setPointSize(13)
    for side in ("right", "bottom"):
        ax.getAxis(side).setStyle(tickFont=font)

    st = {"ver": None, "start": None, "c": None, "z": None, "x": {}, "sc": (0, 0), "html": None, "title": None, "span": None}
    pl, labels = {}, []

    def table(bar):
        """closed candles + one empty row for the forming one (drawn by itself every frame), with the band"""
        c = L.closed()
        mid, atr, z = indicator(c)
        side, start = calls(c, z)
        live = bar[0] if bar and bar[0] == c[-1, 0] + BAR else int(c[-1, 0]) + BAR
        df = pd.DataFrame(np.vstack([c, [live] + [np.nan] * 4]), columns=["t", "o", "h", "l", "c"])
        df["time"] = pd.to_datetime(df["t"].astype(np.int64), unit="s")
        put = lambda a: np.append(a, a[-1])  # the band's last known value carries over the forming candle
        df["mid"], df["hi"], df["lo"] = put(mid), put(mid + STRETCH * atr), put(mid - STRETCH * atr)
        inside = (side != 0) & ~start
        df["dotUp"] = np.append(np.where(inside & (side > 0), c[:, 3] - 0.35 * atr, np.nan), np.nan)
        df["dotDn"] = np.append(np.where(inside & (side < 0), c[:, 2] + 0.35 * atr, np.nan), np.nan)
        df["ylo"] = df["yhi"] = np.nan  # the forming candle's low and high, so the price scale always fits it
        st.update(c=c, z=z, atr=atr, mid=mid, side=side, rs=start, sc=score(c, side, start), x={int(t): i for i, t in enumerate(df["t"])}, df=df)
        return df

    def draw(bar):
        df = table(bar)
        if bar:
            df.loc[df.index[-1], ["ylo", "yhi"]] = bar[3], bar[2]
        rows = {"px": df[["time", "o", "c", "h", "l"]]}
        rows.update({k: df[["time", k]] for k in ("hi", "lo", "mid", "dotUp", "dotDn", "ylo", "yhi")})
        if not pl:
            pl["px"] = fplt.candlestick_ochl(rows["px"], ax=ax, candle_width=0.72)
            line = lambda k, col, **kw: fplt.plot(df["time"], df[k], ax=ax, color=col, **kw)
            pl["hi"], pl["lo"], pl["mid"] = line("hi", DN + "99", width=1.5), line("lo", UP + "99", width=1.5), line("mid", MID, width=2.5)
            pl["dotUp"], pl["dotDn"] = line("dotUp", UP, style="o", width=0.8), line("dotDn", DN, style="o", width=0.8)
            pl["ylo"], pl["yhi"] = line("ylo", "#00000000"), line("yhi", "#00000000")
        else:
            for k, d in rows.items():
                pl[k].update_data(d)
        for it in labels:
            ax.removeItem(it)
        labels.clear()
        c, side, rs, atr = st["c"], st["side"], st["rs"], st["atr"]
        for z, col, name in zip(zones(c, atr), (DN, UP), ("Supply", "Demand")):
            if z is None:
                continue
            i, end = st["x"][int(z[0])], len(c) + 6
            box = QtWidgets.QGraphicsRectItem(i, z[2], end - i, z[1] - z[2])
            box.setPen(pg.mkPen(col + "88", width=1)); box.setBrush(pg.mkBrush(col + "22")); box.setZValue(-5)
            t = pg.TextItem(html=f"<span style='font-size:12px;color:{col}'>{name}</span>", anchor=(1, 0.5)); t.setPos(end, (z[1] + z[2]) / 2)
            for it in (box, t):
                ax.addItem(it, ignoreBounds=True); labels.append(it)
        for i in np.flatnonzero((side != 0) & rs):
            up = side[i] > 0
            t = pg.TextItem(html=f"<b style='font-size:13px;color:{'#04120d' if up else '#fff'}'>&nbsp;{'UP' if up else 'DOWN'}&nbsp;</b>",
                            fill=pg.mkBrush(UP if up else DN), anchor=(0.5, 0 if up else 1))
            t.setPos(i, c[i, 3] - 0.3 * atr[i] if up else c[i, 2] + 0.3 * atr[i])
            t.setZValue(40); ax.addItem(t, ignoreBounds=True); labels.append(t)

    bar, ver = L.tick()
    draw(bar)
    st["ver"] = ver
    wick, body = QtWidgets.QGraphicsLineItem(), QtWidgets.QGraphicsRectItem()
    target = QtWidgets.QGraphicsLineItem(); target.setPen(pg.mkPen(TGT, width=2.5))
    now_line = QtWidgets.QGraphicsLineItem()
    for it, zv in ((wick, 50), (body, 51), (target, 45), (now_line, 44)):
        it.setZValue(zv); ax.addItem(it, ignoreBounds=True)
    hud = pg.TextItem(anchor=(0, 0), fill=pg.mkBrush(11, 16, 19, 215)); hud.setParentItem(ax.vb); hud.setPos(12, 10); hud.setZValue(100)
    win = ax.vb.win
    fps = {"n": 0, "t": time.time(), "v": 0}
    st["shown"] = None

    def update():
        now = time.time()
        fps["n"] += 1
        if now - fps["t"] >= 1:
            fps.update(v=fps["n"] / (now - fps["t"]), n=0, t=now)
        bar, ver = L.tick()
        span = st["span"]
        if ver != st["ver"] or (bar and bar[0] != st.get("live")):  # a candle closed or was corrected: finplot redraws once
            st["ver"], st["live"] = ver, bar[0] if bar else None
            st["span"] = (bar[3], bar[2]) if bar else None
            draw(bar)
        elif bar and (span is None or bar[3] < span[0] - 0.05 * st["atr"][-1] or bar[2] > span[1] + 0.05 * st["atr"][-1]):
            st["span"] = (bar[3], bar[2])  # new high or low of the forming candle: refit the scale
            st["df"].loc[st["df"].index[-1], ["ylo", "yhi"]] = bar[3], bar[2]
            pl["ylo"].update_data(st["df"][["time", "ylo"]]); pl["yhi"].update_data(st["df"][["time", "yhi"]])
        sf = ax.vb.yscale.scalef or 1.0
        left = ROUND - now % ROUND
        rnd = int(now // ROUND) * ROUND
        if not bar:
            for it in (wick, body, now_line): it.hide()
            word, col, sub = "Waiting for prices", SOFT, "Coinbase is not answering"
            z = None
        else:
            x = st["x"].get(bar[0], len(st["x"]) - 1)
            goal = bar[4]
            s = st["shown"]
            s = goal if s is None or abs(goal - s) > 60 else s + (goal - s) * 0.45  # glides to the new price over about 4 frames
            st["shown"] = s
            green = s >= bar[1]
            pen = pg.mkPen(UP if green else DN, width=1.5)
            wick.setPen(pen); wick.setLine(x, min(bar[3], s) / sf, x, max(bar[2], s) / sf); wick.show()
            body.setPen(pen); body.setBrush(pg.mkBrush(UP if green else DN)); body.setRect(QtCore.QRectF(x - 0.36, min(bar[1], s) / sf, 0.72, max(abs(s - bar[1]), 0.01) / sf)); body.show()
            now_line.setPen(pg.mkPen((UP if green else DN) + "88", width=1, style=QtCore.Qt.PenStyle.DotLine)); now_line.setLine(x + 0.5, s / sf, x + 12, s / sf); now_line.show()
            m, a = st["mid"][-1], st["atr"][-1]  # the forming candle's own distance, as if it closed right now
            m2 = m + (goal - m) * 2 / (N_EMA + 1)
            pc = st["c"][-1, 4]
            a2 = a + (max(bar[2] - bar[3], abs(bar[2] - pc), abs(bar[3] - pc)) - a) / N_ATR
            z = (goal - m2) / a2
            called = st["side"][-1] if st["rs"][-1] and st["c"][-1, 0] + BAR == rnd else 0
            word, col = (("UP", UP) if called > 0 else ("DOWN", DN)) if called else ("No call", SOFT)
            ends = (bar[0] + BAR) % ROUND == 0
            sub = (f"this round's call, made at the start ({abs(st['z'][-1]):.1f} ATR stretch)" if called else
                   f"{abs(z):.1f} ATR {'over' if z > 0 else 'under'} the middle, calls at {STRETCH:g}")
            if ends and abs(z) > STRETCH:
                sub += f"<br><b style='color:{UP if z < 0 else DN}'>{'UP' if z < 0 else 'DOWN'} next round if this candle closes here</b>"
        with L.lock:
            k = L.kalshi
        k = k if k and k[0] == rnd and now - k[4] < 15 else None
        x0 = st["x"].get(rnd)
        if x0 is None and bar and rnd == bar[0]:
            x0 = len(st["x"]) - 1
        if k and k[1] and x0 is not None:
            target.setLine(x0 - 0.5, k[1] / sf, x0 + 2.5, k[1] / sf); target.show()
        else:
            target.hide()
        cents = lambda v: f"{v * 100:.0f}¢" if v else "–"
        kal = (f"Kalshi target <b style='color:{TGT}'>${k[1]:,.2f}</b>" + (f", price is <b>${abs(bar[4] - k[1]):,.0f} {'over' if bar[4] >= k[1] else 'under'}</b>" if bar else "")
               + f"<br>Up {cents(k[2])} &nbsp; Down {cents(k[3])} &nbsp; {int(left // 60)}:{int(left % 60):02d} left") if k and k[1] else f"Waiting for Kalshi's target &nbsp; {int(left // 60)}:{int(left % 60):02d} left"
        r, n = st["sc"]
        html = (f"<div style='font-family:Helvetica Neue,Arial,sans-serif;color:{INK};font-size:15px'>"
                f"<span style='font-size:30px;font-weight:700'>{'$' + format(bar[4], ',.2f') if bar else '–'}</span><br>"
                f"<span style='font-size:24px;font-weight:700;color:{col}'>{word}</span><br><span style='color:{SOFT}'>{sub}</span><br>{kal}<br>"
                f"<span style='color:{SOFT};font-size:12px'>Last {len(st['c']) * BAR / 86400:.0f} days: {r} of {n} calls right. {len(F.live())} of 33 markets live, {fps['v']:.0f} fps</span></div>")
        if html != st["html"]:
            st["html"] = html; hud.setHtml(html)
        title = f"{word} · {int(left // 60)}:{int(left % 60):02d} · Snapback 5m"
        if title != st["title"]:
            st["title"] = title; win.setWindowTitle(title)

    fplt.timer_callback(update, 1 / FPS)
    shot = os.environ.get("SNAP_SHOT")  # tests: save a picture after SNAP_SECS seconds and quit
    if shot:
        win.resize(1500, 860)
        def snap():
            print("fps", round(fps["v"], 1), "live", len(F.live()), "calls", st["sc"], flush=True)
            win.grab().save(shot) if hasattr(win, "grab") else None
            QtWidgets.QApplication.instance().quit()
        fplt.timer_callback(snap, float(os.environ.get("SNAP_SECS", "20")), single_shot=True)
    fplt.show()


if __name__ == "__main__":
    main()
