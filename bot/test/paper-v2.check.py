"""Check for model/paper_v2.py, the paper bot on the owner's Macro-Trend Apex V2 (no network: Kalshi and his engine are faked).
Run: python3 bot/test/paper-v2.check.py"""
import json, os, sys, tempfile, time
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

# 3. his round call -> paper buy at the order-book ask, and his engine is told (his y key)
class St: pass
st = St()
now = time.time()
st.__dict__.update(ticker="KXBTC15M-26DEC182300-00", active_ticker="KXBTC15M-26DEC182300-00", close_ts=now + 400, strike=46884.43,
                   calls_this_round=0, round_locked_dir=None, logs=deque(maxlen=6), pos_side=None, pos_entry=0.0, pos_ticker="",
                   cd_type=None, cd_reason="", signal="WAITING")
E = {"state": st}; seen = {"calls": 0}
P.book = lambda t: (40, 58)        # best YES bid 40, best NO bid 58 -> YES ask 42
st.calls_this_round, st.round_locked_dir = 1, "BUY YES"
st.logs.appendleft("[04:01:00] 🎯 MACRO CALL: BUY YES @ 41¢ (+9.0% EV | 3/4 VOTES | 15M-1H BULL)")
P.watch_step(E, s, seen)
t = s["open"][-1] if s["open"] else {}
check(t.get("side") == "YES" and t.get("price") == 42 and t.get("count") == 119 and t.get("cost") == 49.98 and "15M-1H BULL" in t.get("why", ""),
      f"his BUY YES call = paper bet at the real ask: x{t.get('count')} @ {t.get('price')}¢ (${t.get('cost')} + ${t.get('fee')} fee)")
check(st.pos_side == "YES" and st.pos_entry == 0.42 and st.pos_ticker == st.ticker, "…and his engine is told we bought (his y key), so his sell rules run")
bal = s["balance"]
check(abs(bal - (500 - 49.98 - t["fee"])) < 1e-9, f"balance ${bal}")

# 4. no second bet in the same round
st.calls_this_round = 2
P.watch_step(E, s, seen)
check(len(s["open"]) == 1 and s["skipped"] == 1, "a second call in the same round is skipped")

# 5. his EXECUTE SELL -> paper sell at the order-book bid (his c key)
st.cd_type, st.cd_reason, st.signal = "SELL YES", "MACRO TARGET HIT (+21¢) — LOCK PROFIT @ 63¢", "🎯 EXECUTE SELL YES NOW!  \\[MACRO TARGET HIT]"
P.book = lambda t: (63, 35)
P.watch_step(E, s, seen)
d = s["done"][-1] if s["done"] else {}
exp = round(119 * 0.63 - P.fee(119, 63) - 49.98 - t["fee"], 2)
check(not s["open"] and d.get("sold") == 63 and d.get("pnl") == exp and d.get("won") and st.pos_side is None,
      f"his EXECUTE SELL = paper sell at the real bid: sold @ {d.get('sold')}¢, P&L ${d.get('pnl')}")
check(abs(s["balance"] - round(bal + 119 * 0.63 - P.fee(119, 63), 2)) < 1e-9, f"balance after the sell ${s['balance']}")

# 6. a new run in the middle of a round that already has a bet: his engine gets it, no second bet
s["open"].append({"at": int(now), "ticker": "KXBTC15M-26DEC182315-15", "close": now - 100, "strike": 1, "side": "NO", "price": 55, "count": 90, "cost": 49.5, "fee": 1.56})
st2 = St(); st2.__dict__.update(st.__dict__); st2.__dict__.update(ticker="KXBTC15M-26DEC182315-15", active_ticker="KXBTC15M-26DEC182315-15",
                                                                    calls_this_round=0, round_locked_dir=None, pos_side=None, cd_type=None, signal="WAITING", logs=deque(maxlen=6))
seen2 = {"calls": 0}; n_open = len(s["open"])
P.watch_step({"state": st2}, s, seen2)
check(st2.pos_side == "NO" and st2.calls_this_round == 1 and len(s["open"]) == n_open and s["skipped"] == 1,
      "a restart mid-round hands its open bet to his engine and makes no second bet")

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
check("10 to 3 minutes" in r and "sold @ 63¢" in r and "Before: ensemble model, $500 account" in r and "$30 account" in r and "Won:** 2 (100%)" in r,
      "the results page shows V2's rule, its bets (incl. the early sell) and the ensemble's records")

print(f"\n{ok} ok, {bad} failed")
sys.exit(1 if bad else 0)
