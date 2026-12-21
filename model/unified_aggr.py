"""The owner's UNIFIED bot (his UnifiedBTCBot, downloaded to model/_unified.py, not in the repo) fed by aggr.trade's 33 BTC
markets instead of only Coinbase + Kraken futures (owner, Dec 21 2026 9:07 AM CT: "like the original pull feed from
aggr.trade then collect data from the like 30 something sources", "Your UNIFIED bot" as what they feed; 9:12 AM: "find
the best source for liquidation ... factor in the liquid with the engine also").

His engine is untouched: extract_features, the river forest (learning from 5-minute-later outcomes), his 60/40 blend and
his Hysteresis Commitment Lock all run exactly as he wrote them. What changes is only what it's fed:
  - spot_price   = the global spot price: mean of the spot exchanges that traded in the last 10 s (0.3% outliers out)
  - futures_price= the global perpetual price, the same way over the perp exchanges (his lead_lag = futures - spot)
  - trades       = every trade on all 33 (btc size, taker side), so his 30 s CVD / imbalance read the whole market;
                   his 2,000-trade cap would only hold a few seconds of 33 exchanges, so it holds 200,000 here
  - two more readings for his forest: long and short liquidations in the last 30 s ($ thousands), from the exchanges'
    own liquidation feeds the way aggr.trade gets them (Bybit all liquidations, OKX, Deribit, Binance, BitMEX);
    the forest learns how much they matter, nothing else in his math changes
Every 5 s it also prints an [AGGR] line (exchanges live, liquidation feeds live, 30 s liquidations) for the box.
"""
import asyncio, importlib.util, json, os, queue, sys, time
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import aggr_feeds as AF

LIQ_WINDOW = 30  # seconds, the same window as his CVD


def load_his(path):
    spec = importlib.util.spec_from_file_location("unified_his", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)  # his file only defines the class under `if __name__ == "__main__"` guard
    return mod


def wire(bot, start_feeds=True):
    """feed his bot from all 33 exchanges; returns the queue (for tests)"""
    q = queue.Queue()
    liqs = deque(maxlen=20000)  # (t, usd, long_liq)
    bot.trades = deque(maxlen=200000)

    def on_trade(name, kind, px, btc, buy, t):
        q.put((time.time(), px, btc, 1 if buy else -1))  # his tuple: (time.time(), price, size, side)

    def on_liq(name, px, usd, long_liq, t):
        q.put(("liq", time.time(), usd, long_liq))

    async def drain():  # replaces his coinbase_feed: runs on his event loop, so his engine never sees a half-written deque
        while True:
            try:
                while True:
                    x = q.get_nowait()
                    if x[0] == "liq":
                        liqs.append((x[1], x[2], x[3]))
                    else:
                        bot.trades.append(x)
            except queue.Empty:
                pass
            s, p = AF.global_px("spot"), AF.global_px("perp")
            if s is not None:
                bot.spot_price = s
            if p is not None:
                bot.futures_price = p
            await asyncio.sleep(0.02)

    async def status():  # replaces his kraken_futures_feed: the global perp comes from drain(); this prints the box's [AGGR] line
        while True:
            await asyncio.sleep(5)
            now = time.time()
            ll = sum(u for t, u, lg in liqs if now - t <= LIQ_WINDOW and lg)
            ls = sum(u for t, u, lg in liqs if now - t <= LIQ_WINDOW and not lg)
            print("[AGGR] " + json.dumps({"venues": len(AF.live(now)), "of": len(AF.VENUES), "live": AF.live(now),
                  "liqFeeds": sorted(n for n, at in AF.S["liq_seen"].items() if now - at < 3600),
                  "liqL30": round(ll), "liqS30": round(ls), "spot": AF.global_px("spot", now), "perp": AF.global_px("perp", now)}), flush=True)

    his_features = bot.extract_features

    def extract_features(now):  # his features + the 30 s liquidations (only added: nothing of his changed)
        f = his_features(now)
        if f is None:
            return None
        f["liq_long_30s"] = sum(u for t, u, lg in liqs if now - t <= LIQ_WINDOW and lg) / 1000.0
        f["liq_short_30s"] = sum(u for t, u, lg in liqs if now - t <= LIQ_WINDOW and not lg) / 1000.0
        return f

    bot.coinbase_feed = drain
    bot.kraken_futures_feed = status
    bot.extract_features = extract_features
    if start_feeds:
        AF.start(on_trade, on_liq)
    return q, on_trade, on_liq


if __name__ == "__main__":
    his = load_his(os.path.join(HERE, "_unified.py"))
    bot = his.UnifiedBTCBot()
    wire(bot)
    asyncio.run(bot.run())  # his run(): gather(coinbase_feed, kraken_futures_feed, engine_loop) -> drain, status, his engine
