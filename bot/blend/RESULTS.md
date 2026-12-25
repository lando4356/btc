# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 20:25 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.133, needs under 0.187).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 101 | 74% | 69% | $+398.27 | $+186.16 | $+212.11 |
| Blend + everything | 90 | 76% | 69% | $+418.15 | $+143.75 | $+274.40 |

Rounds Blend bet that **Blend + everything skipped**: 11, and Blend made $-19.88 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 101 | 74% | $+398.27 | $+186.16 | $+212.11 |
| Sell at +10¢ | 101 | 87% | $-206.15 | $-82.47 | $-123.68 |
| Sell at +20¢ | 101 | 81% | $+59.93 | $+45.79 | $+14.14 |
| Sell at +30¢ | 101 | 76% | $+220.33 | $+25.88 | $+194.45 |
| Cut at -20¢ | 101 | 40% | $-279.26 | $-64.33 | $-214.93 |
| Sell at +20¢ or cut at -20¢ | 101 | 50% | $-319.00 | $-162.68 | $-156.32 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 25 20:02 | Blend (unchanged) | YES | 68¢ | lost | $-49.70 |
| Dec 25 20:02 | Blend + everything | YES | 68¢ | lost | $-49.70 |
| Dec 25 19:48 | Blend (unchanged) | YES | 57¢ | won | $+34.44 |
| Dec 25 19:48 | Blend + everything | YES | 57¢ | won | $+34.44 |
| Dec 25 19:32 | Blend (unchanged) | YES | 80¢ | won | $+10.80 |
| Dec 25 19:32 | Blend + everything | YES | 80¢ | won | $+10.80 |
| Dec 25 19:17 | Blend (unchanged) | YES | 77¢ | won | $+13.23 |
| Dec 25 19:17 | Blend + everything | YES | 77¢ | won | $+13.23 |
| Dec 25 19:02 | Blend (unchanged) | NO | 57¢ | won | $+34.44 |
| Dec 25 18:47 | Blend (unchanged) | NO | 56¢ | lost | $-49.88 |
| Dec 25 18:47 | Blend + everything | NO | 56¢ | lost | $-49.88 |
| Dec 25 18:33 | Blend (unchanged) | NO | 55¢ | lost | $-49.59 |
| Dec 25 18:33 | Blend + everything | NO | 55¢ | lost | $-49.59 |
| Dec 25 18:18 | Blend (unchanged) | YES | 89¢ | won | $+5.50 |
| Dec 25 18:18 | Blend + everything | YES | 89¢ | won | $+5.50 |
| Dec 25 18:05 | Blend (unchanged) | NO | 59¢ | won | $+31.59 |
| Dec 25 18:05 | Blend + everything | NO | 59¢ | won | $+31.59 |
| Dec 25 17:47 | Blend (unchanged) | YES | 70¢ | won | $+19.32 |
| Dec 25 17:47 | Blend + everything | YES | 70¢ | won | $+19.32 |
| Dec 25 17:32 | Blend (unchanged) | NO | 78¢ | won | $+12.40 |
