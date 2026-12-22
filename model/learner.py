"""LEARNER: the learn-only AI engine.

Owner, Dec 21 2026 6:47 PM CT: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has
live data". 6:52 PM CT: "Chart should call long and shorts from whale volume. Machine will learn how much volume in and out makes
chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info." 6:54 PM CT: "Learn heavy
liq sells and buys how they effect the chart with the amount of whale volume come up with an equation to make the call in a
direction." 6:57 PM CT: "Chart needs to change time zones for best trading activity for that time of day".

It makes NO calls and NO bets: it only watches, writes down and learns. Nonstop on GitHub (.github/workflows/learner.yml).

What it watches (the same markets as the site, model/aggr_feeds.py): aggr.trade's 33 BTC markets (every trade, normalized to
dollars), whale prints (one exchange's same-side fills within 150 ms adding to $100k+), 3-second sweeps, liquidations (Bybit,
OKX, Binance, Deribit, BitMEX, plus Bybit's and OKX's inverse swaps added here), and Kalshi's KXBTC15M round (strike, close,
YES price) from the site's /k.

Two things it learns, each with an AI forest (river's adaptive random forest) and a plain linear model:
  1. WHALE head: every 5 s, will the price be higher or lower 60 s from now, given the whale volume in (buys) and out (sells),
     liquidations, sweeps, the flow and how far the price already moved for that volume (a big print that didn't move the price
     is the "false info" case). Learned 60 s later, when the answer is in. Also a plain table: how much net whale volume, pushing
     WITH the last minute's move or AGAINST it, kept the price going / turned it over the next minute.
  2. THE EQUATION (part of the whale head): a plain logistic equation with only six inputs, so it can be read and used on a
     chart: P(UP in 60 s) = 1 / (1 + e^-z), z = b0 + b1*WB + b2*WS + b3*LB + b4*LS + b5*M + b6*F, where
     WB / WS = ln(1 + whale buys / sells in the last minute / $100k), LB / LS = ln(1 + shorts / longs liquidated in the last
     minute / $100k) (shorts liquidated = forced buys, longs = forced sells), M = the last minute's move (in volatility units),
     F = how far the price moved for the whale volume (the false-info check). The b's are learned live; its calls (60%+ UP,
     40% or less DOWN) are scored. Plus a plain table of what the next minute did after heavy liquidations.
     TIME OF DAY: every sample is tagged with its trading session (Eastern time: Asia 7 PM-3 AM, London 3-8 AM, New York
     8 AM-4 PM, After hours 4-7 PM) and each session has its OWN equation, learned only from its own hours; the scoreboard shows
     which hours read best, so a chart can switch to the current session's equation.
  3. ROUND head: every 5 s of a Kalshi round, will BTC finish over Kalshi's strike (YES)? Learned when Kalshi settles the round.

Every prediction is scored BEFORE the model learns that answer (it never sees the answer first), next to baselines it has to
beat to be worth putting on a chart: a coin flip / "keeps going" for the whale head; the plain math chance from price, strike and
volatility, and Kalshi's own YES price, for the round head.

Memory: ~/learner (model.pkl = the models + scores, samples/*.csv = everything it saw, for later), kept from run to run with
GitHub's cache. Scoreboard: bot/learner/RESULTS.md (saved to the repo at the end of each ~5h40m run).
"""
import csv, json, math, os, pickle, sys, threading, time
from collections import deque
from datetime import datetime, timezone

from zoneinfo import ZoneInfo

import requests
from river import compose, forest, linear_model, optim, preprocessing

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import aggr_feeds as A  # noqa: E402

SITE = os.environ.get("SITE", "https://btc.landomando-2020.workers.dev")
HOME = os.path.expanduser(os.environ.get("LEARNER_HOME", "~/learner"))
OUT = os.environ.get("LEARNER_OUT", "bot/learner")
EVERY = 5          # a sample every 5 s
AHEAD = 60         # the whale head looks 60 s ahead
P = 900            # a Kalshi round = 15 min
KEEP_DAYS = 60     # days of samples kept in the cache

ET = ZoneInfo("America/New_York")
SESSIONS = ("Asia", "London", "New York", "After hours")
clock = time.time  # replaced by a fake clock in the check (bot/test/learner.check.py)


def getj(path):
    r = requests.get(SITE + path, timeout=4, headers={"cache-control": "no-store"})
    return r.json()


# ---------------- what it sees (filled by the feed threads) ----------------
LOCK = threading.Lock()
SEC = {}            # second -> [spot buy $, spot sell $, perp buy $, perp sell $]
WH = deque()        # whale prints: (t, usd, buy)
LQ = deque()        # liquidations: (t, usd, long_liquidated)
PEND = {}           # (exchange, side) -> [t0, usd]: fills within 150 ms add up to one print
PX = {}             # second -> (spot price, perp price), sampled once a second


def _flush(k, q):
    if q[1] >= 100000:
        WH.append((q[0], q[1], k[1]))


def on_trade(name, kind, px, btc, buy, t):
    usd = px * btc
    with LOCK:
        b = SEC.get(int(t))
        if b is None:
            b = SEC[int(t)] = [0.0, 0.0, 0.0, 0.0]
        b[(0 if buy else 1) + (2 if kind == "perp" else 0)] += usd
        k = (name, bool(buy)); q = PEND.get(k)
        if q and t - q[0] < 0.15:
            q[1] += usd; return
        if q:
            _flush(k, q)
        PEND[k] = [t, usd]


def on_liq(name, px, usd, long_liq, t):
    with LOCK:
        LQ.append((t, usd, bool(long_liq)))


def extra_liq_feeds():
    """liquidations the shared feed module doesn't read: Bybit's inverse BTCUSD (every liquidation, 500 ms) and OKX's
    BTC-USD-SWAP (1 contract = $100); both: who was liquidated, as on the WHALE page"""
    f = float
    def byi(m, ws):
        if m.get("topic") == "allLiquidation.BTCUSD" and m.get("data"):
            for d in (m["data"] if isinstance(m["data"], list) else [m["data"]]):
                A.liq("Bybit inverse", f(d["p"]), f(d["v"]), d["S"] == "Buy", d.get("T"), True)  # Buy = a long was liquidated
    A.feed("Bybit inverse liquidations", "wss://stream.bybit.com/v5/public/inverse", [{"op": "subscribe", "args": ["allLiquidation.BTCUSD"]}], byi, {"op": "ping"})
    def okxi(m, ws):
        if (m.get("arg") or {}).get("channel") != "liquidation-orders":
            return
        for o in m.get("data") or []:
            if o.get("instId") == "BTC-USD-SWAP" or o.get("instFamily") == "BTC-USD":
                for d in o.get("details") or []:
                    A.liq("OKX inverse", f(d["bkPx"]), f(d["sz"]) * 100, d.get("posSide") == "long" or (d.get("posSide") == "net" and d.get("side") == "sell"), f(d.get("ts") or 0), True)
    A.feed("OKX inverse liquidations", "wss://ws.okx.com:8443/ws/v5/public", [{"op": "subscribe", "args": [{"channel": "liquidation-orders", "instType": "SWAP"}]}], okxi, "ping", 25)


# ---------------- features ----------------
def session(t):
    """the trading session at time t, by the clock in New York: Asia 7 PM-3 AM, London 3-8 AM, New York 8 AM-4 PM, After hours 4-7 PM"""
    h = datetime.fromtimestamp(t, ET); x = h.hour + h.minute / 60
    return "London" if 3 <= x < 8 else "New York" if 8 <= x < 16 else "After hours" if 16 <= x < 19 else "Asia"


def sgnlog(x):
    return math.copysign(math.log1p(abs(x)), x)


def phi(z):
    return 0.5 * (1 + math.erf(z / math.sqrt(2)))


def px_at(s, back=10):
    for i in range(back + 1):
        v = PX.get(s - i)
        if v:
            return v
    return None


def flows(now_s, w):
    a = [0.0, 0.0, 0.0, 0.0]
    for s in range(now_s - w + 1, now_s + 1):
        b = SEC.get(s)
        if b:
            a[0] += b[0]; a[1] += b[1]; a[2] += b[2]; a[3] += b[3]
    return a


def sigma(now_s, px):
    """$ per root-second, from 10 s price changes over the last 30 minutes"""
    xs = [PX[s][0] for s in range(now_s - 1800, now_s + 1, 10) if s in PX]
    d = [b - a for a, b in zip(xs, xs[1:])]
    if len(d) < 20:
        return max(px * 9e-5, 0.5)
    m = sum(d) / len(d)
    return max(math.sqrt(sum((x - m) ** 2 for x in d) / len(d) / 10), 0.5)


def features(now):
    """what the market looks like now; None until there are prices"""
    s = int(now)
    with LOCK:
        cur = px_at(s, 3)
        if not cur:
            return None
        px, pp = cur
        sig = sigma(s, px)
        ago = lambda w: (px_at(s - w) or px_at(min(PX) if PX else s) or cur)[0]
        f = {}
        for w in (10, 60, 300):
            f[f"mom{w}"] = max(-8, min(8, (px - ago(w)) / (sig * math.sqrt(w))))
        for w in (5, 15, 60, 300):
            a = flows(s, w); b, sl = a[0] + a[2], a[1] + a[3]
            f[f"net{w}"] = sgnlog((b - sl) / 1e5)
            if w in (15, 60):
                f[f"buy{w}"] = (b / (b + sl) - 0.5) if b + sl > 0 else 0.0
        a60 = flows(s, 60); a300 = flows(s, 300)
        f["spot60"] = sgnlog((a60[0] - a60[1]) / 1e5); f["perp60"] = sgnlog((a60[2] - a60[3]) / 1e5)
        f["act"] = math.log((sum(a60) / 60 + 1) / (sum(a300) / 300 + 1))
        wb60 = sum(u for t, u, bu in WH if t >= now - 60 and bu); ws60 = sum(u for t, u, bu in WH if t >= now - 60 and not bu)
        wn300 = sum(u if bu else -u for t, u, bu in WH if t >= now - 300)
        f["wbuy60"] = math.log1p(wb60 / 1e5); f["wsell60"] = math.log1p(ws60 / 1e5)
        f["whale60"] = sgnlog((wb60 - ws60) / 1e5); f["whale300"] = sgnlog(wn300 / 1e5)
        f["whales60"] = float(sum(1 for t, u, bu in WH if t >= now - 60))
        # how far the price moved for the whale volume of the last minute: a big net print with no move (or a move the other
        # way) is volume that got absorbed, or false info
        wn60 = wb60 - ws60
        f["absorb60"] = 0.0 if abs(wn60) < 1e5 else max(-8, min(8, (px - ago(60)) / sig * math.copysign(1, wn60) / (abs(wn60) / 1e5) ** 0.5))
        fb30 = sum(u for t, u, lg in LQ if t >= now - 30 and not lg); fs30 = sum(u for t, u, lg in LQ if t >= now - 30 and lg)
        l300 = sum(-u if lg else u for t, u, lg in LQ if t >= now - 300)
        f["liq30"] = sgnlog((fb30 - fs30) / 1e5); f["liq300"] = sgnlog(l300 / 1e5)  # + = shorts liquidated (forced buys)
        lb60 = sum(u for t, u, lg in LQ if t >= now - 60 and not lg); ls60 = sum(u for t, u, lg in LQ if t >= now - 60 and lg)
        f["lb60"] = math.log1p(lb60 / 1e5); f["ls60"] = math.log1p(ls60 / 1e5); f["_liqnet60"] = lb60 - ls60
        mb = ms = 0.0
        for e in range(s - 59, s + 1):
            b3 = s3 = 0.0
            for q in range(e - 2, e + 1):
                x = SEC.get(q)
                if x:
                    b3 += x[0] + x[2]; s3 += x[1] + x[3]
            if b3 + s3 > 0:
                if b3 / (b3 + s3) >= 0.7: mb = max(mb, b3)
                if s3 / (b3 + s3) >= 0.7: ms = max(ms, s3)
        f["sweepb60"] = math.log1p(mb / 1e5); f["sweeps60"] = math.log1p(ms / 1e5)
        f["basis"] = max(-5, min(5, (pp - px) / sig)) if pp else 0.0
        # chop: the price crossed its 60-minute VWAP how many times in the last 15 one-minute closes
        pv = vv = 0.0
        for q in range(s - 3600, s + 1):
            x, y = SEC.get(q), PX.get(q)
            if x and y:
                v = sum(x); pv += y[0] * v; vv += v
        vw = pv / vv if vv > 0 else px
        cross, prev = 0, None
        for m_ in range(15, -1, -1):
            c = px_at(s - m_ * 60, 30)
            if c:
                sg = (c[0] > vw) - (c[0] < vw)
                if prev is not None and sg and sg != prev: cross += 1
                if sg: prev = sg
        f["chop"] = cross / 10.0
        f["vol"] = sig / px * 1e4
    h = datetime.fromtimestamp(now, timezone.utc)
    f["hsin"] = math.sin(2 * math.pi * (h.hour + h.minute / 60) / 24); f["hcos"] = math.cos(2 * math.pi * (h.hour + h.minute / 60) / 24)
    f["wknd"] = 1.0 if h.weekday() >= 5 else 0.0
    ss = session(now); f["s_asia"] = float(ss == "Asia"); f["s_london"] = float(ss == "London"); f["s_ny"] = float(ss == "New York")
    return f, px, sig


WHALE_FEATS = ["mom10", "mom60", "mom300", "net5", "net15", "net60", "net300", "buy15", "buy60", "spot60", "perp60", "act",
               "wbuy60", "wsell60", "whale60", "whale300", "whales60", "absorb60", "liq30", "liq300", "lb60", "ls60", "sweepb60", "sweeps60",
               "basis", "chop", "vol", "hsin", "hcos", "wknd", "s_asia", "s_london", "s_ny"]
ROUND_FEATS = ["left", "z", "gap", "twap_z"] + WHALE_FEATS
EQ_FEATS = ["wbuy60", "wsell60", "lb60", "ls60", "mom60", "absorb60"]   # the equation's six inputs
EQ_NAMES = {"wbuy60": "WB", "wsell60": "WS", "lb60": "LB", "ls60": "LS", "mom60": "M", "absorb60": "F"}


# ---------------- the learners ----------------
def new_models():
    lin = lambda: compose.Pipeline(preprocessing.StandardScaler(), linear_model.LogisticRegression(optimizer=optim.SGD(0.01), l2=1e-4))
    return {"whale": {"forest": forest.ARFClassifier(n_models=10, seed=7), "linear": lin(),
                      "equation": linear_model.LogisticRegression(optimizer=optim.SGD(0.01), l2=0.0)},  # no scaler: its b's read in the inputs' own units
            "session": {n: linear_model.LogisticRegression(optimizer=optim.SGD(0.01), l2=0.0) for n in SESSIONS},  # one equation per time of day
            "round": {"forest": forest.ARFClassifier(n_models=10, seed=11), "linear": lin()}}


def new_brain():
    return {"models": new_models(), "stats": {}, "table": {}, "liqtable": {}, "eqcalls": [0, 0], "sesscalls": {}, "hist": deque(maxlen=300),
            "rounds": 0, "whale_n": 0, "since": None, "last_rounds": deque(maxlen=12)}


B = new_brain()


def prob(model, x):
    p = model.predict_proba_one(x)
    return float(p.get(True, 0.5)) if p else 0.5


def score(head, name, bucket, p, y):
    """test-then-learn: the score of one prediction made before the answer was learned"""
    p = min(max(p, 1e-4), 1 - 1e-4)
    for b in (bucket, "all"):
        st = B["stats"].setdefault(head, {}).setdefault(name, {}).setdefault(b, [0, 0.0, 0.0, 0])
        st[0] += 1; st[1] += -math.log(p if y else 1 - p); st[2] += (p - y) ** 2; st[3] += int((p >= 0.5) == bool(y))


def whale_bucket(net):
    a = abs(net)
    return "no whale" if a < 1e5 else "$100-250k" if a < 2.5e5 else "$250-500k" if a < 5e5 else "$500k-1M" if a < 1e6 else "$1M+"


def round_bucket(left):
    return "10-15 min left" if left > 600 else "5-10 min left" if left > 300 else "1-5 min left" if left > 60 else "last minute"


# ---------------- the loop ----------------
K = {}             # the open Kalshi round, from the site's /k
ROUNDS = {}        # ticker -> {strike, close, samples}
WAIT = deque()     # whale-head samples waiting 60 s for their answer: (t, px, x, whale net 60 s $, last minute's move $, liquidation net 60 s $)
DONE = {}          # ticker -> time we gave up / settled
LAST = {"k": 0, "kr": 0, "sample": 0, "log": 0, "px": 0}


def poll_k(now):
    try:
        j = getj("/k")
        if j.get("ticker") and j.get("floor_strike") is not None:
            close = datetime.fromisoformat(str(j["close_time"]).replace("Z", "+00:00")).timestamp()
            fl = lambda k: float(j[k]) if j.get(k) not in (None, "") else None
            K.update(ticker=j["ticker"], strike=float(j["floor_strike"]), close=close, yb=fl("yes_bid_dollars"), ya=fl("yes_ask_dollars"), at=now)
    except Exception:
        pass


def settle(ticker, y):
    R = ROUNDS.pop(ticker, None); DONE[ticker] = clock()
    if not R or len(R["samples"]) < 10:
        return
    M = B["models"]["round"]; rows = []
    for smp in R["samples"]:
        x = smp["x"]; bk = round_bucket(smp["left"])
        pf, pl = prob(M["forest"], x), prob(M["linear"], x)
        score("round", "AI forest", bk, pf, y); score("round", "AI linear", bk, pl, y); score("round", "math only", bk, smp["p_math"], y)
        if smp["p_kalshi"] is not None:
            score("round", "Kalshi price", bk, smp["p_kalshi"], y)
        rows.append({**x, "t": smp["t"], "y": int(y), "p_forest": round(pf, 4), "p_linear": round(pl, 4), "p_math": round(smp["p_math"], 4), "p_kalshi": smp["p_kalshi"]})
        smp["pf"] = pf
    for smp in R["samples"]:  # then learn the answer
        M["forest"].learn_one(smp["x"], bool(y)); M["linear"].learn_one(smp["x"], bool(y))
    at5 = min(R["samples"], key=lambda q: abs(q["left"] - 300))
    B["last_rounds"].append({"ticker": ticker, "y": int(y), "forest": round(at5["pf"], 2), "kalshi": at5["p_kalshi"], "math": round(at5["p_math"], 2)})
    B["rounds"] += 1; B["since"] = B["since"] or R["samples"][0]["t"]
    save_rows("round", rows)


def learn_whale(now):
    M = B["models"]["whale"]; rows = []
    while WAIT and WAIT[0][0] + AHEAD <= now:
        t, px, x, wn, mv, ln = WAIT.popleft()
        after = px_at(int(t + AHEAD), 5)
        if not after or after[0] == px:
            continue
        y = after[0] > px; bk = whale_bucket(wn)
        pf, pl = prob(M["forest"], x), prob(M["linear"], x)
        xe = {k: x[k] for k in EQ_FEATS}; pe = prob(M["equation"], xe)
        score("whale", "AI forest", bk, pf, y); score("whale", "AI linear", bk, pl, y); score("whale", "equation", bk, pe, y)
        score("whale", "coin flip", bk, 0.5, y)
        if pe >= 0.6 or pe <= 0.4:  # the equation's calls: UP at 60%+, DOWN at 40% or less
            B["eqcalls"][0] += 1; B["eqcalls"][1] += int((pe >= 0.6) == y)
        ss = session(t); ME = B["models"]["session"][ss]; ps = prob(ME, xe)  # this time of day's own equation
        score("bysession", "AI forest", ss, pf, y); score("bysession", "equation (all hours)", ss, pe, y)
        score("bysession", "equation (this session)", ss, ps, y); score("bysession", "coin flip", ss, 0.5, y)
        if ps >= 0.6 or ps <= 0.4:
            c = B["sesscalls"].setdefault(ss, [0, 0]); c[0] += 1; c[1] += int((ps >= 0.6) == y)
        if abs(ln) >= 1e5:  # heavy liquidations: did the next minute go the forced way (shorts out = up, longs out = down)?
            c = B["liqtable"].setdefault(f"{'shorts' if ln > 0 else 'longs'}|{whale_bucket(ln)}", [0, 0]); c[0] += 1; c[1] += int(y == (ln > 0))
        if mv:
            score("whale", "keeps going", bk, 0.6 if mv > 0 else 0.4, y)
        if abs(wn) >= 1e5 and mv:  # the plain table: net whale $ pushing WITH the last minute's move, or AGAINST it
            key = f"{'with' if (wn > 0) == (mv > 0) else 'against'}|{bk}"
            c = B["table"].setdefault(key, [0, 0]); c[0] += 1; c[1] += int((after[0] > px) == (wn > 0))
        M["forest"].learn_one(x, y); M["linear"].learn_one(x, y); M["equation"].learn_one(xe, y); ME.learn_one(xe, y); B["whale_n"] += 1
        rows.append({**x, "t": t, "y": int(y), "whale_net": round(wn), "liq_net": round(ln), "move60": round(mv, 2), "p_forest": round(pf, 4), "p_linear": round(pl, 4), "p_equation": round(pe, 4), "session": ss, "p_session_eq": round(ps, 4)})
    if rows:
        save_rows("whale", rows)


def sample(now):
    r = features(now)
    if not r:
        return
    f, px, sig = r
    s = int(now)
    with LOCK:
        wn = sum(u if bu else -u for t, u, bu in WH if t >= now - 60)
        a = px_at(s - 60)
    mv = px - a[0] if a else 0.0
    WAIT.append((now, px, {k: f[k] for k in WHALE_FEATS}, wn, mv, f["_liqnet60"]))  # (_liqnet60 is not a model input)
    if K.get("ticker") and now - K.get("at", 0) < 10 and 5 < K["close"] - now <= P:
        left = K["close"] - now; strike = K["strike"]
        with LOCK:
            tw = [PX[q][0] for q in range(s - 59, s + 1) if q in PX]
        twap = sum(tw) / len(tw) if tw else px
        den = sig * math.sqrt(left + 30)
        x = {"left": left / P, "z": max(-8, min(8, (px - strike) / den)), "gap": (px - strike) / 100, "twap_z": max(-8, min(8, (twap - strike) / den))}
        x.update({k: f[k] for k in WHALE_FEATS})
        yb, ya = K.get("yb"), K.get("ya")
        pk = (yb + ya) / 2 if yb is not None and ya is not None else None
        R = ROUNDS.setdefault(K["ticker"], {"strike": strike, "close": K["close"], "samples": []})
        R["samples"].append({"t": now, "left": left, "x": x, "p_math": phi(x["z"]), "p_kalshi": pk})


def step(now):
    """one second of work: prices, whale prints, a sample every 5 s, answers that came in, Kalshi's results"""
    s = int(now)
    with LOCK:
        for k, q in list(PEND.items()):
            if now - q[0] >= 0.15:
                _flush(k, q); del PEND[k]
    if s != LAST["px"]:
        sp, pp = A.global_px("spot", now), A.global_px("perp", now)
        if sp:
            with LOCK:
                PX[s] = (sp, pp)
        LAST["px"] = s
    if now - LAST["k"] >= 2:
        LAST["k"] = now; poll_k(now)
    if now - LAST["sample"] >= EVERY:
        LAST["sample"] = now; sample(now)
    learn_whale(now)
    if now - LAST["kr"] >= 10:
        LAST["kr"] = now
        for tk, R in list(ROUNDS.items()):
            if R["close"] + 5 > now:
                continue
            if now - R["close"] > 1800:
                ROUNDS.pop(tk, None); continue
            try:
                res = (getj(f"/kr?ticker={tk}") or {}).get("result")
            except Exception:
                res = None
            if res in ("yes", "no"):
                settle(tk, res == "yes"); save(); write_results(now)
    with LOCK:  # forget what no feature needs any more
        cut = s - 3700
        for d in (SEC, PX):
            for q in [q for q in d if q < cut]:
                del d[q]
        while WH and WH[0][0] < now - 600: WH.popleft()
        while LQ and LQ[0][0] < now - 600: LQ.popleft()


# ---------------- memory + scoreboard ----------------
def save_rows(head, rows):
    d = os.path.join(HOME, "samples"); os.makedirs(d, exist_ok=True)
    day = datetime.fromtimestamp(rows[0]["t"], timezone.utc).strftime("%Y-%m-%d")
    path = os.path.join(d, f"{head}-{day}.csv"); new = not os.path.exists(path)
    with open(path, "a", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()), extrasaction="ignore")
        if new: w.writeheader()
        w.writerows(rows)
    cut = time.time() - KEEP_DAYS * 86400
    for n in os.listdir(d):
        if os.path.getmtime(os.path.join(d, n)) < cut: os.remove(os.path.join(d, n))


def save():
    os.makedirs(HOME, exist_ok=True)
    tmp = os.path.join(HOME, "model.pkl.tmp")
    with open(tmp, "wb") as fh:
        pickle.dump(B, fh)
    os.replace(tmp, os.path.join(HOME, "model.pkl"))


def load():
    global B
    try:
        with open(os.path.join(HOME, "model.pkl"), "rb") as fh:
            B = pickle.load(fh)
        fresh = new_brain()  # anything added since that memory was saved starts fresh
        for k, v in fresh.items(): B.setdefault(k, v)
        for h, ms in fresh["models"].items():
            for n, m in ms.items(): B["models"].setdefault(h, {}).setdefault(n, m)
        return True
    except Exception:
        return False


def pct(st):
    return f"{st[3] / st[0] * 100:.1f}%" if st and st[0] else "—"


def brier(st):
    return f"{st[2] / st[0]:.4f}" if st and st[0] else "—"


def write_results(now):
    S = B["stats"]; L = []
    when = datetime.fromtimestamp(now, timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    since = datetime.fromtimestamp(B["since"], timezone.utc).strftime("%Y-%m-%d %H:%M UTC") if B["since"] else "—"
    L += ["# LEARNER: the learn-only AI engine", "",
          'Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and '
          '"Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."', "",
          "It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.", "",
          f"Updated {when}. Whale answers learned: **{B['whale_n']:,}**. Kalshi rounds learned: **{B['rounds']}** (since {since}).", ""]
    W = S.get("whale", {})
    L += ["## 1. Whale head: up or down 60 s from now", "",
          "Brier: lower is better (a coin flip = 0.2500).", "",
          "| | right | Brier | answers |", "|---|---|---|---|"]
    for n in ("AI forest", "AI linear", "equation", "keeps going", "coin flip"):
        st = W.get(n, {}).get("all"); L.append(f"| {n} | {pct(st)} | {brier(st)} | {st[0] if st else 0:,} |")
    L += ["", "By net whale volume in the last minute (AI forest, right %):", "", "| whale $ | AI forest | keeps going | answers |", "|---|---|---|---|"]
    for bk in ("no whale", "$100-250k", "$250-500k", "$500k-1M", "$1M+"):
        st = W.get("AI forest", {}).get(bk); kg = W.get("keeps going", {}).get(bk)
        L.append(f"| {bk} | {pct(st)} | {pct(kg)} | {st[0] if st else 0:,} |")
    L += ["", "### Stay or turn: what the next minute did after net whale volume", "",
          "WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.", "",
          "| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |", "|---|---|---|---|"]
    T = B["table"]
    for bk in ("$100-250k", "$250-500k", "$500k-1M", "$1M+"):
        w, a = T.get(f"with|{bk}"), T.get(f"against|{bk}")
        f_ = lambda c: f"{c[1] / c[0] * 100:.0f}% of {c[0]}" if c and c[0] else "—"
        L.append(f"| {bk} | {f_(w)} | {f_(a)} | |")
    L += equation_text() + session_text()
    R = S.get("round", {})
    L += ["", "## 3. Round head: will BTC finish over Kalshi's strike (YES)", "",
          "| | right | Brier | samples |", "|---|---|---|---|"]
    for n in ("AI forest", "AI linear", "math only", "Kalshi price"):
        st = R.get(n, {}).get("all"); L.append(f"| {n} | {pct(st)} | {brier(st)} | {st[0] if st else 0:,} |")
    L += ["", "| time left | AI forest | math only | Kalshi price |", "|---|---|---|---|"]
    for bk in ("10-15 min left", "5-10 min left", "1-5 min left", "last minute"):
        L.append(f"| {bk} | {pct(R.get('AI forest', {}).get(bk))} | {pct(R.get('math only', {}).get(bk))} | {pct(R.get('Kalshi price', {}).get(bk))} |")
    if B["last_rounds"]:
        L += ["", "Last rounds (chances of YES with 5 min left):", "", "| round | result | AI forest | math | Kalshi |", "|---|---|---|---|---|"]
        for r in list(B["last_rounds"])[::-1]:
            L.append(f"| {r['ticker']} | {'YES' if r['y'] else 'NO'} | {r['forest']:.2f} | {r['math']:.2f} | {'—' if r['kalshi'] is None else format(r['kalshi'], '.2f')} |")
    fw, fr = W.get("AI forest", {}).get("all"), R.get("AI forest", {}).get("all")
    cw, mr, kr = W.get("coin flip", {}).get("all"), R.get("math only", {}).get("all"), R.get("Kalshi price", {}).get("all")
    ready_w = bool(fw and cw and fw[0] >= 20000 and fw[2] / fw[0] < cw[2] / cw[0] - 0.002)
    ready_r = bool(fr and mr and kr and B["rounds"] >= 200 and fr[2] / fr[0] < min(mr[2] / mr[0], kr[2] / kr[0]))
    L += ["", "## Ready for a chart?", "",
          f"- Whale head: {'**yes**' if ready_w else 'not yet'} (needs 20,000+ answers and a Brier clearly under a coin flip's)",
          f"- Round head: {'**yes**' if ready_r else 'not yet'} (needs 200+ rounds and a Brier under both the math and Kalshi's price)", ""]
    os.makedirs(OUT, exist_ok=True)
    txt = "\n".join(L)
    with open(os.path.join(OUT, "RESULTS.md"), "w") as fh:
        fh.write(txt)
    with open(os.path.join(HOME, "RESULTS.md"), "w") as fh:
        fh.write(txt)


def eq_prob(wb=0, ws=0, lb=0, ls=0, m=0, f=0):
    """the learned equation's UP chance for dollar amounts (whale buys / sells, shorts / longs liquidated, last minute)"""
    e = B["models"]["whale"]["equation"]; w = e.weights
    x = {"wbuy60": math.log1p(wb / 1e5), "wsell60": math.log1p(ws / 1e5), "lb60": math.log1p(lb / 1e5), "ls60": math.log1p(ls / 1e5), "mom60": m, "absorb60": f}
    z = e.intercept + sum(w.get(k, 0.0) * v for k, v in x.items())
    return 1 / (1 + math.exp(-max(-30, min(30, z))))


def equation_text():
    e = B["models"]["whale"]["equation"]; w = e.weights
    terms = " ".join(f"{'+' if w.get(k, 0.0) >= 0 else '−'} {abs(w.get(k, 0.0)):.3f}·{EQ_NAMES[k]}" for k in EQ_FEATS)
    n, r = B["eqcalls"]
    ex = [("$500k of whale buys", dict(wb=5e5)), ("$500k of whale sells", dict(ws=5e5)), ("$500k of shorts liquidated", dict(lb=5e5)),
          ("$500k of longs liquidated", dict(ls=5e5)), ("$500k whale buys + $500k shorts liquidated", dict(wb=5e5, lb=5e5)),
          ("$500k whale buys into $500k of longs liquidated", dict(wb=5e5, ls=5e5)), ("$1M whale sells + $1M longs liquidated", dict(ws=1e6, ls=1e6))]
    T = B["liqtable"]; f_ = lambda c: f"{c[1] / c[0] * 100:.0f}% of {c[0]}" if c and c[0] else "—"
    L = ["", "## 2. The equation (whale volume + liquidations → direction)", "",
         "**P(UP in 60 s) = 1 / (1 + e^−z)**", "",
         f"**z = {e.intercept:+.3f} {terms}**", "",
         "WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) "
         "(shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the "
         "whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.", "",
         f"Its calls (UP at 60%+, DOWN at 40% or less): right **{r / n * 100:.1f}%** of {n:,}" if n else "Its calls (UP at 60%+, DOWN at 40% or less): none yet", "",
         "What the equation says right now (flat last minute):", "", "| if in the last minute… | UP chance |", "|---|---|"]
    L += [f"| {d} | {eq_prob(**kw) * 100:.0f}% |" for d, kw in ex]
    L += ["", "### Heavy liquidations: did the next minute go the forced way?", "",
          "| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |", "|---|---|---|"]
    for bk in ("$100-250k", "$250-500k", "$500k-1M", "$1M+"):
        L.append(f"| {bk} | {f_(T.get('shorts|' + bk))} | {f_(T.get('longs|' + bk))} |")
    return L


def session_text():
    S = B["stats"].get("bysession", {}); E = B["models"]["session"]
    L = ["", "### Time of day: one equation per trading session (New York clock)", "",
         "Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.", "",
         "| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |", "|---|---|---|---|---|---|---|"]
    for ss in SESSIONS:
        a, b, c = (S.get(n, {}).get(ss) for n in ("AI forest", "equation (all hours)", "equation (this session)"))
        k = B["sesscalls"].get(ss)
        use = "—" if not (b and c and c[0] >= 2000) else ("this session's" if c[2] / c[0] < b[2] / b[0] else "all hours")
        L.append(f"| {ss} | {a[0] if a else 0:,} | {pct(a)} | {pct(b)} | {pct(c)} | {f'{k[1] / k[0] * 100:.0f}% of {k[0]:,}' if k and k[0] else '—'} | {use} |")
    L += [""]
    for ss in SESSIONS:
        e = E[ss]
        if e.weights:
            L.append(f"- **{ss}**: z = {e.intercept:+.3f} " + " ".join(f"{'+' if e.weights.get(k, 0.0) >= 0 else '−'} {abs(e.weights.get(k, 0.0)):.3f}·{EQ_NAMES[k]}" for k in EQ_FEATS))
    return L


def main():
    run_secs = float(os.environ.get("RUN_SECS", "20400"))
    print(f"[LEARNER] memory {'loaded' if load() else 'new'}: {B['whale_n']:,} whale answers, {B['rounds']} rounds learned", flush=True)
    A.start(on_trade, on_liq); extra_liq_feeds()
    t0 = clock(); last_save = t0
    while clock() - t0 < run_secs:
        now = clock()
        try:
            step(now)
        except Exception as e:
            print(f"[LEARNER] step error: {e!r}", flush=True)
        if now - LAST["log"] >= 60:
            LAST["log"] = now
            left = f"{K['ticker']} {max(0, K['close'] - now) / 60:.1f} min left" if K.get("ticker") else "no Kalshi round"
            print(f"[LEARNER] {datetime.fromtimestamp(now, timezone.utc):%H:%M:%S} {session(now)} · live {len(A.live(now))}/33 · {left} · "
                  f"round samples {sum(len(r['samples']) for r in ROUNDS.values())} · whale answers {B['whale_n']:,} · rounds {B['rounds']}", flush=True)
        if now - last_save >= 900:
            last_save = now; save(); write_results(now)
        time.sleep(max(0.05, 1 - (clock() - now)))
    save(); write_results(clock())
    print(f"[LEARNER] done: {B['whale_n']:,} whale answers, {B['rounds']} rounds learned", flush=True)


if __name__ == "__main__":
    main()
