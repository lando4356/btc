"""OrderFlow Pressure V1.6 - Footprint Premium, rewritten in Python.

Builds the footprint from real Coinbase BTC-USD trades (who hit whom), then runs the
same signals, score, cloud and zones as the Pine script. Prints one block per closed candle.
Display only: no keys, no orders.

    pip install websocket-client
    python of_pressure.py              # 5-minute candles
    python of_pressure.py --tf 60      # 1-minute candles

Differences from TradingView: there is no drawn chart; the footprint (rows, imbalances,
value area) is rebuilt here, so numbers will not match TradingView exactly; max/min delta
are exact from trades instead of estimated from lower-timeframe candles.
"""
import argparse, json, math, queue, threading, time, urllib.request
from datetime import datetime, timezone

# ---------- settings (the script's defaults) ----------
ROW = 1.0                 # 100 ticks x $0.01
IMB_PCT, VA_PCT = 300, 70
FLIP, SPIKE = 20.0, 35.0
VOL_LEN, VOL_MULT, ABS_LIMIT, WICK = 20, 1.5, 15.0, 0.35
WEAK, BREAK_LEN, PIVOT = 5.0, 10, 5
ADAPTIVE, ADAPT_LEN, ADAPT_REF = False, 100, 20.0
ZONE_EDGE, ZONE_DOM, ZONE_ROW_MULT, STACK_MIN = 0.25, 0.65, 1.25, 3
ZONE_AGE, ZONE_MAX, POC_LOOK = 120, 40, 3
CVD_LEN, W_DELTA, W_CVD, W_IMB, W_POC, W_PRICE, THRESHOLD = 10, 25, 25, 20, 15, 15, 40
MTF = (300, 900)
FAST, SLOW, ATR_LEN, FLOW_LEN, FLOW_SCALE, FLOW_W, NEUTRAL = 9, 21, 14, 5, 20.0, 0.60, 0.20


def clamp(x):
    return max(-1.0, min(1.0, x))


class Ema:
    def __init__(self, n):
        self.a, self.v = 2 / (n + 1), None

    def add(self, x):
        self.v = x if self.v is None else self.a * x + (1 - self.a) * self.v
        return self.v


class Bar:
    def __init__(self, start):
        self.start = start
        self.o = self.h = self.l = self.c = None
        self.buy = self.sell = 0.0
        self.rows = {}                      # row index -> [buy, sell]
        self.max_delta = self.min_delta = 0.0

    def add(self, price, size, is_buy):
        if self.o is None:
            self.o = self.h = self.l = price
        self.h, self.l, self.c = max(self.h, price), min(self.l, price), price
        row = self.rows.setdefault(math.floor(price / ROW), [0.0, 0.0])
        row[0 if is_buy else 1] += size
        if is_buy:
            self.buy += size
        else:
            self.sell += size
        d = self.buy - self.sell
        self.max_delta, self.min_delta = max(self.max_delta, d), min(self.min_delta, d)


def footprint(bar):
    """POC, value area, VWAP, imbalances, stacks and absorption rows of one closed bar."""
    keys = list(range(min(bar.rows), max(bar.rows) + 1))
    cells = [bar.rows.get(k, [0.0, 0.0]) for k in keys]
    vols = [b + s for b, s in cells]
    total, n = sum(vols), len(keys)
    poc = vols.index(max(vols))

    lo_i = hi_i = poc
    inside = vols[poc]
    while inside < total * VA_PCT / 100 and (lo_i > 0 or hi_i < n - 1):
        below = vols[lo_i - 1] if lo_i > 0 else -1
        above = vols[hi_i + 1] if hi_i < n - 1 else -1
        if above >= below:
            hi_i += 1
            inside += above
        else:
            lo_i -= 1
            inside += below

    f = dict(poc=(keys[poc] + 0.5) * ROW, poc_lo=max(keys[poc] * ROW, bar.l),
             poc_hi=min((keys[poc] + 1) * ROW, bar.h), poc_share=100 * vols[poc] / total,
             vah=(keys[hi_i] + 1) * ROW, val=keys[lo_i] * ROW,
             vwap=sum((k + 0.5) * ROW * v for k, v in zip(keys, vols)) / total,
             buy_imb=0, sell_imb=0, buy_stack=0, sell_stack=0,
             buy_stack_zone=None, sell_stack_zone=None, buy_abs=None, sell_abs=None)

    rng, avg_row = bar.h - bar.l, total / n
    run_b = run_s = 0
    start_b = start_s = 0.0
    best_b = best_s = 0.0
    for i, k in enumerate(keys):
        bv, sv = cells[i]
        v, lo, hi = vols[i], k * ROW, (k + 1) * ROW
        mid = (lo + hi) / 2
        zone = (max(lo, bar.l), min(hi, bar.h))
        if rng > 0 and v > 0 and v >= avg_row * ZONE_ROW_MULT:
            if mid <= bar.l + rng * ZONE_EDGE and sv / v >= ZONE_DOM and bar.c > hi and sv > best_b:
                best_b, f["buy_abs"] = sv, zone
            if mid >= bar.h - rng * ZONE_EDGE and bv / v >= ZONE_DOM and bar.c < lo and bv > best_s:
                best_s, f["sell_abs"] = bv, zone
        # diagonal imbalance: buyers against sellers one row down, sellers against buyers one row up
        b = i > 0 and bv > 0 and bv >= cells[i - 1][1] * IMB_PCT / 100
        s = i < n - 1 and sv > 0 and sv >= cells[i + 1][0] * IMB_PCT / 100
        f["buy_imb"] += b
        f["sell_imb"] += s
        if b and run_b == 0:
            start_b = lo
        if s and run_s == 0:
            start_s = lo
        run_b = run_b + 1 if b else 0
        run_s = run_s + 1 if s else 0
        if run_b > f["buy_stack"]:
            f["buy_stack"], f["buy_stack_zone"] = run_b, (max(start_b, bar.l), min(hi, bar.h))
        if run_s > f["sell_stack"]:
            f["sell_stack"], f["sell_stack_zone"] = run_s, (max(start_s, bar.l), min(hi, bar.h))
    return f


class Engine:
    def __init__(self, tf):
        self.tf = tf
        self.bars = []                      # one dict per closed bar
        self.cvd, self.segment = None, 0
        self.fast, self.slow = Ema(FAST), Ema(SLOW)
        self.d_ema, self.v_ema = Ema(FLOW_LEN), Ema(FLOW_LEN)
        self.atr, self.trs = None, []
        self.prev_low = self.prev_high = None
        self.zones = []
        self.mtf = {s: dict(bucket=None, close=None, fast=Ema(9), slow=Ema(21), dir=None)
                    for s in MTF if s > tf}
        self.cloud = 0

    def on_close(self, bar):
        i = len(self.bars)
        prev = self.bars[-1] if self.bars else None
        f = footprint(bar)
        total = bar.buy + bar.sell
        delta = bar.buy - bar.sell
        pct = 100 * delta / total

        # CVD, reset every UTC day
        day = bar.start // 86400
        if prev is None or day != prev["start"] // 86400:
            self.segment += 1
            self.cvd = delta
        else:
            self.cvd += delta

        factor = 1.0
        if ADAPTIVE and i >= ADAPT_LEN:
            mean = sum(abs(b["pct"]) for b in self.bars[-ADAPT_LEN:]) / ADAPT_LEN
            factor = max(0.5, min(2.0, mean / ADAPT_REF))
        eff_flip = max(1.0, min(100.0, FLIP * factor))
        eff_spike = max(1.0, min(100.0, SPIKE * factor))
        eff_abs = max(1.0, min(100.0, ABS_LIMIT * factor))
        eff_weak = max(0.0, min(50.0, WEAK * factor))

        x = dict(f, start=bar.start, o=bar.o, h=bar.h, l=bar.l, c=bar.c, total=total,
                 buy=bar.buy, sell=bar.sell, delta=delta, pct=pct, cvd=self.cvd,
                 seg=self.segment, flip=eff_flip, max_delta=bar.max_delta, min_delta=bar.min_delta)
        self.bars.append(x)
        B = self.bars
        signals = []

        # ---------- signals ----------
        if prev and pct >= eff_flip and prev["pct"] <= -prev["flip"]:
            signals.append("Delta Flip BUY")
        if prev and pct <= -eff_flip and prev["pct"] >= prev["flip"]:
            signals.append("Delta Flip SELL")
        if pct >= eff_spike:
            signals.append("Delta Spike BUY")
        if pct <= -eff_spike:
            signals.append("Delta Spike SELL")

        rng = max(bar.h - bar.l, 0.01)
        lower = (min(bar.o, bar.c) - bar.l) / rng
        upper = (bar.h - max(bar.o, bar.c)) / rng
        high_vol = i >= VOL_LEN and total >= sum(b["total"] for b in B[-VOL_LEN - 1:-1]) / VOL_LEN * VOL_MULT
        if high_vol and pct <= -eff_abs and lower >= WICK and bar.c >= bar.l + rng * 0.5:
            signals.append("Absorption BUY")
        if high_vol and pct >= eff_abs and upper >= WICK and bar.c <= bar.h - rng * 0.5:
            signals.append("Absorption SELL")

        broke_up = i >= BREAK_LEN and bar.c > max(b["h"] for b in B[-BREAK_LEN - 1:-1])
        broke_dn = i >= BREAK_LEN and bar.c < min(b["l"] for b in B[-BREAK_LEN - 1:-1])
        fade_up = fade_dn = False
        if i >= 2:
            a, b1 = B[-3], B[-2]
            fade_up = (bar.h > b1["h"] > a["h"] and a["pct"] > a["flip"]
                       and a["pct"] > b1["pct"] > pct and pct <= eff_weak)
            fade_dn = (bar.l < b1["l"] < a["l"] and a["pct"] < -a["flip"]
                       and a["pct"] < b1["pct"] < pct and pct >= -eff_weak)
        if (broke_up and pct <= eff_weak) or fade_up:
            signals.append("Weak upside breakout")
        if (broke_dn and pct >= -eff_weak) or fade_dn:
            signals.append("Weak downside breakout")

        # CVD divergence at swing points, confirmed PIVOT bars later
        if i >= 2 * PIVOT:
            p = B[-PIVOT - 1]
            left, right = B[-2 * PIVOT - 1:-PIVOT - 1], B[-PIVOT:]
            if p["l"] < min(b["l"] for b in left) and p["l"] <= min(b["l"] for b in right):
                q = self.prev_low
                if q and q["seg"] == p["seg"] == self.segment and p["l"] < q["l"] and p["cvd"] > q["cvd"]:
                    signals.append("CVD Divergence BUY")
                self.prev_low = p
            if p["h"] > max(b["h"] for b in left) and p["h"] >= max(b["h"] for b in right):
                q = self.prev_high
                if q and q["seg"] == p["seg"] == self.segment and p["h"] > q["h"] and p["cvd"] < q["cvd"]:
                    signals.append("CVD Divergence SELL")
                self.prev_high = p

        # ---------- trend pieces ----------
        fast, slow = self.fast.add(bar.c), self.slow.add(bar.c)
        tr = bar.h - bar.l if prev is None else max(bar.h - bar.l, abs(bar.h - prev["c"]), abs(bar.l - prev["c"]))
        if self.atr is None:
            self.trs.append(tr)
            if len(self.trs) == ATR_LEN:
                self.atr = sum(self.trs) / ATR_LEN
        else:
            self.atr = (self.atr * (ATR_LEN - 1) + tr) / ATR_LEN
        d_ema, v_ema = self.d_ema.add(delta), self.v_ema.add(total)
        price_score = clamp((fast - slow) / max(self.atr, 0.01)) if self.atr is not None else None
        flow_score = clamp(100 * d_ema / v_ema / FLOW_SCALE)

        # ---------- score, -100 to +100 ----------
        poc_move = f["poc"] - B[-POC_LOOK - 1]["poc"] if i >= POC_LOOK else None
        sc_cvd = None
        if i >= CVD_LEN and B[-CVD_LEN - 1]["seg"] == self.segment:
            vol = sum(b["total"] for b in B[-CVD_LEN:])
            sc_cvd = clamp(100 * (self.cvd - B[-CVD_LEN - 1]["cvd"]) / vol / max(eff_flip, 1.0))
        imbs = f["buy_imb"] + f["sell_imb"]
        parts = [(clamp(pct / max(eff_flip, 1.0)), W_DELTA), (sc_cvd, W_CVD),
                 ((f["buy_imb"] - f["sell_imb"]) / imbs if imbs else 0.0, W_IMB),
                 (None if poc_move is None or self.atr is None else clamp(poc_move / max(self.atr, 0.01)), W_POC),
                 (price_score, W_PRICE)]
        weight = sum(w for v, w in parts if v is not None)
        x["score"] = 100 * sum(v * w for v, w in parts if v is not None) / weight
        if x["score"] >= THRESHOLD and not (prev and prev["score"] >= THRESHOLD):
            signals.append("Score BUY")
        if x["score"] <= -THRESHOLD and not (prev and prev["score"] <= -THRESHOLD):
            signals.append("Score SELL")

        if price_score is not None:
            s = price_score * (1 - FLOW_W) + flow_score * FLOW_W
            self.cloud = 1 if s > NEUTRAL else -1 if s < -NEUTRAL else 0
        x["cloud"] = self.cloud

        # higher timeframes: EMA 9 vs 21 of the last COMPLETED higher candle
        x["mtf"] = {}
        for sec, m in self.mtf.items():
            bucket = bar.start // sec
            if m["bucket"] is not None and (bucket != m["bucket"]):
                self._mtf_close(m)
            m["bucket"], m["close"] = bucket, bar.c
            if (bar.start + self.tf) % sec == 0:
                self._mtf_close(m)
                m["bucket"] = None
            x["mtf"][sec] = m["dir"]

        self._zones(i, bar, f, lower, upper, rng)
        x["signals"], x["zones"] = signals, list(self.zones)
        return x

    def _mtf_close(self, m):
        a, b = m["fast"].add(m["close"]), m["slow"].add(m["close"])
        m["dir"] = 1 if a > b else -1 if a < b else 0

    def _zones(self, i, bar, f, lower, upper, rng):
        keep = []
        for z in self.zones:
            touched = i > z["born"] and bar.h >= z["lo"] and bar.l <= z["hi"]
            broken = bar.c < z["lo"] if z["dir"] == 1 else bar.c > z["hi"]
            if not (touched or broken or i - z["born"] >= ZONE_AGE):
                keep.append(z)

        def add(zone, direction, name):
            if zone and zone[1] > zone[0]:
                keep.append(dict(lo=zone[0], hi=zone[1], dir=direction, name=name, born=i))

        if lower >= WICK and bar.c >= bar.l + rng * 0.5:
            add(f["buy_abs"], 1, "ABS B")
        if upper >= WICK and bar.c <= bar.h - rng * 0.5:
            add(f["sell_abs"], -1, "ABS S")
        z = f["buy_stack_zone"]
        if f["buy_stack"] >= STACK_MIN and bar.c > z[1]:
            add(z, 1, "STACK B")
        z = f["sell_stack_zone"]
        if f["sell_stack"] >= STACK_MIN and bar.c < z[0]:
            add(z, -1, "STACK S")
        self.zones = keep[-ZONE_MAX:]


def show(x, tf):
    when = datetime.fromtimestamp(x["start"] + tf).strftime("%H:%M")
    mtf = " ".join(f"{s // 60}m {'B' if d == 1 else 'S' if d == -1 else 'N'}" for s, d in x["mtf"].items() if d is not None)
    cloud = {1: "BULL", -1: "BEAR", 0: "NEUTRAL"}[x["cloud"]]
    print(f"\n{when}  close {x['c']:,.2f}  SCORE {x['score']:+.0f}  cloud {cloud}  {mtf}")
    print(f"  delta {x['delta']:+.2f} ({x['pct']:+.1f}%)  buy {x['buy']:.2f}  sell {x['sell']:.2f}  CVD {x['cvd']:+.2f}"
          f"  max/min {x['max_delta']:+.2f}/{x['min_delta']:+.2f}")
    print(f"  POC {x['poc']:,.2f}  VAH {x['vah']:,.2f}  VAL {x['val']:,.2f}  VWAP {x['vwap']:,.2f}"
          f"  imb {x['buy_imb']}/{x['sell_imb']}  stack {x['buy_stack']}/{x['sell_stack']}")
    if x["signals"]:
        print("  >>> " + ", ".join(x["signals"]))
    near = sorted(x["zones"], key=lambda z: abs((z["lo"] + z["hi"]) / 2 - x["c"]))[:4]
    if near:
        print("  zones: " + " | ".join(f"{z['name']} {z['lo']:,.0f}-{z['hi']:,.0f}" for z in near))


class Feed:
    """Turns trades (oldest first) into bars and runs the engine when a bar closes."""

    def __init__(self, tf, printer=show):
        self.tf, self.engine, self.bar, self.last_id, self.printer = tf, Engine(tf), None, 0, printer

    def trade(self, trade_id, t, price, size, is_buy):
        if trade_id <= self.last_id:
            return
        self.last_id = trade_id
        start = int(t // self.tf) * self.tf
        if self.bar and start > self.bar.start:
            self.flush()
        if self.bar is None:
            self.bar = Bar(start)
        self.bar.add(price, size, is_buy)

    def flush(self):
        x = self.engine.on_close(self.bar)
        self.bar = None
        if self.printer:
            self.printer(x, self.tf)


# ---------- Coinbase ----------
def parse(m):
    t = datetime.strptime(m["time"][:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=timezone.utc).timestamp()
    # Coinbase's "side" is the resting order's side: "sell" means the taker BOUGHT
    return int(m["trade_id"]), t, float(m["price"]), float(m["size"]), m["side"] == "sell"


def history(since_time, since_id):
    """Past trades from Coinbase's public API, oldest first."""
    out, after = [], None
    while True:
        url = "https://api.exchange.coinbase.com/products/BTC-USD/trades?limit=1000"
        if after:
            url += f"&after={after}"
        req = urllib.request.Request(url, headers={"User-Agent": "of-pressure"})
        with urllib.request.urlopen(req, timeout=20) as r:
            rows, after = json.load(r), r.headers.get("CB-AFTER")
        page = [parse(m) for m in rows]
        out += page
        if not page or not after or page[-1][1] < since_time or page[-1][0] <= since_id:
            break
        time.sleep(0.12)
    return sorted(p for p in out if p[1] >= since_time and p[0] > since_id)


def stream(q):
    import websocket
    while True:
        try:
            ws = websocket.create_connection("wss://ws-feed.exchange.coinbase.com", timeout=20)
            ws.send(json.dumps({"type": "subscribe", "product_ids": ["BTC-USD"],
                                "channels": ["matches", "heartbeat"]}))
            q.put(None)                     # (re)connected: fill any hole first
            while True:
                m = json.loads(ws.recv())
                if m.get("type") == "match":
                    q.put(parse(m))
        except Exception as e:
            print("feed dropped, reconnecting:", e)
            time.sleep(2)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tf", type=int, default=300, help="candle length in seconds")
    ap.add_argument("--hours", type=float, default=3, help="history to warm up with")
    args = ap.parse_args()
    q = queue.Queue()
    threading.Thread(target=stream, args=(q,), daemon=True).start()
    feed = Feed(args.tf, printer=None)
    first = int((time.time() - args.hours * 3600) // args.tf + 1) * args.tf
    while True:
        item = q.get()
        if item is None:
            print("loading trades...")
            try:
                for p in history(first, feed.last_id):
                    feed.trade(*p)
            except Exception as e:
                print("could not load history:", e)
            if feed.printer is None and feed.engine.bars:
                show(feed.engine.bars[-1], args.tf)     # where things stand after the warm-up
            feed.printer = show
        else:
            feed.trade(*item)


if __name__ == "__main__":
    main()
