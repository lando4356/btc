# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 20:55 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.186, needs under 0.235).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 103 | 74% | 69% | $+367.91 | $+136.76 | $+231.15 |
| Blend + everything | 92 | 75% | 69% | $+387.79 | $+93.98 | $+293.81 |

Rounds Blend bet that **Blend + everything skipped**: 11, and Blend made $-19.88 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 103 | 74% | $+367.91 | $+136.76 | $+231.15 |
| Sell at +10¢ | 103 | 87% | $-191.45 | $-131.87 | $-59.58 |
| Sell at +20¢ | 103 | 82% | $+84.24 | $-3.61 | $+87.85 |
| Sell at +30¢ | 103 | 76% | $+189.97 | $-23.52 | $+213.49 |
| Cut at -20¢ | 103 | 39% | $-321.68 | $-83.33 | $-238.35 |
| Sell at +20¢ or cut at -20¢ | 103 | 50% | $-324.70 | $-181.68 | $-143.02 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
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
| Dec 25 18:33 | Blend + everything | NO | 55¢ | lost | $-49.59 |
| Dec 25 18:18 | Blend (unchanged) | YES | 89¢ | won | $+5.50 |
| Dec 25 18:18 | Blend + everything | YES | 89¢ | won | $+5.50 |
| Dec 25 18:05 | Blend (unchanged) | NO | 59¢ | won | $+31.59 |
