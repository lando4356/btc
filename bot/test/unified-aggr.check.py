"""Checks model/unified_aggr.py: his UNIFIED bot is fed by the 33 exchanges without touching his engine. A stand-in with
his bot's shape (spot_price, futures_price, trades, extract_features, coinbase_feed / kraken_futures_feed / engine_loop
gathered by run) gets: global spot from the spot exchanges, global perp from the perp exchanges, every trade as his
(time, price, size, side) tuple (more than his 2,000 cap), and long / short 30 s liquidations added to his features.
Run: python3 bot/test/unified-aggr.check.py"""
import asyncio, os, sys, time
from collections import deque
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "model"))
import aggr_feeds as AF, unified_aggr as UA

class StandIn:  # his class's shape (not his code)
    def __init__(self):
        self.spot_price = None; self.futures_price = None; self.trades = deque(maxlen=2000)
    async def coinbase_feed(self): raise RuntimeError("his Coinbase feed should be replaced")
    async def kraken_futures_feed(self): raise RuntimeError("his Kraken feed should be replaced")
    def extract_features(self, now):
        recent = [t for t in self.trades if now - t[0] <= 30]
        if not recent or not self.spot_price or not self.futures_price: return None
        return {"cvd_30s": sum(t[2] * t[3] for t in recent), "lead_lag": self.futures_price - self.spot_price}
    async def engine_loop(self):
        await asyncio.sleep(0.5)
    async def run(self):
        await asyncio.gather(self.coinbase_feed(), self.kraken_futures_feed(), self.engine_loop())

fails = 0
def ok(c, m):
    global fails
    print(("✅ " if c else "❌ ") + m); fails += (not c)
bot = StandIn()
q, on_trade, on_liq = UA.wire(bot, start_feeds=False)
AF._hooks.append(on_trade); AF._liq_hooks.append(on_liq); AF.S["usdt"] = 1.0
for i in range(2500):  # 2,500 trades across 4 exchanges
    AF.agg("Coinbase", 46000 + (i % 3), 0.01 * 46000, i % 2 == 0)
    if i % 4 == 0: AF.agg("Binance", 46002, 0.02 * 46002, True)
AF.agg("Bybit futures", 46010, 0.5 * 46010, True); AF.agg("OKX futures", 46012, 0.3 * 46012, False)
AF.liq("Bybit futures", 46005, 2.0 * 46005, True)       # a long liquidated: $92k
AF.liq("Deribit", 46020, 30000, False, None, True)      # a short liquidated: $30k (Deribit amounts are dollars)
async def go():
    t = asyncio.create_task(bot.coinbase_feed()); await asyncio.sleep(0.1); t.cancel()
asyncio.run(go())
ok(abs(bot.spot_price - 46001.5) < 1.0, f"his spot_price = the global spot price ({bot.spot_price:.2f}: Coinbase + Binance)")
ok(abs(bot.futures_price - 46011) < 0.01, f"his futures_price = the global perp price ({bot.futures_price:.2f}: Bybit + OKX futures)")
ok(len(bot.trades) == 2500 + 625 + 2 and bot.trades[0][3] in (1, -1) and bot.trades.maxlen >= 100000, f"every trade reaches his deque as (time, price, size, side): {len(bot.trades)} (his 2,000 cap raised)")
f = bot.extract_features(time.time())
ok(f and "cvd_30s" in f and round(f["liq_long_30s"]) == 92 and round(f["liq_short_30s"]) == 30, f"his features + 30 s liquidations in $k: long {f and round(f['liq_long_30s'])}, short {f and round(f['liq_short_30s'])}")
ok(bot.coinbase_feed.__name__ == "drain" and bot.kraken_futures_feed.__name__ == "status", "his two feeds are replaced; his engine_loop is his own")
print("\n" + (f"{fails} FAILED" if fails else "all passed")); sys.exit(1 if fails else 0)
