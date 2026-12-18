"""Check for model/paper_ensemble.py's $500 / $50 account (no network: Kalshi and the model are faked).
Run: python3 bot/test/paper-ensemble.check.py   (uses the saved $30 state from git as the old account)"""
import json, os, subprocess, sys, tempfile, time
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "model"))
import paper_ensemble as P

ok = bad = 0
def check(c, m):
    global ok, bad
    print(("✅ " if c else "❌ ") + m); ok += bool(c); bad += (not c)

tmp = tempfile.mkdtemp()
P.OUT, P.STATE, P.TRADES, P.RESULTS = tmp, os.path.join(tmp, "state.json"), os.path.join(tmp, "trades.jsonl"), os.path.join(tmp, "RESULTS.md")
old = json.loads(subprocess.run(["git", "-C", ROOT, "show", "ef336e8:bot/ensemble/state.json"], capture_output=True, text=True).stdout)
json.dump(old, open(P.STATE, "w"))
s = P.load()
b = s["before"]
check(s["balance"] == 500 and s["bet_dollars"] == 50 and s["done"] == [], f"the old $30 account becomes a fresh $500 account (balance ${s['balance']})")
check(b["bets"] == 27 and b["won"] == 20 and abs(b["pnl"] - 25.50) < 0.01 and b["balance"] == 33.0,
      f"the $30 record is kept, with the 12 bets restored from the run whose save failed: {b['bets']} bets, {b['won']} won, ${b['pnl']:+.2f}")
check(len(s["open"]) == 1 and s["open"][0]["old"], "the bet still open from the old account is carried over (scored into the old record)")
P.kalshi = lambda path: {"market": {"result": "yes"}}
s["open"][0]["close"] = time.time() - 120
P.settle(s)
check(s["balance"] == 500 and s["done"] == [] and s["before"]["bets"] == 28 and s["before"]["won"] == 21, f"old bet settled into the old record, not the $500 ({s['before']['bets']} bets, ${s['before']['pnl']:+.2f})")
P.round_numbers = lambda: ({"ticker": "KXBTC15M-TEST", "close_time": "2026-12-18T19:00:00Z", "floor_strike": 45000}, 45000.0, 55)
P.run_model = lambda st, a: {"ok": True, "secs": 42, "up": 61.0, "signal": "BUY YES", "edge": 5.0, "strike": st, "model_ask": a, "true_p": 62.0}
P.asks = lambda t: (55, 46)
P.trade_round(s)
t = s["open"][-1]
check(t["count"] == 90 and t["cost"] == 49.5 and abs(s["balance"] - (500 - 49.5 - t["fee"])) < 1e-9, f"BUY YES at 55¢ = $50 of contracts: x{t['count']} for ${t['cost']} + ${t['fee']} fee")
P.asks = lambda t: (98, 3)
P.run_model = lambda st, a: {"ok": True, "secs": 42, "up": 20.0, "signal": "BUY NO", "edge": 5.0, "strike": st, "model_ask": a, "true_p": 10.0}
P.trade_round(s)
check(s["open"][-1]["count"] == 1666 and s["open"][-1]["cost"] == 49.98, f"a cheap side still gets $50 of contracts (x{s['open'][-1]['count']} at 3¢)")
P.save(s)
s2 = P.load()
check(s2["balance"] == s["balance"] and s2["before"] == s["before"] and len(s2["open"]) == 2, "the next run picks up the $500 account as saved (no second reset)")
r = open(P.RESULTS).read()
check("$50 a bet" in r and "Before the $500 account" in r and "28 bets · 21 won" in r and "started $500" in r, "results page: $500 account + the old record line")
print(f"\n{ok} ok, {bad} bad"); sys.exit(1 if bad else 0)
