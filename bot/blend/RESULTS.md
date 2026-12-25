# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 05:53 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.164, needs under 0.203).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 45 | 76% | 69% | $+211.06 | $+155.02 | $+56.04 |
| Blend + everything | 42 | 74% | 68% | $+153.32 | $+130.60 | $+22.72 |

Rounds Blend bet that **Blend + everything skipped**: 3, and Blend made $+57.74 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 45 | 76% | $+211.06 | $+155.02 | $+56.04 |
| Sell at +10¢ | 45 | 89% | $-53.45 | $-54.65 | $+1.20 |
| Sell at +20¢ | 45 | 84% | $+107.00 | $+15.24 | $+91.76 |
| Sell at +30¢ | 45 | 76% | $+68.01 | $+64.02 | $+3.99 |
| Cut at -20¢ | 45 | 47% | $+7.46 | $+39.92 | $-32.46 |
| Sell at +20¢ or cut at -20¢ | 45 | 56% | $-88.50 | $-61.05 | $-27.45 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 25 05:35 | Blend (unchanged) | YES | 65¢ | won | $+24.42 |
| Dec 25 05:35 | Blend + everything | YES | 65¢ | won | $+24.42 |
| Dec 25 05:21 | Blend (unchanged) | YES | 89¢ | won | $+5.50 |
| Dec 25 05:21 | Blend + everything | YES | 89¢ | won | $+5.50 |
| Dec 25 05:02 | Blend (unchanged) | NO | 60¢ | lost | $-49.60 |
| Dec 25 05:02 | Blend + everything | NO | 60¢ | lost | $-49.60 |
| Dec 25 04:47 | Blend (unchanged) | NO | 77¢ | lost | $-49.77 |
| Dec 25 04:47 | Blend + everything | NO | 77¢ | lost | $-49.77 |
| Dec 25 04:32 | Blend (unchanged) | YES | 87¢ | won | $+6.72 |
| Dec 25 04:17 | Blend (unchanged) | YES | 55¢ | lost | $-49.59 |
| Dec 25 04:17 | Blend + everything | YES | 55¢ | lost | $-49.59 |
| Dec 25 04:03 | Blend (unchanged) | NO | 60¢ | won | $+30.40 |
| Dec 25 04:03 | Blend + everything | NO | 60¢ | won | $+30.40 |
| Dec 25 03:47 | Blend (unchanged) | NO | 63¢ | won | $+26.60 |
| Dec 25 03:35 | Blend (unchanged) | YES | 63¢ | won | $+26.60 |
| Dec 25 03:35 | Blend + everything | YES | 63¢ | won | $+26.60 |
| Dec 25 03:18 | Blend (unchanged) | YES | 70¢ | lost | $-49.68 |
| Dec 25 03:18 | Blend + everything | YES | 70¢ | lost | $-49.68 |
| Dec 25 03:02 | Blend (unchanged) | NO | 75¢ | won | $+14.72 |
| Dec 25 03:02 | Blend + everything | NO | 75¢ | won | $+14.72 |
