#!/usr/bin/env python3
"""Checks one-desktop/takeoff_kalshi_test.py (the TAKEOFF engine's Kalshi paper test) offline: a fake /k (Kalshi's open
KXBTC15M market + order-book prices) and /kr (its result), no exchange feeds. A $300k whale buy with his consensus at
100% UP becomes ONE paper call at Kalshi's YES ask (whole contracts for $50, Kalshi's taker fee), a call left open from an
earlier round is settled on Kalshi's result, and RESULTS.md shows both halves after fees.
Run: python3 bot/test/takeoff-kalshi.check.py   (needs: pip install websocket-client requests pandas numpy finplot PyQt6)"""
import json, os, sys, tempfile, threading, time

os.environ["RUN_SECS"] = "4"; os.environ["QT_QPA_PLATFORM"] = "offscreen"; os.environ["SITE"] = "https://fake.site"
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "one-desktop"))
import takeoff_kalshi_test as X  # noqa: E402

fails = 0
def ok(c, m):
    global fails
    print(("✅ " if c else "❌ ") + m)
    fails += 0 if c else 1

tmp = tempfile.mkdtemp(); X.OUT = tmp; X.CALLS = os.path.join(tmp, "calls.jsonl"); X.RESULTS = os.path.join(tmp, "RESULTS.md")
now = time.time(); r0 = int(now // 900) * 900
iso = lambda s: time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(s))
OLD = "KXBTC15M-OLD"
with open(X.CALLS, "w") as f:  # a call from a round that ended 15 minutes ago, still open
    f.write(json.dumps({"at": r0 - 1500, "ticker": OLD, "start": r0 - 1800, "side": "NO", "cents": 40, "tag": "WHALE SELL $300k", "btc": 1, "strike": 1,
                        "secs_left": 300, "contracts": 125, "cost": 50.0, "fee": X.kalshi_fee(125, 0.40), "reason": "", "won": None, "pnl": None, "pnl_net": None}) + "\n")


class Resp:
    def __init__(self, j): self.j = j
    def json(self): return self.j


seen = []
def fake_get(url, params=None, timeout=None):
    seen.append(url)
    if url.endswith("/k"):
        return Resp({"ticker": "KXBTC15M-NOW", "open_time": iso(r0), "close_time": iso(r0 + 900), "floor_strike": 45098.25,
                     "yes_bid_dollars": "0.4300", "yes_ask_dollars": "0.4400", "no_bid_dollars": "0.5600", "no_ask_dollars": "0.5700"})
    if url.endswith("/kr"):
        return Resp({"ticker": params["ticker"], "result": "no" if params["ticker"] == OLD else None})
    raise RuntimeError("no network in this check: " + url)


X.B.requests.get = fake_get
X.B.start_feeds = lambda: None; X.B.rest_loop = lambda: None; X.B.sample_loop = lambda: None
def seed():  # 120 rising one-minute candles -> his 4 votes all UP
    with X.T.ELOCK:
        X.ENG.seed_1m_candles([{"t": int(now // 60) * 60 - i * 60, "o": 45000 - i * 5, "h": 45002 - i * 5, "l": 44998 - i * 5, "c": 45000 - i * 5, "v": 5} for i in range(120, 0, -1)])
X.T.seed = seed
X.B.S["px"] = 45100.0
def whale():
    time.sleep(1.5)
    with X.B.lock:
        X.B.S["px"] = 45110.0
    X.T.on_trade(45110.0, 300000.0, True, time.time() * 1000)
threading.Thread(target=whale, daemon=True).start()
X.main()

calls = [json.loads(l) for l in open(X.CALLS) if l.strip()]
new = [c for c in calls if c["ticker"] == "KXBTC15M-NOW"]
old = [c for c in calls if c["ticker"] == OLD][0]
ok(any(u.endswith("/k") for u in seen), "reads Kalshi's open market from the site's /k")
ok(len(new) == 1, f"one paper call from the whale buy ({len(new)})")
if new:
    c = new[0]
    ok(c["side"] == "YES" and c["cents"] == 44 and c["strike"] == 45098.25, f"at Kalshi's YES ask: BUY {c['side']} @ {c['cents']}¢, strike {c['strike']}")
    ok(c["contracts"] == 113 and abs(c["cost"] - 49.72) < 1e-9 and abs(c["fee"] - 1.95) < 1e-9, f"113 whole contracts for $49.72, Kalshi taker fee ${c['fee']}")
ok(old["won"] is True and abs(old["pnl"] - 75.0) < 1e-9 and abs(old["pnl_net"] - (75.0 - old["fee"])) < 1e-9, f"old NO call settled on Kalshi's result 'no': won, ${old['pnl']:+.2f} before fees, ${old['pnl_net']:+.2f} after")
md = open(X.RESULTS).read()
ok("Kalshi" in md and "first half" in md and "second half" in md and "KXBTC15M-NOW" in md, "RESULTS.md: Kalshi results, both halves after fees, the calls")
print("\nall checks passed" if not fails else f"\n{fails} FAILED"); sys.exit(1 if fails else 0)
