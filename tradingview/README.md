# TradingView: BTC 15-min call

`btc-15min-call.pine` is the 15-min call page's rules rebuilt as one TradingView indicator.

## What it shows
- **BUY UP ▲ / BUY DOWN ▼** labels with a grade (A/B/C): support/resistance breaks and bounces, EMA 14/28 crosses, jumps.
- **Where to sell:** a yellow dotted take-profit line (the next support/resistance in the trade's direction) and a grey dotted cut-loss line (back through the level it bought on). "SELL ✓ take profit", "SELL ✗ cut it", "SELL · flip" and "BELL ✓/✗" labels mark what happened.
- **Lines:** teal support (floor), red resistance (ceiling), yellow price to beat (the window's open), EMA lines, a light stripe at each window start and on each window's last minute.
- **Buy vs sell volume** in its own panel. TradingView's free data doesn't tag each trade as a buy or a sell, so each candle's volume is split by where it closed in its range.
- **Info box:** price to beat and distance, time left, last call, the open trade, volume split, and how each kind of call did at the bell on the bars loaded.

## Add it
1. Open a **1-minute** BTC chart (COINBASE:BTCUSD is closest to what Kalshi settles on) on tradingview.com.
2. Open the **Pine Editor**, delete what's there, paste the whole file, then **Save** and **Add to chart**.
3. Alerts need a paid plan (Essential or higher) with 2FA on: Create alert → Condition "BTC 15-min call" → "Any alert() function call".

Not tested inside TradingView by the author (no TradingView access); if the editor shows an error, the line number and message are enough to fix it.
