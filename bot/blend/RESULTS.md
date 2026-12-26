# Blend bot (fake money)

_Updated Sat, 26 Dec 2026 15:29 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.146, needs under 0.224).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 175 | 71% | 68% | $+462.12 | $+403.65 | $+58.47 |
| Blend + everything | 159 | 72% | 68% | $+411.25 | $+433.88 | $-22.63 |

Rounds Blend bet that **Blend + everything skipped**: 16, and Blend made $+50.87 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 175 | 71% | $+462.12 | $+403.65 | $+58.47 |
| Sell at +10¢ | 175 | 90% | $-41.97 | $-220.88 | $+178.91 |
| Sell at +20¢ | 175 | 81% | $+141.51 | $+10.64 | $+130.87 |
| Sell at +30¢ | 175 | 74% | $+165.99 | $+116.79 | $+49.20 |
| Cut at -20¢ | 175 | 42% | $-265.13 | $-188.29 | $-76.84 |
| Sell at +20¢ or cut at -20¢ | 175 | 54% | $-340.54 | $-311.63 | $-28.91 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 26 15:04 | Blend (unchanged) | YES | 58¢ | won | $+33.20 |
| Dec 26 14:47 | Blend (unchanged) | NO | 65¢ | won | $+24.42 |
| Dec 26 14:47 | Blend + everything | NO | 65¢ | won | $+24.42 |
| Dec 26 14:34 | Blend (unchanged) | YES | 65¢ | won | $+24.42 |
| Dec 26 14:34 | Blend + everything | YES | 65¢ | won | $+24.42 |
| Dec 26 14:03 | Blend (unchanged) | YES | 81¢ | lost | $-49.80 |
| Dec 26 14:03 | Blend + everything | YES | 81¢ | lost | $-49.80 |
| Dec 26 13:47 | Blend (unchanged) | YES | 67¢ | won | $+22.32 |
| Dec 26 13:47 | Blend + everything | YES | 67¢ | won | $+22.32 |
| Dec 26 13:34 | Blend (unchanged) | YES | 79¢ | lost | $-49.41 |
| Dec 26 13:17 | Blend (unchanged) | YES | 59¢ | lost | $-49.41 |
| Dec 26 13:17 | Blend + everything | YES | 59¢ | lost | $-49.41 |
| Dec 26 13:02 | Blend (unchanged) | YES | 75¢ | won | $+14.72 |
| Dec 26 13:02 | Blend + everything | YES | 75¢ | won | $+14.72 |
| Dec 26 12:47 | Blend (unchanged) | YES | 56¢ | lost | $-49.88 |
| Dec 26 12:47 | Blend + everything | YES | 56¢ | lost | $-49.88 |
| Dec 26 12:33 | Blend (unchanged) | NO | 56¢ | won | $+36.12 |
| Dec 26 12:18 | Blend (unchanged) | YES | 62¢ | won | $+28.08 |
| Dec 26 12:18 | Blend + everything | YES | 62¢ | won | $+28.08 |
| Dec 26 12:04 | Blend (unchanged) | YES | 55¢ | lost | $-49.59 |
