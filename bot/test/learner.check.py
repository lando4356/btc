"""Checks model/learner.py (the learn-only AI engine; owner Dec 21 2026 6:47-6:54 PM CT) on a fake 3-hour market with no network:
whale buys / shorts liquidated push the price up for the next 2 minutes, whale sells / longs liquidated push it down, and 1 in 4
whale prints is FALSE (the price doesn't move for it). It must: take a sample every 5 s, learn each whale answer 60 s later and each
Kalshi round when the fake /kr settles it, be scored BEFORE learning (its first answers are scored at 50%), learn the equation's
signs (whale buys / shorts liquidated up, whale sells / longs liquidated down), write RESULTS.md with the equation, the stay-or-turn
and heavy-liquidation tables, keep its memory across a restart, and never place a call or a bet (only GETs of /k and /kr).
Run: python3 bot/test/learner.check.py
"""
import csv, glob, math, os, random, sys, tempfile, time
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
TMP = tempfile.mkdtemp()
os.environ["LEARNER_HOME"] = os.path.join(TMP, "home"); os.environ["LEARNER_OUT"] = os.path.join(TMP, "out")
sys.path.insert(0, os.path.join(HERE, "..", "..", "model"))
import learner as L  # noqa: E402

fails = 0
def ok(c, m):
    global fails
    print(("✅ " if c else "❌ ") + m)
    if not c: fails += 1

rnd = random.Random(42)
R0 = (int(time.time()) // 900 - 400) * 900      # a past round start, so dates are real
SECS = 3 * 3600 + 30
PX, drift = {}, {}
p = 45000.0
events = []                                      # (t, kind, usd, real)
t = R0
while t < R0 + SECS:
    t += rnd.randint(25, 55)
    kind = rnd.choice(["wbuy", "wsell", "wbuy", "wsell", "lshort", "llong"])
    events.append((t, kind, rnd.uniform(2e5, 9e5), rnd.random() > 0.25 if kind[0] == "w" else True))
for (te, kind, usd, real) in events:
    if not real:
        continue
    d = (0.9 if kind in ("wbuy", "lshort") else -0.9) * math.sqrt(usd / 5e5)
    for s in range(te, te + 120):
        drift[s] = drift.get(s, 0.0) + d
for s in range(R0 - 1, R0 + SECS + 200):
    p += drift.get(s, 0.0) + rnd.gauss(0, 2.5)
    PX[s] = p
EV = {}
for e in events:
    EV.setdefault(e[0], []).append(e)

SIM = {"now": float(R0)}
GETS = []
def fake_getj(path):
    GETS.append(path.split("?")[0])
    now = SIM["now"]
    if path == "/k":
        r = int(now // 900 * 900); strike = round(PX[r - 1], 2); left = r + 900 - now
        pm = 0.5 * (1 + math.erf((PX[int(now)] - strike) / (4.0 * math.sqrt(left + 30)) / math.sqrt(2)))
        yb = max(0.01, min(0.98, pm + rnd.gauss(0, 0.03) - 0.01))
        return {"ticker": f"KXBTC15M-T{r}", "floor_strike": strike, "close_time": datetime.fromtimestamp(r + 900, timezone.utc).isoformat().replace("+00:00", "Z"),
                "yes_bid_dollars": f"{yb:.4f}", "yes_ask_dollars": f"{yb + 0.02:.4f}"}
    if path.startswith("/kr?ticker="):
        r = int(path.split("KXBTC15M-T")[1]); close = r + 900
        if now < close + 3:
            return {"result": None}
        strike = round(PX[r - 1], 2); avg = sum(PX[s] for s in range(close - 60, close)) / 60
        return {"result": "yes" if avg >= strike else "no"}
    raise AssertionError("unexpected request " + path)

L.getj = fake_getj
L.clock = lambda: SIM["now"]
L.A.global_px = lambda kind, now=None: (PX.get(int(now if now is not None else SIM["now"])) or 0) + (6 if kind == "perp" else 0)

t0 = time.time()
for s in range(R0, R0 + SECS):
    for k in range(3):  # the ordinary tape
        L.on_trade("Coinbase", "spot", PX[s], rnd.uniform(0.02, 0.6), rnd.random() < 0.5, s + k * 0.3)
    for (te, kind, usd, real) in EV.get(s, []):
        if kind[0] == "w":
            L.on_trade("Bybit futures", "perp", PX[s], usd / PX[s], kind == "wbuy", s + 0.05)
        else:
            L.on_liq("Bybit futures", PX[s], usd, kind == "llong", s + 0.1)
    for sub in (0.0, 0.5):
        SIM["now"] = s + sub + 0.2
        L.step(SIM["now"])
el = time.time() - t0

B = L.B
ok(B["whale_n"] > 2000, f"whale head: {B['whale_n']:,} answers learned (a sample every 5 s, each answered 60 s later) in {el:.0f}s")
ok(B["rounds"] == 12, f"round head: {B['rounds']} Kalshi rounds learned after the fake /kr settled them")
rows = list(csv.DictReader(open(sorted(glob.glob(os.path.join(os.environ["LEARNER_HOME"], "samples", "round-*.csv")))[0])))
first = [r for r in rows if r["p_forest"] and float(r["t"]) < R0 + 900]
ok(len(first) >= 170 and all(float(r["p_forest"]) == 0.5 and float(r["p_linear"]) == 0.5 for r in first), f"scored BEFORE learning: the first round's {len(first)} predictions were made untrained (50%)")
wrows = list(csv.DictReader(open(sorted(glob.glob(os.path.join(os.environ["LEARNER_HOME"], "samples", "whale-*.csv")))[0])))
ok(float(wrows[0]["p_equation"]) == 0.5 and float(wrows[0]["p_forest"]) == 0.5, "the whale head's first answer was scored at 50% (nothing learned yet)")
w = dict(B["models"]["whale"]["equation"].weights)
ok(w.get("wbuy60", 0) > 0 and w.get("lb60", 0) > 0 and w.get("wsell60", 0) < 0 and w.get("ls60", 0) < 0,
   "equation learned the signs: " + ", ".join(f"{L.EQ_NAMES[k]} {w.get(k, 0):+.3f}" for k in L.EQ_FEATS))
n, r = B["eqcalls"]
W = B["stats"]["whale"]
fe, cf = W["AI forest"]["all"], W["coin flip"]["all"]
ok(n > 200 and r / n > 0.6, f"the equation's calls (60%+ / 40%-): right {r / max(n, 1) * 100:.0f}% of {n}")
ok(fe[2] / fe[0] < cf[2] / cf[0], f"AI forest beats a coin flip on the fake tape (Brier {fe[2] / fe[0]:.4f} vs {cf[2] / cf[0]:.4f})")
eq = W["equation"]["all"]
ok(eq[0] == fe[0], f"forest, linear and equation all scored on the same {eq[0]:,} answers")
up_whale, dn_liq = L.eq_prob(wb=5e5), L.eq_prob(ls=5e5)
ok(up_whale > 0.55 and dn_liq < 0.45, f"equation now: $500k whale buys = {up_whale * 100:.0f}% UP, $500k longs liquidated = {dn_liq * 100:.0f}% UP")
txt = open(os.path.join(os.environ["LEARNER_OUT"], "RESULTS.md")).read()
ok(all(k in txt for k in ("no calls and no bets", "P(UP in 60 s) = 1 / (1 + e^−z)", "z = ", "Stay or turn", "Heavy liquidations", "Ready for a chart?", "Round head")),
   "RESULTS.md: the equation, stay-or-turn and heavy-liquidation tables, round head, ready-for-a-chart")
T = B["table"]
ok(sum(c[0] for c in T.values()) > 100 and B["liqtable"], f"stay/turn table filled ({sum(c[0] for c in T.values())} answers), liquidation table filled ({sum(c[0] for c in B['liqtable'].values())})")
L.save(); keep = (B["whale_n"], B["rounds"], dict(w))
L.B = L.new_brain(); loaded = L.load()
ok(loaded and (L.B["whale_n"], L.B["rounds"]) == keep[:2] and dict(L.B["models"]["whale"]["equation"].weights) == keep[2], "memory kept across a restart (model.pkl)")
ET = L.ET
mk = lambda h: datetime(2026, 12, 21, h, 30, tzinfo=ET).timestamp()
ok([L.session(mk(h)) for h in (10, 4, 21, 17, 1)] == ["New York", "London", "Asia", "After hours", "Asia"], "sessions by the New York clock: 10:30 AM New York, 4:30 AM London, 9:30 PM Asia, 5:30 PM After hours, 1:30 AM Asia")
seen = {L.session(s) for s in range(R0, R0 + SECS, 300)}
BS = B["stats"]["bysession"]
ok(all(BS["equation (this session)"].get(ss, [0])[0] > 100 and L.B["models"]["session"][ss].weights for ss in seen) and all(not L.B["models"]["session"][ss].weights for ss in set(L.SESSIONS) - seen),
   f"each session's own equation learned only in its hours (seen: {', '.join(sorted(seen))})")
txt = open(os.path.join(os.environ["LEARNER_OUT"], "RESULTS.md")).read()
ok("Time of day: one equation per trading session" in txt and all(ss in txt for ss in L.SESSIONS), "RESULTS.md: the time-of-day table")
src = open(os.path.join(HERE, "..", "..", "model", "learner.py")).read()
ok(set(GETS) <= {"/k", "/kr"} and "requests.post" not in src and "order" not in src.lower().replace("order book", "").replace("orders", ""),
   f"no calls or bets: it only read {sorted(set(GETS))}, never posts, never orders")
print(f"\n{fails} FAILED" if fails else "\nall checks passed")
sys.exit(1 if fails else 0)
