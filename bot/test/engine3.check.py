"""STEP 3 engine (model/engine.py): the call, the buy, the result. No network, made-up trades and prices.
   python3 bot/test/engine3.check.py"""
import os
import random
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "model"))
import engine as E

bad, now = 0, [0.0]
E.time.time = lambda: now[0]
E.say = lambda at, text: said.append(text)
E.M.note = lambda text: None
said = []


def ok(name, good):
    global bad
    bad += not good
    print(("PASS " if good else "FAIL ") + name)


OPEN = 1798025400 // 900 * 900
random.seed(4)


def engine(drop, folder=None):
    """125 calm candles from trades, the last one falling by `drop` dollars, then the round starts"""
    e, p = E.Engine(folder or tempfile.mkdtemp()), 47000.0
    e.signal.history = lambda: None
    for t in range(OPEN - 125 * 300, OPEN, 20):
        p += random.uniform(-4, 4) + (47000 - p) * .02 - (drop / 15 if t >= OPEN - 300 else 0)
        now[0] = t + 1
        e.signal.on_tick(E.T.Tick(t, "Coinbase", "BUY", p, .01, t))
        e.signal.on_tick(E.T.Tick(t, "Kraken", "BUY", 1.0, .01, t))
    now[0] = OPEN + 1
    e.signal.on_tick(E.T.Tick(OPEN + .5, "Coinbase", "BUY", p + 500, .01, 1))  # belongs to the new candle
    said.clear()
    return e


def q(age, up=.45, down=.56, size=1000, strike=47000.0, ticker="R1"):
    now[0] = OPEN + age
    return E.M.Quote(OPEN + age, ticker, strike, OPEN, OPEN + 900, up, size, down, size)


e = engine(300)
e.on_quote(q(1)); ok("waits 2 seconds for the candle to finish", e.round is None)
e.on_quote(q(2.1)); ok("a big drop at the round start is called UP, no buy on the same pull", e.side == "UP" and e.z < -2 and not e.paper.open)
e.on_quote(q(3.1, up=.47))
b = e.paper.open["R1"]
ok("buys on the next pull at the price then, $50 with the fee", b["ask"] == .47 and 49 < b["cost"] <= 50 and b["cost"] == round(b["n"] * .47 + b["fee"], 2) and abs(e.paper.cash - 500 + b["cost"]) < 1e-9)
e.on_quote(q(4.1)); ok("one bet a round", len(e.paper.open) == 1 and e.paper.cash == 500 - b["cost"])
e2 = engine(300, os.path.dirname(e.paper.file)); e2.on_quote(q(5)); e2.on_quote(q(6))
ok("a restart keeps the bet and doesn't bet again", e2.paper.open.keys() == {"R1"} and e2.paper.cash == e.paper.cash)
r = e.paper.settle("R1", "yes"); ok("UP wins on Kalshi's yes: $1 a contract", r["won"] and r["profit"] == round(b["n"] - b["cost"], 2) and round(e.paper.cash, 2) == round(500 + r["profit"], 2))

e = engine(-300); e.on_quote(q(2.1)); e.on_quote(q(3.1, down=.50)); b = e.paper.open["R1"]
ok("a big jump is called DOWN and pays the DOWN price", b["side"] == "DOWN" and b["ask"] == .50)
r = e.paper.settle("R1", "yes"); ok("DOWN loses on yes: the whole cost", not r["won"] and r["profit"] == -b["cost"])

e = engine(0); e.on_quote(q(2.1)); e.on_quote(q(3.1)); ok("calm market: no call, no bet", e.side is None and not e.paper.open)
e = engine(300)
for a in range(3, 70): e.on_quote(q(a, up=.56))
ok("56 cents is too dear: no bet, and it stops after a minute", not e.paper.open and e.side is None)
e = engine(300); e.on_quote(q(2.1)); e.on_quote(q(3, strike=None)); e.on_quote(q(4, up=None)); ok("no strike or no seller: no bet", not e.paper.open)
e.on_quote(q(5, size=7)); ok("buys only what is for sale", e.paper.open["R1"]["n"] == 7)
e = engine(300); e.on_quote(q(300)); e.on_quote(q(301)); ok("joining mid-round: no bet", not e.paper.open)
e = engine(300); now[0] = OPEN + 30; x = q(30); e.on_quote(x); e.on_quote(q(31)); ok("Coinbase silent for 10 s: no call", not e.paper.open)
ok("Kalshi's fee, rounded up", E.fee(100, .5) == 1.75 and E.fee(1, .5) == .02 and E.fee(3, .1) == .02)
src = open(E.__file__).read()
ok("no way to send a real order", "/portfolio" not in src and ".post(" not in src and "KALSHI-ACCESS" not in src)
print("ALL OK" if not bad else f"{bad} FAILED")
sys.exit(bool(bad))
