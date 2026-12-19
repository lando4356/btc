"""Runs the owner's Apex engine (the APEX box on the phone page) on GitHub, nonstop.

Since Dec 18 ~10:30 PM CT it runs TWO of his files as ONE two-layer Apex (owner: "Apex and micro are suppose to be
working together as one"; Google: "A buy/sell alert only fires when both layers agree"):
  MICRO layer = /model/code?name=micro = his first Apex Engine (kalshi_apex_countdown.py): tick feeds, L2 order book
                spoof shield, 2D Kalman, Kalshi's book; its own 3-of-4 vote + 5-second countdown time the entry
  MACRO layer = /model/code?name=apex  = his Macro-Trend Apex V2 (kalshi_macro_apex_v2.py): 5m/15m/1h trend, 1H VWAP,
                prior-hour high/low, Kraken funding; sets the direction (it starts with his candle warm-up)
Each runs exactly as his own Terminal window would (own feeds, own loop, own memory file). One post carries both: the
micro layer's numbers, with the macro layer's inside as "macro". The page fires a call only when both agree.
If the micro file can't be downloaded, V2 runs alone (the box then shows V2's own calls).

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


CODE = {"apex": CODE_PATH, "micro": os.path.join(HERE, "_micro.py")}


def fetch_code(name="apex"):
    req = urllib.request.Request(BASE + "/model/code?name=" + name, headers={"Authorization": "Bearer " + github_token(), "User-Agent": "btc-apex-runner"})
    with urllib.request.urlopen(req, timeout=30) as r:
        code = r.read().decode()
    with open(CODE[name], "w") as f:
        f.write(code)
    print(name, "engine code downloaded:", len(code), "bytes", flush=True)


def load_engine(name="apex"):
    """His file as a module (not as __main__, so it doesn't start his Terminal dashboard). Its screen and beeps go nowhere."""
    path = CODE[name]
    g = {"__name__": name + "_engine", "__file__": path}
    exec(compile(open(path, encoding="utf-8").read(), path, "exec"), g)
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
    return {**extra,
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


def post(body):
    try:
        http("/model/post?name=apex", body)
        return True
    except Exception as e:
        print("post failed:", str(e)[:120], flush=True)
        return False


FEEDS = ("coinbase_feed", "bitstamp_feed", "kraken_perp_feed", "kraken_derivatives_poller", "kalshi_poller")


def engine_loop(E):
    """His loop_ui() for one file, without drawing the dashboard."""
    s = E["state"]
    macro = is_macro(E)
    step = E.get("step_macro_apex_v2") or E.get("step_macro_apex") or E["step_apex"]
    calls = [getattr(s, "calls_this_round", 0)]

    async def loop():
        while True:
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
    return loop()


def change_key(E):
    s = E["state"]
    sig = s.signal or ""
    rc = E.get("_round_call")
    return (s.cd_type, int(s.cd_start_ts), sig.startswith(("🚀", "🎯")), s.ticker, s.ai.samples_learned, s.votes_yes, s.votes_no,  # votes: the page's x/4 strip
            rc and rc["at"], getattr(s, "macro_bias", None))


async def run(EE):
    """EE = {"main": the box's engine (micro layer, or V2 alone), "macro": V2 as the macro layer or None}."""
    EA, EM = EE["main"], EE.get("macro")
    engines = [E for E in (EA, EM) if E]
    track = {id(E): {"events": [], "seen": []} for E in engines}   # each file's event feed, newest first: [{at, text}]

    async def poster():
        last_post, last_key = 0.0, None
        while True:
            await asyncio.sleep(0.2)
            fresh_any = False
            for E in engines:
                # new lines in his event feed (his own words; his clock stamps are UTC here, so the page adds the time)
                t = track[id(E)]
                logs = list(E["state"].logs)
                fresh = [l for l in logs if l not in t["seen"]]
                for l in reversed(fresh):
                    t["events"].insert(0, {"at": int(time.time() * 1000), "text": STAMP.sub("", l)[:140]})
                del t["events"][12:]
                t["seen"][:] = logs
                fresh_any = fresh_any or bool(fresh)
            key = tuple(change_key(E) for E in engines)
            now = time.time()
            if now - last_post < MIN_GAP:
                continue
            if key != last_key or fresh_any or now - last_post >= BEAT:
                s = EA["state"]
                apex = snapshot(EA, track[id(EA)]["events"])
                if EM:
                    apex["macro"] = snapshot(EM, track[id(EM)]["events"])
                body = {"at": int(now * 1000), "ok": s.ticker != "SCANNING...", "lines": [s.kalshi_status],
                        "why": "change" if key != last_key else "beat", "apex": apex}
                await asyncio.to_thread(post, body)
                last_post, last_key = time.time(), key

    for E in engines:
        if "warmup_historical_candles" in E and not E.get("_warm"):  # his main(): candles first, then everything else
            await E["warmup_historical_candles"]()
            E["_warm"] = True
            print("warmup:", E["state"].warmup_status, flush=True)
    coros = [E[f]() for E in engines for f in FEEDS if f in E] + [engine_loop(E) for E in engines] + [poster()]
    tasks = [asyncio.create_task(c) for c in coros]
    try:
        await asyncio.sleep(max(0.0, END - time.time()))
    finally:
        for t in tasks:
            t.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)


def main():
    for i in range(10):
        try:
            fetch_code("apex"); break
        except Exception as e:
            print("couldn't download the apex engine yet:", e, flush=True); time.sleep(30)
    else:
        time.sleep(1800); sys.exit("no apex engine code")
    V = load_engine("apex")
    EE = {"main": V, "macro": None}
    if is_macro(V):  # V2 is the macro layer; the micro layer (his first Apex) times the entries
        for i in range(3):
            try:
                fetch_code("micro"); EE = {"main": load_engine("micro"), "macro": V}; break
            except Exception as e:
                print("micro layer not loaded (V2 runs alone):", type(e).__name__, str(e)[:120], flush=True); time.sleep(10)
    for name, E in EE.items():
        if E:
            print(name, "engine loaded (%s); memory:" % ("macro file" if is_macro(E) else "micro / first Apex file"), E["state"].ai.samples_learned, "samples learned so far", flush=True)
    while time.time() < END:
        try:
            asyncio.run(run(EE))
        except Exception as e:
            print("apex engines stopped:", type(e).__name__, str(e)[:120], flush=True)
            time.sleep(10)
        finally:
            for E in EE.values():
                try:
                    if E:
                        E["state"].ai.save()  # like his Ctrl+C: keep what it learned
                except Exception:
                    pass


if __name__ == "__main__":
    main()
