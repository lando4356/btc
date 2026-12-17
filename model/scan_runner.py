"""Runs the owner's terminal scan bot (bot 2 on the phone page) on GitHub, exactly like his Terminal loop:

    while true; do python3 btc_scan_bot.py; sleep 60; done

His code is not in this public repo: it's downloaded from the site's /model/code?name=scan with GitHub's signed token,
saved as model/_scan.py (never committed) and run unchanged. It trains on ~10 days of Coinbase 1-minute data, checks
every 10 seconds, and when UP or DOWN reaches 60% prints "SIGNAL FOUND" and stops. Run here like the owner runs it:
scanning starts at the start of each 15-minute round and only a 60%+ in the last 5 minutes is the call (an earlier one
is posted as an early reading and the bot is started again); one call per round at most. Its live UP/DOWN reading is posted to /model/post?name=scan every ~30 s and every signal at once,
so the page can show it in its own call box.
"""
import os, re, subprocess, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from runner import BASE, END, HERE, github_token, http  # same site, same signed posts

import urllib.request

CODE_PATH = os.path.join(HERE, "_scan.py")
# any version of his bot: "BTC: $x | UP: y% | DOWN: z%" (clock versions add "(Win: +123 | Reach: ±$80)" after the price)
READ = re.compile(r"BTC: \$([\d,.]+)(?: \(Win:[^)]*\))? \| UP: ([\d.]+)% \| DOWN: ([\d.]+)%")
SIG = re.compile(r"SIGNAL: CALL (UP|DOWN)")                       # continuous versions' call line (keeps running after it)
THR = re.compile(r"for >= (\d+)% confidence")                     # its threshold, from its start line
FOUND = re.compile(r"SIGNAL FOUND: CALL (UP|DOWN) \(15m\) @ \$([\d,.]+)")
CONF = re.compile(r"Confidence:\s+([\d.]+)%")
ACC = re.compile(r"Validation Accuracy: ([\d.]+)%")


def fetch_code():
    req = urllib.request.Request(BASE + "/model/code?name=scan", headers={"Authorization": "Bearer " + github_token(), "User-Agent": "btc-scan-runner"})
    with urllib.request.urlopen(req, timeout=30) as r:
        code = r.read().decode()
    with open(CODE_PATH, "w") as f:
        f.write(code)
    print("scan bot code downloaded:", len(code), "bytes", flush=True)


def post(state, why):
    body = {"at": int(time.time() * 1000), "ok": state["pUp"] is not None, "pUp": state["pUp"], "price": state["price"],
            "side": None if state["pUp"] is None else ("UP" if state["pUp"] >= 50 else "DOWN"),
            "lines": [l for l in (state["acc"], state["status"], state.get("botline")) if l], "why": why, "recent": state["signals"][:12]}
    if state["signal"]:
        body.update(state["signal"])
    try:
        http("/model/post?name=scan", body)
    except Exception as e:
        print("post failed:", str(e)[:120], flush=True)


ROUND = int(os.environ.get("SCAN_ROUND_SECS", "900"))  # Kalshi's 15-minute rounds (changeable only for tests)
CALL_FROM = ROUND * 2 // 3                             # only a 60%+ in the last 5 minutes (minute 10-15) is a call
TRAIN = int(os.environ.get("SCAN_TRAIN_SECS", "60"))   # about how long a fresh start takes to train


def scan_round(R, state):
    """One round (R = its start): scan from the start; the first 60%+ in the last 5 minutes is the call. A 60%+ before
    that is only an early reading (his bot stops on it, so it's started again). True if it made a call."""
    end, call_from = R + ROUND, R + CALL_FROM
    while time.time() < end - TRAIN and time.time() < END:
        p = subprocess.Popen([sys.executable, "-u", CODE_PATH], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, cwd=HERE,
                             env={**os.environ, "PYTHONWARNINGS": "ignore"})
        last_post, found, thr, early_post = 0, None, 60.0, 0
        try:
            for line in p.stdout:
                line = line.strip()
                if time.time() >= end or time.time() > END:
                    break
                mt = THR.search(line)
                if mt:
                    thr = float(mt.group(1))
                elif "clock-synced" in line:
                    thr = 62.0
                m = ACC.search(line)
                if m:
                    state["acc"] = f"Validation Accuracy: {m.group(1)}%"
                    if not state["status"].startswith("early"):
                        state["status"] = "scanning · calls in the last 5 min"
                    post(state, "trained"); continue
                m, ev = READ.search(line), None
                if m:
                    up, dn = float(m.group(2)), float(m.group(3))
                    state["price"], state["pUp"] = float(m.group(1).replace(",", "")), up
                    state["botline"] = re.sub(r"\[\d\d:\d\d:\d\d\]\s*", "", line.replace("SIGNAL: ", ""))[:160]  # its own line (no clock: GitHub runs on UTC)
                    if max(up, dn) >= thr:
                        ev = ("UP" if up >= dn else "DOWN", state["price"], max(up, dn))
                    ms = SIG.search(line)
                    if ms:
                        ev = (ms.group(1), state["price"], up if ms.group(1) == "UP" else dn)
                if FOUND.search(line) or CONF.search(line):
                    continue  # the first version's own call block; its reading line above already counted
                if not ev:
                    if m and time.time() - last_post >= 30:
                        post(state, "scan"); last_post = time.time()
                    continue
                side, px, conf = ev
                if time.time() < call_from:  # too early in the round: show it, don't call
                    st = f"early {side} {conf:.1f}% · not a call (before the last 5 min)"
                    if st != state["status"] or time.time() - early_post >= 30:
                        state["status"] = st; post(state, "early"); early_post = last_post = time.time()
                    continue
                found = {"signal": side, "signalAt": int(time.time() * 1000), "signalPrice": px, "signalConf": round(conf, 1)}
                state["signal"] = found
                pup = conf if side == "UP" else 100 - conf  # stored as P(Up), like the model's calls
                state["signals"] = ([{"at": found["signalAt"], "side": side, "pUp": round(pup, 1)}] + state["signals"])[:12]
                state["status"] = "called · waiting for the next round"
                post(state, "signal")
                # This log is public (public repo): no call details here, those are for members.
                print(time.strftime("%H:%M:%S"), "signal posted", flush=True)
                return True
        finally:
            if p.poll() is None:
                p.kill()
            p.wait()
    state["status"] = "no call this round"
    post(state, "nocall")
    return False


def main():
    for i in range(10):
        try:
            fetch_code(); break
        except Exception as e:
            print("couldn't download the scan bot yet:", e, flush=True); time.sleep(30)
    else:
        time.sleep(1800); sys.exit("no scan bot code")
    state = {"pUp": None, "price": None, "acc": None, "status": "training…", "signal": None, "signals": []}
    post(state, "training")
    # Like the owner runs it: scanning starts at the start of each 15-minute round and only a 60%+ in the LAST 5 MINUTES
    # is a call (the bot itself calls at any 60%+; in a fast market that's the first check, e.g. Dec 17's $700 rally gave
    # 12 DOWN calls in a row). After a call, or a round with none, it starts fresh with the next round.
    while time.time() < END:
        now = time.time()
        R = now // ROUND * ROUND
        if R + ROUND - now < 2 * TRAIN:  # under 2 minutes left: start with the next round
            time.sleep(R + ROUND - now)
            continue
        state["status"] = "training…"
        scan_round(R, state)
        wait = R + ROUND - time.time()
        if wait > 0 and time.time() < END:
            time.sleep(min(wait, max(0, END - time.time())))


if __name__ == "__main__":
    main()
