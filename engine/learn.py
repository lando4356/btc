#!/usr/bin/env python3
"""Flip learner: can the watchers, working together, tell which cheap sides are about to flip?

Watchers (each one a family of features computed at a 5-s moment, using only the past):
  exchange flow  : BTC momentum 15s/1m/3m, distance from price to beat, realized vol (5s ticks)
  poly flow      : taker buy vs sell volume on each side (last 30s / 2m), price trend of the cheap side
  settlement math: z-score of the settlement-aware fair value, seconds left
  clock          : minute of window, hour (CT), weekend
Learner: gradient-boosted trees (sklearn HistGradientBoosting), trained on the first ~60% of days,
validated on the next 20%, reported on the final 20% it never saw. Target: the cheap side (<= LOW)
trades at >= HIGH later in the window. Report: precision of its top picks vs the base rate, and
the net cents a $1 bet on each pick would have made (buy at the next taker-buy vwap, sell at the
first >= HIGH sell print or settle).
Usage: python3 engine/learn.py <dataDir> [LOW=0.15] [HIGH=0.5]
"""
import gzip, json, math, sys
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import roc_auc_score

d = sys.argv[1] if len(sys.argv) > 1 else "engine-data"
LOW = float(sys.argv[2]) if len(sys.argv) > 2 else 0.15
HIGH = float(sys.argv[3]) if len(sys.argv) > 3 else 0.5
FEE = lambda p: 0.05 * p * (1 - p)
CT = ZoneInfo("America/Chicago")

load = lambda f: json.load(gzip.open(f"{d}/{f}"))
W = [w for w in load("windows.json.gz") if not w.get("missing") and w.get("beat") and w.get("winner") and w.get("trades")]
W.sort(key=lambda w: w["start"])
ticks = dict(load("ticks.json.gz"))
def btc(T):
    s = T // 5 * 5
    for n in range(24):
        p = ticks.get(s - 5 * n)
        if p: return p
    return None
def norm_cdf(x): return 0.5 * (1 + math.erf(x / math.sqrt(2)))

rows, meta = [], []
for w in W:
    B = {r[0]: r for r in w["trades"]}
    st, beat = w["start"], w["beat"]
    last = {"Up": [None, -99], "Down": [None, -99]}
    for k in range(30, 785, 5):
        r = B.get(k)
        if r:
            if r[2] is not None: last["Up"] = [r[2], k]
            if r[6] is not None: last["Down"] = [r[6], k]
        T = st + k + 5
        p = btc(T)
        if not p: continue
        for side in ("Up", "Down"):
            ask, ak = last[side]
            if ask is None or k - ak > 15 or ask > LOW: continue
            # label: does this side sell at >= HIGH later?
            sellV = 4 if side == "Up" else 8
            later = [x for x in w["trades"] if x[0] > k and x[sellV] is not None and x[sellV] >= HIGH]
            flip = 1 if later else 0
            # outcome of a $1 bet at the next taker-buy vwap
            nx = B.get(k + 5); buyV = 2 if side == "Up" else 6
            fill = nx[buyV] if nx and nx[buyV] is not None else None
            if fill is None or fill > ask + 0.03: continue
            if later: exitp = later[0][sellV]; pnl = exitp - FEE(exitp) - fill - FEE(fill)
            else: pnl = (1 if w["winner"] == side else 0) - fill - FEE(fill)
            # watchers
            p15, p60, p180 = btc(T - 15) or p, btc(T - 60) or p, btc(T - 180) or p
            rets = [math.log(btc(T - 5 * i) / btc(T - 5 * i - 5)) for i in range(1, 37) if btc(T - 5 * i) and btc(T - 5 * i - 5)]
            vol = (np.std(rets) if len(rets) > 5 else 0.0) * p
            dist = (p - beat) * (1 if side == "Up" else -1)
            secs = 900 - (k + 5)
            z = dist / (vol * math.sqrt(secs - 60 + 20) + 1e-9) if secs > 60 and vol > 0 else 0.0
            def flow(a, b, idx):
                return sum(B[j][idx] for j in range(a, b, 5) if j in B and B[j][idx] is not None)
            upB, upS, dnB, dnS = (flow(k - 30, k + 5, i) for i in (9, 10, 11, 12))
            upB2, upS2, dnB2, dnS2 = (flow(k - 120, k + 5, i) for i in (9, 10, 11, 12))
            mine_b, mine_s, oth_b, oth_s = (upB, upS, dnB, dnS) if side == "Up" else (dnB, dnS, upB, upS)
            mine_b2, oth_b2 = (upB2, dnB2) if side == "Up" else (dnB2, upB2)
            ptrend = [B[j][buyV] for j in range(k - 60, k + 5, 5) if j in B and B[j][buyV] is not None]
            dt = datetime.fromtimestamp(st, timezone.utc).astimezone(CT)
            rows.append([ask, secs, dist, dist / (p * 1e-4), (p - p15) / p * 1e4, (p - p60) / p * 1e4, (p - p180) / p * 1e4, vol, z, norm_cdf(z),
                         mine_b, mine_s, oth_b, oth_s, (mine_b - oth_b) / (mine_b + oth_b + 1), mine_b2 / (mine_b2 + oth_b2 + 1),
                         (ptrend[-1] - ptrend[0]) if len(ptrend) > 1 else 0.0, dt.hour, 1 if dt.weekday() >= 5 else 0])
            meta.append((st, side, flip, fill, pnl))
names = ["ask", "secsLeft", "distUsd", "distBp", "mom15s", "mom1m", "mom3m", "volUsd", "z", "fair", "myBuy30", "mySell30", "othBuy30", "othSell30", "flowImb30", "myBuyShare2m", "cheapTrend1m", "hourCT", "weekend"]
X = np.array(rows, float); M = meta
y = np.array([m[2] for m in M]); pnl = np.array([m[4] for m in M]); day = np.array([m[0] // 86400 for m in M])
print(f"moments where a side could be bought <= {LOW*100:.0f}c: {len(y)} in {len(set(day))} days; flipped to >= {HIGH*100:.0f}c: {y.mean()*100:.1f}%")
days = sorted(set(day)); n = len(days)
tr = np.isin(day, days[: int(n * 0.6)]); va = np.isin(day, days[int(n * 0.6): int(n * 0.8)]); te = np.isin(day, days[int(n * 0.8):])
clf = HistGradientBoostingClassifier(max_iter=300, learning_rate=0.05, max_depth=4, l2_regularization=1.0, early_stopping=True, validation_fraction=0.2, random_state=0)
clf.fit(X[tr], y[tr])
for name, m in (("validation", va), ("TEST (never seen)", te)):
    if m.sum() < 50: continue
    pr = clf.predict_proba(X[m])[:, 1]
    print(f"\n{name}: {m.sum()} moments, base flip rate {y[m].mean()*100:.1f}%, AUC {roc_auc_score(y[m], pr):.3f} (0.5 = coin flip)")
    for top in (0.02, 0.05, 0.1, 0.2):
        thr = np.quantile(pr, 1 - top); pick = pr >= thr
        if pick.sum() == 0: continue
        print(f"  top {top*100:.0f}% picks ({pick.sum()}): flipped {y[m][pick].mean()*100:.1f}%, net {pnl[m][pick].mean()*100:+.1f}c per $1 share  | everyone: {pnl[m].mean()*100:+.1f}c")
imp = sorted(zip(names, np.abs(clf.predict_proba(X[va])[:, 1]).std() * np.ones(len(names))), key=lambda t: -t[1])
# permutation importance (cheap version) on validation
base = roc_auc_score(y[va], clf.predict_proba(X[va])[:, 1]) if va.sum() > 50 and y[va].sum() > 0 else None
if base is not None:
    rng = np.random.default_rng(0); out = []
    for i, nm in enumerate(names):
        Xp = X[va].copy(); rng.shuffle(Xp[:, i])
        out.append((nm, base - roc_auc_score(y[va], clf.predict_proba(Xp)[:, 1])))
    print("\nwhat the learner leaned on most (drop in AUC when the watcher is scrambled):")
    for nm, v in sorted(out, key=lambda t: -t[1])[:8]: print(f"  {nm:14s} {v:+.3f}")
