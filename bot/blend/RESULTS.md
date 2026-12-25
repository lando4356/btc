# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 08:53 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.228, needs under 0.213).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 56 | 73% | 68% | $+179.50 | $+202.79 | $-23.29 |
| Blend + everything | 51 | 71% | 68% | $+63.05 | $+135.69 | $-72.64 |

Rounds Blend bet that **Blend + everything skipped**: 5, and Blend made $+116.45 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 56 | 73% | $+179.50 | $+202.79 | $-23.29 |
| Sell at +10¢ | 56 | 88% | $-103.91 | $-82.84 | $-21.07 |
| Sell at +20¢ | 56 | 80% | $+1.91 | $+26.30 | $-24.39 |
| Sell at +30¢ | 56 | 73% | $+6.74 | $+105.41 | $-98.67 |
| Cut at -20¢ | 56 | 41% | $-119.40 | $+78.26 | $-197.66 |
| Sell at +20¢ or cut at -20¢ | 56 | 48% | $-236.89 | $-57.18 | $-179.71 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 25 08:32 | Blend (unchanged) | YES | 79¢ | won | $+11.59 |
| Dec 25 08:32 | Blend + everything | YES | 79¢ | won | $+11.59 |
| Dec 25 08:17 | Blend (unchanged) | YES | 67¢ | won | $+22.32 |
| Dec 25 08:17 | Blend + everything | YES | 67¢ | won | $+22.32 |
| Dec 25 08:04 | Blend (unchanged) | NO | 68¢ | won | $+21.30 |
| Dec 25 07:43 | Blend (unchanged) | YES | 55¢ | won | $+37.41 |
| Dec 25 07:20 | Blend (unchanged) | YES | 56¢ | lost | $-49.88 |
| Dec 25 07:20 | Blend + everything | YES | 56¢ | lost | $-49.88 |
| Dec 25 07:02 | Blend (unchanged) | NO | 63¢ | lost | $-49.40 |
| Dec 25 07:02 | Blend + everything | NO | 63¢ | lost | $-49.40 |
| Dec 25 06:47 | Blend (unchanged) | YES | 57¢ | won | $+34.44 |
| Dec 25 06:47 | Blend + everything | YES | 57¢ | won | $+34.44 |
| Dec 25 06:32 | Blend (unchanged) | YES | 61¢ | lost | $-49.77 |
| Dec 25 06:32 | Blend + everything | YES | 61¢ | lost | $-49.77 |
| Dec 25 06:17 | Blend (unchanged) | YES | 63¢ | won | $+26.60 |
| Dec 25 06:17 | Blend + everything | YES | 63¢ | won | $+26.60 |
| Dec 25 06:02 | Blend (unchanged) | YES | 77¢ | won | $+13.23 |
| Dec 25 06:02 | Blend + everything | YES | 77¢ | won | $+13.23 |
| Dec 25 05:47 | Blend (unchanged) | YES | 63¢ | lost | $-49.40 |
| Dec 25 05:47 | Blend + everything | YES | 63¢ | lost | $-49.40 |
