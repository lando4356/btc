"""Runs the owner's Pre-Kalshi Volume & Lead-Lag engine (bot 3 on the phone page, the PRE box) on GitHub, exactly as he sent it.

His code is not in this public repo: it's downloaded from the site's /model/code?name=pre with GitHub's signed token,
saved as model/_pre.py (never committed) and run unchanged. It watches Coinbase spot trades and Kraken Futures trades
live (websockets), prints its reading about once a second (Lead, Vol6s, KalshiEst, TrueUP / DOWN, its PRE-KALSHI tag)
and a ">>> VOLUME CONFIRMED FLIP: CALL UP/DOWN <<<" line when its own rules flip. Nothing is added to it: this only
passes its readings (to /model/post?name=pre every ~5 s) and each flip (right away) on to the page's PRE box.
"""
import os, queue, re, subprocess, sys, threading, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from runner import BASE, END, HERE, github_token, http  # same site, same signed posts

import urllib.request

CODE_PATH = os.path.join(HERE, "_pre.py")
EVERY = 5      # seconds between reading posts (its flips go right away)
QUIET = 120    # no line from it for this long (feeds dropped?): start it again
# its reading: "( 9.3m) CB: $45,120.50 (Lead: +12) | Vol6s: $+210k (+0.45) | KalshiEst: 48% | TrueUP: 61% DOWN: 39% [PRE-KALSHI JUMP +8%] [CALL UP]"
STATUS = re.compile(r"\(\s*([\d.]+)m\) CB: \$([\d,.]+) \(Lead: ([+-]?\d+)\) \| Vol6s: \$([+-]?\d+)k \(([+-]?[\d.]+)\) \| "
                    r"KalshiEst: (\d+)% \| TrueUP: (\d+)% DOWN: (\d+)%(?: \[PRE-KALSHI (JUMP|DROP) \+(\d+)%\])?(?: \[CALL (UP|DOWN)\])?")
FLIP = re.compile(r">>> VOLUME CONFIRMED FLIP: CALL (UP|DOWN) <<<")
ROUND = re.compile(r"NEW 15M ROUND \((\d\d:\d\d) UTC\) \| STRIKE: \$([\d,.]+)")
num = lambda s: float(s.replace(",", ""))


def fetch_code():
    req = urllib.request.Request(BASE + "/model/code?name=pre", headers={"Authorization": "Bearer " + github_token(), "User-Agent": "btc-pre-runner"})
    with urllib.request.urlopen(req, timeout=30) as r:
        code = r.read().decode()
    with open(CODE_PATH, "w") as f:
        f.write(code)
    print("pre-kalshi engine code downloaded:", len(code), "bytes", flush=True)


def read_line(state, line):
    """One line it printed -> state. Returns "flip" for a flip, "status" for a reading, None otherwise."""
    m = ROUND.search(line)
    if m:
        state["pre"]["round"], state["pre"]["strike"] = m.group(1), num(m.group(2))
        return None
    m = STATUS.search(line)
    if not m:
        return None
    mins, cb, lead, vol, cvd, kest, tup, tdn, tagk, tagv, active = m.groups()
    state["pre"].update({"mins": float(mins), "cb": num(cb), "lead": int(lead), "vol6s": int(vol), "cvd6s": float(cvd), "kalshiEst": int(kest),
                         "trueUp": int(tup), "trueDown": int(tdn), "tag": f"{tagk} +{tagv}%" if tagk else None})
    state["price"], state["pUp"] = num(cb), float(tup)
    f = FLIP.search(line)
    if f:
        state["pre"]["active"] = f.group(1)
    elif active:
        state["pre"]["active"] = active
    state["botline"] = re.sub(r"\[\d\d:\d\d:\d\d\]\s*|=+|>>> VOLUME CONFIRMED FLIP: CALL (UP|DOWN) <<< \| ", "", line).strip()[:160]  # its own line (no clock: GitHub runs on UTC)
    if f:
        side = f.group(1)
        found = {"signal": side, "signalKind": "call", "signalAt": int(time.time() * 1000), "signalPrice": state["price"], "signalConf": float(tup if side == "UP" else tdn)}
        state["signal"] = found
        state["signals"] = ([{"at": found["signalAt"], "side": side, "pUp": float(tup)}] + state["signals"])[:12]
        return "flip"
    return "status"


def post(state, why):
    body = {"at": int(time.time() * 1000), "ok": state["pUp"] is not None, "pUp": state["pUp"], "price": state["price"],
            "side": None if state["pUp"] is None else ("UP" if state["pUp"] >= 50 else "DOWN"),
            "lines": [l for l in (state["status"], state.get("botline")) if l], "why": why, "recent": state["signals"][:12], "pre": state["pre"]}
    if state["signal"]:
        body.update(state["signal"])
    try:
        http("/model/post?name=pre", body)
    except Exception as e:
        print("post failed:", str(e)[:120], flush=True)


def main():
    for i in range(10):
        try:
            fetch_code(); break
        except Exception as e:
            print("couldn't download the pre-kalshi engine yet:", e, flush=True); time.sleep(30)
    else:
        time.sleep(1800); sys.exit("no pre-kalshi code")
    state = {"pUp": None, "price": None, "status": "connecting…", "signal": None, "signals": [], "pre": {}}
    post(state, "start")
    # His engine, exactly as he sent it: it keeps running and makes its own flips (its own rules).
    # We only pass on what it prints: its reading every ~5 s and each flip right away. Restarted only if it stops or goes quiet.
    while time.time() < END:
        p = subprocess.Popen([sys.executable, "-u", CODE_PATH], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, cwd=HERE,
                             env={**os.environ, "PYTHONWARNINGS": "ignore"})
        q = queue.Queue()
        threading.Thread(target=lambda: [q.put(l) for l in p.stdout] + [q.put(None)], daemon=True).start()
        last_post = 0
        state["status"] = "connecting…"
        try:
            while time.time() < END:
                try:
                    line = q.get(timeout=QUIET)
                except queue.Empty:
                    print("no line for", QUIET, "s: starting it again", flush=True); break
                if line is None:
                    break
                kind = read_line(state, line.strip())
                if kind:
                    state["status"] = "live"
                if kind == "flip":
                    post(state, "signal"); last_post = time.time()
                    # This log is public (public repo): no call details here, those are for members.
                    print(time.strftime("%H:%M:%S"), "flip posted", flush=True)
                elif kind and time.time() - last_post >= EVERY:
                    post(state, "scan"); last_post = time.time()
        finally:
            if p.poll() is None:
                p.kill()
            p.wait()
        if time.time() < END:
            time.sleep(10)  # it stopped or went quiet: start it again


if __name__ == "__main__":
    main()
