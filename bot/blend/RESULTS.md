# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 17:25 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.161, needs under 0.158).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 89 | 74% | 68% | $+379.56 | $+186.64 | $+192.92 |
| Blend + everything | 79 | 76% | 68% | $+433.88 | $+173.00 | $+260.88 |

Rounds Blend bet that **Blend + everything skipped**: 10, and Blend made $-54.32 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 89 | 74% | $+379.56 | $+186.64 | $+192.92 |
| Sell at +10¢ | 89 | 87% | $-211.16 | $-57.89 | $-153.27 |
| Sell at +20¢ | 89 | 80% | $-26.20 | $+94.42 | $-120.62 |
| Sell at +30¢ | 89 | 74% | $+87.82 | $+46.70 | $+41.12 |
| Cut at -20¢ | 89 | 40% | $-184.54 | $+25.96 | $-210.50 |
| Sell at +20¢ or cut at -20¢ | 89 | 49% | $-320.63 | $-70.00 | $-250.63 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 25 17:03 | Blend (unchanged) | NO | 64¢ | won | $+25.50 |
| Dec 25 17:03 | Blend + everything | NO | 64¢ | won | $+25.50 |
| Dec 25 16:47 | Blend (unchanged) | NO | 55¢ | lost | $-49.59 |
| Dec 25 16:32 | Blend (unchanged) | YES | 73¢ | lost | $-49.50 |
| Dec 25 16:32 | Blend + everything | YES | 73¢ | lost | $-49.50 |
| Dec 25 16:22 | Blend (unchanged) | NO | 56¢ | won | $+36.12 |
| Dec 25 16:22 | Blend + everything | NO | 56¢ | won | $+36.12 |
| Dec 25 16:02 | Blend (unchanged) | NO | 73¢ | won | $+16.50 |
| Dec 25 16:02 | Blend + everything | NO | 73¢ | won | $+16.50 |
| Dec 25 15:47 | Blend (unchanged) | YES | 65¢ | won | $+24.42 |
| Dec 25 15:47 | Blend + everything | YES | 65¢ | won | $+24.42 |
| Dec 25 15:35 | Blend (unchanged) | NO | 56¢ | won | $+36.12 |
| Dec 25 15:35 | Blend + everything | NO | 56¢ | won | $+36.12 |
| Dec 25 15:24 | Blend (unchanged) | YES | 91¢ | won | $+4.10 |
| Dec 25 15:24 | Blend + everything | YES | 91¢ | won | $+4.10 |
| Dec 25 15:02 | Blend (unchanged) | NO | 69¢ | won | $+20.30 |
| Dec 25 15:02 | Blend + everything | NO | 69¢ | won | $+20.30 |
| Dec 25 14:47 | Blend (unchanged) | NO | 66¢ | won | $+23.36 |
| Dec 25 14:47 | Blend + everything | NO | 66¢ | won | $+23.36 |
| Dec 25 14:32 | Blend (unchanged) | YES | 64¢ | lost | $-49.50 |
