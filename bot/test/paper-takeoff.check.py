"""Check for model/paper_takeoff.py, the paper bot on the TAKEOFF engine (no network: Kalshi is faked). Run: python3 bot/test/paper-takeoff.check.py"""
import json, os, sys, tempfile, threading, time
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "model"))
import paper_takeoff as T
P = T.P; bad = 0
def check(c, m):
    global bad
    print(("✅ " if c else "❌ ") + m); bad += not c
tmp = tempfile.mkdtemp()
P.OUT, P.STATE, P.TRADES, P.RESULTS = tmp, tmp + "/state.json", tmp + "/trades.jsonl", tmp + "/RESULTS.md"
T.V2_STATE = tmp + "/v2.json"
json.dump({"balance": 238.82, "open": [], "done": [{"won": True, "pnl": 12.0, "price": 50}, {"won": False, "pnl": -51.0, "price": 50}], "before_30": {"bets": 30, "won": 23, "pnl": 30.96}}, open(T.V2_STATE, "w"))
s = T.load()
check(s["balance"] == 500 and s["before_v2"]["bets"] == 2 and s["before_30"]["bets"] == 30, "fresh $500; the old models' records are kept as 'before'")

def engine(up=True):  # 120 rising (or falling) minutes = consensus 100% that way
    e = T.engine_class()(); n = int(time.time() // 60) * 60; g = 1 if up else -1
    e.seed_1m_candles([{"t": n - i * 60, "o": 45000 - g * 2 * i, "h": 45001 - g * 2 * i, "l": 44999 - g * 2 * i, "c": 45000 - g * 2 * i, "v": 5} for i in range(120, 0, -1)])
    return e
lock = threading.Lock(); now = time.time()
def rnd(k, left=600): return {"ticker": f"KXBTC15M-R{k}-00", "close": time.time() + left, "strike": 45000.0}
def quote(r, yb, nb, age=0): P.book = lambda t: (yb, nb); return {"ticker": r["ticker"], "yb": yb, "nb": nb, "at": time.time() - age}
def whale(e, px, buy): e.on_trade(px, 300000 / px, buy, time.time())

e, r = engine(), rnd(1)
check(T.step(e, lock, s, 45100, r, quote(r, 49, 50), now) is None and not s["open"], "no whale, sweep or surge = no bet")
ee, er = engine(), rnd(90, 870); whale(ee, 45100, True)  # 30 s into its round
check(T.step(ee, lock, s, 45100, er, quote(er, 49, 50), time.time()) is not None and not s["open"] and s["calls"] == 0, "a call in the first minute of a round is not bet (owner: no bets at the start of a round)")
ee.last_call_ts = 0; er = rnd(90, 835); whale(ee, 45100, True); T.step(ee, lock, s, 45100, er, quote(er, 49, 50), time.time())  # 65 s in
check(len(s["open"]) == 1 and s["open"][0]["ticker"] == er["ticker"], "the next call after the first minute is that round's bet")
s["open"].clear(); s["calls"], s["balance"] = 0, 500.0
whale(e, 45100, True); T.step(e, lock, s, 45100, r, quote(r, 49, 50), time.time())
t = s["open"][-1] if s["open"] else {}
check(t.get("side") == "YES" and t.get("price") == 50 and t.get("count") == 100 and "WHALE BUY $300k" in t.get("why", ""), f"$300k whale buy with consensus up = bet YES x{t.get('count')} @ {t.get('price')}¢")
e.last_call_ts = 0; whale(e, 45100, True); T.step(e, lock, s, 45100, r, quote(r, 49, 50), time.time())
check(len(s["open"]) == 1, "a second call in the same round = no second bet")
T.manage(s, r["ticker"], lambda side: 79); a = len(s["open"]); P.book = lambda t: (80, 19); T.manage(s, r["ticker"], lambda side: 80)
check(a == 1 and not s["open"] and s["done"][-1]["sold"] == 80 and s["done"][-1]["pnl"] > 0, f"held at 79¢, sold at 80¢ (+60%): ${s['done'][-1]['pnl']:+.2f}")
e, r = engine(False), rnd(2)
whale(e, 44900, False); T.step(e, lock, s, 44900, r, quote(r, 49, 50), time.time())
check(bool(s["open"]) and s["open"][-1]["side"] == "NO" and s["open"][-1]["price"] == 51, "whale sell with consensus down = bet NO at its ask, 51¢")
T.manage(s, r["ticker"], lambda side: 31); a = len(s["open"]); P.book = lambda t: (69, 30); T.manage(s, r["ticker"], lambda side: 30)
check(a == 1 and not s["open"] and s["done"][-1]["sold"] == 30 and not s["done"][-1]["won"], f"held at 31¢, stop loss at 30¢ (-40%): ${s['done'][-1]['pnl']:+.2f}")
n = s["calls"]
for name, k, left, args in (("last 45 s", 3, 40, (49, 50)), ("spread over 4¢", 4, 600, (45, 48)), ("side over 78¢", 5, 600, (80, 18)), ("old prices", 6, 600, (49, 50, 20))):
    e, r = engine(), rnd(k, left); whale(e, 45100, True); T.step(e, lock, s, 45100, r, quote(r, *args), time.time())
    check(s["calls"] == n, f"{name}: no bet")
e, r = engine(), rnd(7); whale(e, 45100, True); T.step(e, lock, s, 45100, r, quote(r, 69, 30), time.time())
T.manage(s, r["ticker"], lambda side: 99); check(len(s["open"]) == 1, "paid 70¢: +60% is over 99¢, so it's held to the result")
s["open"][-1]["close"] = time.time() - 100; P.kalshi = lambda path: {"market": {"result": "yes"}}; b = s["balance"]; P.settle(s)
check(not s["open"] and s["done"][-1]["won"] and s["balance"] == round(b + s["done"][-1]["count"], 2), "a held bet is scored on Kalshi's result")
s["open"].append({"at": 1, "ticker": "KXBTC15M-R9-00", "close": time.time() + 300, "side": "NO", "price": 50, "count": 100, "cost": 50.0, "fee": 1.75, "why": "x", "secs_left": 300})
z = T.snapshot(s, {"ticker": "KXBTC15M-R9-00", "yb": 40, "nb": 58, "at": time.time()}, 33); zz = T.snapshot(s, {}, 0); s["open"].pop()
check(z["open"][0]["bid"] == 58 and z["open"][0]["target"] == 80 and z["open"][0]["stop"] == 30 and zz["open"][0]["bid"] is None and z["bets"] == len(s["done"]) and z["last"][0]["pnl"] == s["done"][-1]["pnl"] and json.dumps(z), "the live box gets the balance, the open bet with its bid now, and the last bets")
sent = []; n0 = [0]
class R_:
    def __enter__(self): return self
    def __exit__(self, *a): return False
P.github_token = lambda: "tok"; uo, sl = T.urllib.request.urlopen, T.time.sleep
T.urllib.request.urlopen = lambda req, timeout=0: (sent.append(req), R_())[1]
def fake_sleep(x):
    n0[0] += 1
    if n0[0] > 3: raise SystemExit
T.time.sleep = fake_sleep
try: T.post_loop(s, {}, lambda: 33)
except SystemExit: pass
T.urllib.request.urlopen, T.time.sleep = uo, sl
check(len(sent) == 1 and sent[0].full_url.endswith("/model/post?name=paper") and json.loads(sent[0].data)["paper"]["balance"] == s["balance"], "sent once, not again until something changes or 20 s pass")
P.save(s); R = open(P.RESULTS).read(); s2 = T.load()
check(s2["balance"] == s["balance"] and "TAKEOFF" in R and "sold @ 80¢" in R and "Macro-Trend Apex V2, $500 account: 2 bets" in R, "saved for the next run and shown on the results page")
print("all checks passed" if not bad else f"{bad} failed"); sys.exit(1 if bad else 0)
