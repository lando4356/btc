"""Paper bot (FAKE money, no Kalshi login) running the owner's MACRO-TREND APEX V2 (kalshi_macro_apex_v2.py).

Owner, Dec 18: "plug in the new script to that one and make it where it can only bet under 10 mins ... And no bets
after 3 mins. Only for the paper bot not the page" -> V2 REPLACES the 15-minute ensemble model in the paper bot.

His file is not in this public repo: it's the same file the phone page's APEX box runs, handed only to our signed
GitHub workflows through /model/code?name=apex, saved as model/_paper_v2.py (never committed) and run as he sent it,
with ONE change, the owner's paper-bot rule: his call window "30 s to 14 min left" becomes "3 to 10 min left"
(PAPER_WINDOW below, swapped in by exact text; the page's APEX box keeps his 30 s - 14 min).

What runs is his own loop: his candle warm-up, his five feeds and step_macro_apex_v2() every 0.15 s. His engine makes
at most ONE call per round. When it does ("🎯 MACRO CALL: BUY YES/NO"), this paper-buys that side at Kalshi's real ask
from the order book right then ($50 a bet on a fresh $500 paper balance, plus Kalshi's taker fee) and tells his engine
"I bought" (his y / n key), so his own sell rules run: when his 5-second SELL countdown reaches EXECUTE (+20c profit,
or the whole 15-minute trend broken across the strike), it paper-sells at Kalshi's real bid (his c key). Otherwise the
bet is held to the end and scored on Kalshi's own result. Never more than one bet per round (also across runs).
Since Dec 19 9:25 AM CT (owner: "Make it buy when consensus hits 60 percent in same direction that model thinks when
it's 45 percent down or 55 percent up only. And hold 75 percent profit"): his V2 engine still runs as sent, but the
paper bot no longer bets on its round call or sells on its EXECUTE SELL. It buys (once a round, 10 to 3 min left) when
his V2 consensus (p_apex, the UP % / DOWN % of the page's APEX strip) is 60%+ for a side AND the MODEL bot (his 15-min
model, its latest P(Up) from the site's /model/latest, under 5 min old) agrees: P(Up) 55%+ for YES, 45% or less for NO.
It then holds: sells only once the bid is 75% over what it paid (e.g. bought 40c -> sells at 70c), otherwise to the
end (so a bet bought at 57c or more is always held to Kalshi's result).
Since Dec 19 9:48 AM CT (owner: "Only buy 55 percent and below. Actually make it buy any time that consensus hits 80
percent and hold till 30 percent profit"): it buys any time in the round (30 s+ left) when V2's consensus is 80%+ for a
side and that side's ask is 55c or less, once a round; no MODEL check, no 10-3 min window. It sells at the bid once it is
30% over what it paid (e.g. bought 50c -> sells at 65c), otherwise holds to Kalshi's result.
Since Dec 21 11:12 PM CT (owner: "sell at 60 percent"): it sells at 60% over what it paid instead of 30% (e.g. bought
50c -> sells at 80c, 55c -> 88c). What it buys is unchanged (consensus 80%+, the MODEL bot agreeing, 55c or less).
Same night, 11:15 PM CT (owner: "And a stop loss"): it also sells once the bid is 40% under what it paid (e.g. bought
50c -> cut at 30c). 40% was the least-losing stop with the 60% target in a replay of its 44 consensus bets on Kalshi's
1-minute prices (about -$235, vs about -$462 with no stop: still a losing record, small sample).
State: bot/v2/state.json, every bet: bot/v2/trades.jsonl, summary: bot/RESULTS.md. The ensemble model's accounts
stay as their own lines on the results page ("before").
"""
import asyncio, io, json, math, os, sys, time, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paper_ensemble import BASE, API, github_token, kalshi, iso_ts, fee, record  # same site, same Kalshi helpers

END = time.time() + int(os.environ.get("RUN_SECS", "20400"))
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "bot", "v2")
STATE, TRADES, RESULTS = os.path.join(OUT, "state.json"), os.path.join(OUT, "trades.jsonl"), os.path.join(ROOT, "bot", "RESULTS.md")
ENS_STATE = os.path.join(ROOT, "bot", "ensemble", "state.json")
CODE_PATH = os.path.join(HERE, "_paper_v2.py")
START_BALANCE, BET_DOLLARS = 500.0, 50.0
CONS_MIN, MAX_ASK, TAKE, MIN_LEFT = 0.80, 55, 1.60, 30  # owner, Dec 19 9:48 AM: consensus 80%+, pay 55c or less; Dec 21 11:12 PM: sell at +60% (was +30%)
STOP = 0.60  # owner, Dec 21 11:15 PM: "And a stop loss" -> cut at the bid once it is 40% under the price paid
MODEL_UP, MODEL_DOWN = 55.0, 45.0  # owner, Dec 19 1:43 PM: "only apex consensus and 44 or 55 from the other bot" -> MODEL must agree again
MODEL = {"pUp": None, "at": 0.0}
HIS_WINDOW = "elif 30.0 <= t_rem <= 840.0 and state.calls_this_round < MAX_CALLS_PER_ROUND:"
PAPER_WINDOW = "elif 180.0 <= t_rem <= 600.0 and state.calls_this_round < MAX_CALLS_PER_ROUND:  # PAPER BOT (owner): bets only with 10 to 3 min left"


def fetch_code():
    req = urllib.request.Request(BASE + "/model/code?name=apex", headers={"Authorization": "Bearer " + github_token(), "User-Agent": "btc-paper-v2"})
    with urllib.request.urlopen(req, timeout=30) as r:
        code = r.read().decode()
    with open(CODE_PATH, "w") as f:
        f.write(code)
    print("V2 code downloaded:", len(code), "bytes", flush=True)


def load_engine(path=CODE_PATH):
    src = open(path, encoding="utf-8").read()
    if "step_macro_apex_v2" not in src:
        sys.exit("the apex file on the site is not Macro-Trend Apex V2")
    if src.count(HIS_WINDOW) != 1:
        sys.exit("couldn't find his call window (30 s - 14 min) to set the paper bot's 3 - 10 min")
    src = src.replace(HIS_WINDOW, PAPER_WINDOW)
    g = {"__name__": "paper_v2_engine", "__file__": path}
    exec(compile(src, path, "exec"), g)
    try:
        from rich.console import Console
        g["console"] = Console(file=io.StringIO())  # his screen and beeps go nowhere
    except ImportError:  # only in the no-network check, which fakes his engine
        pass
    return g


def book(ticker):
    """Best (YES bid, NO bid) in cents from Kalshi's order book (asks: YES = 100 - NO bid, NO = 100 - YES bid)."""
    b = kalshi(f"/markets/{ticker}/orderbook")
    fp = b.get("orderbook_fp") or {}
    if fp:
        yes = [round(float(p) * 100) for p, q in (fp.get("yes_dollars") or []) if float(q) > 0]
        no = [round(float(p) * 100) for p, q in (fp.get("no_dollars") or []) if float(q) > 0]
    else:
        ob = b.get("orderbook") or {}
        yes = [int(p) for p, q in (ob.get("yes") or []) if float(q) > 0]
        no = [int(p) for p, q in (ob.get("no") or []) if float(q) > 0]
    return (max(yes) if yes else None), (max(no) if no else None)


def ask_for(side, ticker):
    yb, nb = book(ticker)
    opp = nb if side == "YES" else yb
    return 100 - opp if opp else None


def bid_for(side, ticker):
    yb, nb = book(ticker)
    return yb if side == "YES" else nb


def fresh():
    return {"engine": "macro-apex-v2", "balance": START_BALANCE, "bet_dollars": BET_DOLLARS, "open": [], "done": [],
            "calls": 0, "skipped": 0, "errors": 0, "since": int(time.time())}


def load():
    try:
        with open(STATE) as f:
            return json.load(f)
    except Exception:
        pass
    s = fresh()
    try:  # the ensemble model's $500 account (and its $30 account before that) stay on the results page as "before"
        with open(ENS_STATE) as f:
            e = json.load(f)
        s["before_ensemble"] = {**record(e.get("done", [])), "balance": e.get("balance"), "open": len(e.get("open", [])), "until": int(time.time())}
        if e.get("before"):
            s["before_30"] = e["before"]
    except Exception:
        pass
    return s


def save(s):
    os.makedirs(OUT, exist_ok=True)
    s["done"] = s["done"][-500:]
    with open(STATE, "w") as f:
        json.dump(s, f, indent=1)
    write_results(s)


def log_trade(t):
    os.makedirs(OUT, exist_ok=True)
    with open(TRADES, "a") as f:
        f.write(json.dumps(t) + "\n")


def now_s():
    return time.strftime("%H:%M:%S")


def buy(s, side, ticker, close, strike, why):
    """His round call -> paper bet at Kalshi's real ask (order book), $50 of contracts + taker fee."""
    if any(t["ticker"] == ticker for t in s["open"] + s["done"][-5:]):
        s["skipped"] += 1
        print(now_s(), f"call {side} skipped: already a bet this round", flush=True)
        return None
    price = ask_for(side, ticker)
    if not price or price >= 99:
        s["skipped"] += 1
        print(now_s(), f"call {side} skipped: no sellers at a usable price", flush=True)
        return None
    count = max(1, int(BET_DOLLARS // (price / 100)))
    while count > 1 and count * price / 100 + fee(count, price) > s["balance"]:
        count -= 1
    cost, f = round(count * price / 100, 2), fee(count, price)
    if cost + f > s["balance"]:
        print(now_s(), "balance too low for a bet", flush=True)
        return None
    s["balance"] = round(s["balance"] - cost - f, 2)
    t = {"at": int(time.time()), "ticker": ticker, "close": close, "strike": strike, "side": side, "price": price,
         "count": count, "cost": cost, "fee": f, "secs_left": int(close - time.time()), "why": why[:120]}
    s["open"].append(t); s["calls"] += 1
    log_trade({**t, "kind": "bought"})
    print(now_s(), f"BUY {side} x{count} @ {price}c ({t['secs_left']}s left) {why}", flush=True)
    return t


def sell(s, t, why):
    """His EXECUTE SELL -> paper sell at Kalshi's real bid (order book), minus the taker fee."""
    bid = bid_for(t["side"], t["ticker"])
    if not bid:
        print(now_s(), f"SELL {t['side']}: no buyers right now, holding", flush=True)
        return False
    f = fee(t["count"], bid)
    t["sold"], t["sell_fee"], t["sell_why"] = bid, f, why[:120]
    t["pnl"] = round(t["count"] * bid / 100 - f - t["cost"] - t["fee"], 2)
    t["won"] = t["pnl"] > 0
    s["balance"] = round(s["balance"] + t["count"] * bid / 100 - f, 2)
    s["open"] = [x for x in s["open"] if x is not t]
    s["done"].append(t)
    log_trade({**t, "kind": "sold"})
    print(now_s(), f"SELL {t['side']} x{t['count']} @ {bid}c ({t['pnl']:+.2f}) {why}", flush=True)
    return True


def result_of(t):
    """Kalshi's own result for a bet's round ("yes" / "no"), or None while it isn't final."""
    m = kalshi(f"/markets/{t['ticker']}").get("market", {})
    res = (m.get("result") or "").lower()
    return res if res in ("yes", "no") else None


def apply_result(s, t, res):
    won = res == t["side"].lower()
    t["result"], t["won"] = res, won
    t["pnl"] = round((t["count"] if won else 0) - t["cost"] - t["fee"], 2)
    s["balance"] = round(s["balance"] + (t["count"] if won else 0), 2)
    s["open"] = [x for x in s["open"] if x is not t]
    s["done"].append(t)
    log_trade({**t, "kind": "settled"})
    print(now_s(), "settled", t["ticker"], t["side"], "won" if won else "lost", flush=True)


def settle(s):
    for t in [t for t in s["open"] if time.time() >= t["close"] + 60]:
        try:
            res = result_of(t)
        except Exception:
            continue
        if res:
            apply_result(s, t, res)


def write_results(s):
    done = s["done"]
    won = sum(1 for t in done if t["won"])
    pnl = round(sum(t["pnl"] for t in done), 2)
    sold = [t for t in done if "sold" in t]
    be = (sum(t["price"] for t in done) / len(done)) if done else 0
    lines = [
        "# 📄 Paper bot results (fake money)", "",
        f"_Updated {time.strftime('%a, %d %b %Y %H:%M:%S GMT', time.gmtime())}_", "",
        "**Rules (since Dec 18): ONLY the Macro-Trend Apex V2** (kalshi_macro_apex_v2.py: 4 models on the 5m/15m trend, 1H VWAP, "
        "Kraken funding, +6% edge after fees, ONE call per round), running nonstop. **Owner's paper rule: bets any time its consensus hits 80% AND the MODEL bot agrees (55%+ Up / 45% or less), at 55¢ or less, sells at +60%, stop loss at -40%.** "
        "Since Dec 19 9:48 AM CT: it bets ($50 at Kalshi's real ask, plus the fee) any time V2's consensus is 80%+ for a side, the MODEL bot agrees (since 1:43 PM) and that side costs "
        "55¢ or less, once a round; it sells at Kalshi's real bid at 60% over what it paid (30% until Dec 21 11:12 PM CT) or 40% under it (stop loss, since 11:15 PM CT), otherwise holds to the end. "
        "(9:25-9:48 AM: consensus 60% + the MODEL agreeing, sell at +75%. Before that: V2's own round call and its sell rules.)", "",
        f"**Paper balance:** ${s['balance']:.2f} (started ${START_BALANCE:.0f}) · **Settled bets:** {len(done)} · **Won:** {won}"
        + (f" ({won / len(done):.0%})" if done else "") + f" · **P&L:** ${pnl:+.2f}" + (f" · break-even ≈ {be:.0f}% (avg price paid)" if done else ""), "",
        f"Calls bet: {s['calls']} · sold early by its sell rule: {len(sold)} · skipped: {s['skipped']} · errors: {s['errors']} · open bets: {len(s['open'])}", "",
    ]
    e = s.get("before_ensemble")
    if e:
        lines += [f"**Before: ensemble model, $500 account** (until {time.strftime('%d %b %H:%M UTC', time.gmtime(e['until']))}, $50 a bet): "
                  f"{e['bets']} settled bets · {e['won']} won" + (f" ({e['won'] / e['bets']:.0%})" if e['bets'] else "")
                  + f" · P&L ${e['pnl']:+.2f} · balance ${e['balance']:.2f}" + (f" + {e['open']} open bet" if e.get("open") else ""), ""]
    b = s.get("before_30")
    if b and b.get("bets"):
        lines += [f"**Before that: ensemble model, $30 account** (10% a bet): {b['bets']} bets · {b['won']} won ({b['won'] / b['bets']:.0%}) · P&L ${b['pnl']:+.2f}", ""]
    for side in ("YES", "NO"):
        d = [t for t in done if t["side"] == side]
        if d:
            lines.append(f"- BUY {side}: {len(d)} bets, {sum(t['won'] for t in d)} won, ${sum(t['pnl'] for t in d):+.2f}")
    if done:
        lines += ["", "| When (UTC) | Round | Side | Price | Time left | Contracts | Result | P&L |", "|---|---|---|---|---|---|---|---|"]
        for t in reversed(done[-20:]):
            res = f"sold @ {t['sold']}¢" if "sold" in t else ("won" if t["won"] else "lost")
            lines.append(f"| {time.strftime('%m-%d %H:%M', time.gmtime(t['at']))} | {t['ticker'].split('-')[1]} | {t['side']} | {t['price']}¢ | "
                         f"{t.get('secs_left', 0) // 60}:{t.get('secs_left', 0) % 60:02d} | {t['count']} | {res} | ${t['pnl']:+.2f} |")
    with open(RESULTS, "w") as f:
        f.write("\n".join(lines) + "\n")


def model_now():
    """the MODEL bot's latest P(Up) from the site (it posts about once a minute)"""
    req = urllib.request.Request(BASE + "/model/latest", headers={"User-Agent": "btc-paper-v2"})
    with urllib.request.urlopen(req, timeout=10) as r:
        d = json.loads(r.read().decode()).get("latest") or {}
    if d.get("ok") and d.get("pUp") is not None:
        MODEL.update(pUp=float(d["pUp"]), at=float(d.get("at", 0)) / 1000)


def signal(p_apex, p_up_model=None):
    """consensus 80%+ on a side AND the MODEL bot agrees (P(Up) 55%+ for YES, 45% or less for NO) -> that side, else None"""
    if p_up_model is None:
        return None
    if p_apex >= CONS_MIN and p_up_model >= MODEL_UP:
        return "YES"
    if 1 - p_apex >= CONS_MIN and p_up_model <= MODEL_DOWN:
        return "NO"
    return None


def watch_step(E, s, seen):
    """After each of his steps: consensus + MODEL agree -> buy (once a round, 10 to 3 min left); hold for +60%, cut at -40%."""
    st = E["state"]
    tk = st.ticker
    if not tk or tk != st.active_ticker:
        return
    now = time.time()
    if now - seen.get("chk", 0) < 1.0:  # the order book is asked at most once a second
        return
    seen["chk"] = now
    for t in [x for x in s["open"] if x["ticker"] == tk]:  # hold: sell at 60% over the price paid, or cut at 40% under it
        target = math.ceil(t["price"] * TAKE)
        stop = math.floor(t["price"] * STOP + 1e-9)
        bid = bid_for(t["side"], tk)
        if bid and target <= 99 and bid >= target:
            sell(s, t, f"+60% PROFIT: paid {t['price']}c, bid {bid}c (target {target}c)"); save(s)
        elif bid and bid <= stop:
            sell(s, t, f"STOP LOSS -40%: paid {t['price']}c, bid {bid}c (stop {stop}c)"); save(s)
    left = st.close_ts - now
    if left < MIN_LEFT or any(x["ticker"] == tk for x in s["open"] + s["done"][-5:]):
        return
    m = MODEL["pUp"] if MODEL.get("pUp") is not None and now - MODEL.get("at", 0) < 300 else None  # MODEL's call, < 5 min old
    side = signal(st.p_apex, m)
    if side:
        ask = ask_for(side, tk)
        if not ask or ask > MAX_ASK:
            return  # only at 55c or less: keep watching
        cons = st.p_apex if side == "YES" else 1 - st.p_apex
        why = f"consensus {'UP' if side == 'YES' else 'DOWN'} {cons * 100:.0f}% + MODEL P(Up) {m:.1f}% · ask {ask}c"
        if buy(s, side, tk, st.close_ts, st.strike, why):
            save(s)


async def run(E, s):
    st = E["state"]
    seen = {"calls": st.calls_this_round}
    if not E.get("_warm"):
        await E["warmup_historical_candles"]()
        E["_warm"] = True
        print(now_s(), "warmup:", st.warmup_status, flush=True)

    async def engine():
        while True:  # his loop_ui(), without drawing the dashboard
            E["step_macro_apex_v2"]()
            try:
                watch_step(E, s, seen)
            except Exception as e:
                s["errors"] += 1
                print(now_s(), "paper step failed:", str(e)[:160], flush=True)
                await asyncio.sleep(5)
            await asyncio.sleep(0.15)

    async def model_poller():
        while True:
            try:
                await asyncio.to_thread(model_now)
            except Exception as e:
                print(now_s(), "MODEL read failed:", str(e)[:120], flush=True)
            await asyncio.sleep(15)

    async def settler():
        while True:  # Kalshi is asked off the loop; the bet list is only changed here on the loop (no clash with a buy / sell)
            await asyncio.sleep(10)
            for t in [t for t in s["open"] if time.time() >= t["close"] + 60]:
                try:
                    res = await asyncio.to_thread(result_of, t)
                except Exception as e:
                    print(now_s(), "settle failed:", str(e)[:160], flush=True); continue
                if res and any(x is t for x in s["open"]):
                    apply_result(s, t, res); save(s)

    feeds = [E[f]() for f in ("coinbase_feed", "bitstamp_feed", "kraken_perp_feed", "kraken_derivatives_poller", "kalshi_poller")]
    tasks = [asyncio.create_task(c) for c in feeds + [engine(), settler(), model_poller()]]
    try:
        await asyncio.sleep(max(0.0, END - time.time()))
    finally:
        for t in tasks:
            t.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)


def main():
    for i in range(10):
        try:
            fetch_code(); break
        except Exception as e:
            print("couldn't download V2 yet:", e, flush=True); time.sleep(30)
    else:
        time.sleep(1800)
        sys.exit("no V2 code")
    E = load_engine()
    s = load()
    save(s)  # the results page shows this bot from the start
    print("V2 paper bot: balance", s["balance"], "| memory:", E["state"].ai.samples_learned, "samples learned so far", flush=True)
    while time.time() < END:
        try:
            asyncio.run(run(E, s))
        except Exception as e:
            s["errors"] += 1
            print(now_s(), "V2 stopped:", type(e).__name__, str(e)[:120], flush=True)
            time.sleep(10)
        finally:
            try:
                E["state"].ai.save()  # like his Ctrl+C: keep what it learned
            except Exception:
                pass
            save(s)
    try:
        settle(s)
    except Exception:
        pass
    save(s)


if __name__ == "__main__":
    main()
