# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 21:40 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.183, needs under 0.235).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 106 | 74% | 68% | $+384.96 | $+124.29 | $+260.67 |
| Blend + everything | 95 | 75% | 69% | $+404.84 | $+128.42 | $+276.42 |

Rounds Blend bet that **Blend + everything skipped**: 11, and Blend made $-19.88 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 106 | 74% | $+384.96 | $+124.29 | $+260.67 |
| Sell at +10¢ | 106 | 88% | $-175.48 | $-118.91 | $-56.57 |
| Sell at +20¢ | 106 | 82% | $+125.59 | $-35.22 | $+160.81 |
| Sell at +30¢ | 106 | 75% | $+185.59 | $-44.17 | $+229.76 |
| Cut at -20¢ | 106 | 40% | $-275.92 | $-68.28 | $-207.64 |
| Sell at +20¢ or cut at -20¢ | 106 | 51% | $-318.15 | $-185.77 | $-132.38 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 25 21:17 | Blend (unchanged) | YES | 55¢ | won | $+37.41 |
| Dec 25 21:17 | Blend + everything | YES | 55¢ | won | $+37.41 |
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
