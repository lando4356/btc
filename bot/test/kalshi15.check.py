"""Checks KALSHI15 on GitHub with made-up prices and no internet: a prediction, a paper trade, its result, the record and the page's data.
Run: python bot/test/kalshi15.check.py"""
import json
import math
import random
import re
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "kalshi15"))
import bot as core
import cloud

fails = 0
def ok(good, what):
    global fails
    fails += not good
    print("✅" if good else "❌", what)

code = "".join(p.read_text() for p in (ROOT / "kalshi15").glob("*.py"))
ok(not re.search(r"portfolio|KALSHI-ACCESS|private_key|create_order", code, re.I), "no Kalshi login and no order code")
with tempfile.TemporaryDirectory() as tmp:
    cloud.use_folder(Path(tmp))
    ok("No finished windows yet" in cloud.results(), "an empty record gives a results page, not a crash")
    b = core.Bot(core.load_settings())
    start = int(time.time()) // 900 * 900
    now, price, rnd = start + 300.5, 50000.0, random.Random(1)
    for k in range(start - (core.NEED + 60) * 60, start + 300, 60):
        new = price * math.exp(rnd.gauss(0, 0.0004))
        b.rows[k] = [k, min(price, new) - 1, max(price, new) + 1, price, new, 5.0]
        price = new
    for o in range(start - 9 * 900, start + 1, 900):
        b.strikes[o] = b.rows[o][3]
    b.price, b.heard, b.traded = price, now, now
    b.market = {"ticker": "TEST", "open": start, "close": start + 900, "strike": b.strikes[start], "bid": 0.10, "ask": 0.11,
                "bid_size": 50.0, "ask_size": 50.0, "seen": now}
    v = b.view = b.predict(now)
    ok(v is not None and 0 < v["quantum"] < 1, f"it predicts ({b.note or round(v['quantum'], 3)})")
    side = "YES" if v["quantum"] > 0.105 else "NO"
    b.calls.append({"t": now, "ticker": "TEST", "open": start, "close": start + 900, "side": side, "price": 0.11, "edge": 0.05, "minute": 5,
                    "paid": None, "contracts": 0, "fee": 0.0, "result": None, "pnl": None, "live": True})
    b.on_minute(v, 5)
    b.try_fill(v | {"seen": now + 10})
    ok(b.calls[-1]["paid"] is None, "a call isn't filled before 15 seconds")
    b.try_fill(v | {"seen": now + 16})
    ok(b.calls[-1]["contracts"] == 10, "it is filled after 15 seconds, on paper")
    s = json.loads(json.dumps(cloud.snapshot(b, 1.0), allow_nan=False))
    ok(s["call"]["side"] == side and s["ticker"] == "TEST", "the page gets the call")
    again = core.Bot(core.load_settings()); again.load()
    ok(len(again.calls) == 1, "the next run remembers an open paper trade")
    again.finish("TEST", side.lower())
    s = cloud.snapshot(again, 1.0)
    ok(s["trades"] == 1 and s["won"] == 1 and s["pnl"] > 0, f"the result is recorded once (${s['pnl']})")
    ok("Paper trades: 1" in cloud.results(), "the results page shows it")
print("\nall checks passed" if not fails else f"\n{fails} failed")
sys.exit(bool(fails))
