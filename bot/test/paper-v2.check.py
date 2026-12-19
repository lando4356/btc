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

# 3. the owner's rule (Dec 19): consensus 60%+ and the MODEL agreeing (55%+ up / 45%- down) -> buy at the order-book ask
check(P.signal(0.61, 56) == "YES" and P.signal(0.39, 44) == "NO" and P.signal(0.59, 70) is None and P.signal(0.65, 54.9) is None
      and P.signal(0.30, 50) is None and P.signal(0.70, 40) is None and P.signal(0.20, None) is None,
      "buy only when consensus is 60%+ AND the MODEL agrees (55%+ up / 45% or less down)")
class St: pass
st = St()
now = time.time()
st.__dict__.update(ticker="KXBTC15M-26DEC182300-00", active_ticker="KXBTC15M-26DEC182300-00", close_ts=now + 400, strike=46884.43,
                   p_apex=0.50, calls_this_round=1, round_locked_dir="BUY NO", logs=deque(maxlen=6), pos_side=None)
E = {"state": st}; seen = {}
P.book = lambda t: (40, 58)        # best YES bid 40, best NO bid 58 -> YES ask 42
P.MODEL.update(pUp=58.0, at=time.time())
P.watch_step(E, s, seen)
check(not s["open"], "V2's own round call alone no longer bets (consensus 50%)")
st.p_apex = 0.63; seen["chk"] = 0
P.watch_step(E, s, seen)
t = s["open"][-1] if s["open"] else {}
check(t.get("side") == "YES" and t.get("price") == 42 and t.get("count") == 119 and t.get("cost") == 49.98 and "consensus UP 63% + MODEL P(Up) 58.0%" in t.get("why", ""),
      f"consensus UP 63% + MODEL 58% = paper bet YES at the real ask: x{t.get('count')} @ {t.get('price')}¢ ({t.get('why')})")
bal = s["balance"]
check(abs(bal - (500 - 49.98 - t["fee"])) < 1e-9, f"balance ${bal}")

# 4. no second bet in the same round; none outside 10 to 3 min; none on a stale MODEL
seen["chk"] = 0; P.watch_step(E, s, seen)
check(len(s["open"]) == 1, "one bet a round")
st2 = St(); st2.__dict__.update(st.__dict__); st2.__dict__.update(ticker="T2", active_ticker="T2", close_ts=now + 700)
P.watch_step({"state": st2}, s, {}); st2.close_ts = now + 170; P.watch_step({"state": st2}, s, {})
P.MODEL.update(at=time.time() - 400); st2.close_ts = now + 400; P.watch_step({"state": st2}, s, {})
check(len(s["open"]) == 1, "no bet with more than 10 or under 3 minutes left, nor on a MODEL reading over 5 minutes old")
P.MODEL.update(at=time.time())

# 5. hold for +75%: 42c -> sells at 74c, not before
P.book = lambda t: (73, 25); seen["chk"] = 0; P.watch_step(E, s, seen)
check(len(s["open"]) == 1, "at 73¢ (+74%) it holds")
P.book = lambda t: (74, 24); seen["chk"] = 0; P.watch_step(E, s, seen)
d = s["done"][-1] if s["done"] else {}
exp = round(119 * 0.74 - P.fee(119, 74) - 49.98 - t["fee"], 2)
check(not s["open"] and d.get("sold") == 74 and d.get("pnl") == exp and d.get("won"), f"at 74¢ (+75%) it sells at the real bid: P&L ${d.get('pnl')}")
check(abs(s["balance"] - round(bal + 119 * 0.74 - P.fee(119, 74), 2)) < 1e-9, f"balance after the sell ${s['balance']}")

# 6. bought at 57c or more: 75% over is past 99c, so it is held to the end
s["open"].append({"at": int(now), "ticker": "KXBTC15M-26DEC182315-15", "close": now - 100, "strike": 1, "side": "NO", "price": 55, "count": 90, "cost": 49.5, "fee": 1.56})
st3 = St(); st3.__dict__.update(st.__dict__); st3.__dict__.update(ticker="KXBTC15M-26DEC182315-15", active_ticker="KXBTC15M-26DEC182315-15")
P.book = lambda t: (8, 90); P.watch_step({"state": st3}, s, {})
check(len(s["open"]) == 1 and s["open"][-1]["price"] == 55, "a NO bought at 55¢ (75% over = 97¢) is held while its bid is 90¢")
check(math.ceil(57 * P.TAKE) > 99, "bought at 57¢ or more, 75% over is past 99¢: held to Kalshi's result")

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
check("10 to 3 minutes" in r and "sold @ 74¢" in r and "75% over what it paid" in r and "Before: ensemble model, $500 account" in r and "$30 account" in r and "Won:** 2 (100%)" in r,
      "the results page shows V2's rule, its bets (incl. the early sell) and the ensemble's records")

print(f"\n{ok} ok, {bad} failed")
sys.exit(1 if bad else 0)
