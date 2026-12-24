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

# the Takeoff chart's own functions, cut out of the page, run second by second next to the port
takeoff_js = """import fs from 'fs'; const src = fs.readFileSync('radar-v47/takeoff.html', 'utf8'); const tape = JSON.parse(fs.readFileSync(0, 'utf8'));
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not in the page: ' + a); return src.slice(i, j); };
const code = cut('function zonesTake(', 'function draw(') + cut('function vwapPts()', 'return o}') + 'return o}';
const page = new Function('now', 'OB1', `const P=900, roundOf=ms=>Math.floor(ms/1000/P)*P; let ZN={key:'',zones:[],A:[],SH:[],SL:[],c:[]}, ZC=[], zcAt=0, VC=[]; ${code};
  return { step(rows) { if (rows) { zonesTake(rows); VC = rows.map(r => ({ t: r[0], v: r[5], pv: r[5] * (r[1] + r[2] + r[4]) / 3 })).sort((a, b) => a.t - b.t); } zoneCalls(); const v = vwapPts(), z = ZC[ZC.length - 1];
    return [z && z.res === 'open' && z.end > now() / 1000 ? z.d : 0, ZC.map(c => [c.t, c.d, +c.sl.toFixed(3), +c.tp.toFixed(3), c.res]), v.length ? +v[v.length - 1][1].toFixed(4) : null]; } };`);
let clock = 0; const OB1 = new Map(), p = page(() => clock, OB1), out = [];
for (const [t, price, rows] of tape) { OB1.set(t * 1000, { h: price, l: price, c: price }); for (const k of OB1.keys()) { if (k < (t - 399) * 1000) OB1.delete(k); else break; } clock = t * 1000 + 1500; out.push(p.step(rows)); }
console.log(JSON.stringify(out))"""


def tape(seed, minutes):
    """a price every second with sharp moves, and every 10 s Coinbase-style 1-minute rows [t, low, high, open, close, volume], newest first"""
    random.seed(seed); px, t0, mins, out = 47000.0, 1_800_000_000, {}, []
    for k in range(minutes * 60):
        t = t0 + k
        if k % 60 == 0: burst = random.choice((0, 0, 0, 2.5, -2.5))
        px = round(px + burst + random.gauss(0, 3), 2); b = mins.setdefault(t // 60 * 60, [t // 60 * 60, px, px, px, px, 0.0])
        b[1], b[2], b[4], b[5] = min(b[1], px), max(b[2], px), px, b[5] + random.random()
        out.append([t, px, [list(x) for x in sorted(mins.values(), reverse=True)[:300]] if k % 10 == 3 else None])
    return out


calls = votes = 0; results = set()
for seed in range(4):
    steps = tape(100 + seed, 75); theirs = node(takeoff_js, steps); g = S.Signals(poll=False); zn = None
    for i, (t, price, rows) in enumerate(steps):
        g.trade(t, price, 0.01, True); now = t + 1.5
        if rows: zn, vw = S.zones_take(rows, now), rows
        if zn: S.zone_calls(zn, g.calls, g.secs, now)
        z = g.calls[-1] if g.calls else None
        mine = [z["d"] if z and z["res"] == "open" and z["end"] > now else 0, [[c["t"], c["d"], round(c["sl"], 3), round(c["tp"], 3), c["res"]] for c in g.calls], None]
        v = S.vwap(vw, now) if zn else None; mine[2] = None if v is None else round(v, 4)
        assert mine[:2] == theirs[i][:2] and (mine[2] == theirs[i][2] or abs(mine[2] - theirs[i][2]) < 0.001), (seed, i, mine, theirs[i])
        votes += mine[0] != 0; results |= {c["res"] for c in g.calls}
    calls += len(g.calls)
assert calls >= 10 and votes > 100 and results >= {"tp", "sl"}, (calls, votes, results)
print(f"✅ supply / demand BUY, SELL, TP, SL and the VWAP line: the same as the Takeoff page, second by second ({calls} calls)")

# fed the way the engine feeds it: trades, then Coinbase's candle rows [t, low, high, open, close, volume], newest first
g = S.Signals(poll=False); bars = candles(5, 120); now = bars[-1]["t"] + 90


def feed(g, bars, share=1.0):
    for b in bars:
        for k, (bv, sv) in b["rows"].items():
            g.trade(b["t"] + 1, k + 0.5, bv * share, True); g.trade(b["t"] + 2, k + 0.5, sv * share, False)


assert set(g.votes(now, 47000, 47000).values()) == {None}
feed(g, bars[-30:])
rows = [[b["t"], b["l"], b["h"], b["o"], b["c"], b["buy"] + b["sell"]] for b in bars][::-1]
rows = [[bars[-1]["t"] + 60, 47000, 47000, 47000, 47000, 0.0]] + rows  # the live minute, as Coinbase sends it
g.candles(rows, now); v = g.votes(now, bars[-1]["c"] + 500, 47000); assert list(v) == list(S.NAMES) and v["VWAP 5-min"] == 1 and None not in [v[n] for n in S.NAMES[:5]] and v["Flip learner"] is None, v
assert g.votes(now, bars[-1]["c"] - 500, 47000)["VWAP 5-min"] == -1 and g.votes(now + 200, 47000, 47000)["VWAP 5-min"] is None
g = S.Signals(poll=False); g.candles(rows, now); v = g.votes(now, 47000, 47000); assert v["Order flow score"] is None and v["Support / resistance blocks"] is not None, v
print("✅ fed with trades and candles every signal is on; old candles switch them off")
g = S.Signals(poll=False); feed(g, bars[-30:], share=0.5); g.candles(rows, now); assert g.votes(now, 47000, 47000)["Order flow score"] is None
g = S.Signals(poll=False); feed(g, bars[-30:-1]); g.candles(rows, now); v = g.votes(now, 47000, 47000); assert v["Order flow score"] is None and v["Absorption / divergence"] is None, v
print("✅ minutes with trades missing (a dropped socket, a sleeping Mac) are not read as whole ones")
half = [list(r) for r in rows[1:]]; half[0][5] *= 0.4  # no live row yet, and the newest closed candle only half-copied: it must be left out
g = S.Signals(poll=False); feed(g, bars[-30:]); g.candles(half, now); assert g.zn["c"][-1][0] == bars[-2]["t"], g.zn["c"][-1]
print("✅ Coinbase's newest, possibly half-copied, candle is left out")

flip = lambda **k: {"at": now * 1000, "flip": {"trusted": True, "bl": 0.1, "base": 0.17, "now": {"dir": -1, "pl": 0.7, "strike": 47000}, **k}}
g.take_flip(flip(), now); assert g.flip_vote(now, 47000) == -1 and g.flip_vote(now, 47100) == 0 and g.flip_vote(now + 100, 47000) == 0 and g.flip_vote(now + 200, 47000) is None
g.take_flip(flip(now={"dir": 1, "pl": 0.5, "strike": 47000}), now); assert g.flip_vote(now, 47000) == 0
g.take_flip(flip(trusted=False, bl=0.181, base=0.173), now); assert g.flip_vote(now, 47000) == 0 and "fails its own test" in g.flip_note
g.take_flip(flip(), now + 100_000); assert g.flip_vote(now + 100_000, 47000) is None and "has not posted for 28 hours" in g.flip_note, g.flip_note
g.take_flip(flip(), now + 600); assert "has not posted for 10 minutes" in g.flip_note, g.flip_note
print("✅ flip learner: counts only when its own test trusts it, on this round, fresh, at 60%+; a stopped learner is said so")
