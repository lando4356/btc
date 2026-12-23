"""SNAPBACK 5m desktop window: the indicator, the calls and the fast price, with no network and no window.
   python3 bot/test/snapback-finplot.check.py"""
import os, sys, time
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path[:0] = [os.path.join(ROOT, "one-desktop"), os.path.join(ROOT, "model")]
import snapback_finplot as S
bad = 0
def ok(name, good):
    global bad
    bad += not good
    print(("PASS " if good else "FAIL ") + name)

rng = np.random.default_rng(5)
n = 900
cl = 47000 + np.cumsum(rng.normal(0, 40, n)); op = np.r_[cl[0], cl[:-1]]
c = np.c_[1798000200 // 300 * 300 + np.arange(n) * 300, op, np.maximum(op, cl) + 15, np.minimum(op, cl) - 15, cl].astype(float)
mid, atr, z = S.indicator(c)
side, start = S.calls(c, z)
ok("nothing before there is enough history", np.isnan(z[:18]).all() and not side[:18].any())
m2, a2, z2 = S.indicator(c[:500])
ok("a call never changes when later candles arrive", np.array_equal(z2[19:], z[19:500]))
ok("UP under the band, DOWN over it", (side[z < -2] == 1).all() and (side[z > 2] == -1).all() and (side[abs(z) <= 2] == 0).all())
ok("calls only when the candle ends at :00 :15 :30 :45", all((c[start, 0] + 300) % 900 == 0) and start.sum() == n // 3)
k = c.copy(); k[-1, 4] -= 900; k[-1, 3] = k[-1, 4]
ok("a crash candle is called UP", S.calls(k, S.indicator(k)[2])[0][-1] == 1)
r, t = S.score(c, side, start)
ok("score counts only finished calls", 0 <= r <= t <= int(((side != 0) & start).sum()))
sup, dem = S.zones(c, atr)
ok("supply and demand not closed through", (sup is None or c[-1, 4] <= sup[1]) and (dem is None or c[-1, 4] >= dem[2]))

L, real = S.Live(), time.time
now = [1798000000.0 // 300 * 300 + 10]
S.time.time = lambda: now[0]
for i in range(1500):  # the futures sit $40 under Coinbase
    now[0] += 0.1
    L.on_trade("Coinbase", "spot", 47000.0, 1, True, now[0]); L.on_trade("OKX futures", "perp", 46960.0, 1, True, now[0])
ok("a market that sits $40 lower doesn't pull the price", abs(L.tick()[0][4] - 47000) < 0.5)
for i in range(10):
    now[0] += 0.1; L.on_trade("OKX futures", "perp", 46980.0, 1, True, now[0])
ok("futures up $20 first: the fast price moves before Coinbase trades", L.tick()[0][4] > 47005)
L.on_trade("Bitstamp", "spot", 40000.0, 1, True, now[0])
ok("a crazy print is ignored", L.tick()[0][4] > 47000)
v = L.ver; now[0] = now[0] // 300 * 300 + 300.2
L.on_trade("Coinbase", "spot", 47010.0, 1, True, now[0]); b, v2 = L.tick()
last = max(L.bars)
ok("the candle closes on Coinbase's own last price", v2 > v and L.bars[last][4] == 47000.0 and b[0] == last + 300)
S.time.time = real
print("ALL OK" if not bad else f"{bad} FAILED"); sys.exit(bool(bad))
