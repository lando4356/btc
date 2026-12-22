#!/usr/bin/env python3
"""Live paper test of the owner's ApexTakeoffEngine on KALSHI's 15-minute BTC market (owner, Dec 21 2026 6:08 PM CT:
"Run this chart on a paper bot also", right after TAKEOFF got its Kalshi switch: "Put on kalshi price").

Same engine and the same 33-exchange feeds as the TAKEOFF page / desktop app (takeoff_finplot.py + one_finplot.py), with
the page's Kalshi mode: every 2 s the open KXBTC15M market from the site's /k (Kalshi's live order book, no key); his
engine's price checks (32-78c, spread <= 4c) use Kalshi's YES (LONG) / NO (SHORT) prices. Every call = a FAKE $50 bet at
that moment's Kalshi ask: whole contracts (as many as $50 buys), held to the end (his engine has no sell rule), scored on
Kalshi's own result for the round (/kr). P&L before and after Kalshi's taker fee (0.07 x contracts x price x (1 - price),
rounded up to the cent). Results: bot/takeoff-kalshi/. No keys, no real money, nothing is traded.
"""
import json, math, os, sys, threading, time

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import takeoff_finplot as T

B, ENG = T.B, T.ENG
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "bot", "takeoff-kalshi")
CALLS, RESULTS = os.path.join(OUT, "calls.jsonl"), os.path.join(OUT, "RESULTS.md")
END = time.time() + int(os.environ.get("RUN_SECS", "20400"))
SITE = os.environ.get("SITE", "https://btc.landomando-2020.workers.dev")
BET = 50.0
K = {"start": 0, "ticker": "", "strike": None, "yb": None, "ya": None, "nb": None, "na": None, "at": 0.0}


def iso(s):
    from datetime import datetime
    return int(datetime.fromisoformat(str(s).replace("Z", "+00:00")).timestamp())


def num(v):
    try:
        return float(v) if v not in (None, "") else None
    except (TypeError, ValueError):
        return None


def kalshi_loop():
    """the open KXBTC15M market + its live order-book prices, every 2 s (the page's Kalshi mode)"""
    while True:
        try:
            m = B.requests.get(SITE + "/k", timeout=6).json()
            if m.get("ticker") and m.get("open_time"):
                K.update(start=iso(m["open_time"]), ticker=m["ticker"], strike=num(m.get("floor_strike")),
                         yb=num(m.get("yes_bid_dollars")), ya=num(m.get("yes_ask_dollars")),
                         nb=num(m.get("no_bid_dollars")), na=num(m.get("no_ask_dollars")), at=time.time())
        except Exception:
            pass
        time.sleep(2)


def kalshi_fee(contracts, p):
    return math.ceil(round(0.07 * contracts * p * (1 - p) * 100, 6)) / 100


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
        d = kinds.setdefault(k, [0, 0, 0.0, 0.0]); d[0] += 1; d[1] += c["won"]; d[2] += c["pnl"]; d[3] += c["pnl_net"]
    half = len(done) // 2
    h1, h2 = sum(c["pnl_net"] for c in done[:half]), sum(c["pnl_net"] for c in done[half:])
    lines = ["# TAKEOFF engine on Kalshi — live paper test (KXBTC15M)", "",
             "The owner's ApexTakeoffEngine as on the TAKEOFF page in Kalshi mode. Every call = a FAKE $50 bet at that moment's "
             "Kalshi ask (LONG = YES, SHORT = NO; whole contracts), held to the end (the engine has no sell rule), scored on "
             "Kalshi's result. After fees = minus Kalshi's taker fee (0.07 · contracts · p · (1−p), rounded up to the cent).", "",
             f"**Calls scored:** {len(done)} · **won:** {len(won)} ({(len(won) / len(done) * 100 if done else 0):.0f}%) · "
             f"**P&L before fees:** ${gross:+.2f} · **after fees:** ${net:+.2f} · open: {len(calls) - len(done)}", "",
             f"**After fees, first half of the calls:** ${h1:+.2f} · **second half:** ${h2:+.2f} "
             "(a strategy only counts as working with 100+ calls and a profit after fees in both halves)", "",
             "| kind | calls | won | P&L before fees | after fees |", "|---|---|---|---|---|"]
    for k, (n, w, p, q) in kinds.items():
        lines.append(f"| {k} | {n} | {w} ({w / n * 100:.0f}%) | ${p:+.2f} | ${q:+.2f} |")
    lines += ["", "| time (UTC) | market | call | paid | result | P&L after fees |", "|---|---|---|---|---|---|"]
    for c in reversed(calls[-200:]):
        res = "open" if c.get("won") is None else ("won" if c["won"] else "lost")
        lines.append(f"| {time.strftime('%m-%d %H:%M:%S', time.gmtime(c['at']))} | {c['ticker']} | {c['tag']} → BUY {c['side']} | "
                     f"{c['cents']}¢ | {res} | {'' if c.get('pnl_net') is None else '$%+.2f' % c['pnl_net']} |")
    with open(RESULTS, "w") as f:
        f.write("\n".join(lines) + "\n")


def result(ticker):
    """'yes' / 'no' once Kalshi has settled the market, else None"""
    j = B.requests.get(SITE + "/kr", params={"ticker": ticker}, timeout=8).json()
    r = str(j.get("result") or "").lower()
    return r if r in ("yes", "no") else None


def main():
    calls = load(); save(calls)
    B.HOOKS.append(T.on_trade)
    B.start_feeds()
    for f in (B.rest_loop, B.sample_loop, kalshi_loop):
        threading.Thread(target=f, daemon=True).start()
    T.seed()
    print("takeoff kalshi test: started; open calls from before:", sum(1 for c in calls if c.get("won") is None), flush=True)
    last_call, last_settle, last_note = ENG.last_call_ts, 0.0, 0.0
    while time.time() < END:
        time.sleep(0.1)
        now = time.time(); r0 = int(now // 900) * 900
        if B.S["px"] is None or K["start"] != r0 or now - K["at"] > 8:
            continue  # no Kalshi prices for this round right now (like the page: no prices = no call)
        c = lambda v: None if v is None else round(v * 100)
        sp = (c(K["ya"]) - c(K["yb"])) if K["ya"] is not None and K["yb"] is not None else 99
        left = r0 + 900 - now
        with T.ELOCK:
            ENG._update_metrics(B.S["px"])
            if ENG.active_signal == "WAIT":
                ENG.signal_reason = "Watching for large buys/sells & takeoff flow..."
            ENG.evaluate_call(B.S["px"], left, c(K["ya"]) or 0, c(K["na"]) or 0, sp)
            new = ENG.last_call_ts != last_call
            if new:
                last_call = ENG.last_call_ts; ts, px, side, tag = ENG.chart_markers[-1]
        if new:
            up = side == "LONG"; cents = c(K["ya"] if up else K["na"]); p = cents / 100
            n = int(BET // p); cost = round(n * p, 2)
            calls.append({"at": int(ts), "ticker": K["ticker"], "start": r0, "side": "YES" if up else "NO", "cents": cents, "tag": tag,
                          "btc": round(px, 2), "strike": K["strike"], "secs_left": int(left), "contracts": n, "cost": cost,
                          "fee": kalshi_fee(n, p), "reason": ENG.signal_reason, "won": None, "pnl": None, "pnl_net": None})
            print(time.strftime("%H:%M:%S"), "CALL", ENG.signal_reason, f"({int(left)}s left, {K['ticker']})", flush=True)
            save(calls)
        if now - last_settle > 30:
            last_settle = now
            for x in [x for x in calls if x["won"] is None and now > x["start"] + 900 + 60]:
                try:
                    w = result(x["ticker"])
                except Exception:
                    w = None
                if w:
                    x["won"] = w == x["side"].lower()
                    x["pnl"] = round((x["contracts"] if x["won"] else 0) - x["cost"], 2); x["pnl_net"] = round(x["pnl"] - x["fee"], 2)
                    print(time.strftime("%H:%M:%S"), "settled", x["ticker"], x["side"], "won" if x["won"] else "lost", f"{x['pnl_net']:+.2f}", flush=True)
                    save(calls)
        if now - last_note > 600:
            last_note = now
            live = sum(1 for k in B.VENUES if now - B.S["feeds"].get(k, 0) < 30)
            print(time.strftime("%H:%M:%S"), f"alive: {live}/{len(B.VENUES)} feeds, Kalshi {K['ticker'] or '—'} YES {c(K['ya'])}c NO {c(K['na'])}c, "
                  f"consensus UP {ENG.consensus_up_pct:.0f}%, {len(calls)} calls so far", flush=True)
    save(calls)


if __name__ == "__main__":
    main()
