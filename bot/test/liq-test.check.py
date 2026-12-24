"""Check for model/liq_test.py: it finds a planted advantage, does not invent one in noise, and never uses the future."""
import csv, math, os, random, re, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "..", "model"))
import liq_test as Q  # noqa: E402

fails = 0


def ok(c, t):
    global fails
    print(("✅ " if c else "❌ ") + t); fails += not c


def fake(folder, edge, rounds=400, seed=1):
    """rounds of 5 s samples; every ~2 min one side is liquidated and (edge) Kalshi's price then drifts that way over the next minute"""
    rnd = random.Random(seed); rows = []
    for n in range(rounds):
        close, mid, push, until, liq = 1.8e9 + n * 900, 50.0, 0, 0, 0.0
        s = []
        for i in range(178):
            t = close - 895 + i * 5
            if i % 24 == 6:
                push = rnd.choice((-1, 1)); until = t + 65; liq = push * 4e5
            if t > until: liq = 0.0
            mid = min(97, max(3, mid + rnd.gauss(0, 0.8) + (edge * push if t <= until and i % 24 > 7 else 0)))
            s.append((t, (close - t) / 900, liq, mid))
        y = int(rnd.random() * 100 < s[-1][3])
        for t, left, lq, m in s:
            rows.append({"left": left, "net60": lq / 1e5, "mom60": lq / 1e5, "lb60": math.log1p(max(lq, 0) / 1e5), "ls60": math.log1p(max(-lq, 0) / 1e5), "t": t, "y": y, "p_kalshi": m / 100})
    with open(os.path.join(folder, "round-2027-01-15.csv"), "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)


with tempfile.TemporaryDirectory() as d:
    fake(d, 1.5); R = Q.load(d); text, best = Q.answer(R)
    ok(len(R) == 400 and all(len(s) == 178 for _, _, s in R), f"{len(R)} rounds read back")
    net = [x[2] for x in R[0][2] if x[2]]; ok(net and all(abs(abs(v) - 4e5) < 1 for v in net), "liquidation dollars read back from the learner's log scale")
    ok("Worth a paper test" in text and best[3] == 1, f"a planted advantage is found: {Q.say(best)}")
with tempfile.TemporaryDirectory() as d:
    wrong = 0
    for seed in range(8):
        fake(d, 0.0, 200, seed); wrong += "Worth a paper test" in Q.answer(Q.load(d))[0]
    ok(wrong <= 1, f"pure noise: called an advantage {wrong} of 8 times")
    wrong = 0  # one bad case per round: every buy in a round is the same side and held to the same result, so 8 buys are one piece of evidence, not 8
    for seed in range(12):
        rnd = random.Random(seed); R = []
        for n in range(120):
            side, won = rnd.choice((-1, 1)), rnd.randint(0, 1); R.append((n * 900, won, [(n * 900 + 5 * i, 890 - 5 * i, side * 4e5, 50.0, {"net60": side, "mom60": side}) for i in range(170)]))
        o = Q.trades(R, 1e5, None); n, m, e, k = Q.stat(o); wrong += abs(m + 1 + Q.fee(51)) > 2 * e
    ok(k == 120 and n > 1000 and wrong <= 2, f"many buys in one round count as one round: {n} buys, {k} rounds, outside the give or take {wrong} of 12 times")
    text, _ = Q.answer(Q.load(d)[:4]); ok("Not enough yet" in text, "a handful of rounds: not enough yet")

S = lambda *mids: [(1000 + 5 * i, 600 - 5 * i, 3e5 if i == 0 else 0, m, {"net60": 1, "mom60": -1}) for i, m in enumerate(mids)]
f = Q.fee; r = [(0, 1, S(50, 60, 60, 60, 60, 60, 60, 80, 80, 80))]
ok(abs(Q.trades(r, 1e5, 30)[0][1] - (79 - f(79) - 61 - f(61))) < 1e-9, "pays the NEXT sample's price plus 1c, sells 30 s later minus 1c, both fees")
ok(abs(Q.trades(r, 1e5, None)[0][1] - (100 - 61 - f(61))) < 1e-9 and abs(Q.trades(r, 1e5, None, (), -1)[0][1] - (-41 - f(41))) < 1e-9, "held to the result: YES pays 100, the other side 0")
ok(len(Q.trades(r, 1e5, 30, ("net60",))) == 1 and not Q.trades(r, 1e5, 30, ("net60", "mom60")), "\"volume and the move agree\" drops a buy when the move does not")
ok(not Q.trades(r, 5e5, 30), "small liquidations are not a signal")

src = open(os.path.join(HERE, "..", "..", "model", "liq_test.py")).read(); wf = open(os.path.join(HERE, "..", "..", ".github", "workflows", "liq-test.yml")).read()
ok(not re.search(r"^\s*(import|from)\s+.*(requests|urllib|socket|http|websocket)", src, re.M), "no network, so no orders")
ok("workflow_dispatch" in wf and "schedule" not in wf and "cache/save" not in wf, "runs by hand only and never overwrites the learner's memory")
ok("set -o pipefail" in wf, "a crash shows as a failed run, not an old answer")
learner = open(os.path.join(HERE, "..", "..", "model", "learner.py")).read()
ok(all(k in learner for k in ('f["lb60"] = math.log1p(lb60 / 1e5)', '"p_kalshi": smp["p_kalshi"]', '"left": left / P', 'save_rows("round", rows)')), "still matches what the learner saves")
print(f"\n{fails} FAILED" if fails else "\nall checks passed"); sys.exit(1 if fails else 0)
