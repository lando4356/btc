# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 06:53 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.127, needs under 0.209).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 49 | 73% | 69% | $+151.72 | $+189.40 | $-37.68 |
| Blend + everything | 46 | 72% | 68% | $+93.98 | $+164.98 | $-71.00 |

Rounds Blend bet that **Blend + everything skipped**: 3, and Blend made $+57.74 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 49 | 73% | $+151.72 | $+189.40 | $-37.68 |
| Sell at +10¢ | 49 | 88% | $-88.35 | $-45.97 | $-42.38 |
| Sell at +20¢ | 49 | 82% | $+32.35 | $+38.98 | $-6.63 |
| Sell at +30¢ | 49 | 73% | $+3.20 | $+97.07 | $-93.87 |
| Cut at -20¢ | 49 | 45% | $-44.17 | $+44.86 | $-89.03 |
| Sell at +20¢ or cut at -20¢ | 49 | 53% | $-142.52 | $-64.51 | $-78.01 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 25 06:32 | Blend (unchanged) | YES | 61¢ | lost | $-49.77 |
| Dec 25 06:32 | Blend + everything | YES | 61¢ | lost | $-49.77 |
| Dec 25 06:17 | Blend (unchanged) | YES | 63¢ | won | $+26.60 |
| Dec 25 06:17 | Blend + everything | YES | 63¢ | won | $+26.60 |
| Dec 25 06:02 | Blend (unchanged) | YES | 77¢ | won | $+13.23 |
| Dec 25 06:02 | Blend + everything | YES | 77¢ | won | $+13.23 |
| Dec 25 05:47 | Blend (unchanged) | YES | 63¢ | lost | $-49.40 |
| Dec 25 05:47 | Blend + everything | YES | 63¢ | lost | $-49.40 |
| Dec 25 05:35 | Blend (unchanged) | YES | 65¢ | won | $+24.42 |
| Dec 25 05:35 | Blend + everything | YES | 65¢ | won | $+24.42 |
| Dec 25 05:21 | Blend (unchanged) | YES | 89¢ | won | $+5.50 |
| Dec 25 05:21 | Blend + everything | YES | 89¢ | won | $+5.50 |
| Dec 25 05:02 | Blend (unchanged) | NO | 60¢ | lost | $-49.60 |
| Dec 25 05:02 | Blend + everything | NO | 60¢ | lost | $-49.60 |
| Dec 25 04:47 | Blend (unchanged) | NO | 77¢ | lost | $-49.77 |
| Dec 25 04:47 | Blend + everything | NO | 77¢ | lost | $-49.77 |
| Dec 25 04:32 | Blend (unchanged) | YES | 87¢ | won | $+6.72 |
| Dec 25 04:17 | Blend (unchanged) | YES | 55¢ | lost | $-49.59 |
| Dec 25 04:17 | Blend + everything | YES | 55¢ | lost | $-49.59 |
| Dec 25 04:03 | Blend (unchanged) | NO | 60¢ | won | $+30.40 |
