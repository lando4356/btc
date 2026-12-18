"""Paper bot (FAKE money, no Kalshi login): trades Kalshi's BTC 15-minute rounds (KXBTC15M) with ONLY the owner's
15-minute ensemble model, his ONE-FILE script btc_15m_ensemble.py ("15-MINUTE BTC PRECISION CALL": LightGBM + Ridge
trained on 30 days of Coinbase 1-minute candles + live order book / taker flow / Kraken spread), exactly as he sent it.

His code is not in this public repo: like the phone page's model, it's kept on the site and handed only to this
workflow (signed with GitHub's OIDC token) through /model/code?name=ensemble, written to model/_ens/ (never committed)
and run unchanged. (Until Dec 18 this ran a split version of it: features.py + train_model.py + live_call.py.)

Each round, just after it starts (:00/:15/:30/:45): read the new round's Target Price and YES ask from Kalshi, then run
his run_15m_predictor(kalshi_strike=..., yes_ask_cents=...) once (the script's own way to check a Kalshi round; it
trains on every run, ~1-3 min). If it prints "KALSHI SIGNAL: BUY YES" or "BUY NO", paper-buy that side at Kalshi's real
ask from the order book right then ($50 a bet on a $500 paper balance since Dec 18, the owner's call; before that 10% of
$30), plus Kalshi's taker fee, and hold to the end. "PASS" = no bet. Bets are scored on Kalshi's own result.
State: bot/ensemble/state.json, every bet: bot/ensemble/trades.jsonl, summary: bot/RESULTS.md.
The $30 record before the switch is kept as its own line on the results page ("before"), with the 12 bets of the
Dec 18 06:12-11:53 CT run whose save failed (bot/ensemble/restored-run-2026-12-18.jsonl, rebuilt from its run log).
"""
import json, math, os, re, subprocess, sys, time, urllib.request

BASE = os.environ.get("SITE", "https://btc.landomando-2020.workers.dev")
END = time.time() + int(os.environ.get("RUN_SECS", "20400"))
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "bot", "ensemble")
STATE, TRADES, RESULTS = os.path.join(OUT, "state.json"), os.path.join(OUT, "trades.jsonl"), os.path.join(ROOT, "bot", "RESULTS.md")
RESTORED = os.path.join(OUT, "restored-run-2026-12-18.jsonl")
CODE_DIR = os.path.join(HERE, "_ens")
SCRIPT = "btc_15m_ensemble.py"
# his script's own function with the round's Kalshi numbers (its __main__ passes None, None = direction only); the file itself is untouched
CALL = "import sys, btc_15m_ensemble as m; s, a = sys.argv[1:3]; m.run_15m_predictor(kalshi_strike=float(s) if s != 'none' else None, yes_ask_cents=int(a) if a != 'none' else None)"
API = "https://api.elections.kalshi.com/trade-api/v2"
START_BALANCE, BET_DOLLARS = 500.0, 50.0  # the owner, Dec 18: "give it 500. Do trades at 50 dollars" (before: $30 balance, 10% a bet)
ROUND = 900

SIGNAL = re.compile(r"KALSHI SIGNAL:\s+(BUY YES|BUY NO|PASS)(?:\s+\(\+([\d.]+)% Net Edge\))?")
STRIKE = re.compile(r"Kalshi Strike:\s+\$([\d,.]+) \(Ask: (\d+)")
UP = re.compile(r"FINAL 15M DIRECTION:\s+([\d.]+)% UP")
TRUE_P = re.compile(r"True Strike Prob:\s+([\d.]+)% YES")


def github_token():
    url, tok = os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL"), os.environ.get("ACTIONS_ID_TOKEN_REQUEST_TOKEN")
    if not url or not tok:
        raise RuntimeError("no GitHub sign-in available (needs permissions: id-token: write)")
    req = urllib.request.Request(url + "&audience=btc-model", headers={"Authorization": "bearer " + tok})
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.load(r)["value"]


def fetch_code():
    req = urllib.request.Request(BASE + "/model/code?name=ensemble", headers={"Authorization": "Bearer " + github_token(), "User-Agent": "btc-paper-bot"})
    with urllib.request.urlopen(req, timeout=30) as r:
        files = json.loads(r.read().decode())["files"]
    os.makedirs(CODE_DIR, exist_ok=True)
    for name, code in files.items():
        with open(os.path.join(CODE_DIR, os.path.basename(name)), "w") as f:
            f.write(code)
    print("model code downloaded:", ", ".join(sorted(files)), flush=True)


def kalshi(path):
    req = urllib.request.Request(API + path, headers={"Accept": "application/json", "User-Agent": "btc-paper-bot"})
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.load(r)


def iso_ts(s):
    from datetime import datetime
    return datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp()


def current_round():
    now = time.time()
    found = kalshi("/markets?series_ticker=KXBTC15M&status=open&limit=10").get("markets", [])
    found = [m for m in found if iso_ts(m["close_time"]) > now]
    return min(found, key=lambda m: iso_ts(m["close_time"])) if found else None


def asks(ticker):
    """(YES ask, NO ask) in cents from the order book: YES ask = 100 - best NO bid, NO ask = 100 - best YES bid."""
    book = kalshi(f"/markets/{ticker}/orderbook")
    fp = book.get("orderbook_fp") or {}
    if fp:
        yes = [round(float(p) * 100) for p, q in (fp.get("yes_dollars") or []) if float(q) > 0]
        no = [round(float(p) * 100) for p, q in (fp.get("no_dollars") or []) if float(q) > 0]
    else:
        ob = book.get("orderbook") or {}
        yes = [int(p) for p, q in (ob.get("yes") or []) if float(q) > 0]
        no = [int(p) for p, q in (ob.get("no") or []) if float(q) > 0]
    return (100 - max(no)) if no else None, (100 - max(yes)) if yes else None


def fee(count, cents):
    p = cents / 100
    return math.ceil(0.07 * count * p * (1 - p) * 100) / 100  # Kalshi taker fee, rounded up to the cent


def round_numbers():
    """The new round's market, Target Price and YES ask. Right at a new round Kalshi takes ~30 s to list it, so keep looking ~2 min."""
    for i in range(24):
        m = current_round()
        if m and m.get("floor_strike"):
            ya, na = asks(m["ticker"])
            if ya:
                return m, float(m["floor_strike"]), ya
        time.sleep(5)
    return current_round(), None, None


def run_model(strike, ask):
    t0 = time.time()
    try:
        p = subprocess.run([sys.executable, "-c", CALL, "none" if strike is None else repr(strike), "none" if ask is None else str(ask)],
                           capture_output=True, text=True, timeout=600, cwd=CODE_DIR)
        out, code = p.stdout, p.returncode
        err = p.stderr
    except subprocess.TimeoutExpired:
        out, code, err = "", 1, "took over 600 s"
    sig, st, up, tp = SIGNAL.search(out), STRIKE.search(out), UP.search(out), TRUE_P.search(out)
    if code != 0 or not up:
        last = [l for l in (err or out).splitlines() if l.strip() and not l.startswith((" ", "Traceback", "  File"))]
        return {"ok": False, "secs": round(time.time() - t0), "err": (last[-1] if last else "error")[:160]}
    return {"ok": True, "secs": round(time.time() - t0), "up": float(up.group(1)),
            "signal": sig.group(1) if sig else None, "edge": float(sig.group(2)) if sig and sig.group(2) else None,
            "strike": float(st.group(1).replace(",", "")) if st else None, "model_ask": int(st.group(2)) if st else None,
            "true_p": float(tp.group(1)) if tp else None}


def fresh():
    return {"balance": START_BALANCE, "bet_dollars": BET_DOLLARS, "open": [], "done": [], "rounds": 0, "passes": 0, "errors": 0, "since": int(time.time())}


def record(bets):
    return {"bets": len(bets), "won": sum(1 for t in bets if t["won"]), "pnl": round(sum(t["pnl"] for t in bets), 2),
            "avg_price": round(sum(t["price"] for t in bets) / len(bets), 1) if bets else 0}


def load():
    try:
        with open(STATE) as f:
            s = json.load(f)
    except Exception:
        return fresh()
    if s.get("bet_dollars") == BET_DOLLARS:
        return s
    # the old $30 / 10% account: its record stays as its own line, the $500 / $50 account starts clean
    old = list(s.get("done", []))
    try:
        with open(RESTORED) as f:
            seen = {t["ticker"] for t in old}
            old += [t for t in map(json.loads, filter(str.strip, f)) if t["ticker"] not in seen]
    except Exception:
        pass
    n = fresh()
    n["before"] = {**record(old), "balance": s.get("balance"), "until": int(time.time())}
    n["open"] = [{**t, "old": True} for t in s.get("open", [])]  # bets still open from the old account: scored into "before", not the $500
    return n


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


def settle(s):
    still = []
    for t in s["open"]:
        if time.time() < t["close"] + 60:
            still.append(t); continue
        try:
            m = kalshi(f"/markets/{t['ticker']}").get("market", {})
        except Exception:
            still.append(t); continue
        res = (m.get("result") or "").lower()
        if res not in ("yes", "no"):
            still.append(t); continue
        won = res == t["side"].lower()
        t["result"], t["won"] = res, won
        t["pnl"] = round((t["count"] if won else 0) - t["cost"] - t["fee"], 2)
        log_trade({**t, "kind": "settled"})
        if t.get("old"):  # a leftover bet from the $30 account
            b = s["before"]; b["avg_price"] = round((b["avg_price"] * b["bets"] + t["price"]) / (b["bets"] + 1), 1)
            b["bets"] += 1; b["won"] += int(won); b["pnl"] = round(b["pnl"] + t["pnl"], 2)
        else:
            s["balance"] = round(s["balance"] + (t["count"] if won else 0), 2)
            s["done"].append(t)
        print(time.strftime("%H:%M:%S"), "settled", t["ticker"], t["side"], "won" if won else "lost", flush=True)
    s["open"] = still


def trade_round(s):
    m, strike, ask = round_numbers()
    out = run_model(strike, ask)
    s["rounds"] += 1
    if not out["ok"]:
        s["errors"] += 1
        print(time.strftime("%H:%M:%S"), "model error:", out["err"], flush=True)
        return
    if not m or out["signal"] in (None, "PASS"):
        s["passes"] += 1
        print(time.strftime("%H:%M:%S"), f"PASS (up {out['up']}%, {out['secs']}s)", flush=True)
        return
    side = "YES" if out["signal"] == "BUY YES" else "NO"
    ya, na = asks(m["ticker"])
    price = ya if side == "YES" else na
    if not price or price >= 99:
        s["passes"] += 1
        print(time.strftime("%H:%M:%S"), "signal but no sellers at a usable price", flush=True)
        return
    count = max(1, int(BET_DOLLARS // (price / 100)))  # $50 of contracts at the ask (fee on top)
    while count > 1 and count * price / 100 + fee(count, price) > s["balance"]:
        count -= 1
    cost, f = round(count * price / 100, 2), fee(count, price)
    if cost + f > s["balance"]:
        print(time.strftime("%H:%M:%S"), "balance too low for a bet", flush=True)
        return
    s["balance"] = round(s["balance"] - cost - f, 2)
    t = {"at": int(time.time()), "ticker": m["ticker"], "close": iso_ts(m["close_time"]), "strike": float(m.get("floor_strike") or 0),
         "side": side, "price": price, "count": count, "cost": cost, "fee": f,
         "model": {"up": out["up"], "true_p": out["true_p"], "edge": out["edge"], "ask_seen": out["model_ask"], "secs": out["secs"]}}
    s["open"].append(t); log_trade({**t, "kind": "bought"})
    print(time.strftime("%H:%M:%S"), f"BUY {side} x{count} @ {price}c ({out['secs']}s after the model started)", flush=True)


def write_results(s):
    done = s["done"]
    won = sum(1 for t in done if t["won"])
    pnl = round(sum(t["pnl"] for t in done), 2)
    half = len(done) // 2
    h1, h2 = round(sum(t["pnl"] for t in done[:half]), 2), round(sum(t["pnl"] for t in done[half:]), 2)
    be = (sum(t["price"] for t in done) / len(done)) if done else 0
    lines = [
        "# 📄 Paper bot results (fake money)", "",
        f"_Updated {time.strftime('%a, %d %b %Y %H:%M:%S GMT', time.gmtime())}_", "",
        "**Rules: ONLY the 15-minute ensemble model, the one-file script** (btc_15m_ensemble.py: LightGBM + Ridge on 30 days of Coinbase candles + live order book, taker flow and Kraken spread). "
        "Runs once just after each round starts, with that round's Kalshi Target Price and YES ask; BUY YES / BUY NO = paper bet at Kalshi's real ask ($50 a bet, plus the fee), held to the end; PASS = no bet.", "",
        f"**Paper balance:** ${s['balance']:.2f} (started ${START_BALANCE:.0f}) · **Settled bets:** {len(done)} · **Won:** {won}"
        + (f" ({won / len(done):.0%})" if done else "") + f" · **P&L:** ${pnl:+.2f}" + (f" · break-even ≈ {be:.0f}% (avg price paid)" if done else ""), "",
        f"Rounds checked: {s['rounds']} · passed: {s['passes']} · model errors: {s['errors']} · open bets: {len(s['open'])}", "",
    ]
    b = s.get("before")
    if b and b["bets"]:
        lines += [f"**Before the $500 account** (until {time.strftime('%d %b %H:%M UTC', time.gmtime(b['until']))}; $30 balance, 10% a bet): "
                  f"{b['bets']} bets · {b['won']} won ({b['won'] / b['bets']:.0%}) · P&L ${b['pnl']:+.2f} · break-even ≈ {b['avg_price']:.0f}% (avg price paid)", ""]
    if len(done) >= 10:
        lines += [f"First half of bets: ${h1:+.2f} · second half: ${h2:+.2f}" + (" ✅ both profitable" if h1 > 0 and h2 > 0 else " ❌ not profitable in both halves"), ""]
    for side in ("YES", "NO"):
        d = [t for t in done if t["side"] == side]
        if d:
            lines.append(f"- BUY {side}: {len(d)} bets, {sum(t['won'] for t in d)} won, ${sum(t['pnl'] for t in d):+.2f}")
    if done:
        lines += ["", "| When (UTC) | Round | Side | Price | Contracts | Model UP % | Result | P&L |", "|---|---|---|---|---|---|---|---|"]
        for t in reversed(done[-20:]):
            lines.append(f"| {time.strftime('%m-%d %H:%M', time.gmtime(t['at']))} | {t['ticker'].split('-')[1]} | {t['side']} | {t['price']}¢ | {t['count']} | {t['model']['up']} | {'won' if t['won'] else 'lost'} | ${t['pnl']:+.2f} |")
    with open(RESULTS, "w") as f:
        f.write("\n".join(lines) + "\n")


def main():
    for i in range(10):
        try:
            fetch_code(); break
        except Exception as e:
            print("couldn't download the model yet:", e, flush=True); time.sleep(30)
    else:
        time.sleep(1800)  # don't restart every few minutes while the code isn't on the site
        sys.exit("no model code")
    s = load()
    if not os.path.exists(os.path.join(CODE_DIR, SCRIPT)):
        sys.exit("the model bundle has no " + SCRIPT)
    save(s)  # the results page shows this bot from the start
    done_round = None
    while time.time() < END:
        now = time.time()
        rnd = int(now // ROUND) * ROUND
        if rnd != done_round and now - rnd >= 5 and now - rnd < 240:  # once per round, just after it starts
            done_round = rnd
            try:
                trade_round(s)
            except Exception as e:
                s["errors"] += 1
                print(time.strftime("%H:%M:%S"), "round failed:", str(e)[:160], flush=True)
            save(s)
        try:
            n = len(s["open"]); settle(s)
            if len(s["open"]) != n:
                save(s)
        except Exception as e:
            print("settle failed:", str(e)[:160], flush=True)
        time.sleep(5)
    save(s)


if __name__ == "__main__":
    main()
