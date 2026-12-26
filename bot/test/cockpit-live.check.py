"""Checks the public Cockpit's runner with made-up prices and no internet: starts at $0, no bets while warming up, a $15 bet, its result, a restart, the page's data.
Run: python bot/test/cockpit-live.check.py"""
import hashlib, json, os, re, sys, tempfile, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
tmp = tempfile.TemporaryDirectory(); os.environ["OUT_DIR"] = tmp.name
sys.path.insert(0, str(ROOT / "cockpit" / "live"))
import cloud

M, E, fails = cloud.M, cloud.M.E, 0
def ok(good, what):
    global fails
    fails += not good; print("✅" if good else "❌", what)

src = (ROOT / "cockpit/live/engine.py").read_bytes()
ok(hashlib.sha256(src).hexdigest() == "7b664f24e5f7bc148522afb3983592fe822fb496543a5c95239a928b02bc7b53", "engine.py is the exact program from the owner's screen")
ok(not re.search(r"portfolio|KALSHI-ACCESS|private_key|create_order", (src.decode() + Path(cloud.__file__).read_text()), re.I), "no Kalshi login and no order code")
ok(Path(M.__file__).parent.name == "live" and cloud.B.M is M and M.STAKE == 15, "the runner and the settling use this engine, $15 a bet")
ok(E.paper_view()["blend"]["n"] == 0 and E.paper_view()["blend"]["before"] is None, "it starts from $0 with no bets")

now = time.time(); close = now + 400; T = "KXBTC15M-TEST"
for i in range(1000): E.secs.append((int(now) - 1000 + i, 50000.0 + i % 7, 50000.0)); E.liq.append((int(now) - 1000 + i, 49700, [i % 9] * 121))
E.c1 = {int(now // 60) * 60 - 60 * i: [50000, 50010, 49990, 50001] for i in range(300)}
E.spot, E.spot_at, E.kalshi_at = 50001.0, now, now
E.mk = {"ticker": T, "open": close - 900, "close": close, "strike": 49900.0, "yes_bid": 58.0, "yes_ask": 60.0, "no_bid": 40.0, "no_ask": 42.0}
s = {"market": E.mk, "blend": 0.70, "blend_ev": [0.08, -0.14], "left": 400, "p": 0.8, "ev_yes": 0.1, "ev_no": -0.2}
cloud.warm_up(E, now + 5)
E.paper_step(now, s); ok(E.paper["blend"]["open"] is None, "no bet while it is warming up")
E.paper_step(now + 5, s); o = E.paper["blend"]["open"]
ok(o and o["side"] == "YES" and o["count"] == int(15 / (0.60 + M.fee(0.60))), f"after that Blend bets about $15 ({o and o['count']} contracts)")
ok(M.Engine.load_paper()["blend"]["open"]["ticker"] == T, "the next run remembers an open bet")
cloud.settle(E, close + 61, {T: "yes"}.get); v = E.paper_view()["blend"]
ok(v["n"] == 1 and v["won"] == 1 and v["pnl"] == round(o["count"] * (0.40 - M.fee(0.60)), 2) and E.paper["blend"]["open"] is None, f"Kalshi's result settles it once (${v['pnl']})")

E.step(now); f = json.dumps(cloud.frame(E, 1.0), allow_nan=False); p = json.dumps(cloud.past(E), allow_nan=False); d, h = json.loads(f), json.loads(p)
ok(len(f) < 40000 and len(p) < 200000, f"small enough to send ({len(f) // 1000} KB every 5 s, {len(p) // 1000} KB a minute)")
ok(d["paper"]["blend"]["n"] == 1 and len(d["tail"]) >= 70 and len(d["liqs"]) >= 14 and len(h["c1"]) == 300 and len(h["liq"]) >= 170, "the page gets the score, the chart and the heatmap")
ok(d["tail"][0][0] <= h["history"][-1][0] - 60, "a screen reaches back past the last chart post, so there are no holes")
ok("| Blend | 1 |" in cloud.results(E), "the results page shows it")
print("\nall checks passed" if not fails else f"\n{fails} failed"); sys.exit(bool(fails))
