# Blend bot (fake money)

_Updated Sat, 26 Dec 2026 17:29 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.191, needs under 0.249).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 183 | 70% | 68% | $+293.20 | $+398.12 | $-104.92 |
| Blend + everything | 166 | 70% | 68% | $+214.25 | $+503.35 | $-289.10 |

Rounds Blend bet that **Blend + everything skipped**: 17, and Blend made $+78.95 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 183 | 70% | $+293.20 | $+398.12 | $-104.92 |
| Sell at +10¢ | 183 | 89% | $-164.03 | $-202.34 | $+38.31 |
| Sell at +20¢ | 183 | 80% | $+62.15 | $-9.44 | $+71.59 |
| Sell at +30¢ | 183 | 73% | $+121.04 | $+106.38 | $+14.66 |
| Cut at -20¢ | 183 | 40% | $-421.45 | $-185.02 | $-236.43 |
| Sell at +20¢ or cut at -20¢ | 183 | 52% | $-461.34 | $-322.91 | $-138.43 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 26 17:02 | Blend (unchanged) | YES | 75¢ | won | $+14.72 |
| Dec 26 17:02 | Blend + everything | YES | 75¢ | won | $+14.72 |
| Dec 26 16:48 | Blend (unchanged) | YES | 62¢ | won | $+28.08 |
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
