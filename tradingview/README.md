# TradingView indicators

Two indicators (the free plan allows two per chart). Both are display + alerts only.

## BTC SMT + CISD bias (`btc-smt-cisd-bias.pine`)
Our own build of the ideas behind Bucko's Oracle scripts, written from their public descriptions (not their code):
- **Bias** for each 15-min quarter from how BTC, ETH and SOL finished the last one (reversal or continuation), two of three agreeing. Tints the chart and tracks how often it was right.
- **SMT:** BTC takes the last quarter's high/low but ETH doesn't (or the reverse).
- **LONG / SHORT:** SMT, then a CISD close within a few bars → LONG ▲ (buy Up) or SHORT ▼ (buy Down), graded A (with the bias) / B (no bias) / C (against it). Sell at the other side of the last quarter; cut past the sweep's extreme.
- **Key levels:** yesterday's high/low, today's open, last hour's high/low, labeled on the right; a call notes when its sweep hit one.
- Lines: price to beat (quarter open), last quarter's high and low. Info box bottom-right.

# BTC 15-min call (`btc-15min-call.pine`)

`btc-15min-call.pine` is the 15-min call page's rules rebuilt as one TradingView indicator.

## What it shows
- **LONG ▲ / SHORT ▼** labels (buy Up / buy Down) with a grade (A/B/C): support/resistance breaks and bounces, EMA 14/28 crosses, jumps.
- **Where to sell:** a yellow dotted take-profit line (the next support/resistance in the trade's direction) and a grey dotted cut-loss line (back through the level it bought on). "SELL ✓ take profit", "SELL ✗ cut it", "SELL · flip" and "BELL ✓/✗" labels mark what happened.
- **Lines:** teal support (floor), red resistance (ceiling), yellow price to beat (the window's open), EMA lines, a light stripe at each window start and on each window's last minute.
- **Buy vs sell volume** in its own panel. TradingView's free data doesn't tag each trade as a buy or a sell, so each candle's volume is split by where it closed in its range.
- **Info box:** price to beat and distance, time left, last call, the open trade, volume split, and how each kind of call did at the bell on the bars loaded.

## Add it
1. Open a **1-minute** BTC chart (COINBASE:BTCUSD is closest to what Kalshi settles on) on tradingview.com.
2. Open the **Pine Editor**, delete what's there, paste the whole file, then **Save** and **Add to chart**.
3. Alerts need a paid plan (Essential or higher) with 2FA on: Create alert → Condition "BTC 15-min call" → "Any alert() function call".

Not tested inside TradingView by the author (no TradingView access); if the editor shows an error, the line number and message are enough to fix it.
