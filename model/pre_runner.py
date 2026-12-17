"""Runs the owner's Kalshi KXBTC15M Scalp Engine (bot 3 on the phone page, the third box) on GitHub, as he sent it.

(Box 3 used to be his Pre-Kalshi engine; since Dec 17 it's this scalp engine. The site still calls the slot "pre".)
His code is not in this public repo: it's downloaded from the site's /model/code?name=pre with GitHub's signed token,
saved as model/_pre.py (never committed) and run unchanged. It watches Coinbase spot + Kraken Futures trades live and
Kalshi's open KXBTC15M market, and prints its own alerts: SCALP A (LEAD-LAG JUMP): BUY YES / NO @ x¢ | Target, then
SCALP TAKE PROFIT / SCALP STOP (CVD FLIPPED) / SCALP TIME EXIT. Nothing is added to it: this only passes each alert on
to the page right away (/model/post?name=pre), plus an "it's running" post every 30 s.
"""
import os, queue, re, subprocess, sys, threading, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from runner import BASE, END, HERE, github_token, http  # same site, same signed posts

import urllib.request

CODE_PATH = os.path.join(HERE, "_pre.py")
ALIVE = 30     # seconds between "still running" posts when it has nothing new
EVERY = 5      # if it prints a status line, pass it on at most this often
ENTRY = re.compile(r"SCALP ([A-Z]) \(([A-Z0-9 \-]{1,30})\): BUY (YES|NO) @ (\d+)¢ \| Target: (\d+)¢")
DETAIL = re.compile(r"Ticker: (KXBTC15M-[A-Z0-9-]+) \(([\d.]+)m left\) \| FutLead: ([+-])\$(\d+) \| Vol6s: ([+-])\$(\d+)k")
TP = re.compile(r"SCALP TAKE PROFIT: SELL (YES|NO) @ (\d+)¢ \(Entry: (\d+)¢ \| \+(\d+)¢ in (\d+)s\)")
STOP = re.compile(r"SCALP STOP \(CVD FLIPPED\): EXIT (YES|NO) @ (\d+)¢ \(Entry: (\d+)¢ \| ([+-]\d+)¢\)")
TIMEX = re.compile(r"SCALP TIME EXIT: CLOSE (YES|NO) @ (\d+)¢ \(Entry: (\d+)¢ \| ([+-]\d+)¢ \| (\d+)s\)")
now_ms = lambda: int(time.time() * 1000)


def fetch_code():
    req = urllib.request.Request(BASE + "/model/code?name=pre", headers={"Authorization": "Bearer " + github_token(), "User-Agent": "btc-pre-runner"})
    with urllib.request.urlopen(req, timeout=30) as r:
        code = r.read().decode()
    with open(CODE_PATH, "w") as f:
        f.write(code)
    print("scalp engine code downloaded:", len(code), "bytes", flush=True)


def read_line(state, line):
    """One line it printed -> state. Returns "alert" for an entry/exit, "status" for any other line of its own, None for banners."""
    s = state["pre"]
    m = ENTRY.search(line)
    if m:
        setup, name, side, entry, target = m.groups()
        state["pre"] = {"state": "open", "setup": setup, "name": name, "side": side, "entry": int(entry), "target": int(target), "at": now_ms()}
        state["signal"] = {"signal": "UP" if side == "YES" else "DOWN", "signalKind": "call", "signalAt": state["pre"]["at"]}
        state["signals"] = ([{"at": state["pre"]["at"], "side": state["signal"]["signal"], "pUp": int(entry)}] + state["signals"])[:12]
        return "alert"
    m = DETAIL.search(line)
    if m and s.get("state") == "open":
        t, mins, ls, lv, vs, vv = m.groups()
        s.update({"ticker": t, "mins": float(mins), "futLead": int(lv) * (1 if ls == "+" else -1), "vol6s": int(vv) * (1 if vs == "+" else -1)})
        return "alert"
    for kind, rx in (("tp", TP), ("stop", STOP), ("time", TIMEX)):
        m = rx.search(line)
        if m:
            g = m.groups()
            s.update({"state": kind, "side": g[0], "exit": int(g[1]), "entry": int(g[2]), "exitAt": now_ms(),
                      "pnl": int(g[3]), "held": int(g[4]) if kind != "stop" else round((now_ms() - (s.get("at") or now_ms())) / 1000)})
            return "alert"
    if not line or set(line) <= set("=$!-\a") or line.startswith("Starting Kalshi"):
        return None
    state["botline"] = re.sub(r"^\[\d\d:\d\d:\d\d\]\s*", "", line)[:160]  # its own status line, if it prints one (no clock: GitHub runs on UTC)
    return "status"


def post(state, why):
    body = {"at": now_ms(), "ok": True, "pUp": None, "price": None, "side": None,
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
            print("couldn't download the scalp engine yet:", e, flush=True); time.sleep(30)
    else:
        time.sleep(1800); sys.exit("no scalp engine code")
    state = {"status": "starting…", "signal": None, "signals": [], "pre": {}}
    post(state, "start")
    # His engine, exactly as he sent it: it keeps running and makes its own scalp calls (its own rules).
    # We only pass on what it prints. Restarted only if it stops.
    while time.time() < END:
        p = subprocess.Popen([sys.executable, "-u", CODE_PATH], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, cwd=HERE,
                             env={**os.environ, "PYTHONWARNINGS": "ignore"})
        q = queue.Queue()
        threading.Thread(target=lambda: [q.put(l) for l in p.stdout] + [q.put(None)], daemon=True).start()
        state["status"] = "running"
        last_post = time.time()
        post(state, "scan")
        try:
            while time.time() < END:
                try:
                    line = q.get(timeout=ALIVE)
                except queue.Empty:
                    line = ""
                if line is None:
                    break
                kind = read_line(state, line.strip())
                if kind == "alert":
                    post(state, "signal"); last_post = time.time()
                    # This log is public (public repo): no call details here, those are for members.
                    print(time.strftime("%H:%M:%S"), "scalp alert posted", flush=True)
                elif time.time() - last_post >= (EVERY if kind == "status" else ALIVE):
                    post(state, "scan"); last_post = time.time()
        finally:
            if p.poll() is None:
                p.kill()
            p.wait()
        if time.time() < END:
            time.sleep(10)  # it stopped: start it again


if __name__ == "__main__":
    main()
