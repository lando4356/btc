#!/usr/bin/env python3
"""ZONES chart logic (no window, no network): python3 bot/test/zones-finplot.check.py"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "one-desktop"))
import zones_finplot as z


def candles(closes, wick=5):
    out, prev = [], closes[0]
    for i, c in enumerate(closes):
        out.append((i * 300, prev, max(prev, c) + wick, min(prev, c) - wick, c))
        prev = c
    return out


# rally, pullback, lower high, break of the pullback low (bearish), rally back into the supply zone and rejection
closes = [100, 110, 120, 130, 140, 150, 160, 150, 140, 130, 120, 130, 140, 145, 135, 125, 115, 105, 95, 85]
c = candles([x * 10 for x in closes])
s = z.structure(c)
assert s["trend"] == "bear", s["trend"]
assert any(b[3] == "BOS" and b[4] == "down" for b in s["breaks"]), s["breaks"]
assert s["zones"], "no supply zone"
assert s["trendline"] and s["trendline"][0][1] > s["trendline"][1][1], s["trendline"]
k, lo, hi, broken = s["zones"][-1]
assert broken is None

# a candle that pokes into the zone and closes back under it = SELL
last = c[-1][4]
up = c + [(len(c) * 300, last, lo - 20, last - 5, lo - 30)]
poke = up + [(len(up) * 300, lo - 30, lo + 10, lo - 60, lo - 50)]
s2 = z.structure(poke)
assert [i for i, _ in s2["sells"]] == [len(poke) - 1], s2["sells"]

# marks never repaint: what was marked stays when more candles arrive
for n in range(8, len(poke)):
    early = z.structure(poke[:n])
    for key in ("breaks", "sells", "buys", "equals"):
        assert s2[key][:len(early[key])] == early[key], (key, n)

# bullish CHoCH after a downtrend = BUY
s3 = z.structure(c + candles([850, 900, 1000, 1200, 1500, 1700])[1:])
assert any(b[3] == "CHoCH" and b[4] == "up" for b in s3["breaks"]) and s3["buys"] and s3["trend"] == "bull", s3["breaks"]

above, below = z.nearest(47787)
assert above[0] == 51186.05 and below[0] == 40379

k = {"open_time": "2026-12-24T07:30:00Z", "close_time": "2026-12-24T07:45:00Z", "floor_strike": 47787.67,
     "yes_bid_dollars": "0.3200", "yes_ask_dollars": "0.3300", "no_bid_dollars": "0.6700", "no_ask_dollars": "0.6800"}
start = 1798097400
r = z.kalshi_round(k, start + 60)
assert r["strike"] == 47787.67 and r["yes_ask"] == 33 and r["no_bid"] == 67 and r["end"] == start + 900
assert z.kalshi_round(k, start + 900) is None, "an old round's strike must not show"
assert z.kalshi_round(k, start - 1) is None
assert z.kalshi_round({}, start) is None

bars = {}
for t, v in ((600, 30), (700, 40), (750, 20), (890, 35), (900, 50)):
    z.bucket(bars, t, v)
assert bars == {600: [30, 40, 20, 35], 900: [50, 50, 50, 50]}

print("ok zones-finplot")
