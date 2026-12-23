"""STEP 2 market fetcher (model/market.py): right round, right strike, real asks. No network, made-up replies.
   python3 bot/test/market.check.py"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "model"))
import market as M

bad = 0


def ok(name, good):
    global bad
    bad += not good
    print(("PASS " if good else "FAIL ") + name)


def mk(t, o, c, k):
    return {"ticker": t, "open_time": f"2026-12-23T{o}:00Z", "close_time": f"2026-12-23T{c}:00Z", "floor_strike": k, "yes_ask_dollars": "0.9900", "no_ask_dollars": "0.9900"}


A, B = mk("A", "11:30", "11:45", 47159.89), mk("B", "11:45", "12:00", None)
at = lambda s: M.seconds(f"2026-12-23T{s}Z")
ok("picks the round being played", M.pick([B, A], at("11:44:59"))["ticker"] == "A" and M.pick([A, B], at("11:45:00"))["ticker"] == "B" and M.pick([A, B], at("12:00:00")) is None)

BOOK = {"orderbook_fp": {"yes_dollars": [["0.4600", "10"], ["0.4800", "7162.69"], ["0.4900", "0"]], "no_dollars": [["0.4900", "5"], ["0.5100", "7750.77"]]}}
ok("UP ask = $1 - best DOWN bid and the other way round, with sizes; empty levels don't count", M.asks(BOOK) == ((0.49, 7750.77), (0.52, 7162.69)))
ok("nobody selling = no price, not a made-up one", M.asks({"orderbook_fp": {"yes_dollars": [["0.9990", "3"]], "no_dollars": []}}) == ((None, 0.0), (0.001, 3.0)))

now, got, lists, fail, asked = [at("11:44:50")], [], [A, B], [False], []
M.time.time = lambda: now[0]
F = M.Fetcher(got.append)


def get(path, **k):
    if fail[0]:
        raise OSError("down")
    if path == "/markets":
        asked.append(now[0]); return {"markets": [dict(m) for m in lists]}
    return BOOK if path.endswith("/orderbook") else {"market": dict(next(m for m in lists if path == "/markets/" + m["ticker"]))}


F.get = get
F.pull()
ok("strike and book asks, not the list's 99 cents", got[-1].strike == 47159.89 and (got[-1].up_ask, got[-1].down_ask) == (0.49, 0.52))
now[0] = at("11:45:01")
lists[:] = [A, B]
F.pull()
ok("the next round was looked up before it opened", asked[0] == at("11:44:50") and got[-1].ticker == "B")
ok("new round before its strike is posted: None, never the old strike", got[-1].ticker == "B" and got[-1].strike is None)
B["floor_strike"] = 47143.61
F.pull()
ok("takes the new strike as soon as it is there", got[-1].strike == 47143.61)
n, fail[0] = len(got), True
try:
    F.pull()
except OSError:
    pass
ok("a failed pull hands on nothing", len(got) == n)
print("ALL OK" if not bad else f"{bad} FAILED")
sys.exit(bool(bad))
