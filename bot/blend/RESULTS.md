# Blend bot (fake money)

_Updated Sat, 26 Dec 2026 06:57 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.262, needs under 0.248).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 143 | 73% | 68% | $+434.56 | $+263.20 | $+171.36 |
| Blend + everything | 130 | 73% | 68% | $+403.60 | $+246.93 | $+156.67 |

Rounds Blend bet that **Blend + everything skipped**: 13, and Blend made $+30.96 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 143 | 73% | $+434.56 | $+263.20 | $+171.36 |
| Sell at +10¢ | 143 | 90% | $-99.45 | $-137.57 | $+38.12 |
| Sell at +20¢ | 143 | 82% | $+155.70 | $+4.51 | $+151.19 |
| Sell at +30¢ | 143 | 74% | $+119.04 | $+30.57 | $+88.47 |
| Cut at -20¢ | 143 | 42% | $-263.71 | $-148.85 | $-114.86 |
| Sell at +20¢ or cut at -20¢ | 143 | 53% | $-350.40 | $-257.93 | $-92.47 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 26 06:32 | Blend (unchanged) | NO | 60¢ | won | $+30.40 |
| Dec 26 06:32 | Blend + everything | NO | 60¢ | won | $+30.40 |
| Dec 26 06:17 | Blend (unchanged) | YES | 63¢ | won | $+26.60 |
| Dec 26 06:17 | Blend + everything | YES | 63¢ | won | $+26.60 |
| Dec 26 06:02 | Blend (unchanged) | YES | 63¢ | lost | $-49.40 |
| Dec 26 06:02 | Blend + everything | YES | 63¢ | lost | $-49.40 |
| Dec 26 05:47 | Blend (unchanged) | YES | 55¢ | lost | $-49.59 |
| Dec 26 05:47 | Blend + everything | YES | 55¢ | lost | $-49.59 |
| Dec 26 05:32 | Blend (unchanged) | NO | 60¢ | lost | $-49.60 |
| Dec 26 05:32 | Blend + everything | NO | 60¢ | lost | $-49.60 |
| Dec 26 05:19 | Blend (unchanged) | YES | 58¢ | won | $+33.20 |
| Dec 26 05:19 | Blend + everything | YES | 58¢ | won | $+33.20 |
| Dec 26 05:04 | Blend (unchanged) | YES | 58¢ | lost | $-49.80 |
| Dec 26 05:04 | Blend + everything | YES | 58¢ | lost | $-49.80 |
| Dec 26 04:48 | Blend (unchanged) | YES | 63¢ | won | $+26.60 |
| Dec 26 04:48 | Blend + everything | YES | 63¢ | won | $+26.60 |
| Dec 26 04:32 | Blend (unchanged) | YES | 75¢ | won | $+14.72 |
| Dec 26 04:32 | Blend + everything | YES | 75¢ | won | $+14.72 |
| Dec 26 04:17 | Blend (unchanged) | NO | 72¢ | won | $+17.42 |
| Dec 26 04:17 | Blend + everything | NO | 72¢ | won | $+17.42 |
