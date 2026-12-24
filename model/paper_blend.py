"""The cockpit's Blend bot, nonstop on GitHub (FAKE money, no Kalshi login).

Owner, Dec 24 2026: "our other bot actually got up over 500 the other day maybe we need to just let that one do its thing but actually add
everything to it". cockpit/engine.py is run as it is on the Mac, with no window: plain "blend" unchanged, and "plus" (Blend + everything)
next to it. Both take $50 a round at Kalshi's order-book ask + fee, held to Kalshi's result. The Mac's +$469.65 is NOT carried over:
it was made on Kalshi's slow price list, which the program itself no longer counts.
State: bot/blend/state.json, summary: bot/blend/RESULTS.md.
"""
import asyncio, json, os, sys, threading, time, urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(os.environ.get("BLEND_DIR", ROOT / "bot" / "blend"))
os.environ["COCKPIT_PAPER"] = str(OUT / "state.json")
sys.path.insert(0, str(ROOT / "cockpit"))
import engine as M  # noqa: E402

RUN_SECS = int(os.environ.get("RUN_SECS", "20400"))
WARMUP = int(os.environ.get("WARMUP", "720"))  # no bets before 12 minutes of prices: the swing size needs 10, the order flow score 11 whole candles
NAMES = {"blend": "Blend (unchanged)", "plus": "Blend + everything"}


def kalshi_result(ticker):
    """'yes' / 'no' once Kalshi has settled the round, else None"""
    try:
        with urllib.request.urlopen(urllib.request.Request(M.KALSHI + ticker, headers={"User-Agent": "btc-paper-bot"}), timeout=10, context=M.TLS) as r:
            return (json.load(r).get("market") or {}).get("result") or None
    except Exception:
        return None


def waiting(paper, now):
    """(account, bet) for every bet Kalshi's own result has not settled yet: open across a restart, or scored on our own 60 s average"""
    out = []
    for name in ("spec", "lines", "blend", "plus"):
        a = paper[name]
        o = a["open"]
        out += [(a, t) for t in ([o] if o and now >= o["close"] + 60 else []) + [t for t in a["trades"][-20:] if not t.get("official")]]
    return out


def correct(paper, now, result=kalshi_result):
    """settles them on Kalshi's result"""
    changed, asked = False, {}
    for a, t in waiting(paper, now):
        r = asked.setdefault(t["ticker"], result(t["ticker"]))
        if r not in ("yes", "no"):
            continue
        won = (r == "yes") == (t["side"] == "YES")
        t.update(official=True, result="won" if won else "lost", pnl=round(t["count"] * ((1.0 if won else 0.0) - t["ask"] / 100 - M.fee(t["ask"] / 100)), 2))
        if t is a["open"]:
            t.setdefault("settle", None)
            a["trades"].append(t)
            a["open"] = None
        changed = True
    return changed


def line(trades):
    t = [x for x in trades if x.get("result") in ("won", "lost")]
    if not t:
        return "0 | | | $0.00 | | "
    won = sum(x["result"] == "won" for x in t)
    need = sum(x["ask"] / 100 + M.fee(x["ask"] / 100) for x in t) / len(t)
    half = len(t) // 2
    money = lambda v: f"${sum(x['pnl'] for x in v):+,.2f}"
    return f"{len(t)} | {won / len(t):.0%} | {need:.0%} | {money(t)} | {money(t[:half])} | {money(t[half:])}"


def indicators(votes):
    """which of the signals Blend + everything listens to are really there, so a missing one can't go unnoticed"""
    if not votes:
        return "**Indicators:** not read yet."
    on, off = [n for n, v in votes.items() if v is not None], [n for n, v in votes.items() if v is None]
    return f"**Indicators on at the last update ({len(on)} of {len(votes)}):** {', '.join(on) or 'none'}." + (f" **MISSING: {', '.join(off)}.**" if off else "")


def exits(trades):
    """the same Blend bets, each sold the first time the order book met the rule (else held), after both fees"""
    t = [x for x in trades if x.get("result") in ("won", "lost") and "exits" in x and x.get("exit") != "you"]
    out = ["## Cashing out: the same Blend bets, each way", "", "| Way | Bets | Ended ahead | Fake P&L | First half | Second half |", "|---|---|---|---|---|---|"]
    for rule in ["Hold to the end (what Blend does)", *(e[0] for e in M.EXITS)]:
        if not t:
            out.append(f"| {rule} | 0 | | $0.00 | | |"); continue
        p = [M.E.sold_pnl(x, x["exits"][rule]) if rule in x["exits"] else x["pnl"] for x in t]; half = len(p) // 2
        out.append(f"| {rule} | {len(p)} | {sum(v > 0 for v in p) / len(p):.0%} | ${sum(p):+,.2f} | ${sum(p[:half]):+,.2f} | ${sum(p[half:]):+,.2f} |")
    return out


def results(paper, votes=None, flip=None):
    blend = paper["blend"]["trades"]
    skips, off = set(paper["plus"].get("skips", [])), set(paper["plus"].get("off", []))
    skipped = [x for x in blend if x["ticker"] in skips]
    out = ["# Blend bot (fake money)", "", f"_Updated {datetime.now(timezone.utc):%a, %d %b %Y %H:%M} UTC_", "",
           "The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.", "",
           indicators(votes), *(["", f"Flip learner: {flip}."] if flip else []), "",
           "| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |", "|---|---|---|---|---|---|---|"]
    out += [f"| {label} | {line(paper[k]['trades'])} |" for k, label in NAMES.items()]
    out += ["", f"Rounds Blend bet that **Blend + everything skipped**: {len(skipped)}, and Blend made ${sum(x.get('pnl', 0) for x in skipped):+,.2f} on them. "
            "If that number is below zero, adding everything is helping."
            + (f" Blend + everything also sat out {len(off)} rounds because the 33 exchanges were off." if off else ""), "", *exits(blend), "", "## Last 20 bets", "", "| When (UTC) | Bot | Side | Paid | Result | P&L |", "|---|---|---|---|---|---|"]
    last = sorted([(x, NAMES[k]) for k in NAMES for x in paper[k]["trades"][-20:]], key=lambda q: -q[0]["at"])[:20]
    out += [f"| {datetime.fromtimestamp(x['at'], timezone.utc):%b %d %H:%M} | {label} | {x['side']} | {x['ask']:.0f}¢ | {x['result']} | ${x['pnl']:+,.2f} |" for x, label in last]
    return "\n".join(out) + "\n"


def write(E):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "RESULTS.md").write_text(results(E.paper, E.state.get("votes"), E.sig.flip_note if E.sig else None), encoding="utf-8")


async def run(E, secs):
    jobs = [asyncio.create_task(c) for c in (
        M.socket_loop("Coinbase", M.COINBASE, [{"type": "subscribe", "product_ids": ["BTC-USD"], "channels": ["matches", "level2_batch"]}], M.on_coinbase),
        M.socket_loop("Kraken perp", M.KRAKEN, [{"event": "subscribe", "feed": "trade", "product_ids": [M.PERP]}], M.on_kraken),
        M.kalshi_loop(), M.candle_loop(), M.beat())]
    threading.Thread(target=M.start_extra, args=(E,), daemon=True, name="extra").start()
    end, said, checked = time.time() + secs, 0.0, 0.0
    while time.time() < end:
        await asyncio.sleep(1)
        now = time.time()
        if now - checked >= 60:
            checked = now
            tickers = {t["ticker"] for _, t in waiting(E.paper, now)}  # ask Kalshi off the main loop, change the score on it
            found = await asyncio.to_thread(lambda: {k: kalshi_result(k) for k in tickers})
            if correct(E.paper, now, found.get):
                E.save_paper()
            write(E)
        if now - said >= 300:
            said = now
            errors = {k: v for k, v in E.errors.items() if v}
            print(f"{datetime.now(timezone.utc):%H:%M:%S} bets: " + ", ".join(f"{n} {len(E.paper[n]['trades'])}" for n in NAMES)
                  + f" | 33 exchanges: {'on' if E.extra and now - E.extra.at < 10 else 'OFF'}" + (f" | {errors}" if errors else ""), flush=True)
    for j in jobs:
        j.cancel()
    await asyncio.gather(*jobs, return_exceptions=True)
    write(E)


def main():
    E = M.E
    OUT.mkdir(parents=True, exist_ok=True)
    if correct(E.paper, time.time()):
        E.save_paper()
    E.quiet_until = time.time() + WARMUP
    write(E)
    asyncio.run(run(E, RUN_SECS))


if __name__ == "__main__":
    main()
