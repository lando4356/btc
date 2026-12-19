#!/usr/bin/env python3
"""Live paper test of the owner's ApexTakeoffEngine on Polymarket's 15-minute BTC market (owner, Dec 19 10:27 AM:
"Can you test it and see if it works").

Runs exactly what the TAKEOFF desktop app runs (takeoff_finplot.py: his engine + one_finplot.py's exchange feeds and
Polymarket round), without the window, on GitHub's computers. Every call his engine makes = a FAKE $50 bet at that
moment's Polymarket ask for that side (LONG = Up, SHORT = Down), held to the end (his engine has no sell rule), scored
on Polymarket's own result for the round. P&L is shown before fees and after a taker fee of 0.07 x price x (1 - price)
per share (the curve ONE uses). Results: bot/takeoff/calls.jsonl + bot/takeoff/RESULTS.md. No keys, no real money.
"""
import json, os, sys, threading, time

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import takeoff_finplot as T

B, ENG = T.B, T.ENG
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "bot", "takeoff")
CALLS, RESULTS = os.path.join(OUT, "calls.jsonl"), os.path.join(OUT, "RESULTS.md")
END = time.time() + int(os.environ.get("RUN_SECS", "20400"))
BET = 50.0


def load():
    try:
        return [json.loads(l) for l in open(CALLS) if l.strip()]
    except FileNotFoundError:
        return []


def save(calls):
    os.makedirs(OUT, exist_ok=True)
    with open(CALLS, "w") as f:
        for c in calls:
            f.write(json.dumps(c) + "\n")
    done = [c for c in calls if c.get("won") is not None]
    won = [c for c in done if c["won"]]
    gross = sum(c["pnl"] for c in done); net = sum(c["pnl_net"] for c in done)
    kinds = {}
    for c in done:
        k = "whale" if c["tag"].startswith("WHALE") else "sweep" if "SWEEP" in c["tag"] else "takeoff"
        d = kinds.setdefault(k, [0, 0, 0.0]); d[0] += 1; d[1] += c["won"]; d[2] += c["pnl"]
    lines = ["# TAKEOFF engine — live paper test (Polymarket BTC 15-minute)", "",
             "The owner's ApexTakeoffEngine as in the TAKEOFF desktop app / page. Every call = a FAKE $50 bet at that moment's "
             "Polymarket ask (LONG = Up, SHORT = Down), held to the end (the engine has no sell rule), scored on Polymarket's result.", "",
             f"**Calls scored:** {len(done)} · **won:** {len(won)} ({(len(won) / len(done) * 100 if done else 0):.0f}%) · "
             f"**P&L before fees:** ${gross:+.2f} · **after a 0.07·p·(1−p) taker fee:** ${net:+.2f} · open: {len(calls) - len(done)}", "",
             "| kind | calls | won | P&L before fees |", "|---|---|---|---|"]
    for k, (n, w, p) in kinds.items():
        lines.append(f"| {k} | {n} | {w} | ${p:+.2f} |")
    lines += ["", "| time (UTC) | round | call | paid | result | P&L |", "|---|---|---|---|---|---|"]
    for c in reversed(calls[-200:]):
        res = "open" if c.get("won") is None else ("won" if c["won"] else "lost")
        lines.append(f"| {time.strftime('%m-%d %H:%M:%S', time.gmtime(c['at']))} | {c['slug'][-10:]} | {c['tag']} → BUY {c['side']} | "
                     f"{c['cents']}¢ | {res} | {'' if c.get('pnl') is None else '$%+.2f' % c['pnl']} |")
    with open(RESULTS, "w") as f:
        f.write("\n".join(lines) + "\n")


def winner(slug):
    """'Up' / 'Down' once Polymarket has settled the round, else None"""
    ev = B.requests.get("https://gamma-api.polymarket.com/events", params={"slug": slug}, timeout=8).json()
    m = ev[0]["markets"][0] if ev and ev[0].get("markets") else None
    if not m:
        return None
    pj = lambda x: json.loads(x) if isinstance(x, str) else x
    outs, prices = pj(m.get("outcomes")) or [], [float(p) for p in (pj(m.get("outcomePrices")) or [])]
    if len(prices) == 2 and sorted(prices) == [0.0, 1.0]:
        return outs[prices.index(1.0)]
    return None


def main():
    calls = load(); save(calls)
    B.HOOKS.append(T.on_trade)
    B.start_feeds()
    for f in (B.rest_loop, B.market_loop, B.sample_loop, B.clob_loop):
        threading.Thread(target=f, daemon=True).start()
    T.seed()
    print("takeoff test: started; open calls from before:", sum(1 for c in calls if c.get("won") is None), flush=True)
    last_call, last_settle, last_note = ENG.last_call_ts, 0.0, 0.0
    while time.time() < END:
        time.sleep(0.1)
        now = time.time(); mk = B.S["mk"]; u = mk.get("up") or {}; d = mk.get("down") or {}
        if B.S["px"] is None or not mk.get("slug") or mk.get("start") != int(now // 900) * 900:
            continue
        c = lambda v: None if v is None else round(v * 100)
        sp = (c(u.get("ask")) - c(u.get("bid"))) if u.get("ask") is not None and u.get("bid") is not None else 99
        left = mk["start"] + 900 - now
        with T.ELOCK:
            ENG._update_metrics(B.S["px"])
            if ENG.active_signal == "WAIT":
                ENG.signal_reason = "Watching for large buys/sells & takeoff flow..."
            ENG.evaluate_call(B.S["px"], left, c(u.get("ask")) or 0, c(d.get("ask")) or 0, sp)
            new = ENG.last_call_ts != last_call
            if new:
                last_call = ENG.last_call_ts; ts, px, side, tag = ENG.chart_markers[-1]
        if new:
            up = side == "LONG"; cents = c((u if up else d).get("ask")); p = cents / 100
            shares = BET / p
            calls.append({"at": int(ts), "slug": mk["slug"], "side": "UP" if up else "DOWN", "cents": cents, "tag": tag, "btc": round(px, 2),
                          "beat": B.S["ptb"][1], "secs_left": int(left), "shares": round(shares, 2), "fee": round(0.07 * p * (1 - p) * shares, 2),
                          "reason": ENG.signal_reason, "won": None, "pnl": None, "pnl_net": None})
            print(time.strftime("%H:%M:%S"), "CALL", ENG.signal_reason, f"({int(left)}s left)", flush=True)
            save(calls)
        if now - last_settle > 30:
            last_settle = now
            for x in [x for x in calls if x["won"] is None and now > int(x["slug"].split("-")[-1]) + 900 + 60]:
                try:
                    w = winner(x["slug"])
                except Exception:
                    w = None
                if w:
                    x["won"] = w.upper() == x["side"]
                    x["pnl"] = round((x["shares"] if x["won"] else 0) - BET, 2); x["pnl_net"] = round(x["pnl"] - x["fee"], 2)
                    print(time.strftime("%H:%M:%S"), "settled", x["slug"], x["side"], "won" if x["won"] else "lost", f"{x['pnl']:+.2f}", flush=True)
                    save(calls)
        if now - last_note > 600:
            last_note = now
            live = sum(1 for k in B.VENUES if now - B.S["feeds"].get(k, 0) < 30)
            print(time.strftime("%H:%M:%S"), f"alive: {live}/{len(B.VENUES)} feeds, consensus UP {ENG.consensus_up_pct:.0f}%, {len(calls)} calls so far", flush=True)
    save(calls)


if __name__ == "__main__":
    main()
