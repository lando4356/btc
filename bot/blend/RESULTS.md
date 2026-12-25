# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 18:25 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.156, needs under 0.176).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 93 | 75% | 69% | $+449.03 | $+161.66 | $+287.37 |
| Blend + everything | 83 | 77% | 69% | $+503.35 | $+128.90 | $+374.45 |

Rounds Blend bet that **Blend + everything skipped**: 10, and Blend made $-54.32 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 93 | 75% | $+449.03 | $+161.66 | $+287.37 |
| Sell at +10¢ | 93 | 87% | $-192.53 | $-102.85 | $-89.68 |
| Sell at +20¢ | 93 | 81% | $+16.87 | $+57.60 | $-40.73 |
| Sell at +30¢ | 93 | 75% | $+147.57 | $+18.61 | $+128.96 |
| Cut at -20¢ | 93 | 40% | $-225.16 | $-10.78 | $-214.38 |
| Sell at +20¢ or cut at -20¢ | 93 | 49% | $-330.62 | $-106.74 | $-223.88 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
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
| Dec 25 16:02 | Blend + everything | NO | 73¢ | won | $+16.50 |
| Dec 25 15:47 | Blend (unchanged) | YES | 65¢ | won | $+24.42 |
| Dec 25 15:47 | Blend + everything | YES | 65¢ | won | $+24.42 |
| Dec 25 15:35 | Blend (unchanged) | NO | 56¢ | won | $+36.12 |
