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
print("all checks passed")
