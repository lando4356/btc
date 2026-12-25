"""The prediction engine. The tests and the live chart both run this file, so what was tested is what you see.

1. Jumpiness    how far BTC usually moves in the time left, from recent minutes and the time of day
2. Plain odds   distance to the target divided by that, turned into a chance of finishing UP, with a small correction
                for each quarter-hour of the New York day
3. Quantum      simulated quantum circuits read the price signals and push those odds up or down
4. Kalshi       only part of any gap between the quantum odds and Kalshi's has proved right, so only that part is kept
5. The call     LONG or SHORT if what is left beats the price, the fee and a safety margin; otherwise WAIT
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np

from features import DRIFT_NAMES, VOL_NAMES, Tape, clock_slot, drift_inputs, new_york, vol_inputs
from model import effective_minutes, fee, fit_ridge, logit, sigmoid
from quantum import Circuit

PATH = Path(__file__).parent / "engine.json"
EVEN = ["vol5_60", "vol15_1440", "rv5_60", "rv60_1440"]
SIGNALS = ["z"] + [n for n in DRIFT_NAMES if n not in EVEN]          # change sign when the chart is flipped
STATES = ["left", *EVEN, "us_hours", "weekend"]                      # do not
NAMES = {"z": "Distance to target", "mom1": "Last minute", "mom5": "Last 5 minutes", "mom10": "Last 10 minutes", "mom15": "Last 15 minutes",
         "mom60": "Last hour", "mom240": "Last 4 hours", "vwap240": "4-hour average price", "vwap1440": "24-hour average price",
         "press15": "Buying pressure", "place60": "Spot in 1-hour range", "place1440": "Spot in 24-hour range"}
_ODD, _EVEN = [DRIFT_NAMES.index(n) for n in SIGNALS[1:]], [DRIFT_NAMES.index(n) for n in EVEN]


class Jumpiness:
    """Typical 1-minute move over the rest of the window: ridge on recent volatility plus a daily rhythm."""

    def __init__(self, w=None, table=None, eth=False):
        self.w, self.table, self.eth = np.asarray(w), np.asarray(table), eth

    def _x(self, tp, i):
        X = vol_inputs(tp, i)
        if not self.eth:
            X = X[..., [k for k, n in enumerate(VOL_NAMES) if not n.startswith("erv")]]
        return np.concatenate([np.ones((*X.shape[:-1], 1)), X], -1)

    def fit(self, tp, i, t, lam=5.0):
        X, slot = self._x(tp, i), clock_slot(t)
        y = 0.5 * np.log(tp.btc.rv(i + 15, 15)) + 0.5 * np.log(tp.btc.park(i + 15, 15))
        self.table = np.zeros(192)
        for _ in range(4):
            self.w = fit_ridge(X, y - self.table[slot], lam)
            n = np.bincount(slot, minlength=192)
            self.table = np.bincount(slot, y - X @ self.w, minlength=192) / (n + 50)
        self.r2 = 1 - np.var(y - X @ self.w - self.table[slot]) / np.var(y)
        return self

    def __call__(self, tp, i, t):
        return np.exp(self._x(tp, i) @ self.w + self.table[clock_slot(t)])


def inputs(tp: Tape, i, t, dist, left, jumpy: Jumpiness):
    """Returns signals (..., 35), states (..., 7) and the typical move still to come, all known at time t.
    dist is log(price / target); left is seconds to the close."""
    s = jumpy(tp, i, t)
    unit = s * np.sqrt(effective_minutes(left))
    D = drift_inputs(tp, i, s)
    odd = np.concatenate([np.clip(dist / unit, -8, 8)[..., None], D[..., _ODD]], -1)
    ny = new_york(t)
    hour, dow = (ny % 86400) / 3600, (ny // 86400 + 4) % 7
    even = np.concatenate([(np.minimum(left, 900) / 900 * 2 - 1)[..., None], D[..., _EVEN],
                           ((hour >= 8) & (hour < 17)).astype(float)[..., None], ((dow == 0) | (dow == 6)).astype(float)[..., None]], -1)
    return odd, even, unit


def plain_inputs(z, e):
    """Distance to target, with a steepness that depends on the minute and on the market's state. (..., 28)"""
    z = np.asarray(z, float)
    minute = np.clip(15 - (e[..., 0] + 1) / 2 * 15, 1, 14)
    cols = [z * np.maximum(1 - np.abs(minute - m), 0) for m in range(1, 15)]     # slides between whole minutes
    far = z * np.minimum(np.abs(z), 4) / 3
    cols += [far, far * e[..., 0]]
    cols += [z * e[..., j] for j in range(1, 7)] + [z * e[..., j] * e[..., 0] for j in range(1, 7)]
    return np.stack(cols, -1)


def window_slot(t, left):
    """Quarter-hour of the New York day in which the window opened: 0-95 on weekdays, 96-191 at weekends."""
    return clock_slot(np.asarray(t) + np.asarray(left) - 840)     # a minute past the open, so rounding can't matter


def fit_steepness(q, y, slot, pull=3000.0):
    """How much to stretch or shrink the plain odds in each quarter-hour of the day. pull holds each one near no change."""
    a = np.zeros(192)
    for _ in range(12):
        p = sigmoid(q * (1 + a[slot]))
        a += (np.bincount(slot, q * (y - p), 192) - pull * a) / (np.bincount(slot, q * q * p * (1 - p), 192) + pull)
    return a


def kalshi_inputs(P, L, minute):
    """What the last step may use: the gap, the gap early in the window, and which side Kalshi favours."""
    gap = P - L
    return np.stack([gap, gap * np.clip((6 - minute) / 5, 0, 1), L / 3], -1)


class Engine:
    def __init__(self, d: dict):
        self.d = d
        self.jumpy = Jumpiness(d["jumpy"]["w"], d["jumpy"]["table"], d["jumpy"]["eth"])
        self.plain, self.steep = np.array(d["plain"]), np.array(d.get("steep", [0.0] * 192))
        self.signals = d["signals"]
        self._cols = [SIGNALS.index(s) for s in self.signals]
        self.circuits = [(Circuit.from_dict(c), np.array(c["w"]), np.array(c["v"])) for c in d["circuits"]]
        self.trust = np.array(d["trust"])
        self.rule, self.info = d["rule"], d.get("info", {})

    @classmethod
    def load(cls, path=PATH):
        return cls(json.loads(Path(path).read_text()))

    def read(self, tp: Tape, i, t, dist, left) -> dict:
        """The quantum odds and how they were reached. Everything is log-odds of finishing UP unless it says otherwise."""
        i, t, dist, left = (np.atleast_1d(a) for a in (i, t, dist, left))
        odd, even, unit = inputs(tp, i, t, dist.astype(float), left.astype(float), self.jumpy)
        base = plain_inputs(odd[..., 0], even) @ self.plain * (1 + self.steep[window_slot(t, left)])
        push, scale, link, k = 0.0, 0.0, 0.0, len(self.circuits)
        for c, w, v in self.circuits:
            z1, z2 = c.read(odd[..., self._cols], even)
            push, scale = push + z1 * w / k, scale + z2 @ v / k
            ring = [c.pairs.index((min(q, (q + 1) % c.n), max(q, (q + 1) % c.n))) for q in range(c.n)]
            link = link + np.abs(z2[:, ring] - z1 * np.roll(z1, -1, 1)) / k     # how far neighbours move together
        return {"plain": base, "quantum": base + push.sum(-1) + base * scale, "push": push, "link": link, "typical": unit}

    def weigh(self, P, mid, minute):
        """Best estimate of P(up) once Kalshi's own price is taken into account."""
        L = logit(np.clip(mid, 0.005, 0.995))
        return sigmoid(L + kalshi_inputs(P, L, np.asarray(minute, float)) @ self.trust)


def edges(p_up, bid, ask):
    """Expected profit per $1 contract after Kalshi's fee, for buying YES and for buying NO at the current prices."""
    return p_up - ask - fee(ask), bid - p_up - fee(1 - bid)


def most_to_pay(p_win: float) -> float | None:
    """The highest price still worth paying, in whole cents. Above it the trade is expected to lose after the fee."""
    ok = [c / 100 for c in range(1, 100) if p_win - c / 100 - fee(c / 100) >= 0]
    return max(ok) if ok else None
