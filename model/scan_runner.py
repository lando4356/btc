"""Runs the owner's terminal scan bot (bot 2 on the phone page, the SCAN box) on GitHub, exactly as he sent it.

His code is not in this public repo: it's downloaded from the site's /model/code?name=scan with GitHub's signed token,
saved as model/_scan.py (never committed) and run unchanged. It trains on ~10 days of Coinbase 1-minute data, checks
every few seconds and keeps running, making its own calls ("SIGNAL: CALL UP/DOWN", its own threshold and cooldown).
Nothing is added to it: this only passes its readings (to /model/post?name=scan every ~30 s) and each call (right away)
on to the page's SCAN box.
"""
import os, re, subprocess, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from runner import BASE, END, HERE, github_token, http  # same site, same signed posts

import urllib.request

CODE_PATH = os.path.join(HERE, "_scan.py")
# any version of his bot: "BTC: $x | UP: y% | DOWN: z%" (clock versions add "(Win: +123 | Reach: ±$80)" after the price)
READ = re.compile(r"BTC: \$([\d,.]+)(?: \(Win:[^)]*\))? \| UP: ([\d.]+)% \| DOWN: ([\d.]+)%")
# its call lines (it keeps running after them): "SIGNAL: CALL UP" / "DIRECTIONAL CALL: CALL UP" (its main calls) and
# "BOUNCE CALL: BUY UP REVERSAL" (its bounce calls on the beaten-down side)
SIG = re.compile(r"(?:SIGNAL|DIRECTIONAL CALL): CALL (UP|DOWN)")
BOUNCE = re.compile(r"BOUNCE CALL: BUY (UP|DOWN) REVERSAL")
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
    # His bot, exactly as he sent it: it keeps running and makes its own calls (its own threshold and cooldown).
    # We only pass on what it prints: its reading every ~30 s and each call right away. Restarted only if it stops.
    while time.time() < END:
        p = subprocess.Popen([sys.executable, "-u", CODE_PATH], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, cwd=HERE,
                             env={**os.environ, "PYTHONWARNINGS": "ignore"})
        last_post = 0
        state["status"] = "training…"
        try:
            for line in p.stdout:
                line = line.strip()
                if time.time() > END:
                    break
                m = ACC.search(line)
                if m:
                    state["acc"] = f"Validation Accuracy: {m.group(1)}%"
                    state["status"] = "scanning"
                    post(state, "trained"); continue
                m = READ.search(line)
                if not m:
                    continue
                up, dn = float(m.group(2)), float(m.group(3))
                state["price"], state["pUp"] = float(m.group(1).replace(",", "")), up
                state["botline"] = re.sub(r"\[\d\d:\d\d:\d\d\]\s*|SIGNAL: |DIRECTIONAL CALL: |BOUNCE CALL: ", "", line)[:160]  # its own line (no clock: GitHub runs on UTC)
                ms, mb = SIG.search(line), BOUNCE.search(line)
                if ms or mb:  # its call
                    side, kind = (ms or mb).group(1), "call" if ms else "bounce"
                    found = {"signal": side, "signalKind": kind, "signalAt": int(time.time() * 1000), "signalPrice": state["price"], "signalConf": up if side == "UP" else dn}
                    state["signal"] = found
                    state["signals"] = ([{"at": found["signalAt"], "side": side, "pUp": up}] + state["signals"])[:12]
                    post(state, "signal"); last_post = time.time()
                    # This log is public (public repo): no call details here, those are for members.
                    print(time.strftime("%H:%M:%S"), "signal posted", flush=True)
                elif time.time() - last_post >= 30:
                    post(state, "scan"); last_post = time.time()
        finally:
            if p.poll() is None:
                p.kill()
            p.wait()
        if time.time() < END:
            time.sleep(30)  # it stopped on its own (error?): start it again


if __name__ == "__main__":
    main()
