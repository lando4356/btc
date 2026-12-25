# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 19:55 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.144, needs under 0.118).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 99 | 75% | 69% | $+413.53 | $+151.72 | $+261.81 |
| Blend + everything | 88 | 76% | 69% | $+433.41 | $+117.15 | $+316.26 |

Rounds Blend bet that **Blend + everything skipped**: 11, and Blend made $-19.88 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 99 | 75% | $+413.53 | $+151.72 | $+261.81 |
| Sell at +10¢ | 99 | 88% | $-163.17 | $-88.35 | $-74.82 |
| Sell at +20¢ | 99 | 82% | $+96.19 | $+32.35 | $+63.84 |
| Sell at +30¢ | 99 | 77% | $+247.35 | $+3.20 | $+244.15 |
| Cut at -20¢ | 99 | 40% | $-232.95 | $-44.17 | $-188.78 |
| Sell at +20¢ or cut at -20¢ | 99 | 51% | $-314.69 | $-142.52 | $-172.17 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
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
| Dec 25 17:32 | Blend + everything | NO | 78¢ | won | $+12.40 |
| Dec 25 17:18 | Blend (unchanged) | NO | 88¢ | won | $+6.16 |
| Dec 25 17:18 | Blend + everything | NO | 88¢ | won | $+6.16 |
| Dec 25 17:03 | Blend (unchanged) | NO | 64¢ | won | $+25.50 |
