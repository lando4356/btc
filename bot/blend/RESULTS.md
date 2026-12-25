# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 04:22 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (13 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner. **MISSING: Futures lead.**

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.151, needs under 0.227).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 39 | 79% | 68% | $+323.38 | $+146.81 | $+176.57 |
| Blend + everything | 37 | 78% | 68% | $+272.36 | $+132.73 | $+139.63 |

Rounds Blend bet that **Blend + everything skipped**: 2, and Blend made $+51.02 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 39 | 79% | $+323.38 | $+146.81 | $+176.57 |
| Sell at +10¢ | 39 | 90% | $-28.00 | $-16.97 | $-11.03 |
| Sell at +20¢ | 39 | 87% | $+166.78 | $+38.79 | $+127.99 |
| Sell at +30¢ | 39 | 79% | $+183.44 | $+69.77 | $+113.67 |
| Cut at -20¢ | 39 | 51% | $+87.89 | $+13.08 | $+74.81 |
| Sell at +20¢ or cut at -20¢ | 39 | 59% | $-43.74 | $-56.13 | $+12.39 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 25 04:03 | Blend (unchanged) | NO | 60¢ | won | $+30.40 |
| Dec 25 04:03 | Blend + everything | NO | 60¢ | won | $+30.40 |
| Dec 25 03:47 | Blend (unchanged) | NO | 63¢ | won | $+26.60 |
| Dec 25 03:35 | Blend (unchanged) | YES | 63¢ | won | $+26.60 |
| Dec 25 03:35 | Blend + everything | YES | 63¢ | won | $+26.60 |
| Dec 25 03:18 | Blend (unchanged) | YES | 70¢ | lost | $-49.68 |
| Dec 25 03:18 | Blend + everything | YES | 70¢ | lost | $-49.68 |
| Dec 25 03:02 | Blend (unchanged) | NO | 75¢ | won | $+14.72 |
| Dec 25 03:02 | Blend + everything | NO | 75¢ | won | $+14.72 |
| Dec 25 02:48 | Blend (unchanged) | NO | 77¢ | won | $+13.23 |
| Dec 25 02:48 | Blend + everything | NO | 77¢ | won | $+13.23 |
| Dec 25 02:32 | Blend (unchanged) | YES | 67¢ | lost | $-49.68 |
| Dec 25 02:32 | Blend + everything | YES | 67¢ | lost | $-49.68 |
| Dec 25 02:17 | Blend (unchanged) | YES | 62¢ | won | $+28.08 |
| Dec 25 02:17 | Blend + everything | YES | 62¢ | won | $+28.08 |
| Dec 25 02:02 | Blend (unchanged) | NO | 64¢ | won | $+25.50 |
| Dec 25 02:02 | Blend + everything | NO | 64¢ | won | $+25.50 |
| Dec 25 01:47 | Blend (unchanged) | YES | 65¢ | won | $+24.42 |
| Dec 25 01:47 | Blend + everything | YES | 65¢ | won | $+24.42 |
| Dec 25 01:32 | Blend (unchanged) | YES | 60¢ | won | $+30.40 |
