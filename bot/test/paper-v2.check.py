"""Check for model/paper_v2.py, the paper bot on the owner's Macro-Trend Apex V2 (no network: Kalshi and his engine are faked).
Run: python3 bot/test/paper-v2.check.py"""
import json, math, os, sys, tempfile, time
from collections import deque
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "model"))
import paper_v2 as P

ok = bad = 0
def check(c, m):
    global ok, bad
    print(("✅ " if c else "❌ ") + m); ok += bool(c); bad += (not c)

tmp = tempfile.mkdtemp()
P.OUT, P.STATE, P.TRADES, P.RESULTS = tmp, os.path.join(tmp, "state.json"), os.path.join(tmp, "trades.jsonl"), os.path.join(tmp, "RESULTS.md")
P.ENS_STATE = os.path.join(tmp, "ens.json")
json.dump({"balance": 346.38, "done": [{"won": True, "pnl": 21.24, "price": 69}, {"won": False, "pnl": -51.35, "price": 58}],
           "open": [{"ticker": "X"}], "before": {"bets": 30, "won": 23, "pnl": 30.96, "avg_price": 59.4}}, open(P.ENS_STATE, "w"))

# 1. the owner's paper rule goes into his file by exact text: calls only with 10 to 3 minutes left
fake = '''
MAX_CALLS_PER_ROUND = 1
class _S: calls_this_round = 0
state = _S()
def step_macro_apex_v2(t_rem):
    if False:
        pass
    ''' + P.HIS_WINDOW + '''
        return "CALL"
    return None
'''
f = os.path.join(tmp, "v2.py"); open(f, "w").write(fake)
E = P.load_engine(f)
calls = {t: E["step_macro_apex_v2"](t) for t in (840, 601, 600, 300, 180, 179, 30)}
check(calls == {840: None, 601: None, 600: "CALL", 300: "CALL", 180: "CALL", 179: None, 30: None},
      f"his call window becomes 10:00 to 3:00 left (calls at {[t for t, c in calls.items() if c]} s left)")
open(f, "w").write(fake.replace(P.HIS_WINDOW, "elif True:"))
try:
    P.load_engine(f); check(False, "a V2 file without his call window is refused")
except SystemExit:
    check(True, "a V2 file without his call window is refused (no betting outside 10 to 3 min by accident)")

# 2. a fresh $500 account; the ensemble model's accounts stay on the results page
s = P.load()
check(s["balance"] == 500 and s["bet_dollars"] == 50 and s["before_ensemble"]["bets"] == 2 and s["before_ensemble"]["balance"] == 346.38 and s["before_30"]["bets"] == 30,
      "V2 starts a fresh $500 / $50 account; the ensemble's $500 and $30 records are kept as 'before'")

# 3. the owner's rule (Dec 19 9:48 AM): consensus 80%+ on a side, that side at 55c or less -> buy at the order-book ask
check(P.signal(0.81, 56) == "YES" and P.signal(0.19, 44) == "NO" and P.signal(0.81, 50) is None and P.signal(0.19, 50) is None
      and P.signal(0.81) is None and P.signal(0.79, 60) is None and P.signal(0.81, 40) is None,
      "buy only when consensus is 80%+ for a side AND the MODEL agrees (55+ for YES, 45 or less for NO)")
P.MODEL.update(pUp=60.0, at=time.time())
class St: pass
st = St()
now = time.time()
st.__dict__.update(ticker="KXBTC15M-26DEC182300-00", active_ticker="KXBTC15M-26DEC182300-00", close_ts=now + 800, strike=46884.43,
                   p_apex=0.70, calls_this_round=1, round_locked_dir="BUY NO", logs=deque(maxlen=6), pos_side=None)
E = {"state": st}; seen = {}
P.book = lambda t: (40, 58)        # best YES bid 40, best NO bid 58 -> YES ask 42
P.watch_step(E, s, seen)
check(not s["open"], "consensus 70%: no bet")
st.p_apex = 0.82; P.book = lambda t: (40, 42); seen["chk"] = 0   # YES ask 58c
P.watch_step(E, s, seen)
check(not s["open"], "consensus 82% but UP costs 58¢ (over 55¢): no bet, keeps watching")
P.book = lambda t: (40, 58); seen["chk"] = 0                     # YES ask 42c, 13+ min left: any time counts
P.watch_step(E, s, seen)
t = s["open"][-1] if s["open"] else {}
check(t.get("side") == "YES" and t.get("price") == 42 and t.get("count") == 119 and t.get("cost") == 49.98 and "consensus UP 82%" in t.get("why", ""),
      f"consensus UP 82% at 42¢ with 13 min left = paper bet YES at the real ask: x{t.get('count')} @ {t.get('price')}¢")
bal = s["balance"]
check(abs(bal - (500 - 49.98 - t["fee"])) < 1e-9, f"balance ${bal}")

# 4. one bet a round; none in the last 30 s
seen["chk"] = 0; P.watch_step(E, s, seen)
check(len(s["open"]) == 1, "one bet a round")
st2 = St(); st2.__dict__.update(st.__dict__); st2.__dict__.update(ticker="T2", active_ticker="T2", close_ts=now + 20)
P.watch_step({"state": st2}, s, {})
check(len(s["open"]) == 1, "no bet with under 30 s left")

# 5. sell at +60% (owner, Dec 21): 42c -> 68c, not before
P.book = lambda t: (67, 31); seen["chk"] = 0; P.watch_step(E, s, seen)
check(len(s["open"]) == 1, "at 67¢ (+59.5%) it holds")
P.book = lambda t: (68, 30); seen["chk"] = 0; P.watch_step(E, s, seen)
d = s["done"][-1] if s["done"] else {}
exp = round(119 * 0.68 - P.fee(119, 68) - 49.98 - t["fee"], 2)
check(not s["open"] and d.get("sold") == 68 and d.get("pnl") == exp and d.get("won"), f"at 68¢ (+60%) it sells at the real bid: P&L ${d.get('pnl')}")
check(abs(s["balance"] - round(bal + 119 * 0.68 - P.fee(119, 68), 2)) < 1e-9, f"balance after the sell ${s['balance']}")

# 6. not there yet: held (scored on Kalshi's result below)
s["open"].append({"at": int(now), "ticker": "KXBTC15M-26DEC182315-15", "close": now - 100, "strike": 1, "side": "NO", "price": 55, "count": 90, "cost": 49.5, "fee": 1.56})
st3 = St(); st3.__dict__.update(st.__dict__); st3.__dict__.update(ticker="KXBTC15M-26DEC182315-15", active_ticker="KXBTC15M-26DEC182315-15")
P.book = lambda t: (12, 87); P.watch_step({"state": st3}, s, {})
check(len(s["open"]) == 1 and s["open"][-1]["price"] == 55, "a NO bought at 55¢ (+60% = 88¢) is held while its bid is 87¢")

# 6b. stop loss at -40% (owner, Dec 21): 50c -> held at 31c, cut at 30c, and no second bet that round
s3 = P.fresh(); s3["balance"] = 448.25
s3["open"].append({"at": int(now), "ticker": "KXBTC15M-26DEC182330-30", "close": now + 500, "strike": 1, "side": "NO", "price": 50, "count": 100, "cost": 50.0, "fee": 1.75})
st4 = St(); st4.__dict__.update(st.__dict__); st4.__dict__.update(ticker="KXBTC15M-26DEC182330-30", active_ticker="KXBTC15M-26DEC182330-30", close_ts=now + 500, p_apex=0.10)
P.MODEL.update(pUp=40.0, at=time.time())
P.book = lambda t: (68, 31); P.watch_step({"state": st4}, s3, {})
check(len(s3["open"]) == 1, "a NO bought at 50¢ is held at 31¢ (-38%)")
P.book = lambda t: (69, 30); P.watch_step({"state": st4}, s3, {})
d3 = s3["done"][-1] if s3["done"] else {}
check(not s3["open"] and d3.get("sold") == 30 and d3.get("pnl") == round(30 - P.fee(100, 30) - 51.75, 2) and not d3.get("won"), f"at 30¢ (-40%) the stop loss sells: P&L ${d3.get('pnl')}")
P.watch_step({"state": st4}, s3, {})
check(not s3["open"], "no new bet in a round that was stopped out")

# 7. held to the end: scored on Kalshi's result
P.kalshi = lambda path: {"market": {"result": "no"}}
b0 = s["balance"]; P.settle(s)
d = s["done"][-1]
check(not s["open"] and d["won"] and d["pnl"] == round(90 - 49.5 - 1.56, 2) and s["balance"] == round(b0 + 90, 2), f"a held bet is scored on Kalshi's result (won ${d['pnl']})")

# 8. saved and shown
P.save(s)
s2 = P.load()
r = open(P.RESULTS).read()
check(s2["balance"] == s["balance"] and len(s2["done"]) == 2, "the next run picks the account up as saved")
check("80%" in r and "sold @ 68¢" in r and "60% over what it paid" in r and "Before: ensemble model, $500 account" in r and "$30 account" in r and "Won:** 2 (100%)" in r,
      "the results page shows V2's rule, its bets (incl. the early sell) and the ensemble's records")

print(f"\n{ok} ok, {bad} failed")
sys.exit(1 if bad else 0)
