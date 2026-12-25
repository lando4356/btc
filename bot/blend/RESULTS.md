# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 10:23 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.225, needs under 0.239).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 62 | 74% | 68% | $+275.18 | $+283.11 | $-7.93 |
| Blend + everything | 56 | 73% | 68% | $+208.43 | $+208.77 | $-0.34 |

Rounds Blend bet that **Blend + everything skipped**: 6, and Blend made $+66.75 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 62 | 74% | $+275.18 | $+283.11 | $-7.93 |
| Sell at +10¢ | 62 | 89% | $-73.56 | $-67.50 | $-6.06 |
| Sell at +20¢ | 62 | 81% | $+16.67 | $+65.91 | $-49.24 |
| Sell at +30¢ | 62 | 74% | $+67.68 | $+168.99 | $-101.31 |
| Cut at -20¢ | 62 | 42% | $-101.50 | $+114.33 | $-215.83 |
| Sell at +20¢ or cut at -20¢ | 62 | 50% | $-225.03 | $-49.07 | $-175.96 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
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
| Dec 25 08:47 | Blend + everything | YES | 56¢ | won | $+36.12 |
| Dec 25 08:32 | Blend (unchanged) | YES | 79¢ | won | $+11.59 |
| Dec 25 08:32 | Blend + everything | YES | 79¢ | won | $+11.59 |
| Dec 25 08:17 | Blend (unchanged) | YES | 67¢ | won | $+22.32 |
| Dec 25 08:17 | Blend + everything | YES | 67¢ | won | $+22.32 |
| Dec 25 08:04 | Blend (unchanged) | NO | 68¢ | won | $+21.30 |
| Dec 25 07:43 | Blend (unchanged) | YES | 55¢ | won | $+37.41 |
| Dec 25 07:20 | Blend (unchanged) | YES | 56¢ | lost | $-49.88 |
| Dec 25 07:20 | Blend + everything | YES | 56¢ | lost | $-49.88 |
| Dec 25 07:02 | Blend (unchanged) | NO | 63¢ | lost | $-49.40 |
