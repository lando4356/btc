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

# TradingView: BTC 15m Combo (4 in 1)

`btc-15min-combo.pine` (owner, Dec 23: "Get on TradingView look at all the indicators choose with will work good and make your own with there code").
Code from four open-source scripts: SuperTrend (KivancOzbilgic), UT Bot Alerts (QuantNomad), Squeeze Momentum and WaveTrend (LazyBear).
These four popular ones were tried, not every indicator on TradingView.

**Call:** BTC at least 2 ATR from the round's opening price, and UT Bot 1m + 5m, SuperTrend, Squeeze and WaveTrend all on that side. One a round, minutes 2-12.

**Add it:** 1-minute COINBASE:BTCUSD chart → Pine Editor → paste the file → Save → Add to chart. Type Kalshi's price to beat in the settings if you want it exact.

## What the test showed (`combo_test.py`)
- Which side wins, Binance 1-minute candles: when an indicator disagreed with the price's side of the target, it was right less than half the time. So they only confirm.
- First call a round, no distance rule, Oct 1 - Dec 23: price side alone 63.6% right, all five agreeing 71.8%. But contracts cost about that much.
- Bought on recorded Kalshi asks (Nov 26 - Dec 17, 20-80c, taker fee, held to the end), cents a contract:

| Rule | Buys | Won | Paid | Each |
|---|---|---|---|---|
| All five, any distance | 993 | 64.4% | 65c | -3.1c |
| All five, 1 ATR | 659 | 72.7% | 71c | -0.7c |
| Price side alone, 2 ATR | 330 | 81.5% | 76c | +3.7c |
| **All five, 2 ATR (default)** | **150** | **84.7%** | **76c** | **+6.5c ± 2.9** |

**Not proven.** The default was picked after looking at about 20 settings, 150 buys is small, and most of the gain is from the distance rule, not the indicators.
The test used Binance BTCUSDT prices; the chart uses Coinbase. Not run inside TradingView (no access): if the editor shows an error, send the line number and message.
