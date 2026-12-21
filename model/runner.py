"""Runs the owner's model over and over on GitHub and posts its call to the site.

The model's code is not in this (public) repo: the runner downloads it from the site's /model/code with GitHub's
signed token, saves it as model/_model.py (never committed) and runs that file unchanged.

- Runs the model about once a minute and keeps the newest result.
- Posts it to https://btc.landomando-2020.workers.dev/model/post twice per 15-minute window (just after :14/:29/:44/:59,
  the "one minute before the window" run, and just after :07/:22/:37/:52), and whenever someone taps Run now on /model.
- Signs each post with GitHub's own sign-in token (OIDC), so there is no password anywhere.
Stops after RUN_SECS; the workflow then starts the next run.
"""
import json, os, re, subprocess, sys, time, urllib.request

BASE = os.environ.get("SITE", "https://btc.landomando-2020.workers.dev")
END = time.time() + int(os.environ.get("RUN_SECS", "20400"))
HERE = os.path.dirname(os.path.abspath(__file__))
LINE = re.compile(r"^(Out-of-Sample|Log Loss|High-Confidence|Next 15m)")
PRED = re.compile(r"Next 15m Prediction: (UP|DOWN) \(P\(Up\) = ([\d.]+)%\)")


CODE_PATH = os.path.join(HERE, "_model.py")


def fetch_code():
    req = urllib.request.Request(BASE + "/model/code", headers={"Authorization": auth(), "User-Agent": "btc-model-runner"})
    with urllib.request.urlopen(req, timeout=30) as r:
        code = r.read().decode()
    with open(CODE_PATH, "w") as f:
        f.write(code)
    print("model code downloaded:", len(code), "bytes", flush=True)


def run_model():
    t0 = time.time()
    try:
        p = subprocess.run([sys.executable, CODE_PATH], capture_output=True, text=True, timeout=240, cwd=HERE)
        out, err, code = p.stdout, p.stderr, p.returncode
    except subprocess.TimeoutExpired:
        out, err, code = "", "the model took over 4 minutes", 1
    m = PRED.search(out)
    return {
        "at": int(t0 * 1000), "secs": round(time.time() - t0, 1),
        "lines": [l.strip() for l in out.splitlines() if LINE.match(l.strip())],
        "side": m.group(1) if m else None, "pUp": float(m.group(2)) if m else None,
        "ok": code == 0 and bool(m), "err": None if (code == 0 and m) else short_err(err or out),
    }


def short_err(text):
    """Only the last line of an error (e.g. "ValueError: ..."), never the traceback: a traceback quotes lines of the model's code."""
    lines = [l.strip() for l in (text or "").splitlines() if l.strip() and not l.startswith((" ", "\t")) and not l.startswith("Traceback") and "File \"" not in l]
    return (lines[-1] if lines else "the model stopped with an error")[:200]


def github_token():
    url, tok = os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL"), os.environ.get("ACTIONS_ID_TOKEN_REQUEST_TOKEN")
    if not url or not tok:
        raise RuntimeError("no GitHub sign-in available (needs permissions: id-token: write)")
    req = urllib.request.Request(url + "&audience=btc-model", headers={"Authorization": "bearer " + tok})
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.load(r)["value"]


def auth():
    """The Authorization header for the site: on Render, its RUNNER_KEY (the same value is a secret on the site's worker);
    on GitHub (no RUNNER_KEY), GitHub's own signed token as before."""
    k = os.environ.get("RUNNER_KEY")
    return ("Key " + k) if k else ("Bearer " + github_token())


def http(path, body=None):
    headers = {"Content-Type": "application/json", "User-Agent": "btc-model-runner"}
    if body is not None:
        headers["Authorization"] = auth()
    req = urllib.request.Request(BASE + path, data=None if body is None else json.dumps(body).encode(), headers=headers, method="POST" if body is not None else "GET")
    with urllib.request.urlopen(req, timeout=35) as r:  # /model/ask can wait up to 20 s for a tap
        return json.load(r)


def bet_key(r):
    """(round it's for, side) when a run is a bet by the page's default rule: P(Up) 55%+ = UP, 45% or less = DOWN."""
    if not r or not r.get("ok") or r.get("pUp") is None or 45 < r["pUp"] < 55:
        return None
    return (r["at"] // 900000 * 900000 + 900000, "UP" if r["pUp"] >= 55 else "DOWN")


def main():
    for i in range(10):
        try:
            fetch_code(); break
        except Exception as e:
            print("couldn't download the model yet:", e, flush=True); time.sleep(30)
    else:
        sys.exit("no model code")
    latest, recent, posted_slot, answered = None, [], None, 0
    posted_bet, bet_posts = None, {}  # (slow store only) extra posts as soon as a run is a bet, at most 2 per round
    posted_at = 0      # the run last posted
    fast = False       # the site keeps calls in D1: post every run, and wait there for taps (a tap arrives in ~1 s)
    try:               # a tap from before this runner started isn't waiting anymore
        t0 = http("/model/ask").get("t", 0)
        if t0 and time.time() * 1000 - t0 > 120000:
            answered = t0
    except Exception:
        pass
    next_run = 0
    while time.time() < END:
        now = time.time()
        if now >= next_run:
            latest = run_model()
            # This log is public (public repo), so it never shows the call or the model's output: those are for members.
            print(time.strftime("%H:%M:%S"), "ran ok" if latest["ok"] else "ran with an error", flush=True)
            if latest["ok"]:
                recent = ([{"at": latest["at"], "side": latest["side"], "pUp": latest["pUp"]}] + recent)[:12]
            next_run = now + 55
        # which post is due: every new run (fast store), or the run just after :14/:29/:44/:59 or :07/:22/:37/:52
        t = time.gmtime(latest["at"] / 1000) if latest else None
        slot = None
        if t and t.tm_min % 15 in (14, 7):
            slot = (t.tm_yday, t.tm_hour, t.tm_min)
        why = None
        if latest and latest["at"] > posted_at and (fast or not posted_at):  # the first run always goes out (that's how we learn the store)
            why = "live"
        elif slot and slot != posted_slot:
            why = "on schedule"
        elif not fast and bet_key(latest) and bet_key(latest) != posted_bet and bet_posts.get(bet_key(latest)[0], 0) < 2:
            why = "bet found"
        ask = 0
        if not why:  # nothing to post: wait for a tap until the next run is due (the site answers as soon as someone taps)
            w = max(1, min(20, int(next_run - time.time())))
            t1 = time.time()
            try:
                ask = http(f"/model/ask?after={answered}&wait={w}" if fast else "/model/ask").get("t", 0)
            except Exception as e:
                print("ask check failed:", e, flush=True)
            if not (ask and ask > answered) and time.time() - t1 < 2:
                time.sleep(5)
        if ask and ask > answered:
            if latest and latest["at"] < ask:  # a tap always gets a fresh run, so the answer reflects that moment
                latest = run_model(); next_run = time.time() + 55
                if latest["ok"]:
                    recent = ([{"at": latest["at"], "side": latest["side"], "pUp": latest["pUp"]}] + recent)[:12]
            why = "run now"
        if why and latest:
            try:
                res = http("/model/post", {**latest, "why": why, "answered": ask if why == "run now" else None, "recent": recent})
                fast = res.get("store") == "d1"
                posted_at = latest["at"]
                if why == "run now":
                    answered = ask
                elif why == "bet found":
                    posted_bet = bet_key(latest); bet_posts[posted_bet[0]] = bet_posts.get(posted_bet[0], 0) + 1
                elif why == "on schedule":
                    posted_slot = slot
                if slot:
                    posted_slot = slot
                if bet_key(latest):
                    posted_bet = bet_key(latest)
                print("posted", why, flush=True)
            except Exception as e:
                print("post failed:", e, flush=True)
                time.sleep(5)


if __name__ == "__main__":
    main()
