"""Runs the owner's Apex engine (the APEX box on the phone page) on GitHub, nonstop.

Since Dec 18 (owner: "Take the other apex out and put this one in") the file behind /model/code?name=apex is his
MACRO-TREND APEX V2, all-in-one (kalshi_macro_apex_v2.py: 5m/15m trend + 1H VWAP / prior-hour high-low + Kraken funding,
+6% edge, ONE call per round, +20c / thesis-broken exit). It starts with his warmup_historical_candles() like his main().
The earlier files (kalshi_apex_countdown.py, kalshi_macro_apex.py) still load if uploaded again: this runner runs any of them.

His code is not in this public repo: it's downloaded from the site's /model/code?name=apex with GitHub's signed token,
saved as model/_apex.py (never committed) and loaded as is. It's his file with only the fixes it needed to run (broken
web addresses from the Google paste, river's renamed ARFClassifier, Kalshi's renamed "orderbook_fp", Coinbase's trade
side, the order-book size limit); every one is marked FIX inside it. Nothing is added to his rules.

What runs here is exactly his own loop: his four feeds (Coinbase trades + order book, Bitstamp, Kraken futures, Kalshi)
and step_apex() ten times a second, like his loop_ui(), minus the two things that need a person at a Terminal: the
dashboard drawing and the y / n / c keys. On the page, y / n / c are buttons and the sell countdown runs on each phone
(each person has their own trade); everything that needs his engine (the 4-model numbers, the buy countdown) comes from
here. His memory file (~/kalshi_quant/apex_memory.pkl, what it learns after every round) is kept between runs by the
workflow (actions/cache).

MARKET (owner, Dec 19 3 AM CT: "Make apex go off of it also", right after the charts got the 5M line): APEX now runs on
the 5M box's Polymarket 5-minute round instead of Kalshi's 15-minute one. pm5_poller() below takes the place of his
kalshi_poller(): the round's name, its price to beat, its end and the Up / Down book come from the site's /pm5 (the same
numbers as the 5M box and the chart's purple 5M line). YES = Up, NO = Down. What happens when the round changes is his
code line for line (learn the round from TWAP vs strike, reset the one call). Nothing else in his engine is changed.
APEX_MARKET=kalshi in the workflow's environment puts his own kalshi_poller() back.

Posts to /model/post?name=apex: right away when his countdown starts, aborts or says EXECUTE, when the round changes,
and every 5 s with his latest numbers. At most one post every 2 s (the page counts his 5-second countdown down from its start time,
so a late post still shows the right second).
"""
import asyncio, io, os, re, sys, time, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from runner import BASE, END, HERE, github_token, http  # same site, same signed posts

CODE_PATH = os.path.join(HERE, "_apex.py")
BEAT = 5.0       # seconds between "here are my numbers" posts when nothing changed
MIN_GAP = 2.0    # at most one post every 2 s: his countdown restarts often, and the site's database allows ~100k writes a day for all bots
STAMP = re.compile(r"^\[\d\d:\d\d:\d\d\]\s*")
MARKET = "kalshi" if os.environ.get("APEX_MARKET", "").lower() == "kalshi" else "pm5"
PM5_URL = BASE + "/pm5"


def fetch_code():
    req = urllib.request.Request(BASE + "/model/code?name=apex", headers={"Authorization": "Bearer " + github_token(), "User-Agent": "btc-apex-runner"})
    with urllib.request.urlopen(req, timeout=30) as r:
        code = r.read().decode()
    with open(CODE_PATH, "w") as f:
        f.write(code)
    print("apex engine code downloaded:", len(code), "bytes", flush=True)


def load_engine():
    """His file as a module (not as __main__, so it doesn't start his Terminal dashboard). Its screen and beeps go nowhere."""
    g = {"__name__": "apex_engine", "__file__": CODE_PATH}
    exec(compile(open(CODE_PATH, encoding="utf-8").read(), CODE_PATH, "exec"), g)
    from rich.console import Console
    g["console"] = Console(file=io.StringIO())  # his beeps: the page beeps instead
    return g


def is_macro(E):
    return "step_macro_apex" in E or "step_macro_apex_v2" in E


def r4(x):
    try:
        return round(float(x), 4)
    except Exception:
        return None


def snapshot(E, events):
    """What the page needs from his engine right now (his own numbers, nothing computed here)."""
    s = E["state"]
    now = time.time()
    sig = s.signal or ""
    cd = None
    if s.cd_type:
        cd = {"type": s.cd_type, "start": int(s.cd_start_ts * 1000), "reason": s.cd_reason, "exec": sig.startswith(("🚀", "🎯"))}
    idx = s.spot_index
    g = lambda *names: next((getattr(s, n) for n in names if hasattr(s, n)), None)
    macro = is_macro(E)
    extra = {}
    if macro:  # his macro engine's own numbers (its dashboard's "15M Structure" row) and the round's one call
        extra = {"engine": "macro", "macroBias": (s.macro_bias or "")[:40], "ema5": r4(s.ema_5m_slope), "ema15": r4(s.ema_15m_slope),
                 "cvd5m": r4(s.cvd_5m), "callsThisRound": s.calls_this_round, "roundCall": E.get("_round_call")}
        if hasattr(s, "vwap_1h"):  # V2: his 1H magnets and Kraken funding row
            extra.update({"v2": True, "vwap1h": r4(s.vwap_1h), "prevHrHigh": r4(s.prev_hr_high), "prevHrLow": r4(s.prev_hr_low),
                          "fundingBias": r4(s.funding_bias), "warmup": (s.warmup_status or "")[:40]})
    return {**extra, "market": MARKET,
        "status": s.kalshi_status, "ticker": s.ticker if s.ticker != "SCANNING..." else None, "strike": r4(s.strike),
        "closeTs": int(s.close_ts * 1000) if s.close_ts else None,
        "signal": STAMP.sub("", sig)[:140], "cd": cd,
        "pApex": r4(s.p_apex), "pPhys": r4(s.p_phys), "pSgd": r4(s.p_sgd), "pArf": r4(s.p_arf), "pAmf": r4(s.p_amf),
        "weights": [r4(w) for w in s.weights], "votesYes": s.votes_yes, "votesNo": s.votes_no,
        "evYes": r4(s.ev_yes), "evNo": r4(s.ev_no),
        "yesAsk": r4(s.yes_ask), "noAsk": r4(s.no_ask), "yesBid": r4(s.yes_bid), "noBid": r4(s.no_bid),
        "idx": r4(idx), "kPrice": r4(g("k_price", "m_price")), "kVel": r4(g("k_vel", "m_vel")), "twap": r4(s.twap_60s),
        "lead": r4((s.kr_perp - idx) if s.kr_perp > 0 else 0.0), "obi": r4(g("clean_l2_obi")), "spoof": r4(g("spoof_discount")),
        "sigma": r4(g("sigma_garch", "sigma_macro")), "vr": r4(g("vr", "vr_macro")), "hold": s.hold_sec,
        "samples": s.ai.samples_learned, "brier": {k: r4(v) for k, v in s.ai.brier.items()},
        "events": events[:8], "at": int(now * 1000),
    }


async def pm5_poller(E):
    """His kalshi_poller() on the Polymarket 5-minute round (see MARKET above). A new round is only taken once its price
    to beat is known (a few seconds at most): until then the old round stays, with its clock run out, so his engine
    never sees the new round with the old strike."""
    state, aiohttp, datetime = E["state"], E["aiohttp"], E["datetime"]
    c = lambda v: None if v is None else float(v) / 100.0
    async with aiohttp.ClientSession(headers={"Accept": "application/json", "User-Agent": "btc-apex-runner"}) as session:
        while True:
            try:
                async with session.get(PM5_URL, timeout=aiohttp.ClientTimeout(total=3)) as resp:
                    if resp.status == 200:
                        m = await resp.json()
                        new_tk = m.get("slug")
                        if new_tk and (new_tk == state.active_ticker or m.get("beat")):
                            # --- his round change, as in his kalshi_poller() ---
                            if (
                                state.active_ticker
                                and new_tk != state.active_ticker
                                and state.strike > 0
                                and state.twap_60s > 0
                            ):
                                outcome = int(state.twap_60s >= state.strike)
                                state.ai.learn_round(state.round_snapshots, outcome)
                                ts = datetime.now().strftime("%H:%M:%S")
                                state.logs.appendleft(
                                    f"[{ts}] MACRO V2 LEARNED {state.active_ticker} -> {'YES' if outcome else 'NO'} ({len(state.round_snapshots)} pts)"
                                )
                                state.round_snapshots = []
                                state.calls_this_round = 0
                                state.round_locked_dir = None
                                if state.pos_ticker == state.active_ticker:
                                    state.pos_side = None
                                    state.pos_entry = 0.0
                                    state.cd_type = None

                            state.active_ticker = new_tk
                            state.ticker = new_tk
                            if m.get("beat"):
                                state.strike = float(m["beat"])
                            if m.get("end"):
                                state.close_ts = float(m["end"])
                            # the Up token's book: YES = Up, NO = Down (Down ask = 1 - Up bid, Down bid = 1 - Up ask).
                            # Empty side, as his FIX does for Kalshi: nothing to sell into (bid 0), nothing for sale under $1 (ask 1).
                            ya, na, yb, nb = (c(m.get(k)) for k in ("upAsk", "downAsk", "upBid", "downBid"))
                            state.yes_ask = ya if ya is not None else 1.0
                            state.no_ask = na if na is not None else 1.0
                            state.yes_bid = yb if yb is not None else 0.0
                            state.no_bid = nb if nb is not None else 0.0
                            state.kalshi_status = "LIVE · POLYMARKET 5M (0.5s POLL)"
            except Exception as e:
                state.kalshi_status = f"Retry ({type(e).__name__})"
            await asyncio.sleep(0.5)


def post(body):
    try:
        http("/model/post?name=apex", body)
        return True
    except Exception as e:
        print("post failed:", str(e)[:120], flush=True)
        return False


async def run(E):
    s = E["state"]
    events = []          # his event feed, newest first: [{at, text}]
    seen_logs = []

    macro = is_macro(E)
    step = E.get("step_macro_apex_v2") or E.get("step_macro_apex") or E["step_apex"]
    calls = [getattr(s, "calls_this_round", 0)]

    async def engine():
        while True:      # his loop_ui(), without drawing the dashboard
            step()
            if macro:
                # his macro engine shows "🎯 EXECUTE" for one step only (the next step says "ROUND CALL COMPLETED"),
                # so the call is kept here from his own log line ("🎯 MACRO CALL: BUY YES @ 74¢ (...)") for the page
                n = s.calls_this_round
                if n > calls[0] and s.round_locked_dir:
                    line = next((l for l in s.logs if "MACRO CALL:" in l), "")
                    reason = line.split("MACRO CALL: " + s.round_locked_dir, 1)[-1].strip() if line else ""
                    E["_round_call"] = {"type": s.round_locked_dir, "reason": reason[:120], "at": int(time.time() * 1000), "ticker": s.ticker}
                elif n == 0 and E.get("_round_call") and E["_round_call"]["ticker"] != s.ticker:
                    E["_round_call"] = None  # a new round: his engine reset its one call
                calls[0] = n
            await asyncio.sleep(0.15 if macro else 0.1)  # his loops: 0.15 s (macro), 0.1 s (first Apex)

    async def poster():
        last_post, last_key = 0.0, None
        while True:
            await asyncio.sleep(0.2)
            # new lines in his event feed (his own words; his clock stamps are UTC here, so the page adds the time)
            logs = list(s.logs)
            fresh = [l for l in logs if l not in seen_logs]
            for l in reversed(fresh):
                events.insert(0, {"at": int(time.time() * 1000), "text": STAMP.sub("", l)[:140]})
            del events[12:]
            seen_logs[:] = logs
            sig = s.signal or ""
            rc = E.get("_round_call")
            key = (s.cd_type, int(s.cd_start_ts), sig.startswith(("🚀", "🎯")), s.ticker, s.ai.samples_learned, s.votes_yes, s.votes_no,  # votes: the page's x/4 consensus strip
                   rc and rc["at"])
            now = time.time()
            if now - last_post < MIN_GAP:
                continue
            if key != last_key or bool(fresh) or now - last_post >= BEAT:
                body = {"at": int(now * 1000), "ok": s.ticker != "SCANNING...", "lines": [s.kalshi_status],
                        "why": "change" if key != last_key else "beat", "apex": snapshot(E, events)}
                await asyncio.to_thread(post, body)
                last_post, last_key = time.time(), key

    if "warmup_historical_candles" in E and not E.get("_warm"):  # his main(): candles first, then everything else
        await E["warmup_historical_candles"]()
        E["_warm"] = True
        print("warmup:", s.warmup_status, flush=True)
    feeds = [E[f]() for f in ("coinbase_feed", "bitstamp_feed", "kraken_perp_feed", "kraken_derivatives_poller") if f in E]
    feeds.append(pm5_poller(E) if MARKET == "pm5" else E["kalshi_poller"]())  # the market: Polymarket 5M (owner, Dec 19) or his Kalshi 15M
    tasks = [asyncio.create_task(c) for c in feeds + [engine(), poster()]]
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
            print("couldn't download the apex engine yet:", e, flush=True); time.sleep(30)
    else:
        time.sleep(1800); sys.exit("no apex engine code")
    E = load_engine()
    print("apex engine loaded (%s) on %s; memory:" % ("MACRO" if is_macro(E) else "first Apex", "Polymarket 5M" if MARKET == "pm5" else "Kalshi 15M"), E["state"].ai.samples_learned, "samples learned so far", flush=True)
    while time.time() < END:
        try:
            asyncio.run(run(E))
        except Exception as e:
            print("apex engine stopped:", type(e).__name__, str(e)[:120], flush=True)
            time.sleep(10)
        finally:
            try:
                E["state"].ai.save()  # like his Ctrl+C: keep what it learned
            except Exception:
                pass


if __name__ == "__main__":
    main()
