# Blend bot (fake money)

_Updated Sat, 26 Dec 2026 16:59 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.221, needs under 0.248).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 181 | 70% | 68% | $+250.40 | $+385.72 | $-135.32 |
| Blend + everything | 165 | 70% | 68% | $+199.53 | $+471.76 | $-272.23 |

Rounds Blend bet that **Blend + everything skipped**: 16, and Blend made $+50.87 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 181 | 70% | $+250.40 | $+385.72 | $-135.32 |
| Sell at +10¢ | 181 | 89% | $-173.19 | $-206.68 | $+33.49 |
| Sell at +20¢ | 181 | 80% | $+36.78 | $-20.04 | $+56.82 |
| Sell at +30¢ | 181 | 73% | $+85.10 | $+93.98 | $-8.88 |
| Cut at -20¢ | 181 | 41% | $-387.37 | $-197.42 | $-189.95 |
| Sell at +20¢ or cut at -20¢ | 181 | 53% | $-427.26 | $-333.51 | $-93.75 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 26 16:32 | Blend (unchanged) | YES | 64¢ | lost | $-49.50 |
| Dec 26 16:32 | Blend + everything | YES | 64¢ | lost | $-49.50 |
| Dec 26 16:18 | Blend (unchanged) | YES | 65¢ | lost | $-49.58 |
| Dec 26 16:18 | Blend + everything | YES | 65¢ | lost | $-49.58 |
| Dec 26 16:02 | Blend (unchanged) | NO | 56¢ | won | $+36.12 |
| Dec 26 16:02 | Blend + everything | NO | 56¢ | won | $+36.12 |
| Dec 26 15:50 | Blend (unchanged) | NO | 59¢ | lost | $-49.41 |
| Dec 26 15:50 | Blend + everything | NO | 59¢ | lost | $-49.41 |
| Dec 26 15:32 | Blend (unchanged) | YES | 61¢ | lost | $-49.77 |
| Dec 26 15:32 | Blend + everything | YES | 61¢ | lost | $-49.77 |
| Dec 26 15:17 | Blend (unchanged) | NO | 65¢ | lost | $-49.58 |
| Dec 26 15:17 | Blend + everything | NO | 65¢ | lost | $-49.58 |
| Dec 26 15:04 | Blend (unchanged) | YES | 58¢ | won | $+33.20 |
| Dec 26 14:47 | Blend (unchanged) | NO | 65¢ | won | $+24.42 |
| Dec 26 14:47 | Blend + everything | NO | 65¢ | won | $+24.42 |
| Dec 26 14:34 | Blend (unchanged) | YES | 65¢ | won | $+24.42 |
| Dec 26 14:34 | Blend + everything | YES | 65¢ | won | $+24.42 |
| Dec 26 14:03 | Blend (unchanged) | YES | 81¢ | lost | $-49.80 |
| Dec 26 14:03 | Blend + everything | YES | 81¢ | lost | $-49.80 |
| Dec 26 13:47 | Blend (unchanged) | YES | 67¢ | won | $+22.32 |
