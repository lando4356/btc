"""LIQUIDATION TEST (owner, Dec 23 2026: "It can help figure out which side liq is", "I need you to run test and figure out how to use it", "Liquid and
volume and buy/sell side match the move?"). Reads what the learner saved every 5 s (~/learner/samples/round-*.csv: liquidations, volume, Kalshi's price,
who won) and answers: when one side is being liquidated, does buying Kalshi's YES / NO that way (or against it) make money? No network, no bets.

It decides on one sample and pays the next one's price (5 s later). The samples hold the middle of Kalshi's bid and ask, so it pays 1c over the middle, sells
1c under it, and pays Kalshi's fee both ways. The best way is picked on the older rounds only and judged on the newer ones.

Run it from the phone: GitHub > Actions > Liquidation test > Run workflow. The answer is saved to bot/learner/LIQUIDATIONS.md."""
import csv, glob, math, os, sys

HOME = os.path.expanduser(os.environ.get("LEARNER_HOME", "~/learner"))
OUT = os.environ.get("LEARNER_OUT", "bot/learner")
SIZES = (100e3, 250e3, 500e3, 1e6)          # one side's liquidations over the other's, last 60 s
SELLS = (30, 60, 120, 300, None)            # seconds held; None = to Kalshi's result
GAP, APART = 1.0, 60                        # cents paid over / under the middle; seconds between two buys in one round
MATCH = {"liquidations alone": (), "+ volume agrees": ("net60",), "+ volume and the move agree": ("net60", "mom60")}
ENOUGH = 30                                 # newer buys, in as many different rounds, needed before it says anything

fee = lambda c: 7 * (c / 100) * (1 - c / 100)


def load(folder):
    """rounds in time order: [(close, won, samples)], one sample = (t, seconds left, liquidation net $, YES middle in cents, row)"""
    rounds = {}
    for path in sorted(glob.glob(os.path.join(folder, "round-*.csv"))):
        with open(path, newline="") as fh:
            for r in csv.DictReader(fh):
                try:
                    t, left = float(r["t"]), float(r["left"]) * 900
                    net = (math.expm1(float(r["lb60"])) - math.expm1(float(r["ls60"]))) * 1e5  # shorts out (forced buys) minus longs out (forced sells)
                    mid = float(r["p_kalshi"]) * 100 if r.get("p_kalshi") not in (None, "", "None") else None
                    won, row = int(r["y"]), {k: float(r[k]) for k in ("net60", "mom60")}
                except (KeyError, TypeError, ValueError):
                    continue
                rounds.setdefault(round((t + left) / 900) * 900, (won, []))[1].append((t, left, net, mid, row))
    return [(c, w, sorted(s, key=lambda x: x[0])) for c, (w, s) in sorted(rounds.items())]


def trades(rounds, size, hold, match=(), way=1):
    """way 1 = buy the side being forced (shorts out = YES), -1 = against it. Returns (round, cents a contract after fees), one per buy"""
    out = []
    for close, won, s in rounds:
        last = -1e9
        for i in range(len(s) - 1):
            t, left, net, _, row = s[i]
            if abs(net) < size or t - last < APART or left < 30:
                continue
            side = 1 if net > 0 else -1
            if any(row[k] * side <= 0 for k in match):
                continue
            t1, _, _, mid, _ = s[i + 1]
            if mid is None or t1 - t > 15:
                continue
            yes = side * way > 0
            paid = (mid if yes else 100 - mid) + GAP
            if not 2 <= paid <= 98:
                continue
            last = t
            later = None if hold is None else next((x for x in s[i + 2:] if x[0] >= t1 + hold and x[3] is not None), None)
            if later is None:  # held to the result (also when the round ends first)
                got = 100.0 if yes == bool(won) else 0.0
                out.append((close, got - paid - fee(paid)))
            else:
                got = max(0.0, (later[3] if yes else 100 - later[3]) - GAP)
                out.append((close, got - fee(got) - paid - fee(paid)))
    return out


def stat(v):
    """buys, cents each, give or take, rounds. Buys in one round share its result, so the give or take is worked out per round, not per buy"""
    n, by = len(v), {}
    if not n:
        return 0, 0.0, 0.0, 0
    m = sum(x for _, x in v) / n
    for r, x in v:
        by[r] = by.get(r, 0.0) + x - m
    return n, m, sum(d * d for d in by.values()) ** 0.5 / n, len(by)


def every(rounds):
    return {(size, hold, name, way): trades(rounds, size, hold, match, way) for size in SIZES for hold in SELLS for name, match in MATCH.items() for way in (1, -1)}


def say(key):
    size, hold, name, way = key
    money = f"${size / 1e6:.0f}M" if size >= 1e6 else f"${size / 1e3:.0f}k"
    return f"{money}+, {name}, buy {'the forced side' if way > 0 else 'against it'}, {'hold to the end' if hold is None else f'sell after {hold} s'}"


def answer(rounds):
    cut = len(rounds) * 6 // 10
    old, new = every(rounds[:cut]), every(rounds[cut:])
    L = ["# Do liquidations tell you which side to buy?", "",
         'Owner, Dec 23 2026: "It can help figure out which side liq is" and "run test and figure out how to use it".', "",
         f"{len(rounds)} Kalshi rounds the learner recorded. The best way is picked on the older {cut} and judged on the newer {len(rounds) - cut}. Cents a contract after fees; "
         "it buys 5 seconds after the signal, 1c over the middle price. Fake trades only.", ""]
    ok = {k: v for k, v in old.items() if stat(v)[3] >= ENOUGH}
    if not ok:
        return "\n".join(L + ["**Not enough yet.** " f"No way had buys in {ENOUGH}+ of the older rounds. Let the learner record longer.", ""]), None
    best = max(ok, key=lambda k: stat(ok[k])[1])
    (n0, m0, e0, r0), (n1, m1, e1, r1) = stat(old[best]), stat(new[best])
    if r1 < ENOUGH:
        verdict = f"**Not enough yet.** The best way bought in only {r1} of the newer rounds."
    elif m1 > 2 * e1:
        verdict = "**Worth a paper test.** It stayed ahead on rounds it was not picked on, by more than luck usually gives. Not proven: AGENTS.md's \"Done when\" list still applies."
    else:
        verdict = "**No.** The best way on the older rounds was not clearly ahead on the newer ones."
    L += [verdict, "", f"Best of {len(ok)} ways on the older rounds: {say(best)}.", "",
          "| | buys | rounds | cents each | give or take |", "|---|---|---|---|---|", f"| older rounds (picked here) | {n0} | {r0} | {m0:+.1f} | {e0:.1f} |", f"| **newer rounds (the test)** | {n1} | {r1} | {m1:+.1f} | {e1:.1f} |", "",
          "## Buying the forced side, all rounds", "", "| liquidated, last minute | match | buys | sell after 30 s | 60 s | 120 s | 300 s | hold to the end |", "|---|---|---|---|---|---|---|---|"]
    for size in SIZES:
        for name in MATCH:
            cells = [stat(old[(size, h, name, 1)] + new[(size, h, name, 1)]) for h in SELLS]
            L.append(f"| {say((size, None, name, 1)).split(',')[0]} | {name} | {cells[0][0]} | " + " | ".join(f"{m:+.1f} ± {e:.1f}" if n else "—" for n, m, e, _ in cells) + " |")
    return "\n".join(L + [""]), best


def main():
    rounds = load(os.path.join(HOME, "samples"))
    text, _ = answer(rounds) if rounds else ("# Do liquidations tell you which side to buy?\n\n**No recordings found.** GitHub drops the learner's memory after 7 days without a run. Turn the learner back on and try again later.\n", None)
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "LIQUIDATIONS.md"), "w") as fh:
        fh.write(text)
    print(text)


if __name__ == "__main__":
    sys.exit(main())
