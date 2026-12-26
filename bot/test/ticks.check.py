"""STEP 1 ticks (model/ticks.py): every trade once, in order, none missing. No network, made-up messages.
   python3 bot/test/ticks.check.py"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "model"))
import ticks as T

T.time.sleep = lambda s: None
bad = 0


def ok(name, good):
    global bad
    bad += not good
    print(("PASS " if good else "FAIL ") + name)


def cb(n, kind="match", side="sell"):
    return {"type": kind, "trade_id": n, "side": side, "size": "0.01", "price": "47000.5", "time": f"2026-12-23T11:25:{n % 60:02d}.1041Z"}


def kr(kind, *ns):
    return {"channel": "trade", "type": kind, "data": [{"side": "buy", "price": 47000.1, "qty": 0.02, "trade_id": n, "timestamp": f"2026-12-23T11:25:{n % 60:02d}.613493Z"} for n in ns]}


got, asked = [], []
C = T.Stream("Coinbase", "", {}, T.read_coinbase, lambda a, x: asked.append((a.id, x.id)) or [T.coinbase_tick(cb(n)) for n in range(x.id + 2, a.id - 3, -1)], got.append)
ids = lambda: [x.id for x in got]
for m in (cb(100, "last_match"), {"type": "heartbeat", "last_trade_id": 100}, cb(101), cb(102, side="buy"), cb(102), cb(101)):
    T.read_coinbase(C, m)
ok("the old trade sent at the start is not printed, repeats are dropped", ids() == [101, 102] and not asked)
ok("a resting sell on Coinbase = BUY, a resting buy = SELL", [x.side for x in got] == ["BUY", "SELL"])
ok("price, size and the exchange's time come through exactly", got[0].price == 47000.5 and got[0].size == 0.01 and abs(got[0].time - 1798025141.1041) < 1e-5)
T.read_coinbase(C, cb(106))
ok("skipped numbers are fetched and come first, in order", ids() == [101, 102, 103, 104, 105, 106] and asked == [(102, 106)])
T.read_coinbase(C, cb(109, "last_match"))
T.read_coinbase(C, cb(110))
ok("after a reconnect nothing is lost and nothing repeats", ids() == list(range(101, 111)))

got.clear()
K = T.Stream("Kraken", "", {}, T.read_kraken, lambda a, x: 1 / 0, got.append)
T.read_kraken(K, kr("snapshot", 48, 49, 50))
ok("Kraken's old trades at the start are not printed", not got)
T.read_kraken(K, kr("update", 52, 51))
T.read_kraken(K, kr("snapshot", 50, 51, 52, 53, 54))
ok("Kraken: put in order, and a reconnect adds only the new ones", ids() == [51, 52, 53, 54])
T.read_kraken(K, kr("update", 57))
ok("if the trade list fails, the stream still goes on", ids()[-1] == 57)
try:
    T.read_kraken(K, {"method": "subscribe", "success": False, "error": "Currency pair not supported"}); ok("a refused subscription is an error, not silence", False)
except RuntimeError:
    ok("a refused subscription is an error, not silence", True)
print("ALL OK" if not bad else f"{bad} FAILED")
sys.exit(bool(bad))
