"""The prediction model. The backtest and the live bot both use exactly this code.

Kalshi's KXBTC15M pays YES if the average BRTI price over the last 60 seconds is at or above the strike.
So the question is: given how far price is from the strike, how much time is left, and how jumpy BTC is
right now, how likely is it to finish on the YES side?

  1. Forecast volatility for the rest of the window from the last 5 minutes to 24 hours.
  2. Turn distance-from-strike into z, the number of "typical moves" price is away from it.
  3. A logistic regression, fitted on real Kalshi results, turns z plus recent momentum into a probability.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np

MODEL_FILE = Path(__file__).parent / "model.json"
VOL_WINDOWS = (5, 15, 60, 240, 1440)
MOM_WINDOWS = (1, 5, 15, 60)
HISTORY = 1500           # minutes of candles needed before a prediction
FEE_RATE = 0.07          # Kalshi taker fee: 0.07 x P x (1-P) per contract
MIN_STEP = 1e-5          # floor on 1-minute volatility, so quiet spells can't divide by zero


def fee(price):
    """Taker fee in dollars per contract, before Kalshi's rounding."""
    return FEE_RATE * price * (1 - price)


def norm_cdf(z):
    # Abramowitz & Stegun 7.1.26; accurate to about 1e-7, and works on arrays.
    x = np.abs(z) / math.sqrt(2)
    t = 1 / (1 + 0.3275911 * x)
    poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))))
    erf = 1 - poly * np.exp(-x * x)
    return 0.5 * (1 + np.sign(z) * erf)


def logit(p):
    p = np.clip(p, 1e-4, 1 - 1e-4)
    return np.log(p / (1 - p))


def sigmoid(x):
    return 1 / (1 + np.exp(-np.clip(x, -30, 30)))


class Bars:
    """Gap-free 1-minute bars. Row i covers minute start t0 + 60*i, so it is only known 60 seconds later."""

    def __init__(self, rows: np.ndarray):
        rows = rows[np.argsort(rows[:, 0])]
        t = rows[:, 0].astype(np.int64)
        self.t0 = int(t[0])
        n = (int(t[-1]) - self.t0) // 60 + 1
        idx = np.full(n, -1)
        idx[(t - self.t0) // 60] = np.arange(len(t))
        self.real = idx >= 0
        idx = np.maximum.accumulate(idx)
        low, high, open_, close, vol = (rows[idx, k].copy() for k in (1, 2, 3, 4, 5))
        for a in (low, high, open_):  # a minute with no trades is flat at the last price
            a[~self.real] = close[~self.real]
        vol[~self.real] = 0
        self.close, self.mid4 = close, (open_ + high + low + close) / 4
        lp = np.log(close)
        r = np.diff(lp, prepend=lp[0])
        self.lp = lp
        self._cs2 = np.concatenate([[0], np.cumsum(r * r)])
        span = np.maximum(high - low, 1e-9)
        signed = vol * np.where(high > low, (2 * close - high - low) / span, 0)
        self._csv = np.concatenate([[0], np.cumsum(vol)])
        self._css = np.concatenate([[0], np.cumsum(signed)])

    def index(self, known_at):
        """Row of the last minute fully finished at this time."""
        return (np.asarray(known_at) - self.t0) // 60 - 1

    def rv(self, i, w):
        return np.sqrt(np.maximum((self._cs2[i + 1] - self._cs2[i + 1 - w]) / w, MIN_STEP ** 2))

    def pressure(self, i, w):
        """Rough buying (+1) versus selling (-1) pressure: where each bar closed in its range, by volume."""
        return (self._css[i + 1] - self._css[i + 1 - w]) / np.maximum(self._csv[i + 1] - self._csv[i + 1 - w], 1e-9)


def vol_features(b: Bars, i, known_at):
    hour = (np.asarray(known_at) % 86400) / 86400 * 2 * np.pi
    day = ((np.asarray(known_at) // 86400) + 4) % 7  # 0 = Sunday
    cols = [np.ones_like(hour)] + [np.log(b.rv(i, w)) for w in VOL_WINDOWS]
    cols += [np.sin(hour), np.cos(hour), np.sin(2 * hour), np.cos(2 * hour), ((day == 0) | (day == 6)).astype(float)]
    return np.column_stack(cols)


def effective_minutes(seconds_left):
    """Minutes of price movement still to come, allowing for the 60-second averaging at the end."""
    s = np.asarray(seconds_left, dtype=float)
    return np.where(s >= 60, s - 40, np.maximum(s, 0.5) ** 3 / (3 * 3600)) / 60


def prob_features(b: Bars, i, sigma, log_dist, seconds_left):
    z = log_dist / (sigma * np.sqrt(effective_minutes(seconds_left)))
    z = np.clip(z, -6, 6)
    base = logit(norm_cdf(z))
    left = np.minimum(np.asarray(seconds_left, dtype=float), 900) / 900
    open_question = 4 * norm_cdf(z) * (1 - norm_cdf(z))  # momentum only matters while the result is in doubt
    cols = [np.ones_like(z), base, base * left, base * np.abs(z) / 3]
    for w in MOM_WINDOWS:
        mom = (b.lp[i] - b.lp[i - w]) / (sigma * math.sqrt(w))
        cols.append(np.clip(mom, -4, 4) * open_question)
    cols += [b.pressure(i, 5) * open_question, b.pressure(i, 30) * open_question,
             base * np.clip(np.log(b.rv(i, 5) / b.rv(i, 60)), -2, 2)]
    return np.column_stack(cols)


def fit_ridge(X, y, lam=1.0):
    A = X.T @ X + lam * np.eye(X.shape[1])
    return np.linalg.solve(A, X.T @ y)


def fit_logistic(X, y, lam=10.0, steps=25):
    w = np.zeros(X.shape[1])
    for _ in range(steps):
        p = sigmoid(X @ w)
        g = X.T @ (p - y) + lam * w
        H = (X * (p * (1 - p))[:, None]).T @ X + lam * np.eye(X.shape[1])
        step = np.linalg.solve(H, g)
        w -= step
        if np.abs(step).max() < 1e-7:
            break
    return w


class Model:
    def __init__(self, vol_w, prob_w, blend_w=None, info=None):
        self.vol_w, self.prob_w = np.asarray(vol_w), np.asarray(prob_w)
        self.blend_w = None if blend_w is None else np.asarray(blend_w)
        self.info = info or {}

    def sigma(self, b, i, known_at):
        return np.exp(vol_features(b, i, known_at) @ self.vol_w)

    def predict(self, b, i, known_at, log_dist, seconds_left):
        s = self.sigma(b, i, known_at)
        return sigmoid(prob_features(b, i, s, log_dist, seconds_left) @ self.prob_w)

    def save(self, path=MODEL_FILE):
        path.write_text(json.dumps({
            "vol_w": self.vol_w.tolist(), "prob_w": self.prob_w.tolist(),
            "blend_w": None if self.blend_w is None else self.blend_w.tolist(), "info": self.info}, indent=1))

    @classmethod
    def load(cls, path=MODEL_FILE):
        d = json.loads(path.read_text())
        return cls(d["vol_w"], d["prob_w"], d["blend_w"], d["info"])


def fit_vol(b: Bars, i, known_at):
    ok = (i >= HISTORY) & (i + 15 < len(b.lp))
    i, known_at = i[ok], known_at[ok]
    return fit_ridge(vol_features(b, i, known_at), np.log(b.rv(i + 15, 15)))
