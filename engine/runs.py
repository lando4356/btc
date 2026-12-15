#!/usr/bin/env python3
"""How far do moves run? Rule search on the paper bot's 1-second Kalshi tape.

Entry types (side = Yes or No, price = that side's ask in cents):
  break  : the side's ask crosses UP through T (momentum follow) with the flow watcher agreeing (imb60 on its side)
  bounce : the side's ask has fallen to <= T and the 5-s flow turns its way (reversal / dip buy)
After entry: sell at the first bid >= entry + R (target), cut at the first bid <= entry - C, else settle.
Measured on days 1-12 (train), the winning rules are re-run on days 13-20 (never seen). Fees: Kalshi taker 7% x p(1-p).
Also prints, for each entry type, how far the move actually runs (max bid reached after entry): that's the honest target.
Usage: python3 -I engine/runs.py <ticksDir>
"""
import csv, glob, math, sys
import numpy as np

d = sys.argv[1] if len(sys.argv) > 1 else "bot/live"
FEE = lambda c: 0.07 * (c / 100) * (1 - c / 100)
win = {}
for f in sorted(glob.glob(f"{d}/ticks-*.csv")):
    with open(f) as fh:
        for r in csv.DictReader(fh):
            try: win.setdefault(int(r["closeTs"]) // 1000, []).append((int(r["t"]) // 1000, float(r["btc"]), float(r["strike"]), int(r["yesBid"]), int(r["yesAsk"]), int(r["noBid"]), int(r["noAsk"]), float(r["imb5"]), float(r["imb60"])))
            except (ValueError, KeyError): pass
W = []
for close, rows in sorted(win.items()):
    rows.sort()
    if len(rows) < 300: continue
    final = np.mean([r[1] for r in rows if r[0] >= close - 60]) if any(r[0] >= close - 60 for r in rows) else rows[-1][1]
    W.append((close, rows, "Yes" if final >= rows[-1][2] else "No"))
days = sorted(set(c // 86400 for c, _, _ in W)); split = days[int(len(days) * 0.6)]
print(f"windows {len(W)}, days {len(days)}; train = first {int(len(days)*0.6)} days, test = last {len(days)-int(len(days)*0.6)}")

def entries(close, rows, kind, T, side, minLeft):
    ask_i, bid_i, sgn = (4, 3, 1) if side == "Yes" else (6, 5, -1)
    out, prev = [], None
    for i, r in enumerate(rows):
        a = r[ask_i]; left = close - r[0]
        if a <= 0 or left < minLeft or r[0] - (close - 900) < 20: prev = a; continue
        if kind == "break" and prev is not None and prev < T <= a and r[8] * sgn > 0.1: out.append(i)
        if kind == "bounce" and a <= T and r[7] * sgn > 0.3 and (prev is None or prev <= a): out.append(i)
        prev = a
    return out, ask_i, bid_i

def run_rule(kind, T, side, R, C, minLeft, subset):
    res, runs = [], []
    for close, rows, winner in subset:
        idx, ask_i, bid_i = entries(close, rows, kind, T, side, minLeft)
        if not idx: continue
        i = idx[0]; e = rows[i][ask_i]
        maxbid = max((x[bid_i] for x in rows[i + 1:]), default=e); runs.append(maxbid - e)
        pnl = None
        for x in rows[i + 1:]:
            b = x[bid_i]
            if b >= e + R: pnl = (b / 100 - FEE(b)) - (e / 100 + FEE(e)); break
            if b <= e - C and b > 0: pnl = (b / 100 - FEE(b)) - (e / 100 + FEE(e)); break
        if pnl is None: pnl = (1 if winner == side else 0) - e / 100 - FEE(e)
        res.append(pnl)
    return np.array(res), np.array(runs)

train = [w for w in W if w[0] // 86400 < split]; test = [w for w in W if w[0] // 86400 >= split]
print("\nHOW FAR MOVES RUN after each entry (train days): median / 75th pct of the best bid reached above entry")
for kind, Ts in (("break", (50, 55, 60, 65, 70)), ("bounce", (20, 30, 40, 45))):
    for T in Ts:
        runs = np.concatenate([run_rule(kind, T, s, 99, 99, 120, train)[1] for s in ("Yes", "No")])
        if len(runs): print(f"  {kind:6s} at {T:2d}c: n={len(runs):4d}, runs +{np.median(runs):.0f}c median, +{np.percentile(runs,75):.0f}c 75th, reached +10c: {(runs>=10).mean()*100:.0f}%, +20c: {(runs>=20).mean()*100:.0f}%")

grid = []
for kind, Ts in (("break", (50, 55, 60, 65, 70)), ("bounce", (20, 30, 40, 45))):
    for T in Ts:
        for R in (8, 12, 18, 25, 99):
            for C in (8, 12, 20, 99):
                for minLeft in (120, 300):
                    res = np.concatenate([run_rule(kind, T, s, R, C, minLeft, train)[0] for s in ("Yes", "No")])
                    if len(res) >= 60: grid.append((res.mean() * 100, len(res), (res > 0).mean() * 100, kind, T, R, C, minLeft))
grid.sort(reverse=True)
print("\nTOP RULES on train -> same rule on TEST (never seen). net = cents per contract after fees")
for g in grid[:10]:
    net, n, wr, kind, T, R, C, ml = g
    res = np.concatenate([run_rule(kind, T, s, R, C, ml, test)[0] for s in ("Yes", "No")])
    print(f"  {kind:6s} buy@{T:2d} target+{R:2d} cut-{C:2d} min{ml//60:2d}m left | train n={n:4d} win {wr:4.1f}% net {net:+5.1f}c | TEST n={len(res):4d} win {(res>0).mean()*100:4.1f}% net {res.mean()*100:+5.1f}c")
print("\nBOTTOM 3 rules on train, for perspective:")
for g in grid[-3:]: print("  ", g[3], g[4], g[5], g[6], g[7], f"net {g[0]:+.1f}c n={g[1]}")
