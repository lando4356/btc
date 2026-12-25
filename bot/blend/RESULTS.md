# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 12:54 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.208, needs under 0.217).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 72 | 72% | 68% | $+213.64 | $+239.78 | $-26.14 |
| Blend + everything | 63 | 73% | 68% | $+218.37 | $+286.77 | $-68.40 |

Rounds Blend bet that **Blend + everything skipped**: 9, and Blend made $-4.73 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 72 | 72% | $+213.64 | $+239.78 | $-26.14 |
| Sell at +10¢ | 72 | 86% | $-187.13 | $-42.72 | $-144.41 |
| Sell at +20¢ | 72 | 79% | $-45.05 | $+126.58 | $-171.63 |
| Sell at +30¢ | 72 | 72% | $-18.99 | $+120.04 | $-139.03 |
| Cut at -20¢ | 72 | 40% | $-169.85 | $+56.29 | $-226.14 |
| Sell at +20¢ or cut at -20¢ | 72 | 49% | $-278.93 | $-48.74 | $-230.19 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 25 12:32 | Blend (unchanged) | YES | 57¢ | lost | $-49.56 |
| Dec 25 12:32 | Blend + everything | YES | 57¢ | lost | $-49.56 |
| Dec 25 12:17 | Blend (unchanged) | NO | 85¢ | lost | $-49.88 |
| Dec 25 12:17 | Blend + everything | NO | 85¢ | lost | $-49.88 |
| Dec 25 12:03 | Blend (unchanged) | NO | 59¢ | won | $+31.59 |
| Dec 25 12:03 | Blend + everything | NO | 59¢ | won | $+31.59 |
| Dec 25 11:47 | Blend (unchanged) | NO | 56¢ | lost | $-49.88 |
| Dec 25 11:33 | Blend (unchanged) | YES | 62¢ | won | $+28.08 |
| Dec 25 11:17 | Blend (unchanged) | YES | 73¢ | won | $+16.50 |
| Dec 25 11:17 | Blend + everything | YES | 73¢ | won | $+16.50 |
| Dec 25 11:02 | Blend (unchanged) | NO | 66¢ | won | $+23.36 |
| Dec 25 11:02 | Blend + everything | NO | 66¢ | won | $+23.36 |
| Dec 25 10:51 | Blend (unchanged) | NO | 84¢ | won | $+8.70 |
| Dec 25 10:51 | Blend + everything | NO | 84¢ | won | $+8.70 |
| Dec 25 10:33 | Blend (unchanged) | YES | 61¢ | won | $+29.23 |
| Dec 25 10:33 | Blend + everything | YES | 61¢ | won | $+29.23 |
| Dec 25 10:19 | Blend (unchanged) | NO | 70¢ | lost | $-49.68 |
| Dec 25 10:08 | Blend (unchanged) | NO | 69¢ | lost | $-49.70 |
| Dec 25 09:47 | Blend (unchanged) | YES | 55¢ | won | $+37.41 |
| Dec 25 09:47 | Blend + everything | YES | 55¢ | won | $+37.41 |
