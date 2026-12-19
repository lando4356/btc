"""Runs the owner's "Apex Engine" (kalshi_apex_countdown.py, the APEX box on the phone page) on GitHub, nonstop.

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
        cd = {"type": s.cd_type, "start": int(s.cd_start_ts * 1000), "reason": s.cd_reason, "exec": sig.startswith("🚀")}
    idx = s.spot_index
    return {
        "status": s.kalshi_status, "ticker": s.ticker if s.ticker != "SCANNING..." else None, "strike": r4(s.strike),
        "closeTs": int(s.close_ts * 1000) if s.close_ts else None,
        "signal": STAMP.sub("", sig)[:140], "cd": cd,
        "pApex": r4(s.p_apex), "pPhys": r4(s.p_phys), "pSgd": r4(s.p_sgd), "pArf": r4(s.p_arf), "pAmf": r4(s.p_amf),
        "weights": [r4(w) for w in s.weights], "votesYes": s.votes_yes, "votesNo": s.votes_no,
        "evYes": r4(s.ev_yes), "evNo": r4(s.ev_no),
        "yesAsk": r4(s.yes_ask), "noAsk": r4(s.no_ask), "yesBid": r4(s.yes_bid), "noBid": r4(s.no_bid),
        "idx": r4(idx), "kPrice": r4(s.k_price), "kVel": r4(s.k_vel), "twap": r4(s.twap_60s),
        "lead": r4((s.kr_perp - idx) if s.kr_perp > 0 else 0.0), "obi": r4(s.clean_l2_obi), "spoof": r4(s.spoof_discount),
        "sigma": r4(s.sigma_garch), "vr": r4(s.vr), "hold": s.hold_sec,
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


async def run(E):
    s = E["state"]
    events = []          # his event feed, newest first: [{at, text}]
    seen_logs = []

    async def engine():
        while True:      # his loop_ui(), without drawing the dashboard
            E["step_apex"]()
            await asyncio.sleep(0.1)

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
            key = (s.cd_type, int(s.cd_start_ts), sig.startswith("🚀"), s.ticker, s.ai.samples_learned, s.votes_yes, s.votes_no)  # votes: the page's x/4 consensus strip
            now = time.time()
            if now - last_post < MIN_GAP:
                continue
            if key != last_key or bool(fresh) or now - last_post >= BEAT:
                body = {"at": int(now * 1000), "ok": s.ticker != "SCANNING...", "lines": [s.kalshi_status],
                        "why": "change" if key != last_key else "beat", "apex": snapshot(E, events)}
                await asyncio.to_thread(post, body)
                last_post, last_key = time.time(), key

    tasks = [asyncio.create_task(c) for c in (E["coinbase_feed"](), E["bitstamp_feed"](), E["kraken_perp_feed"](), E["kalshi_poller"](), engine(), poster())]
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
    print("apex engine loaded; memory:", E["state"].ai.samples_learned, "samples learned so far", flush=True)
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
