# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 02:52 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.207, needs under 0.228).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 33 | 79% | 67% | $+261.51 | $+119.24 | $+142.27 |
| Blend + everything | 32 | 78% | 67% | $+237.09 | $+119.24 | $+117.85 |

Rounds Blend bet that **Blend + everything skipped**: 1, and Blend made $+24.42 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 33 | 79% | $+261.51 | $+119.24 | $+142.27 |
| Sell at +10¢ | 33 | 88% | $-57.72 | $-30.16 | $-27.56 |
| Sell at +20¢ | 33 | 85% | $+92.19 | $+14.23 | $+77.96 |
| Sell at +30¢ | 33 | 79% | $+141.77 | $+42.20 | $+99.57 |
| Cut at -20¢ | 33 | 52% | $+78.33 | $+9.11 | $+69.22 |
| Sell at +20¢ or cut at -20¢ | 33 | 58% | $-55.55 | $-57.09 | $+1.54 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 25 02:32 | Blend (unchanged) | YES | 67¢ | lost | $-49.68 |
| Dec 25 02:32 | Blend + everything | YES | 67¢ | lost | $-49.68 |
| Dec 25 02:17 | Blend (unchanged) | YES | 62¢ | won | $+28.08 |
| Dec 25 02:17 | Blend + everything | YES | 62¢ | won | $+28.08 |
| Dec 25 02:02 | Blend (unchanged) | NO | 64¢ | won | $+25.50 |
| Dec 25 02:02 | Blend + everything | NO | 64¢ | won | $+25.50 |
| Dec 25 01:47 | Blend (unchanged) | YES | 65¢ | won | $+24.42 |
| Dec 25 01:47 | Blend + everything | YES | 65¢ | won | $+24.42 |
| Dec 25 01:32 | Blend (unchanged) | YES | 60¢ | won | $+30.40 |
| Dec 25 01:32 | Blend + everything | YES | 60¢ | won | $+30.40 |
| Dec 25 01:18 | Blend (unchanged) | NO | 70¢ | won | $+19.32 |
| Dec 25 01:18 | Blend + everything | NO | 70¢ | won | $+19.32 |
| Dec 25 01:02 | Blend (unchanged) | YES | 66¢ | won | $+23.36 |
| Dec 25 01:02 | Blend + everything | YES | 66¢ | won | $+23.36 |
| Dec 25 00:47 | Blend (unchanged) | YES | 69¢ | won | $+20.30 |
| Dec 25 00:47 | Blend + everything | YES | 69¢ | won | $+20.30 |
| Dec 25 00:32 | Blend (unchanged) | NO | 55¢ | lost | $-49.59 |
| Dec 25 00:32 | Blend + everything | NO | 55¢ | lost | $-49.59 |
| Dec 25 00:17 | Blend (unchanged) | YES | 69¢ | won | $+20.30 |
| Dec 25 00:17 | Blend + everything | YES | 69¢ | won | $+20.30 |
