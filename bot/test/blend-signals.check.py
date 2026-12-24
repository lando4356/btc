# python bot/test/blend-signals.check.py : model/blend_signals.py gives the same answers as the pages' own code on the same candles
import json, os, random, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, ROOT + "/model")
import blend_signals as S


def node(code, data):
    return json.loads(subprocess.run(["node", "--input-type=module", "-e", code], input=json.dumps(data), capture_output=True, text=True, check=True, cwd=ROOT).stdout)


def candles(seed, n):
    """random 1-minute candles with bursts, and the buy / sell volume at each $1"""
    random.seed(seed); px, out = 47000.0, []
    for i in range(n):
        o = px; drift = random.choice((0, 0, 0, 0, 60, -60)) if i % 7 == 0 else 0; px = round(px + drift + random.gauss(0, 22), 2)
        h, l = round(max(o, px) + abs(random.gauss(0, 7)), 2), round(min(o, px) - abs(random.gauss(0, 7)), 2); heavy = 6 if random.random() < 0.08 else 1
        rows = {k: [round(random.random() * heavy * random.choice((0.2, 1, 4)), 4), round(random.random() * heavy * random.choice((0.2, 1, 4)), 4)]
                for k in random.sample(range(int(l), int(h) + 1), min(12, int(h) - int(l) + 1))}
        out.append({"t": 1_800_000_000 + i * 60, "o": o, "h": h, "l": l, "c": px, "rows": rows, "buy": sum(v[0] for v in rows.values()), "sell": sum(v[1] for v in rows.values())})
    return out


combo_js = """import fs from 'fs'; const src = fs.readFileSync('radar-v47/takeoff-combo.js', 'utf8'); const bars = JSON.parse(fs.readFileSync(0, 'utf8'));
const COMBO = new Function(src + '; return COMBO')(); const e = new COMBO.Engine(), out = [];
for (const b of bars) { if (b.rows) b.rows = new Map(Object.entries(b.rows).map(([k, v]) => [+k, v])); const o = e.close(b); const w = e.warn[e.warn.length - 1]; out.push([o.flow, o.zones, o.score == null ? null : Math.round(o.score * 1e6), w ? w.dir : 0]); }
console.log(JSON.stringify(out))"""
seen = [set(), set(), set()]
for seed in range(12):
    bars = candles(seed, 320)
    for b in bars[:40]: del b["rows"], b["buy"], b["sell"]  # history without trades, as on the page
    theirs = node(combo_js, bars); e = S.Combo()
    for i, b in enumerate(bars):
        b = dict(b); o = e.close(b); mine = [o["flow"], o["zones"], None if o["score"] is None else round(o["score"] * 1e6), o["warn"]]
        assert mine[:2] == theirs[i][:2] and mine[3] == theirs[i][3] and (mine[2] == theirs[i][2] or abs(mine[2] - theirs[i][2]) <= 1), (seed, i, mine, theirs[i])
        for k, v in enumerate((o["flow"], o["zones"], o["warn"])): seen[k].add(v)
assert all(s == {-1, 0, 1} for s in seen), seen
print("✅ order flow score, blocks and absorption / divergence: the same as the 4 CHARTS box, candle by candle")

zones_js = """import fs from 'fs'; import { zoneCalls } from './radar-v47/zones-core.js'; const sets = JSON.parse(fs.readFileSync(0, 'utf8'));
console.log(JSON.stringify(sets.map(c => zoneCalls(c).calls.map(q => [q.i, q.d, +q.sl.toFixed(4), +q.tp.toFixed(4), q.res]))))"""
sets = [[[b["t"], b["o"], b["h"], b["l"], b["c"]] for b in candles(100 + s, 600)] for s in range(12)]
theirs = node(zones_js, sets); mine = [[[q["i"], q["d"], round(q["sl"], 4), round(q["tp"], 4), q["res"]] for q in S.zone_calls(c)] for c in sets]
assert mine == theirs and sum(map(len, mine)) > 40 and {q[1] for m in mine for q in m} == {1, -1}, sum(map(len, mine))
print(f"✅ supply / demand BUY, SELL, TP and SL: the same {sum(map(len, mine))} calls as the chart")

# fed the way the engine feeds it: trades, then Coinbase's candle rows [t, low, high, open, close, volume], newest first
g = S.Signals(poll=False); bars = candles(5, 120); now = bars[-1]["t"] + 90
assert set(g.votes(now, 47000, 47000).values()) == {None}
for b in bars[-30:]:
    for k, (bv, sv) in b["rows"].items():
        g.trade(b["t"] + 1, k + 0.5, bv, True); g.trade(b["t"] + 2, k + 0.5, sv, False)
rows = [[b["t"], b["l"], b["h"], b["o"], b["c"], b["buy"] + b["sell"]] for b in bars][::-1]
g.candles(rows, now); v = g.votes(now, bars[-1]["c"] + 500, 47000); assert list(v) == list(S.NAMES) and v["VWAP 5-min"] == 1 and None not in [v[n] for n in S.NAMES[:5]] and v["Flip learner"] is None, v
assert g.votes(now, bars[-1]["c"] - 500, 47000)["VWAP 5-min"] == -1 and g.votes(now + 200, 47000, 47000)["VWAP 5-min"] is None
g = S.Signals(poll=False); g.candles(rows, now); v = g.votes(now, 47000, 47000); assert v["Order flow score"] is None and v["Support / resistance blocks"] is not None, v
print("✅ fed with trades and candles every signal is on; old candles switch them off")

flip = lambda **k: {"at": now * 1000, "flip": {"trusted": True, "bl": 0.1, "base": 0.17, "now": {"dir": -1, "pl": 0.7, "strike": 47000}, **k}}
g.take_flip(flip(), now); assert g.flip_vote(now, 47000) == -1 and g.flip_vote(now, 47100) == 0 and g.flip_vote(now + 100, 47000) == 0 and g.flip_vote(now + 200, 47000) is None
g.take_flip(flip(now={"dir": 1, "pl": 0.5, "strike": 47000}), now); assert g.flip_vote(now, 47000) == 0
g.take_flip(flip(trusted=False, bl=0.181, base=0.173), now); assert g.flip_vote(now, 47000) == 0 and "fails its own test" in g.flip_note
print("✅ flip learner: counts only when its own test trusts it, on this round, fresh, at 60%+")
