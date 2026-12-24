"""The rest of the owner's indicators as votes for BLEND + EVERYTHING (Dec 24 2026: "get the thing working with everything in it").
cockpit/engine.py loads this file (on the Mac it is downloaded next to it). Every vote: +1 says up, -1 says down, 0 says nothing, None = off.

  Order flow score, Absorption / divergence, Support / resistance blocks = his 4 CHARTS box (radar-v47/takeoff-combo.js, ported;
      FVG Order Blocks (c) BigBeluga, CC BY-NC-SA 4.0, non-commercial; Order Block Intelligence (c) ReubenMiles, MPL 2.0)
  Supply / demand call = his Takeoff chart's BUY / SELL (radar-v47/takeoff.html zonesTake / levels / zoneCalls, ported): zones from
      1-minute candles, the call when a 1-second candle goes through one, over at TP, SL or the end of the round (here on Coinbase's seconds)
  VWAP 5-min = the orange line on /takeoff (vwapPts, ported): under the price = pushing up, over it = pushing down
  Flip learner = the radar page's learner that runs nonstop on GitHub; like on his pages it speaks only once its own test trusts it
bot/test/blend-signals.check.py runs the ports against the pages' own code on the same data."""
import json, math, threading, time, urllib.request
from collections import deque

SITE = "https://btc.landomando-2020.workers.dev"
NAMES = ("Order flow score", "Absorption / divergence", "Support / resistance blocks", "Supply / demand call", "VWAP 5-min", "Flip learner")
ROW, FVG_PCT, NEED, FLIP_SAYS = 1, 0.05, 40, 0.6
WHOLE = 0.95  # a minute's own trades count only if they add up to this much of Coinbase's candle volume (a dropped socket or a sleeping Mac leaves holes)

mean = lambda v: sum(v) / len(v)
clamp = lambda x: max(-1.0, min(1.0, x))


def footprint(rows):
    """busiest price and lopsided levels of one candle from its {$1 row: [bought, sold]}"""
    lo = min(rows); cells = [rows.get(k, (0, 0)) for k in range(lo, max(rows) + 1)]
    poc, best, bi, si = 0, -1, 0, 0
    for i, (bv, sv) in enumerate(cells):
        if bv + sv > best: best, poc = bv + sv, (lo + i + 0.5) * ROW
        if i > 0 and bv > 0 and bv >= cells[i - 1][1] * 3: bi += 1
        if i < len(cells) - 1 and sv > 0 and sv >= cells[i + 1][0] * 3: si += 1
    return poc, bi, si


class Combo:
    """takeoff-combo.js COMBO.Engine. A candle is {t, o, h, l, c} plus buy, sell and rows when it was built from trades"""
    def __init__(self):
        self.B, self.trs, self.ob, self.fvg, self.warn = [], [], [], [], []
        self.fast = self.slow = self.a14 = self.a10 = self.day = self.sh = self.sl = self.brk = self.pl = self.ph = None
        self.cvd, self.seg, self.out = 0.0, 0, None

    def close(self, b):
        B, i = self.B, len(self.B); prev = B[-1] if B else None; B.append(b)
        tr = max(b["h"] - b["l"], abs(b["h"] - prev["c"]), abs(b["l"] - prev["c"])) if prev else b["h"] - b["l"]
        self.trs.append(tr); del self.trs[:-200]
        rma = lambda a, n: None if i + 1 < n else mean(self.trs[-n:]) if a is None else (a * (n - 1) + tr) / n
        self.a14, self.a10 = rma(self.a14, 14), rma(self.a10, 10)
        ema = lambda v, n: b["c"] if v is None else v + (2 / (n + 1)) * (b["c"] - v)
        self.fast, self.slow = ema(self.fast, 9), ema(self.slow, 21)

        # Order Block Intelligence: swing 5, lookback 20. Broken blocks are removed.
        self.ob = [z for z in self.ob if (b["c"] >= z["lo"] if z["dir"] > 0 else b["c"] <= z["hi"])]
        if i >= 10:
            w = B[i - 10:]; p = w[5]; rest = w[:5] + w[6:]
            if all(x["h"] < p["h"] for x in rest): self.sh = p["h"]
            if all(x["l"] > p["l"] for x in rest): self.sl = p["l"]

        def block(d):
            for k in range(1, 21):
                if i - k < 0: return
                x = B[i - k]
                if (x["c"] < x["o"] if d > 0 else x["c"] > x["o"]): self.ob.append({"lo": x["l"], "hi": x["h"], "dir": d}); return
        if self.sh is not None and b["c"] > self.sh and prev["c"] <= self.sh: self.sh = None; self.brk = (1, i); block(1)
        if self.sl is not None and b["c"] < self.sl and prev["c"] >= self.sl: self.sl = None; self.brk = (-1, i); block(-1)
        for d in (1, -1):
            mine = [z for z in self.ob if z["dir"] == d]
            if len(mine) > 3: self.ob.remove(mine[0])

        # FVG Order Blocks: gap filter 0.05%
        self.fvg = [z for z in self.fvg if (b["h"] >= z["lo"] if z["dir"] > 0 else b["l"] <= z["hi"])]
        if i >= 2:
            x, y, atr = B[i - 2], prev, mean(self.trs)
            if x["h"] < b["l"] and x["h"] < y["h"] and x["l"] < b["l"] and 100 * (b["l"] - x["h"]) / b["l"] > FVG_PCT: self.fvg.append({"lo": x["h"] - atr, "hi": x["h"], "dir": 1})
            if x["l"] > b["h"] and x["l"] > y["l"] and x["h"] > b["h"] and 100 * (x["l"] - b["h"]) / x["l"] > FVG_PCT: self.fvg.append({"lo": x["l"], "hi": x["l"] + atr, "dir": -1})
            for d in (1, -1):
                mine = [z for z in self.fvg if z["dir"] == d]
                if len(mine) > 5: self.fvg.remove(mine[0])

        self.out = self.answer(b, i, self.flow(b, i, prev) if b.get("rows") else None)
        return self.out

    def flow(self, b, i, prev):
        """OrderFlow Pressure: the -100..+100 score, plus absorption and CVD divergence as warnings"""
        B = self.B; total, delta = b["buy"] + b["sell"], b["buy"] - b["sell"]; pct, day = 100 * delta / total, int(b["t"] // 86400)
        if day != self.day or not (prev and prev.get("rows")): self.seg += 1; self.cvd = 0.0; self.day = day
        self.cvd += delta
        poc, bi, si = footprint(b["rows"])
        b.update(total=total, pct=pct, cvd=self.cvd, seg=self.seg, poc=poc)
        c10 = B[i - 10] if i >= 10 and B[i - 10].get("seg") == self.seg else None
        p3 = B[i - 3] if i >= 3 and B[i - 3].get("rows") else None
        parts = [(clamp(pct / 20), 25),
                 (clamp(100 * (self.cvd - c10["cvd"]) / sum(x["total"] for x in B[i - 9:i + 1]) / 20) if c10 else None, 25),
                 ((bi - si) / (bi + si) if bi + si else 0, 20),
                 (clamp((poc - p3["poc"]) / max(self.a14, 0.01)) if p3 and self.a14 is not None else None, 15),
                 (clamp((self.fast - self.slow) / max(self.a14, 0.01)) if self.a14 is not None else None, 15)]
        parts = [(v, w) for v, w in parts if v is not None]
        score = 100 * sum(v * w for v, w in parts) / sum(w for _, w in parts)

        prior = [x for x in B[max(0, i - 20):i] if x.get("rows")]; rng = max(b["h"] - b["l"], 0.01)
        if len(prior) == 20 and total >= mean([x["total"] for x in prior]) * 1.5:
            if pct <= -15 and (min(b["o"], b["c"]) - b["l"]) / rng >= 0.35 and b["c"] >= b["l"] + rng * 0.5: self.warn.append((1, i))   # sellers absorbed
            if pct >= 15 and (b["h"] - max(b["o"], b["c"])) / rng >= 0.35 and b["c"] <= b["h"] - rng * 0.5: self.warn.append((-1, i))  # buyers absorbed
        if i >= 10 and B[i - 10].get("rows"):  # a swing 5 bars back, confirmed now
            p, L, R = B[i - 5], B[i - 10:i - 5], B[i - 4:i + 1]
            if p["l"] < min(x["l"] for x in L) and p["l"] <= min(x["l"] for x in R):
                q = self.pl
                if q and q.get("seg") == p.get("seg") == self.seg and p["l"] < q["l"] and p["cvd"] > q["cvd"]: self.warn.append((1, i))   # bullish CVD divergence
                self.pl = p
            if p["h"] > max(x["h"] for x in L) and p["h"] >= max(x["h"] for x in R):
                q = self.ph
                if q and q.get("seg") == p.get("seg") == self.seg and p["h"] > q["h"] and p["cvd"] < q["cvd"]: self.warn.append((-1, i))  # bearish CVD divergence
                self.ph = p
        return score

    def answer(self, b, i, score):
        reach = 0.5 * (self.a14 or 0)
        at = lambda d: any(z["dir"] == d and z["lo"] - reach <= b["c"] <= z["hi"] + reach for z in self.ob + self.fvg)
        sup, res = at(1), at(-1)
        flow = 0 if score is None else 1 if score >= NEED else -1 if score <= -NEED else 0
        zones = 0 if sup and res else 1 if sup else -1 if res else self.brk[0] if self.brk and i - self.brk[1] < 5 else 0
        self.warn = [w for w in self.warn if i - w[1] < 3]
        return {"score": score, "flow": flow, "zones": zones, "warn": self.warn[-1][0] if self.warn else 0}


def zones_take(rows, now):
    """takeoff.html zonesTake: supply / demand zones from Coinbase's closed 1-minute rows [t, low, high, open, close, ...]"""
    c = sorted(([int(r[0]), r[3], r[2], r[1], r[4]] for r in rows if r[0] + 60 <= now and r[1] > 0), key=lambda b: b[0])  # [t, o, h, l, c]
    n, A, SH, SL, zones = len(c), [], [], [], []
    s, last_sh, last_sl = 0.0, math.nan, math.nan
    for i in range(n):
        t, o, h, l, cl = c[i]
        tr = max(h - l, abs(h - c[i - 1][4]), abs(l - c[i - 1][4])) if i else h - l
        if i < 14:
            s += tr; A.append(math.nan)
            if i == 13: s /= 14; A[i] = s
        else:
            s = (s * 13 + tr) / 14; A.append(s)
        p = i - 2
        if p - 2 >= 0:
            around = [k for k in range(p - 2, i + 1) if k != p]
            if all(c[k][2] < c[p][2] if k < p else c[k][2] <= c[p][2] for k in around): last_sh = c[p][2]
            if all(c[k][3] > c[p][3] if k < p else c[k][3] >= c[p][3] for k in around): last_sl = c[p][3]
        SH.append(last_sh); SL.append(last_sl)
        for z in zones:
            if z["end"] is None and (cl < z["bot"] if z["dir"] > 0 else cl > z["top"]): z["end"] = t
        if i > 0 and A[i] > 0:
            rng = h - l; big = rng > 0 and abs(cl - o) / rng >= 0.6 and rng >= 1.2 * A[i]
            up = big and cl > o and cl > SH[i] and c[i - 1][4] <= SH[i]; dn = big and cl < o and cl < SL[i] and c[i - 1][4] >= SL[i]
            if up or dn:
                d = 1 if up else -1
                k0 = next((k for k in range(i - 1, max(0, i - 4) - 1, -1) if (c[k][4] < c[k][1] if d > 0 else c[k][4] > c[k][1])), i - 1)
                qt, qo, qh, ql, qc = c[k0]
                z = {"dir": d, "t": qt, "born": t + 60, "end": None}
                z.update({"top": max(qo, qc), "bot": ql} if d > 0 else {"top": qh, "bot": min(qo, qc)}); zones.append(z)
    return {"c": c, "A": A, "SH": SH, "SL": SL, "zones": zones}


def levels(zn, t, d, entry):
    """takeoff.html levels: stop and target for a call at time t going d, or None before there is a swing size"""
    c = zn["c"]; i = next((k for k in range(len(c) - 1, -1, -1) if c[k][0] + 60 <= t), -1)
    if i < 0 or not zn["A"][i] > 0: return None
    a, sw = zn["A"][i], zn["SL"][i] if d > 0 else zn["SH"][i]
    base = sw if not math.isnan(sw) and (sw - entry) * d < 0 else min(c[i][3], entry) if d > 0 else max(c[i][2], entry)
    risk = min(max((entry - (base - d * 0.2 * a)) * d, 0.3 * a), 3 * a)
    return {"sl": entry - d * risk, "tp": entry + d * 1.5 * risk}


def zone_calls(zn, calls, secs, now):
    """takeoff.html zoneCalls: adds to calls the first 1-second candle through each zone, and closes the open ones at TP or SL.
    secs = [second, high, low, close], oldest first; only finished seconds are read"""
    q = [c for c in secs if c[0] + 1 <= now]
    for z in zn["zones"]:
        key = (z["dir"], z["t"])
        if any(b["id"] == key for b in calls): continue
        until = math.inf if z["end"] is None else z["end"] + 60
        for p, (s, _, _, cl) in zip(q, q[1:]):
            if s < z["born"] or s > until or s - p[0] > 10: continue
            if (p[3] <= z["top"] < cl) if z["dir"] < 0 else (p[3] >= z["bot"] > cl):
                lv = levels(zn, s + 1, -z["dir"], cl)
                if lv: calls.append({"id": key, "t": s + 1, "d": -z["dir"], "entry": cl, **lv, "res": "open", "end": s // 900 * 900 + 900}); calls.sort(key=lambda b: b["t"]); del calls[:-50]
                break
    for b in calls:
        if b["res"] != "open": continue
        for s, h, l, _ in q:
            if s < b["t"] or s >= b["end"]: continue
            hs = l <= b["sl"] if b["d"] > 0 else h >= b["sl"]; ht = h >= b["tp"] if b["d"] > 0 else l <= b["tp"]
            if hs or ht: b["res"], b["end"] = "sl" if hs else "tp", s + 1; break  # both in one candle = SL


def vwap(rows, now):
    """takeoff.html vwapPts, its newest point: the last 5 one-minute candles (the live one with them), None when stale or thin"""
    newest = max((r[0] for r in rows), default=0); last = [r for r in rows if r[0] > newest - 300]; volume = sum(r[5] for r in last)
    return sum(r[5] * (r[1] + r[2] + r[4]) / 3 for r in last) / volume if now - newest <= 150 and len(last) >= 4 and volume > 0 else None


class Signals:
    """fed by the engine's Coinbase trades and 1-minute candles; the flip learner's brain is read from the site in its own thread"""
    def __init__(self, ssl_context=None, poll=True):
        self.min = {}                                        # minutes built from trades: {minute: {buy, sell, rows}}
        self.secs = deque(maxlen=400)                        # 1-second candles [second, high, low, close]
        self.at, self.out, self.bars, self.flowing, self.vw = 0.0, None, 0, False, None
        self.zn, self.calls, self.scanned = None, [], 0.0
        self.flip, self.flip_at, self.flip_note = None, 0.0, "not read yet"
        if poll: threading.Thread(target=self.poll, args=(ssl_context,), daemon=True, name="flip").start()

    def trade(self, at, price, size, taker_buy):
        """one Coinbase trade, at the exchange's own time (so each minute's trades add up to Coinbase's candle)"""
        k = int(at // 60) * 60
        m = self.min.get(k)
        if m is None:
            m = self.min[k] = {"buy": 0.0, "sell": 0.0, "rows": {}}
            for old in [t for t in self.min if t < k - 18000]: del self.min[old]
        m["buy" if taker_buy else "sell"] += size
        m["rows"].setdefault(int(price // ROW), [0.0, 0.0])[0 if taker_buy else 1] += size
        s = int(at)
        if not self.secs or s > self.secs[-1][0]: self.secs.append([s, price, price, price])
        else: c = self.secs[-1]; c[1], c[2], c[3] = max(c[1], price), min(c[2], price), price

    def candles(self, rows, now):
        """Coinbase's 1-minute rows [t, low, high, open, close, volume], newest first; everything is worked out again from them"""
        live = int(now // 60) * 60; newest = max((r[0] for r in rows), default=0)
        done = sorted((r for r in rows if r[0] < min(live, newest)), key=lambda r: r[0])  # Coinbase's newest candle may be half-copied: wait for the next one
        engine, built = Combo(), 0
        for t, lo, hi, op, cl, volume in done:
            b = {"t": int(t), "o": op, "h": hi, "l": lo, "c": cl}
            m = self.min.get(int(t))
            if m and m["buy"] + m["sell"] >= WHOLE * volume > 0: b.update(m); built += 1  # only minutes seen whole
            engine.close(b)
        self.out, self.bars = engine.out, len(done)
        self.flowing = built >= 11 and bool(engine.B[-1].get("rows"))  # the score needs 11 whole minutes, the newest among them
        self.zn = zones_take(done, now)
        self.vw, self.at = vwap(rows, now), now

    def zone_vote(self, now):
        if now - self.scanned >= 0.5: zone_calls(self.zn, self.calls, self.secs, now); self.scanned = now
        b = self.calls[-1] if self.calls else None
        return b["d"] if b and b["res"] == "open" and b["end"] > now else 0

    def poll(self, ssl_context):
        while True:
            try:
                q = urllib.request.Request(SITE + "/model/latest?name=flip", headers={"User-Agent": "local-cockpit", "Accept": "application/json"})
                with urllib.request.urlopen(q, timeout=10, context=ssl_context) as r: j = json.load(r).get("latest") or {}
                self.take_flip(j, time.time())
            except Exception as e:
                self.flip_note = f"can't be read ({type(e).__name__})"
            time.sleep(15)

    def take_flip(self, j, now):
        f = j.get("flip")
        if not f: self.flip, self.flip_note = None, "off: no brain posted"; return
        self.flip, self.flip_at = f, j.get("at", 0) / 1000
        bl, base, age = f.get("bl"), f.get("base"), now - self.flip_at
        if age > 180:
            since = f"{age / 60:.0f} minutes" if age < 7200 else f"{age / 3600:.0f} hours"
            self.flip_note = f"off: the learner on GitHub has not posted for {since} (it runs inside the Blend bot and model-runner jobs)"; return
        self.flip_note = "trusted by its own test, it counts" if f.get("trusted") else "connected, but it fails its own test right now, so it counts for nothing until it passes" + (f" (error {bl:.3f}, needs under {base:.3f})" if bl is not None and base is not None else "")

    def flip_vote(self, now, strike):
        f = self.flip
        if not f or now - self.flip_at > 180: return None  # no brain, or the learner stopped
        q = f.get("now")
        if not f.get("trusted") or not q or now - self.flip_at > 75 or not strike or abs((q.get("strike") or 0) - strike) > 0.01 or (q.get("pl") or 0) < FLIP_SAYS: return 0
        return 1 if q.get("dir") == 1 else -1  # the side a flip would go to

    def votes(self, now, spot, strike):
        fresh, o = now - self.at < 150, self.out
        chart = fresh and o is not None and self.bars >= 40
        flow = chart and self.flowing
        return {"Order flow score": o["flow"] if flow else None, "Absorption / divergence": o["warn"] if flow else None,
                "Support / resistance blocks": o["zones"] if chart else None, "Supply / demand call": self.zone_vote(now) if chart else None,
                "VWAP 5-min": (1 if spot > self.vw else -1 if spot < self.vw else 0) if fresh and self.vw and spot else None,
                "Flip learner": self.flip_vote(now, strike)}
