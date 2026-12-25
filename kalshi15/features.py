"""Everything the models look at, computed from finished 1-minute candles. The tests and the live bot share this code.

A Tape holds BTC (and optionally ETH) candles on a gap-free minute grid. Row i covers the minute that starts at
t0 + 60*i, so nothing in it may be used until 60 seconds later.
"""
from __future__ import annotations

from datetime import datetime, timezone
from zoneinfo import ZoneInfo

import numpy as np

MIN_STEP = 1e-5     # floor on 1-minute volatility
NEED = 1500         # minutes of history needed before the first usable row
NY = ZoneInfo("America/New_York")


def _transitions(first=2015, last=2040):
    """UTC times when New York's clock changes, and the offset that applies after each."""
    at, off = [0], [-18000]
    t = int(datetime(first, 1, 1, tzinfo=timezone.utc).timestamp())
    end = int(datetime(last, 1, 1, tzinfo=timezone.utc).timestamp())
    prev = None
    while t < end:
        o = int(datetime.fromtimestamp(t, NY).utcoffset().total_seconds())
        if prev is not None and o != prev:
            lo, hi = t - 86400, t
            while hi - lo > 60:
                mid = (lo + hi) // 2
                lo, hi = (mid, hi) if int(datetime.fromtimestamp(mid, NY).utcoffset().total_seconds()) == prev else (lo, mid)
            at.append(hi // 60 * 60)
            off.append(o)
        elif prev is None:
            at.append(t)
            off.append(o)
        prev = o
        t += 86400
    return np.array(at), np.array(off)


_AT, _OFF = _transitions()


def new_york(t):
    """Seconds since the epoch, shifted so that days and hours read as New York time."""
    t = np.asarray(t, dtype=np.int64)
    return t + _OFF[np.searchsorted(_AT, t, side="right") - 1]


class Series:
    """One coin's candles on the shared grid, with running sums so any look-back is a subtraction."""

    def __init__(self, rows: np.ndarray, t0: int, n: int):
        t = rows[:, 0].astype(np.int64)
        keep = (t >= t0) & (t < t0 + 60 * n)
        rows, t = rows[keep], t[keep]
        idx = np.full(n, -1)
        idx[(t - t0) // 60] = np.arange(len(t))
        self.real = idx >= 0
        idx = np.maximum.accumulate(idx)
        first = int(np.argmax(idx >= 0))
        idx[:first] = idx[first]
        low, high, open_, close, vol = (rows[idx, k].copy() for k in (1, 2, 3, 4, 5))
        for a in (low, high, open_):
            a[~self.real] = close[~self.real]
        vol[~self.real] = 0
        self.close, self.mid4 = close, (open_ + high + low + close) / 4
        self.lp, self.lh, self.ll = np.log(close), np.log(high), np.log(low)
        r = np.diff(self.lp, prepend=self.lp[0])
        span = np.maximum(high - low, 1e-9)
        signed = vol * np.where(high > low, (2 * close - high - low) / span, 0)
        run = lambda a: np.concatenate([[0], np.cumsum(a)])
        self._r2, self._up2 = run(r * r), run(np.where(r > 0, r * r, 0))
        self._pk = run((self.lh - self.ll) ** 2 / (4 * np.log(2)))
        self._v, self._sv, self._pv = run(vol), run(signed), run(vol * self.mid4)
        self._seen = run(self.real)
        self._roll: dict = {}

    def good(self, i):
        """May predictions be made from this minute? Not if nothing traded in it (a frozen feed looks calm, but isn't), and not if
        more than a tenth of the hour before it is missing. Rows before the 60th have no such hour, so don't ask about them."""
        i = np.asarray(i)
        return self.real[i] & (self._v[i + 1] > self._v[i]) & (self._seen[i] - self._seen[i - 60] >= 54)

    def _sum(self, c, i, w):
        return c[i + 1] - c[i + 1 - w]

    def rv(self, i, w):
        """Typical 1-minute move over the last w minutes."""
        return np.sqrt(np.maximum(self._sum(self._r2, i, w) / w, MIN_STEP ** 2))

    def park(self, i, w):
        """The same, from each candle's high-low range, which is less noisy than closes alone."""
        return np.sqrt(np.maximum(self._sum(self._pk, i, w) / w, MIN_STEP ** 2))

    def upshare(self, i, w):
        """How much of the movement was upward: +1 all up, -1 all down."""
        return 2 * self._sum(self._up2, i, w) / np.maximum(self._sum(self._r2, i, w), 1e-14) - 1

    def mom(self, i, w):
        return self.lp[i] - self.lp[i - w]

    def pressure(self, i, w):
        """Buying (+1) versus selling (-1): where each candle closed in its range, weighted by volume."""
        return self._sum(self._sv, i, w) / np.maximum(self._sum(self._v, i, w), 1e-9)

    def volume(self, i, w):
        return self._sum(self._v, i, w) / w

    def vwap_gap(self, i, w):
        v = self._sum(self._v, i, w)
        fair = np.where(v > 1e-9, self._sum(self._pv, i, w) / np.maximum(v, 1e-9), self.close[i])
        return self.lp[i] - np.log(fair)

    def _rolling(self, name, w):
        """Rolling extreme over w minutes for every row, by the two-pass block method."""
        if (name, w) not in self._roll:
            a = self.lh if name == "high" else -self.ll
            n = len(a)
            pad = np.concatenate([np.full(w - 1, a[0]), a, np.full(-(n + w - 1) % w, a[-1])]).reshape(-1, w)
            fwd = np.maximum.accumulate(pad, axis=1).ravel()
            bwd = np.maximum.accumulate(pad[:, ::-1], axis=1)[:, ::-1].ravel()
            out = np.maximum(bwd[:n], fwd[w - 1:w - 1 + n])
            self._roll[name, w] = out if name == "high" else -out
        return self._roll[name, w]

    def place(self, i, w):
        """Where price sits in its range over w minutes: +1 at the high, -1 at the low."""
        hi, lo = self._rolling("high", w)[i], self._rolling("low", w)[i]
        return np.where(hi > lo, (2 * self.lp[i] - hi - lo) / np.maximum(hi - lo, 1e-12), 0.0)


class Tape:
    def __init__(self, btc: np.ndarray, eth: np.ndarray | None = None):
        btc = btc[np.argsort(btc[:, 0])]
        self.t0 = int(btc[0, 0])
        self.n = (int(btc[-1, 0]) - self.t0) // 60 + 1
        self.btc = Series(btc, self.t0, self.n)
        self.eth = None if eth is None else Series(eth[np.argsort(eth[:, 0])], self.t0, self.n)

    def index(self, known_at):
        """Row of the last minute that has fully finished at this time."""
        return (np.asarray(known_at, dtype=np.int64) - self.t0) // 60 - 1

    def time(self, i):
        """The moment row i becomes known."""
        return self.t0 + 60 * (np.asarray(i, dtype=np.int64) + 1)


# ---- the inputs every model chooses from --------------------------------------------------------------------------
MOM = (1, 2, 3, 5, 10, 15, 30, 60, 120, 240, 480, 1440)
VOL_NAMES = ["rv5", "rv15", "rv60", "rv240", "rv1440", "pk5", "pk15", "pk60", "pk240", "erv15", "erv60", "last1", "last3"]
DRIFT_NAMES = ([f"mom{w}" for w in MOM] + ["press5", "press15", "press30", "press60", "press240"]
               + ["vwap15", "vwap60", "vwap240", "vwap1440"] + ["place15", "place60", "place240", "place1440"]
               + ["up15", "up60", "vol5_60", "vol15_1440", "rv5_60", "rv60_1440"]
               + ["emom1", "emom5", "emom15", "emom60", "rel5", "rel15", "rel60"])


def vol_inputs(tp: Tape, i):
    """Logs of recent movement at several speeds. Column order is VOL_NAMES."""
    b, e = tp.btc, tp.eth
    now = np.maximum(np.abs(b.mom(i, 1)), MIN_STEP)
    cols = [np.log(b.rv(i, w)) for w in (5, 15, 60, 240, 1440)] + [np.log(b.park(i, w)) for w in (5, 15, 60, 240)]
    cols += [np.log(e.rv(i, w)) if e is not None else np.zeros(np.shape(i)) for w in (15, 60)]
    cols += [np.log(now), np.log(np.maximum(np.abs(b.mom(i, 3)), MIN_STEP))]
    return np.stack(cols, axis=-1)


def drift_inputs(tp: Tape, i, sigma):
    """Which way price has been leaning, in units of its typical move. Column order is DRIFT_NAMES."""
    b, e = tp.btc, tp.eth
    unit = lambda w: sigma * np.sqrt(w)
    cols = [np.clip(b.mom(i, w) / unit(w), -6, 6) for w in MOM]
    cols += [b.pressure(i, w) for w in (5, 15, 30, 60, 240)]
    cols += [np.clip(b.vwap_gap(i, w) / unit(w), -6, 6) for w in (15, 60, 240, 1440)]
    cols += [b.place(i, w) for w in (15, 60, 240, 1440)]
    cols += [b.upshare(i, w) for w in (15, 60)]
    ratio = lambda a, c: np.clip(np.log(np.maximum(a, 1e-9) / np.maximum(c, 1e-9)), -4, 4)
    cols += [ratio(b.volume(i, 5), b.volume(i, 60)), ratio(b.volume(i, 15), b.volume(i, 1440)),
             ratio(b.rv(i, 5), b.rv(i, 60)), ratio(b.rv(i, 60), b.rv(i, 1440))]
    if e is None:
        cols += [np.zeros(np.shape(i))] * 7
    else:
        es = e.rv(i, 240)
        em = {w: np.clip(e.mom(i, w) / (es * np.sqrt(w)), -6, 6) for w in (1, 5, 15, 60)}
        bs = b.rv(i, 240)
        cols += [em[w] for w in (1, 5, 15, 60)]
        cols += [np.clip(b.mom(i, w) / (bs * np.sqrt(w)), -6, 6) - em[w] for w in (5, 15, 60)]
    return np.stack(cols, axis=-1)


def clock_slot(t):
    """Quarter-hour of the New York day (0-95), plus 96 on weekends."""
    ny = new_york(t)
    dow = (ny // 86400 + 4) % 7  # 0 = Sunday
    return ((ny % 86400) // 900 + 96 * ((dow == 0) | (dow == 6))).astype(int)
