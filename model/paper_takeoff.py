"""Paper bot (FAKE money, no Kalshi login) running the TAKEOFF engine: the calls at the top of the owner's chart (/takeoff).

Owner, Dec 21 2026 11:58 PM CT: "The model I use I want to be the paper bot. Add it and merge" -> TAKEOFF REPLACES
Macro-Trend Apex V2 (model/paper_v2.py) in the paper bot. His ApexTakeoffEngine class is taken as is from
one-desktop/takeoff_finplot.py (one copy of his rules, nothing changed here), fed the way the page feeds it: every trade of the same 33
exchange markets at the global price, his evaluate_call() 10 times a second on Kalshi's live YES / NO order-book prices.
The chart's zones, VWAP and TP / SL are not part of his engine and are not traded here.

Bets, kept from the paper bot he had: $50 at Kalshi's real ask + taker fee, on a fresh $500; his FIRST call of a round
after its first minute is the bet (never 2 bets in one round); sell at the real bid at +60%, stop loss at -40% (both his, Dec 21 11:12-11:15 PM);
else held to Kalshi's own result.
State: bot/takeoff-paper/state.json, every bet: trades.jsonl there, summary: bot/RESULTS.md.
"""
import ast, json, math, os, sys, threading, time, urllib.request
from collections import deque
from datetime import datetime, timezone

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import paper_v2 as P  # the same broker: order-book buy / sell, fees, scoring on Kalshi's result
from paper_ensemble import current_round, iso_ts, record

ROOT = os.path.dirname(HERE)
P.OUT = OUT = os.path.join(ROOT, "bot", "takeoff-paper")
P.STATE, P.TRADES = os.path.join(OUT, "state.json"), os.path.join(OUT, "trades.jsonl")
V2_STATE = os.path.join(ROOT, "bot", "v2", "state.json")
END = time.time() + int(os.environ.get("RUN_SECS", "20400"))
TAKE, STOP = P.TAKE, P.STOP
# no bet in the first minute of a round: calls there are often fake (owner, Dec 22 2026 for the chart's practice trade, and Dec 24: "it shouldn't
# take a bet at the start of a round"). The engine still makes its call; the first one after the minute is the round's bet.
OPEN_WAIT = 60


def engine_class():
    """his class out of the desktop app's file (importing that file would need a screen)"""
    src = open(os.path.join(ROOT, "one-desktop", "takeoff_finplot.py"), encoding="utf-8").read()
    node = next(n for n in ast.parse(src).body if isinstance(n, ast.ClassDef) and n.name == "ApexTakeoffEngine")
    g = {"np": np, "deque": deque, "datetime": datetime, "timezone": timezone, "time": time, "speak_fast": lambda m: None}
    exec(compile(ast.Module([node], []), "takeoff_finplot.py", "exec"), g)
    return g["ApexTakeoffEngine"]


def global_px(last, now):
    """the page's globalPx(): mean of every market that traded in the last 10 s, 0.3%+ outliers left out"""
    xs = sorted(p for p, at in list(last.values()) if now - at < 10)
    if not xs:
        return None
    med = xs[len(xs) // 2]
    ok = [x for x in xs if abs(x / med - 1) < 0.003]
    return sum(ok) / len(ok)


def load():
    try:
        with open(P.STATE) as f:
            return json.load(f)
    except FileNotFoundError:
        pass
    s = {**P.fresh(), "engine": "takeoff"}
    try:
        with open(V2_STATE) as f:
            v = json.load(f)
        s["before_v2"] = {**record(v.get("done", [])), "balance": v.get("balance"), "open": len(v.get("open", []))}
        for k in ("before_ensemble", "before_30"):
            if v.get(k):
                s[k] = v[k]
    except Exception:
        pass
    return s


def write_results(s):
    done = s["done"]; won = sum(1 for t in done if t["won"]); pnl = sum(t["pnl"] for t in done)
    L = ["# 📄 Paper bot results (fake money)", "", f"_Updated {time.strftime('%a, %d %b %Y %H:%M:%S GMT', time.gmtime())}_", "",
         "**Model (since Dec 22, 2026): TAKEOFF**, the engine that makes the calls at the top of the /takeoff chart, on Kalshi's 15-minute rounds. "
         "Its first call of a round after the first minute (no first-minute bets since Dec 24) = a $50 bet at Kalshi's real ask plus the fee; **sells at +60%, stop loss at -40%**, otherwise held to Kalshi's result. One bet a round.", "",
         f"**Paper balance:** ${s['balance']:.2f} (started ${P.START_BALANCE:.0f}) · **Settled bets:** {len(done)} · **Won:** {won}"
         + (f" ({won / len(done):.0%})" if done else "") + f" · **P&L:** ${pnl:+.2f}", "",
         f"Bets: {s['calls']} · sold early: {sum('sold' in t for t in done)} · calls skipped (already a bet that round, or no price): {s['skipped']} · errors: {s['errors']} · open bets: {len(s['open'])}", ""]
    kinds = {}
    for t in done:
        w = t["why"]; k = "whale" if w.startswith("WHALE") else "sweep" if "SWEEP" in w else "takeoff surge"
        d = kinds.setdefault(k, [0, 0, 0.0]); d[0] += 1; d[1] += bool(t["won"]); d[2] += t["pnl"]
    L += [f"- {k}: {n} bets, {w} won, ${p:+.2f}" for k, (n, w, p) in kinds.items()]
    if done or s["open"]:
        L += ["", "| When (UTC) | Round | Call | Side | Price | Time left | Result | P&L |", "|---|---|---|---|---|---|---|---|"]
        for t in list(reversed(s["open"])) + list(reversed(done[-20:])):
            res = "open" if "pnl" not in t else f"sold @ {t['sold']}¢" if "sold" in t else "won" if t["won"] else "lost"
            L.append(f"| {time.strftime('%m-%d %H:%M', time.gmtime(t['at']))} | {t['ticker'].split('-')[1]} | {t['why'].split(' -> ')[0]} | {t['side']} | {t['price']}¢ | "
                     f"{t['secs_left'] // 60}:{t['secs_left'] % 60:02d} | {res} | {'$%+.2f' % t['pnl'] if 'pnl' in t else ''} |")
    L += ["", "## Before"]
    for k, name in (("before_v2", "Macro-Trend Apex V2, $500 account"), ("before_ensemble", "Ensemble model, $500 account"), ("before_30", "Ensemble model, $30 account")):
        b = s.get(k)
        if b and b.get("bets"):
            L.append(f"- {name}: {b['bets']} bets · {b['won']} won ({b['won'] / b['bets']:.0%}) · P&L ${b['pnl']:+.2f}")
    with open(P.RESULTS, "w") as f:
        f.write("\n".join(L) + "\n")


P.write_results = write_results


def manage(s, ticker, bid_of):
    """+60% sell / -40% stop on this round's open bet; bid_of(side) = the bid just read from the order book"""
    for t in [x for x in s["open"] if x["ticker"] == ticker]:
        bid, target, stop = bid_of(t["side"]), math.ceil(t["price"] * TAKE), math.floor(t["price"] * STOP + 1e-9)
        if bid and target <= 99 and bid >= target:
            P.sell(s, t, f"+60% PROFIT: paid {t['price']}c, bid {bid}c"); P.save(s)
        elif bid and bid <= stop:
            P.sell(s, t, f"STOP LOSS -40%: paid {t['price']}c, bid {bid}c"); P.save(s)


def step(eng, lock, s, px, rnd, q, now):
    """one 0.1 s look: his evaluate_call() on Kalshi's prices; a new call = the round's bet"""
    fresh = q.get("ticker") == rnd["ticker"] and now - q.get("at", 0) < 8  # like the page: prices older than 8 s don't count
    yb, nb = (q.get("yb"), q.get("nb")) if fresh else (None, None)
    ya, na = (100 - nb if nb else None), (100 - yb if yb else None)
    spread = ya - yb if ya and yb else 99
    with lock:
        eng._update_metrics(px)
        before = eng.last_call_ts
        eng.evaluate_call(px, rnd["close"] - now, ya or 0, na or 0, spread)
        call = (eng.chart_markers[-1][2], eng.signal_reason) if eng.last_call_ts != before else None
    if call and now - (rnd["close"] - 900) < OPEN_WAIT:
        print(P.now_s(), f"call {call[0]} not bet: first {OPEN_WAIT} s of the round", flush=True)
    elif call:
        if P.buy(s, "YES" if call[0] == "LONG" else "NO", rnd["ticker"], rnd["close"], rnd["strike"], call[1]):
            P.save(s)
    return call


def snapshot(s, q, feeds):
    """what the PAPER BOT box on /takeoff shows (owner, Dec 22: "put it on a bot I can see")"""
    done, opened = list(s["done"]), list(s["open"])
    keys = ("at", "close", "side", "price", "count", "pnl", "won", "sold", "why")
    live = lambda t: {"YES": q.get("yb"), "NO": q.get("nb")}[t["side"]] if q.get("ticker") == t["ticker"] and time.time() - q.get("at", 0) < 15 else None
    return {"balance": s["balance"], "start": P.START_BALANCE, "bets": len(done), "won": sum(bool(t["won"]) for t in done), "pnl": round(sum(t["pnl"] for t in done), 2),
            "feeds": feeds, "errors": s["errors"], "until": int(END), "before": s.get("before_v2"),
            "open": [{**{k: t.get(k) for k in keys}, "bid": live(t), "target": math.ceil(t["price"] * TAKE), "stop": math.floor(t["price"] * STOP + 1e-9)} for t in opened],
            "last": [{k: t.get(k) for k in keys} for t in reversed(done[-8:])]}


def post_loop(s, q, feeds):
    """sends the snapshot to the site: at once when a bet opens or closes, every 5 s with an open bet, else every 20 s. Never touches the bets."""
    tok, tok_at, sent, seen, said = None, 0.0, 0.0, None, 0.0
    while True:
        time.sleep(1)
        try:
            now, key = time.time(), (len(s["open"]), s["calls"], len(s["done"]), s["balance"])
            if key == seen and now - sent < (5 if s["open"] else 20):
                continue
            if not tok or now - tok_at > 240:  # GitHub's sign-in lasts a few minutes
                tok, tok_at = P.github_token(), now
            body = json.dumps({"at": int(now * 1000), "ok": True, "paper": snapshot(s, dict(q), feeds())}).encode()
            req = urllib.request.Request(P.BASE + "/model/post?name=paper", data=body, method="POST",
                                         headers={"Authorization": "Bearer " + tok, "Content-Type": "application/json", "User-Agent": "btc-paper-bot"})
            with urllib.request.urlopen(req, timeout=15):
                pass
            sent, seen = now, key
        except Exception as e:
            tok = None
            if time.time() - said > 600:
                said = time.time(); print(P.now_s(), "couldn't send to the site:", str(e)[:120], flush=True)
            time.sleep(15)


def seed(eng, lock):
    req = urllib.request.Request("https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60", headers={"User-Agent": "btc-paper-bot"})
    with urllib.request.urlopen(req, timeout=15) as r:
        rows = json.load(r)
    with lock:
        live = list(eng.candles_1m)
        old = [{"t": int(x[0]), "l": x[1], "h": x[2], "o": x[3], "c": x[4], "v": x[5]} for x in reversed(rows)]
        eng.seed_1m_candles([c for c in old if not live or c["t"] < live[0]["t"]] + live)
    print(P.now_s(), len(rows), "one-minute candles loaded", flush=True)


def main():
    import aggr_feeds as A
    s = load(); P.save(s)
    eng, lock, rnd, q = engine_class()(), threading.Lock(), {}, {}
    print("TAKEOFF paper bot: balance", s["balance"], "| open bets:", len(s["open"]), flush=True)

    def on_trade(name, kind, p, btc, buy, t):
        px = global_px(A.S["last"], time.time())
        if px:
            with lock:
                eng.on_trade(px, p * btc / px, buy, t)

    def market():  # the open round + its order book, off the engine's loop
        while True:
            try:
                now = time.time()
                if not rnd or now >= rnd["close"]:
                    m = current_round()
                    if m and iso_ts(m["close_time"]) - now <= 900:
                        rnd.update(ticker=m["ticker"], close=iso_ts(m["close_time"]), strike=float(m.get("floor_strike") or 0))
                if rnd and now < rnd["close"]:
                    tk = rnd["ticker"]; yb, nb = P.book(tk)
                    q.clear(); q.update(ticker=tk, yb=yb, nb=nb, at=time.time())
            except Exception as e:
                print(P.now_s(), "Kalshi read failed:", str(e)[:120], flush=True); time.sleep(3)
            time.sleep(1)

    for i in range(10):
        try:
            seed(eng, lock); break
        except Exception as e:
            print("candles not loaded yet:", str(e)[:120], flush=True); time.sleep(10)
    A.start(on_trade)
    threading.Thread(target=market, daemon=True).start()
    threading.Thread(target=post_loop, args=(s, q, lambda: len(A.live())), daemon=True).start()
    chk = settle_at = note = 0.0
    while time.time() < END:
        time.sleep(0.1)
        now = time.time()
        try:
            r, k = dict(rnd), dict(q); px = global_px(A.S["last"], now)
            if px and r and now < r["close"]:
                step(eng, lock, s, px, r, k, now)
            if r and k.get("ticker") == r["ticker"] and k.get("at", 0) != chk and now < r["close"]:
                chk = k["at"]; manage(s, r["ticker"], lambda side: k["yb"] if side == "YES" else k["nb"])
            if now - settle_at > 20:
                settle_at = now; n = len(s["open"]); P.settle(s)
                if len(s["open"]) != n:
                    P.save(s)
            if now - note > 600:
                note = now
                print(P.now_s(), f"alive: {len(A.live())}/33 feeds, px {px and round(px, 2)}, round {r.get('ticker')}, YES bid {k.get('yb')} NO bid {k.get('nb')}, consensus UP {eng.consensus_up_pct:.0f}%, balance {s['balance']}", flush=True)
        except Exception as e:
            s["errors"] += 1
            print(P.now_s(), "step failed:", type(e).__name__, str(e)[:160], flush=True); time.sleep(3)
    P.settle(s); P.save(s)


if __name__ == "__main__":
    main()
