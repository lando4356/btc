"""Checks for cockpit/engine.py: the calls match the /calls page's rules, one BUY then HOLD then SELL just before the line, no re-buy until a line is crossed.
Run: python bot/test/cockpit.check.py (needs node, fastapi, aiohttp, uvicorn, certifi)"""
import json, os, random, subprocess, sys, tempfile
os.environ["COCKPIT_PAPER"] = tempfile.mktemp(); ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, ROOT + "/cockpit")
import engine as M
# 1. same calls as BK.run in calls.html on made-up candles
random.seed(3); T0 = 1_800_000_000 // 3600 * 3600; px, five = 47000.0, []
for i in range(3000):
    o = px; vol = 40 * (1 + (i // 200) % 3); px += random.gauss(0, vol); five.append({"t": T0 + i * 300, "o": o, "c": px, "h": max(o, px) + abs(random.gauss(0, vol / 2)), "l": min(o, px) - abs(random.gauss(0, vol / 2)), "v": random.uniform(1, 30)})
hours = [{"t": T0 + k * 3600, "o": g[0]["o"], "c": g[-1]["c"], "h": max(x["h"] for x in g), "l": min(x["l"] for x in g), "v": 1} for k in range(250) for g in [five[k * 12:k * 12 + 12]]]
r = M.read_chart(five, hours); src = open(ROOT + "/radar-v47/calls.html").read(); src = src[src.index("const BK = (() => {"):src.index("window.BK = BK;")]
f = tempfile.mktemp(); ms = lambda c: [{**x, "t": x["t"] * 1000} for x in c]; open(f, "w").write(json.dumps({"c": ms(five), "h": ms(hours)}))
js = json.loads(subprocess.check_output(["node", "-e", src + f";const D=JSON.parse(require('fs').readFileSync('{f}'));const R=BK.run(D.c,D.h,300000,{{minScore:6,minGap:1,whip:1}});console.log(JSON.stringify([R.sig.filter(s=>!s.chop).map(s=>[s.t/1000+300,s.side,s.score,s.sl,s.tp]),R.zones.filter(z=>z.end==null).map(z=>[z.dir,z.top])]))"]))
mine = {(q["t"], q["d"]): q for q in r["calls"]}; late = [q for q in js[0] if q[0] > T0 + 300 * 130]
assert len(late) > 40 and all((q[0], q[1]) in mine and mine[q[0], q[1]]["score"] == q[2] and abs(mine[q[0], q[1]]["sl"] - q[3]) < .01 and abs(mine[q[0], q[1]]["tp"] - q[4]) < .01 for q in late) and len([k for k in mine if k[0] > T0 + 300 * 130]) == len(late)
assert {(a, round(b, 4)) for a, b in js[1]} == {(z["dir"], round(z["top"], 4)) for z in r["zones"]}; print(f"✅ same {len(late)} calls, scores, targets and lines as the Calls page")


def rig(call=None, crossed=(), lines=(), ask=(59, 45)):
    if os.path.exists(os.environ["COCKPIT_PAPER"]): os.remove(os.environ["COCKPIT_PAPER"])
    M.PAPER = M.Path(os.environ["COCKPIT_PAPER"]); E = M.Engine(); T = 1e9 // 900 * 900; E.mk = {"ticker": "A", "open": T, "close": T + 900, "strike": 47000.0, "yes_bid": ask[0] - 1, "yes_ask": ask[0], "no_bid": ask[1] - 1, "no_ask": ask[1]}
    E.zn.atr, E.zn.at = 40.0, T; E.sigma = lambda: 5.0; E.c1[int(T)] = [47000, 47030, 46980, 47000]
    def chart(t, call=None, crossed=()): E.chart = {"last": {"t": t, "stack": -1, "hour": -1, "chop": False, "crossed": list(crossed), "call": call, "atr": 90}, "zones": list(lines), "calls": [], }
    def go(s, px, yes=None):
        t = T + s; E.on_trade(t, px, .01, True); E.kalshi_at = t
        if yes: E.mk.update(yes_bid=yes - 1, yes_ask=yes, no_bid=99 - yes, no_ask=100 - yes)
        q = E.step(t); json.dumps(q); return q
    return E, T, chart, go
short = lambda t: {"t": t, "d": -1, "kind": "break of structure", "score": 8, "grade": "B", "px": 47000, "sl": 47090, "tp": 46800}
dem = {"dir": 1, "top": 46900, "bot": 46880, "t": 0, "made": 0}; sup = {"dir": -1, "top": 47150, "bot": 47130, "t": 0, "made": 0}
E, T, chart, go = rig(lines=[dem, sup]); chart(T); go(5, 47000); assert {go(s, 47000 + s % 9)["signal"] for s in range(6, 299)} == {"WAIT"}; print("✅ no setup = no buy, whatever the price costs")
chart(T + 300, short(T + 300)); q = go(303, 47000); assert q["signal"] == "BUY NO" and q["trade"]["tp"] == 46904 and q["trade"]["tp_name"] == "demand", q["trade"]
assert {go(s, 46990)["signal"] for s in range(325, 400)} == {"HOLD NO"}; q = go(400, 46903, 40); assert q["signal"] == "SELL NO"; q = go(401, 46903, 38); assert q["trade"]["sold"] == 61 and q["trade"]["result"] == "won"; print("✅ BUY NO, HOLD NO, sold at 46,903: before the demand line at 46,900")
chart(T + 600, short(T + 600)); q = go(603, 46890); assert q["signal"] == "WAIT" and "Buys again only" in q["why"] or "No more" in q["why"], q["why"]; E.used = 0
chart(T + 600, None, [dem]); E.chart["zones"] = [sup, {"dir": 1, "top": 46700, "bot": 46690, "t": 0, "made": 0}]; q = go(606, 46870, 35); assert q["signal"] == "BUY NO" and "demand" in q["why"], (q["signal"], q["why"]); print("✅ after a sell: a new setup is not enough, a close past the line is:", q["why"])
E, T, chart, go = rig(lines=[dem, sup]); chart(T + 300, short(T + 300)); go(303, 47000); assert go(330, 47091)["signal"] == "SELL NO" and go(331, 47095, 70)["trade"]["pnl"] < 0; print("✅ stop")
E, T, chart, go = rig(lines=[dem], ask=(12, 89)); chart(T + 300, short(T + 300)); q = go(303, 47000); assert q["signal"] == "WAIT" and "costs 89¢" in q["why"]; print("✅", q["why"])
open(os.environ["COCKPIT_PAPER"], "w").write(json.dumps({"spec": {"open": None, "trades": [{"ticker": "x"}]}, "blend": {"open": None, "trades": []}, "grades": [[.5, .5, 1]]})); p = M.Engine.load_paper(); assert p["spec"]["trades"] == [] and p["before"]["spec"]["trades"] and p["grades"] == [] and p["before"]["grades"]; print("✅ new score for the new rules, old record kept"); # live prices: the order book, never the market list (owner, Dec 23 2026: "Put in the live price on it")
import re, time
assert M.round_name(1798039800) == "KXBTC15M-26DEC231030-30" and M.round_name(1783137600) == "KXBTC15M-26JUL040000-00"; src = open(ROOT + "/cockpit/engine.py").read(); assert not re.search(r"KALSHI = .*series_ticker", src) and "/orderbook" in src; print("✅ round names match Kalshi's, and the slow list is gone")
os.remove(os.environ["COCKPIT_PAPER"]); E = M.Engine(); iso = lambda t: time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(t)); T = 1e9 // 900 * 900; mk = lambda t, k: {"ticker": f"R{t:.0f}", "open_time": iso(t), "close_time": iso(t + 900), "floor_strike": k, "yes_bid_dollars": "0.1100", "yes_ask_dollars": "0.1200"}
E.on_market(T + 5, None); E.on_market(T + 5, {}); assert E.mk is None; E.on_market(T + 5, mk(T, 47000)); assert E.mk["strike"] == 47000 and E.mk["yes_ask"] is None and not E.kalshi_at; print("✅ the list's own price (12¢) is never used")
E.on_prices(T + 6, {"yes_dollars": [["0.6100", "50.00"], ["0.6200", "8.00"], ["0.6500", "0.00"]], "no_dollars": [["0.3600", "10.00"], ["0.3700", "3.00"]]}); assert (E.mk["yes_bid"], E.mk["yes_ask"], E.mk["no_bid"], E.mk["no_ask"]) == (62, 63, 37, 38) and E.kalshi_at == T + 6; print("✅ order book: YES 62 / 63, NO 37 / 38")
E.on_market(T + 60, mk(T, 47000)); assert E.mk["yes_ask"] == 63 and E.kalshi_at == T + 6; E.on_prices(T + 61, {"yes_dollars": [], "no_dollars": [["0.9990", "5.00"]]}); assert E.mk["yes_bid"] is None and E.mk["no_ask"] is None and E.mk["yes_ask"] == .1; E.on_market(T + 905, mk(T + 900, 47010)); assert E.mk["yes_ask"] is None and E.finals[T + 900] == 47010; print("✅ one empty side, and a new round starts without the old round's prices")
E.paper["before"] = {"rules": 2, "blend": {"trades": [{"result": "won", "pnl": 20.0}, {"result": "lost", "pnl": -5.0}, {"result": "void", "pnl": 0.0}]}}; v = E.paper_view(); assert v["blend"]["before"] == {"n": 2, "won": 1, "pnl": 15.0} and v["blend"]["n"] == 0 and v["lines"]["before"] is None; print("✅ the score starts over at $0, and the old one is still shown")
# the Cash out button on the Blend bet (owner, Dec 23 2026)
if os.path.exists(os.environ["COCKPIT_PAPER"]): os.remove(os.environ["COCKPIT_PAPER"])
E = M.Engine(); T = 1e9 // 900 * 900; E.on_market(T + 5, mk(T, 47000)); px = lambda t, y: E.on_prices(t, {"yes_dollars": [[f"{y / 100:.4f}", "9"]], "no_dollars": [[f"{1 - (y + 1) / 100:.4f}", "9"]]})
assert not E.cash_out(T + 200); t = {"ticker": E.mk["ticker"], "close": T + 900, "strike": 47000.0, "side": "YES", "ask": 65.0, "count": 74, "p": .7, "ev": .03, "at": T + 200}; E.paper["blend"]["open"] = t
px(T + 300, 90); assert not E.cash_out(T + 310), "old price"; px(T + 311, 90); assert E.cash_out(T + 311) and not E.cash_out(T + 312); v = E.paper_view()["blend"]; assert v["open"] is None and v["n"] == v["won"] == 1 and v["pnl"] == E.sold_pnl(t, 90) > 15 and v["last"][0]["exit"] == "you"
E.finals[T + 900] = 46000.0; E.paper_step(T + 320, {"market": E.mk, "blend": .9, "blend_ev": [.1, -.3], "left": 580, "p": .9, "ev_yes": .1, "ev_no": -.3}); assert E.paper["blend"]["open"] is None and E.paper_view()["blend"]["pnl"] == v["pnl"]; assert M.Engine.load_paper()["blend"]["trades"][0]["sold"] == 90; print("✅ cash out: sells once at the live price, keeps that result, and doesn't buy the same round again")
# Blend + everything (owner, Dec 24 2026: "actually add everything to it"): plain Blend unchanged, a second one that skips when the other signals are against
up = [[47000 + i * 5, 47008 + i * 5, 46998 + i * 5, 47006 + i * 5] for i in range(40)]; assert M.ut_side(up[:5]) == 0
random.seed(11); px, bars = 47000.0, []
for i in range(400):
    o = px; px += random.gauss(0, 30); bars.append([o, max(o, px) + abs(random.gauss(0, 9)), min(o, px) - abs(random.gauss(0, 9)), px])
js = ("import('" + ROOT + "/radar-v47/pro-mine.js').then(m=>{const b=" + json.dumps(bars) + ".map(k=>({open:k[0],high:k[1],low:k[2],close:k[3]}));"
      "const o=[];for(let n=20;n<=400;n+=7){const q=m.utBot(b.slice(0,n)).marks;o.push(q.length?(q[q.length-1].buy?1:-1):0)}console.log(JSON.stringify(o))})")
assert json.loads(subprocess.check_output(["node", "-e", js])) == [M.ut_side(bars[:n]) for n in range(20, 401, 7)]; print("✅ UT Bot line: same side as the /pro chart draws")
x = M.Extra(); T = 1e9 // 900 * 900
assert set(x.votes(T).values()) == {None}
x.on_trade("Coinbase", "spot", 47000, 1.2, True, T, now=T); x.on_trade("Coinbase", "spot", 47000, 1.2, True, T + .05, now=T); x.on_trade("Kraken", "spot", 47000, .5, False, T, now=T)
v = x.votes(T + 1); assert v["Whales"] == 1 and v["All-exchange volume"] == 1 and v["Liquidations"] == 0, v; assert x.secs[int(T)][2] == 47000 * 2.4, "two fills of one order count once, in full"
x.on_liq("Bybit futures", 47000, 250000, True, T, now=T + 1); assert x.votes(T + 1)["Liquidations"] == -1; x.on_trade("Kraken", "spot", 47000, .01, True, T + 70, now=T + 70); assert x.votes(T + 70)["Whales"] == 0 and x.votes(T + 90)["Whales"] is None; print("✅ 33-exchange votes: volume, one whale order, liquidations, a minute only, off when quiet")
def run(sells):
    E, T, chart, go = rig(); E.extra = M.Extra()
    def at(s):
        t = T + s; E.extra.on_trade("Coinbase", "spot", 47200, .01 if sells else 3, True, t, now=t)
        if sells: E.extra.on_trade("Kraken", "spot", 47200, 4, False, t, now=t)
        return go(s, 47200)
    for s in range(1, 100): at(s)
    assert not E.paper["blend"]["open"], "no buy before 13 minutes left"; q = at(130); return E, q, at
E, q, at = run(sells=False); b, p = E.paper["blend"]["open"], E.paper["plus"]["open"]; assert b and p and (b["side"], b["ask"], b["count"]) == (p["side"], p["ask"], p["count"]) == ("YES", 59, p["count"]) and p["votes"]["Whales"] == 1; print("✅ nothing against: both buy the same YES at 59¢")
E, q, at = run(sells=True); assert E.paper["blend"]["open"]["side"] == "YES" and not E.paper["plus"]["open"] and q["votes"]["All-exchange volume"] == q["votes"]["Whales"] == -1, q["votes"]; print("✅ volume and whales selling: Blend buys, Blend + everything skips")
E.extra = M.Extra(); E.extra.on_trade("Coinbase", "spot", 47200, 9, True, T + 131, now=T + 131); q = at(131)
assert q["votes"]["Whales"] == 1 and not E.paper["plus"]["open"] and E.paper["plus"]["skips"] == ["A"], E.paper["plus"]; print("✅ a skipped round stays skipped, even when the signals flip a moment later")
E, T, chart, go = rig()
for s in range(1, 140): go(s, 47200)
assert E.paper["blend"]["open"] and not E.paper["plus"]["open"] and E.paper["plus"]["off"] == ["A"]; E, T, chart, go = rig(); E.quiet_until = T + 500
for s in range(1, 140): go(s, 47200)
assert not E.paper["blend"]["open"]; print("✅ without the 33 exchanges it does not bet, and nothing bets during a warm-up")
old = {k: {"open": None, "trades": []} for k in ("spec", "lines", "blend")}; old.update(grades=[], rules=3); old["blend"]["trades"] = [{"result": "won", "pnl": 3}]
open(os.environ["COCKPIT_PAPER"], "w").write(json.dumps(old)); p = M.Engine.load_paper(); assert p["blend"]["trades"] == old["blend"]["trades"] and p["plus"]["trades"] == []; print("✅ his Blend record is kept when the second one is added")
# the TAKEOFF engine inside it: his real class, the feeds stubbed
import types
from datetime import datetime, timezone
sys.modules["aggr_feeds"] = types.SimpleNamespace(start=lambda a, b: None); E = M.Engine(); now = time.time(); m0 = int(now // 60) * 60
E.c1 = {m0 - 60 * i: [47000 - i * 4, 47004 - i * 4, 46996 - i * 4, 47002 - i * 4] for i in range(1, 80)}; M.start_extra(E); assert E.extra and E.extra.eng and E.sig, E.errors
import blend_signals as SG; assert M.SIG_NAMES == SG.NAMES
assert E.extra.votes(time.time())["TAKEOFF"] is None and type(E.extra.eng).__name__ == "QuickEngine"; rows = [[m0 - 60 * i, 46996 - i * 4, 47004 - i * 4, 47000 - i * 4, 47002 - i * 4, 5.0] for i in range(1, 80)]
E.on_candles(rows, now); assert E.extra.seeded and len(E.extra.eng.candles_1m) == 79 and E.extra.eng.candles_1m[-1]["v"] == 5.0
E.extra.on_trade("Coinbase", "spot", 47020, 12, True, now); E.extra.takeoff(now, 600, 59, 42, 2); assert E.extra.votes(time.time())["TAKEOFF"] == 1, E.extra.eng.signal_reason; print("✅ TAKEOFF's own call counts:", E.extra.eng.signal_reason)
M.E = E; M.on_coinbase({"type": "match", "price": "47200", "size": ".5", "side": "sell", "time": time.strftime("%Y-%m-%dT%H:%M:%S.250000Z", time.gmtime(now))}, now); assert E.sig.secs[-1] == [int(now), 47200, 47200, 47200] and E.spot == 47200; E.mk = None; v = E.votes(time.time(), 0, 0, None); assert len(v) == 14 and E.sig.min and v["VWAP 5-min"] == 1 and v["Supply / demand call"] is not None and v["Support / resistance blocks"] is not None, v; print("✅ the chart signals are wired into the engine: 14 votes")
# the nonstop copy on GitHub (model/paper_blend.py)
sys.path.insert(0, ROOT + "/model"); import paper_blend as B
mkt = lambda **k: {"ticker": "A", "close": 1000.0, "side": "YES", "ask": 60.0, "count": 80, "at": 500.0, "strike": 1.0, **k}
paper = {k: {"open": None, "trades": []} for k in ("spec", "lines", "blend", "plus")}; paper["blend"]["open"] = mkt(); paper["plus"]["trades"] = [mkt(result="void", pnl=0.0)]
assert not B.correct(paper, 1100, {}.get) and B.correct(paper, 1100, {"A": "no"}.get) and paper["blend"]["open"] is None; t = paper["blend"]["trades"][0]
assert t["result"] == paper["plus"]["trades"][0]["result"] == "lost" and t["pnl"] == round(80 * (-.60 - M.fee(.60)), 2); print("✅ a bet left open by a restart is settled on Kalshi's result")
paper["blend"]["trades"].append(mkt(ticker="B", at=1200.0, result="won", pnl=30.0, official=True)); paper["plus"]["trades"] = [mkt(ticker="B", at=1200.0, result="won", pnl=30.0)]
paper["plus"]["skips"] = ["A"]; r = B.results(paper, {"Whales": 0, "UT Bot line": None}); assert "(1 of 2):** Whales." in r and "MISSING: UT Bot line" in r and "| Blend (unchanged) | 2 | 50% |" in r and "skipped**: 1, and Blend made $-49.60" in r, r; print("✅ the results page compares the two, and counts what skipping saved")
# cash-out rules tried beside the real bet: each takes the first real bid that meets it, and the bet itself is not sold
os.environ["COCKPIT_PAPER"] = tempfile.mktemp()  # importing paper_blend pointed this at the bot's real folder
E, T, chart, go = rig()
for s in range(1, 140): go(s, 47200)
o = E.paper["blend"]["open"]; assert o["ask"] == 59 and o["exits"] == {}; go(141, 47200, 70); assert o["exits"] == {"Sell at +10¢": 69}, o["exits"]
go(142, 47200, 35); go(143, 47200, 95); assert o["exits"] == {"Sell at +10¢": 69, "Cut at -20¢": 34, "Sell at +20¢ or cut at -20¢": 34, "Sell at +20¢": 94, "Sell at +30¢": 94}, o["exits"]
assert E.paper["blend"]["open"] is o and M.Engine.load_paper()["blend"]["open"]["exits"] == o["exits"]
done = dict(o, result="won", pnl=33.0, official=True); t = "\n".join(B.exits([done]))
assert "| Hold to the end (what Blend does) | 1 | 100% | $+33.00 |" in t and f"| Cut at -20¢ | 1 | 0% | ${E.sold_pnl(o, 34):+,.2f} |" in t and f"| Sell at +10¢ | 1 | 100% | ${E.sold_pnl(o, 69):+,.2f} |" in t, t
print("✅ cash-out rules are scored on the same bets without changing them")

print("all checks passed")
