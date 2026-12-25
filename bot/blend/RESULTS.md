# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 22:56 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.205, needs under 0.244).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 111 | 73% | 68% | $+368.48 | $+167.91 | $+200.57 |
| Blend + everything | 100 | 74% | 69% | $+388.36 | $+51.46 | $+336.90 |

Rounds Blend bet that **Blend + everything skipped**: 11, and Blend made $-19.88 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 111 | 73% | $+368.48 | $+167.91 | $+200.57 |
| Sell at +10¢ | 111 | 88% | $-147.95 | $-108.18 | $-39.77 |
| Sell at +20¢ | 111 | 82% | $+127.28 | $-8.46 | $+135.74 |
| Sell at +30¢ | 111 | 75% | $+145.47 | $-4.85 | $+150.32 |
| Cut at -20¢ | 111 | 40% | $-271.39 | $-104.76 | $-166.63 |
| Sell at +20¢ or cut at -20¢ | 111 | 50% | $-355.74 | $-222.25 | $-133.49 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 25 22:32 | Blend (unchanged) | YES | 77¢ | won | $+13.23 |
| Dec 25 22:32 | Blend + everything | YES | 77¢ | won | $+13.23 |
| Dec 25 22:18 | Blend (unchanged) | YES | 59¢ | lost | $-49.41 |
| Dec 25 22:18 | Blend + everything | YES | 59¢ | lost | $-49.41 |
| Dec 25 22:02 | Blend (unchanged) | YES | 59¢ | won | $+31.59 |
| Dec 25 22:02 | Blend + everything | YES | 59¢ | won | $+31.59 |
| Dec 25 21:53 | Blend (unchanged) | NO | 84¢ | lost | $-49.30 |
| Dec 25 21:53 | Blend + everything | NO | 84¢ | lost | $-49.30 |
| Dec 25 21:32 | Blend (unchanged) | YES | 55¢ | won | $+37.41 |
| Dec 25 21:32 | Blend + everything | YES | 55¢ | won | $+37.41 |
| Dec 25 21:17 | Blend (unchanged) | YES | 55¢ | won | $+37.41 |
| Dec 25 21:17 | Blend + everything | YES | 55¢ | won | $+37.41 |
| Dec 25 21:02 | Blend (unchanged) | YES | 61¢ | won | $+29.23 |
| Dec 25 21:02 | Blend + everything | YES | 61¢ | won | $+29.23 |
| Dec 25 20:48 | Blend (unchanged) | YES | 55¢ | lost | $-49.59 |
| Dec 25 20:48 | Blend + everything | YES | 55¢ | lost | $-49.59 |
| Dec 25 20:32 | Blend (unchanged) | NO | 67¢ | lost | $-49.68 |
| Dec 25 20:32 | Blend + everything | NO | 67¢ | lost | $-49.68 |
| Dec 25 20:18 | Blend (unchanged) | NO | 70¢ | won | $+19.32 |
| Dec 25 20:18 | Blend + everything | NO | 70¢ | won | $+19.32 |
