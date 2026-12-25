# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 07:53 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.126, needs under 0.196).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 53 | 72% | 68% | $+124.29 | $+160.11 | $-35.82 |
| Blend + everything | 49 | 69% | 68% | $+29.14 | $+115.39 | $-86.25 |

Rounds Blend bet that **Blend + everything skipped**: 4, and Blend made $+95.15 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 53 | 72% | $+124.29 | $+160.11 | $-35.82 |
| Sell at +10¢ | 53 | 87% | $-118.91 | $-91.36 | $-27.55 |
| Sell at +20¢ | 53 | 79% | $-35.22 | $+1.29 | $-36.51 |
| Sell at +30¢ | 53 | 72% | $-44.17 | $+66.38 | $-110.55 |
| Cut at -20¢ | 53 | 43% | $-68.28 | $+35.58 | $-103.86 |
| Sell at +20¢ or cut at -20¢ | 53 | 51% | $-185.77 | $-82.19 | $-103.58 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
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
| Dec 25 05:02 | Blend (unchanged) | NO | 60¢ | lost | $-49.60 |
