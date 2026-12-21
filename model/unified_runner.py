"""Runs the owner's UNIFIED bot (his "UnifiedBTCBot": Coinbase spot + Kraken futures, a river online forest that learns
from 5-minute-later outcomes, and his "Hysteresis Commitment Lock" LONG / SHORT / NEUTRAL) on GitHub, exactly as he
sent it (owner, Dec 21 2026 1:09 AM CT: "Make another new bot pip install websockets river numpy").

His code is not in this public repo: it's downloaded from the site's /model/code?name=unified with GitHub's signed token,
saved as model/_unified.py (never committed) and run unchanged (only FIX: the two websocket addresses
his paste mangled). Nothing is added to it: this only reads what it prints every second
("SPOT: $x | PERP: $y (Spread: +z) | CVD30s: +c | ProbUP: p% | STATE: [LONG] (Lock: ns)") and each
">>> COMMITTED DIRECTION FLIP: LONG <<<", and passes them to the page's UNIFIED box (/model/post?name=unified):
each committed flip right away, its reading every ~15 s.
"""
import json, os, re, subprocess, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from runner import BASE, END, HERE, github_token, http  # same site, same signed posts

import urllib.request

CODE_PATH = os.path.join(HERE, "_unified.py")
READ = re.compile(r"SPOT: \$([\d,.]+) \| PERP: \$([\d,.]+) \(Spread: ([+-]?[\d.]+)\) \| CVD30s: ([+-]?[\d.]+) \| "
                  r"ProbUP: ([\d.]+)% \| STATE: \[(LONG|SHORT|NEUTRAL)\] \(Lock: (\d+)s\)")
FLIP = re.compile(r">>> COMMITTED DIRECTION FLIP: (LONG|SHORT) <<<")
EVERY = 5  # seconds between reading posts (each committed flip posts at once)
AGGR = re.compile(r"^\[AGGR\] (\{.*\})\s*$")
# Since Dec 21 9:07 AM CT his bot is fed by aggr.trade's 33 exchanges + their liquidation feeds (model/unified_aggr.py:
# his engine unchanged, only its feed); AGGR_FEED=0 runs his file alone again (Coinbase + Kraken futures, as sent).
RUN = os.path.join(HERE, "unified_aggr.py") if os.environ.get("AGGR_FEED", "1") != "0" else None


def fetch_code():
    req = urllib.request.Request(BASE + "/model/code?name=unified", headers={"Authorization": "Bearer " + github_token(), "User-Agent": "btc-unified-runner"})
    with urllib.request.urlopen(req, timeout=30) as r:
        code = r.read().decode()
    with open(CODE_PATH, "w") as f:
        f.write(code)
    print("unified bot code downloaded:", len(code), "bytes", flush=True)


def parse(line):
    """His per-second line -> numbers (None if it isn't one)."""
    m = READ.search(line)
    if not m:
        return None
    return {"spot": float(m.group(1).replace(",", "")), "perp": float(m.group(2).replace(",", "")), "spread": float(m.group(3)),
            "cvd30": float(m.group(4)), "probUp": float(m.group(5)), "state": m.group(6), "lock": int(m.group(7))}


def post(state, why):
    u = dict(state["u"] or {})
    if u.get("state") == "NEUTRAL" or not state["flipAt"]:
        u.pop("lock", None)  # his lock timer counts from 0 (1970) until the first flip: not a real hold time
    body = {"at": int(time.time() * 1000), "ok": state["u"] is not None, "why": why,
            "pUp": u.get("probUp"), "price": u.get("spot"),
            "unified": {**u, **(state.get("aggr") or {}), "flipAt": state["flipAt"], "flips": state["flips"][:12], "started": state["started"],
                        "warm": state["u"] is not None, "learning": time.time() - state["started"] / 1000 >= 300}}
    try:
        http("/model/post?name=unified", body)
    except Exception as e:
        print("post failed:", str(e)[:120], flush=True)


def main():
    for i in range(10):
        try:
            fetch_code(); break
        except Exception as e:
            print("couldn't download the unified bot yet:", e, flush=True); time.sleep(30)
    else:
        time.sleep(1800); sys.exit("no unified bot code")
    # His bot, exactly as he sent it, runs nonstop and keeps its own state; restarted only if it stops.
    while time.time() < END:
        state = {"u": None, "flipAt": None, "flips": [], "started": int(time.time() * 1000)}
        post(state, "warming up")
        p = subprocess.Popen([sys.executable, "-u", RUN or CODE_PATH], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, cwd=HERE,
                             env={**os.environ, "PYTHONWARNINGS": "ignore"})
        last_post, flipped = 0, None
        try:
            for line in p.stdout:
                if time.time() > END:
                    break
                a = AGGR.match(line.strip())
                if a:  # the feed's own line: exchanges live, liquidation feeds, 30 s liquidations
                    try:
                        j = json.loads(a.group(1))
                        state["aggr"] = {"venues": j.get("venues"), "venuesOf": j.get("of"), "liqFeeds": j.get("liqFeeds") or [],
                                         "liqL30": j.get("liqL30"), "liqS30": j.get("liqS30")}
                    except Exception:
                        pass
                    continue
                m = FLIP.search(line)
                if m:  # his commitment lock just flipped: the reading line right after it has the price
                    flipped = m.group(1)
                    continue
                r = parse(line)
                if not r:
                    continue
                state["u"] = r
                if flipped:
                    state["flipAt"] = int(time.time() * 1000)
                    state["flips"] = ([{"at": state["flipAt"], "state": flipped, "price": r["spot"], "probUp": r["probUp"]}] + state["flips"])[:12]
                    flipped = None
                    post(state, "flip"); last_post = time.time()
                    print(time.strftime("%H:%M:%S"), "flip posted", flush=True)  # public log: no details
                elif time.time() - last_post >= EVERY:
                    post(state, "reading"); last_post = time.time()
        finally:
            if p.poll() is None:
                p.kill()
            p.wait()
        if time.time() < END:
            time.sleep(30)  # it stopped on its own (error?): start it again


if __name__ == "__main__":
    main()
