# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 18:55 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.183, needs under 0.232).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 95 | 75% | 69% | $+404.94 | $+174.89 | $+230.05 |
| Blend + everything | 85 | 76% | 69% | $+459.26 | $+153.32 | $+305.94 |

Rounds Blend bet that **Blend + everything skipped**: 10, and Blend made $-54.32 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 95 | 75% | $+404.94 | $+174.89 | $+230.05 |
| Sell at +10¢ | 95 | 87% | $-182.91 | $-98.44 | $-84.47 |
| Sell at +20¢ | 95 | 81% | $+37.16 | $+68.44 | $-31.28 |
| Sell at +30¢ | 95 | 76% | $+176.56 | $+31.84 | $+144.72 |
| Cut at -20¢ | 95 | 40% | $-240.54 | $+2.45 | $-242.99 |
| Sell at +20¢ or cut at -20¢ | 95 | 49% | $-346.00 | $-95.90 | $-250.10 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 25 18:33 | Blend (unchanged) | NO | 55¢ | lost | $-49.59 |
| Dec 25 18:33 | Blend + everything | NO | 55¢ | lost | $-49.59 |
| Dec 25 18:18 | Blend (unchanged) | YES | 89¢ | won | $+5.50 |
| Dec 25 18:18 | Blend + everything | YES | 89¢ | won | $+5.50 |
| Dec 25 18:05 | Blend (unchanged) | NO | 59¢ | won | $+31.59 |
| Dec 25 18:05 | Blend + everything | NO | 59¢ | won | $+31.59 |
| Dec 25 17:47 | Blend (unchanged) | YES | 70¢ | won | $+19.32 |
| Dec 25 17:47 | Blend + everything | YES | 70¢ | won | $+19.32 |
| Dec 25 17:32 | Blend (unchanged) | NO | 78¢ | won | $+12.40 |
| Dec 25 17:32 | Blend + everything | NO | 78¢ | won | $+12.40 |
| Dec 25 17:18 | Blend (unchanged) | NO | 88¢ | won | $+6.16 |
| Dec 25 17:18 | Blend + everything | NO | 88¢ | won | $+6.16 |
| Dec 25 17:03 | Blend (unchanged) | NO | 64¢ | won | $+25.50 |
| Dec 25 17:03 | Blend + everything | NO | 64¢ | won | $+25.50 |
| Dec 25 16:47 | Blend (unchanged) | NO | 55¢ | lost | $-49.59 |
| Dec 25 16:32 | Blend (unchanged) | YES | 73¢ | lost | $-49.50 |
| Dec 25 16:32 | Blend + everything | YES | 73¢ | lost | $-49.50 |
| Dec 25 16:22 | Blend (unchanged) | NO | 56¢ | won | $+36.12 |
| Dec 25 16:22 | Blend + everything | NO | 56¢ | won | $+36.12 |
| Dec 25 16:02 | Blend (unchanged) | NO | 73¢ | won | $+16.50 |
