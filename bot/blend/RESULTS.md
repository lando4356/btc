# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 21:25 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.173, needs under 0.234).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 105 | 73% | 69% | $+347.55 | $+86.88 | $+260.67 |
| Blend + everything | 94 | 74% | 69% | $+367.43 | $+128.42 | $+239.01 |

Rounds Blend bet that **Blend + everything skipped**: 11, and Blend made $-19.88 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 105 | 73% | $+347.55 | $+86.88 | $+260.67 |
| Sell at +10¢ | 105 | 88% | $-180.70 | $-124.13 | $-56.57 |
| Sell at +20¢ | 105 | 82% | $+110.80 | $-53.49 | $+164.29 |
| Sell at +30¢ | 105 | 75% | $+162.10 | $-73.40 | $+235.50 |
| Cut at -20¢ | 105 | 39% | $-313.33 | $-105.69 | $-207.64 |
| Sell at +20¢ or cut at -20¢ | 105 | 50% | $-332.94 | $-204.04 | $-128.90 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 25 21:02 | Blend (unchanged) | YES | 61¢ | won | $+29.23 |
| Dec 25 21:02 | Blend + everything | YES | 61¢ | won | $+29.23 |
| Dec 25 20:48 | Blend (unchanged) | YES | 55¢ | lost | $-49.59 |
| Dec 25 20:48 | Blend + everything | YES | 55¢ | lost | $-49.59 |
| Dec 25 20:32 | Blend (unchanged) | NO | 67¢ | lost | $-49.68 |
| Dec 25 20:32 | Blend + everything | NO | 67¢ | lost | $-49.68 |
| Dec 25 20:18 | Blend (unchanged) | NO | 70¢ | won | $+19.32 |
| Dec 25 20:18 | Blend + everything | NO | 70¢ | won | $+19.32 |
| Dec 25 20:02 | Blend (unchanged) | YES | 68¢ | lost | $-49.70 |
| Dec 25 20:02 | Blend + everything | YES | 68¢ | lost | $-49.70 |
| Dec 25 19:48 | Blend (unchanged) | YES | 57¢ | won | $+34.44 |
| Dec 25 19:48 | Blend + everything | YES | 57¢ | won | $+34.44 |
| Dec 25 19:32 | Blend (unchanged) | YES | 80¢ | won | $+10.80 |
| Dec 25 19:32 | Blend + everything | YES | 80¢ | won | $+10.80 |
| Dec 25 19:17 | Blend (unchanged) | YES | 77¢ | won | $+13.23 |
| Dec 25 19:17 | Blend + everything | YES | 77¢ | won | $+13.23 |
| Dec 25 19:02 | Blend (unchanged) | NO | 57¢ | won | $+34.44 |
| Dec 25 18:47 | Blend (unchanged) | NO | 56¢ | lost | $-49.88 |
| Dec 25 18:47 | Blend + everything | NO | 56¢ | lost | $-49.88 |
| Dec 25 18:33 | Blend (unchanged) | NO | 55¢ | lost | $-49.59 |
