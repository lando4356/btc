# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 11:54 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.046, needs under 0.037).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 68 | 75% | 68% | $+331.37 | $+274.74 | $+56.63 |
| Blend + everything | 60 | 75% | 68% | $+286.22 | $+258.69 | $+27.53 |

Rounds Blend bet that **Blend + everything skipped**: 8, and Blend made $+45.15 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 68 | 75% | $+331.37 | $+274.74 | $+56.63 |
| Sell at +10¢ | 68 | 88% | $-97.71 | $-53.31 | $-44.40 |
| Sell at +20¢ | 68 | 81% | $+26.86 | $+103.15 | $-76.29 |
| Sell at +30¢ | 68 | 75% | $+105.38 | $+155.00 | $-49.62 |
| Cut at -20¢ | 68 | 43% | $-85.97 | $+91.56 | $-177.53 |
| Sell at +20¢ or cut at -20¢ | 68 | 50% | $-238.91 | $-44.59 | $-194.32 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 25 11:33 | Blend (unchanged) | YES | 62¢ | won | $+28.08 |
| Dec 25 11:17 | Blend (unchanged) | YES | 73¢ | won | $+16.50 |
| Dec 25 11:17 | Blend + everything | YES | 73¢ | won | $+16.50 |
| Dec 25 11:02 | Blend (unchanged) | NO | 66¢ | won | $+23.36 |
| Dec 25 11:02 | Blend + everything | NO | 66¢ | won | $+23.36 |
| Dec 25 10:51 | Blend (unchanged) | NO | 84¢ | won | $+8.70 |
| Dec 25 10:51 | Blend + everything | NO | 84¢ | won | $+8.70 |
| Dec 25 10:33 | Blend (unchanged) | YES | 61¢ | won | $+29.23 |
| Dec 25 10:33 | Blend + everything | YES | 61¢ | won | $+29.23 |
| Dec 25 10:19 | Blend (unchanged) | NO | 70¢ | lost | $-49.68 |
| Dec 25 10:08 | Blend (unchanged) | NO | 69¢ | lost | $-49.70 |
| Dec 25 09:47 | Blend (unchanged) | YES | 55¢ | won | $+37.41 |
| Dec 25 09:47 | Blend + everything | YES | 55¢ | won | $+37.41 |
| Dec 25 09:32 | Blend (unchanged) | YES | 61¢ | won | $+29.23 |
| Dec 25 09:32 | Blend + everything | YES | 61¢ | won | $+29.23 |
| Dec 25 09:17 | Blend (unchanged) | YES | 67¢ | won | $+22.32 |
| Dec 25 09:17 | Blend + everything | YES | 67¢ | won | $+22.32 |
| Dec 25 09:02 | Blend (unchanged) | NO | 69¢ | won | $+20.30 |
| Dec 25 09:02 | Blend + everything | NO | 69¢ | won | $+20.30 |
| Dec 25 08:47 | Blend (unchanged) | YES | 56¢ | won | $+36.12 |
