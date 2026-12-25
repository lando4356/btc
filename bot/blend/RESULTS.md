# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 08:23 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.169, needs under 0.151).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 54 | 72% | 68% | $+145.59 | $+183.47 | $-37.88 |
| Blend + everything | 49 | 69% | 68% | $+29.14 | $+115.39 | $-86.25 |

Rounds Blend bet that **Blend + everything skipped**: 5, and Blend made $+116.45 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 54 | 72% | $+145.59 | $+183.47 | $-37.88 |
| Sell at +10¢ | 54 | 87% | $-113.94 | $-86.98 | $-26.96 |
| Sell at +20¢ | 54 | 80% | $-23.15 | $+14.43 | $-37.58 |
| Sell at +30¢ | 54 | 72% | $-24.72 | $+86.09 | $-110.81 |
| Cut at -20¢ | 54 | 43% | $-85.32 | $+58.94 | $-144.26 |
| Sell at +20¢ or cut at -20¢ | 54 | 50% | $-202.81 | $-69.05 | $-133.76 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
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
| Dec 25 05:35 | Blend (unchanged) | YES | 65¢ | won | $+24.42 |
| Dec 25 05:35 | Blend + everything | YES | 65¢ | won | $+24.42 |
| Dec 25 05:21 | Blend (unchanged) | YES | 89¢ | won | $+5.50 |
| Dec 25 05:21 | Blend + everything | YES | 89¢ | won | $+5.50 |
