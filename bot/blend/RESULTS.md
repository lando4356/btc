# Blend bot (fake money)

_Updated Fri, 25 Dec 2026 01:22 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.096, needs under 0.123).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 27 | 78% | 68% | $+183.47 | $+111.45 | $+72.02 |
| Blend + everything | 26 | 77% | 68% | $+159.05 | $+111.45 | $+47.60 |

Rounds Blend bet that **Blend + everything skipped**: 1, and Blend made $+24.42 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 27 | 78% | $+183.47 | $+111.45 | $+72.02 |
| Sell at +10¢ | 27 | 85% | $-86.98 | $+10.34 | $-97.32 |
| Sell at +20¢ | 27 | 81% | $+14.43 | $+37.46 | $-23.03 |
| Sell at +30¢ | 27 | 78% | $+86.09 | $+49.73 | $+36.36 |
| Cut at -20¢ | 27 | 52% | $+58.94 | $+8.62 | $+50.32 |
| Sell at +20¢ or cut at -20¢ | 27 | 56% | $-69.05 | $-34.96 | $-34.09 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 25 01:02 | Blend (unchanged) | YES | 66¢ | won | $+23.36 |
| Dec 25 01:02 | Blend + everything | YES | 66¢ | won | $+23.36 |
| Dec 25 00:47 | Blend (unchanged) | YES | 69¢ | won | $+20.30 |
| Dec 25 00:47 | Blend + everything | YES | 69¢ | won | $+20.30 |
| Dec 25 00:32 | Blend (unchanged) | NO | 55¢ | lost | $-49.59 |
| Dec 25 00:32 | Blend + everything | NO | 55¢ | lost | $-49.59 |
| Dec 25 00:17 | Blend (unchanged) | YES | 69¢ | won | $+20.30 |
| Dec 25 00:17 | Blend + everything | YES | 69¢ | won | $+20.30 |
| Dec 25 00:02 | Blend (unchanged) | NO | 76¢ | won | $+14.08 |
| Dec 25 00:02 | Blend + everything | NO | 76¢ | won | $+14.08 |
| Dec 24 23:52 | Blend (unchanged) | NO | 65¢ | won | $+24.42 |
| Dec 24 23:33 | Blend (unchanged) | NO | 59¢ | lost | $-49.41 |
| Dec 24 23:33 | Blend + everything | NO | 59¢ | lost | $-49.41 |
| Dec 24 23:19 | Blend (unchanged) | NO | 58¢ | won | $+33.20 |
| Dec 24 23:19 | Blend + everything | NO | 58¢ | won | $+33.20 |
| Dec 24 23:07 | Blend (unchanged) | YES | 76¢ | won | $+14.08 |
| Dec 24 23:07 | Blend + everything | YES | 76¢ | won | $+14.08 |
| Dec 24 22:52 | Blend (unchanged) | YES | 92¢ | won | $+4.05 |
| Dec 24 22:52 | Blend + everything | YES | 92¢ | won | $+4.05 |
| Dec 24 22:34 | Blend (unchanged) | NO | 82¢ | won | $+9.44 |
