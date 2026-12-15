#!/usr/bin/env python3
"""Flip learner on the paper bot's own 1-second Kalshi tape (bot/live/ticks-*.csv).

Flip = the Yes (or No) side could be bought for <= LOW cents and later could be SOLD (bid) for >= HIGH
inside the same window. Watchers at each moment (past data only): Kalshi quotes, BTC momentum
(15s/1m/3m), distance to strike, realized vol, buy/sell imbalance (5s, 60s) and its trend,
cheap-side price trend, seconds left, hour, weekend. Learner: gradient-boosted trees, trained on the
first 60% of days, tuned on the next 20%, graded on the last 20% it never saw.
Usage: python3 -I engine/learn_kalshi.py <ticksDir> [LOW=15] [HIGH=50] [LOWMIN=0]   e.g. 52 60 44 = buy 45-52c, sell 60c+
"""
import csv, glob, math, sys
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import roc_auc_score

d = sys.argv[1] if len(sys.argv) > 1 else "bot/live"
LOW = float(sys.argv[2]) if len(sys.argv) > 2 else 15
LOWMIN = float(sys.argv[4]) if len(sys.argv) > 4 else 0
HIGH = float(sys.argv[3]) if len(sys.argv) > 3 else 50
FEE = lambda c: math.ceil(7 * c * (100 - c) / 100) / 100 * 0 + 0.07 * (c / 100) * (1 - c / 100)  # Kalshi taker fee, $ per contract
CT = ZoneInfo("America/Chicago")

# load tape grouped by window
win = {}
for f in sorted(glob.glob(f"{d}/ticks-*.csv")):
    with open(f) as fh:
        for r in csv.DictReader(fh):
            try:
                t = int(r["t"]) // 1000; close = int(r["closeTs"]) // 1000
                row = (t, float(r["btc"]), float(r["strike"]), int(r["yesBid"]), int(r["yesAsk"]), int(r["noBid"]), int(r["noAsk"]), float(r["imb5"]), float(r["imb60"]))
            except (ValueError, KeyError): continue
            win.setdefault(close, []).append(row)
print(f"windows {len(win)}, rows {sum(len(v) for v in win.values())}, days {len(set(c // 86400 for c in win))}")

X, M = [], []
nflip = 0; nwin = 0; cheap_seen = 0
for close, rows in sorted(win.items()):
    rows.sort(); start = close - 900
    if len(rows) < 300: continue
    nwin += 1
    # settle: last btc vs strike (approx; Kalshi uses a 60-s average)
    final = np.mean([r[1] for r in rows if r[0] >= close - 60]) if any(r[0] >= close - 60 for r in rows) else rows[-1][1]
    strike = rows[-1][2]; winner = "Yes" if final >= strike else "No"
    ts = np.array([r[0] for r in rows]); btc = np.array([r[1] for r in rows])
    def btc_at(T):
        i = np.searchsorted(ts, T, side="right") - 1
        return btc[i] if i >= 0 else None
    for side in ("Yes", "No"):
        ask_i, bid_i = (4, 3) if side == "Yes" else (6, 5)
        done = False
        for i in range(0, len(rows), 5):
            r = rows[i]; T = r[0]; k = T - start
            if k < 30 or k > 780 or done: continue
            ask = r[ask_i]
            if not (LOWMIN < ask <= LOW): continue
            cheap_seen += 1
            # label + outcome of buying 1 contract at this ask
            later = [x for x in rows[i + 1:] if x[bid_i] >= HIGH]
            flip = 1 if later else 0
            if flip: exitp = later[0][bid_i] / 100; pnl = exitp - FEE(exitp * 100) - ask / 100 - FEE(ask)
            else: pnl = (1 if winner == side else 0) - ask / 100 - FEE(ask)
            nflip += flip; done = True  # one moment per side per window (first cheap moment)
            p = r[1]; p15 = btc_at(T - 15) or p; p60 = btc_at(T - 60) or p; p180 = btc_at(T - 180) or p
            j0 = max(0, i - 180); rets = np.diff(np.log(btc[j0:i + 1:5])) if i - j0 > 10 else np.array([0.0])
            vol = float(np.std(rets)) * p if len(rets) > 3 else 0.0
            dist = (p - strike) * (1 if side == "Yes" else -1)
            secs = close - T
            z = dist / (vol * math.sqrt(max(secs - 60, 1) + 20) + 1e-9) if vol > 0 else 0.0
            imb5, imb60 = r[7], r[8]
            imb60_prev = rows[max(0, i - 60)][8]
            sgn = 1 if side == "Yes" else -1
            trend = [rows[j][ask_i] for j in range(max(0, i - 60), i + 1, 5)]
            spread = r[ask_i] - r[bid_i]
            dt = datetime.fromtimestamp(start, timezone.utc).astimezone(CT)
            X.append([ask, secs, dist, dist / (p * 1e-4), (p - p15) / p * 1e4, (p - p60) / p * 1e4, (p - p180) / p * 1e4, vol, z,
                      imb5 * sgn, imb60 * sgn, (imb60 - imb60_prev) * sgn, trend[-1] - trend[0], spread, dt.hour, 1 if dt.weekday() >= 5 else 0])
            M.append((start, side, flip, ask, pnl))
names = ["ask", "secsLeft", "distUsd", "distBp", "mom15s", "mom1m", "mom3m", "volUsd", "z", "imb5", "imb60", "imb60trend", "cheapTrend1m", "spread", "hourCT", "weekend"]
X = np.array(X, float); y = np.array([m[2] for m in M]); pnl = np.array([m[4] for m in M]); day = np.array([m[0] // 86400 for m in M])
print(f"windows used {nwin}; cheap sides (<= {LOW:.0f}c) {len(y)}; flipped to >= {HIGH:.0f}c bid: {y.sum()} = {y.mean()*100:.1f}%  ({y.sum()/nwin*100:.1f}% of windows)")
print(f"blind-buy every cheap side: {pnl.mean()*100:+.1f}c per contract")
days = sorted(set(day)); n = len(days)
tr = np.isin(day, days[: int(n * 0.6)]); va = np.isin(day, days[int(n * 0.6): int(n * 0.8)]); te = np.isin(day, days[int(n * 0.8):])
clf = HistGradientBoostingClassifier(max_iter=400, learning_rate=0.04, max_depth=4, l2_regularization=1.0, min_samples_leaf=30, early_stopping=True, validation_fraction=0.2, random_state=0)
clf.fit(X[tr], y[tr])
for name, m in (("validation", va), ("TEST (never seen)", te)):
    pr = clf.predict_proba(X[m])[:, 1]
    print(f"\n{name}: {m.sum()} cheap moments over {len(set(day[m]))} days, base flip rate {y[m].mean()*100:.1f}%, AUC {roc_auc_score(y[m], pr):.3f} (0.5 = coin flip)")
    for top in (0.05, 0.1, 0.2, 0.33):
        thr = np.quantile(pr, 1 - top); pick = pr >= thr
        print(f"  top {top*100:.0f}% picks ({pick.sum():4d}, ~{pick.sum()/len(set(day[m])):.0f}/day): flipped {y[m][pick].mean()*100:5.1f}%, net {pnl[m][pick].mean()*100:+6.1f}c per contract (model chance >= {thr*100:.0f}%)")
base = roc_auc_score(y[va], clf.predict_proba(X[va])[:, 1]); rng = np.random.default_rng(0); out = []
for i, nm in enumerate(names):
    Xp = X[va].copy(); rng.shuffle(Xp[:, i]); out.append((nm, base - roc_auc_score(y[va], clf.predict_proba(Xp)[:, 1])))
print("\nwatchers the learner leaned on most (drop in skill when scrambled):")
for nm, v in sorted(out, key=lambda t: -t[1])[:8]: print(f"  {nm:13s} {v:+.3f}")
