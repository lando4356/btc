# Blend bot (fake money)

_Updated Sat, 26 Dec 2026 17:59 UTC_

The cockpit's Blend, running nonstop. $50 a round, Kalshi's order-book price and fee, held to the end. **Not proven** until 100+ bets are ahead in both halves.

**Indicators on at the last update (14 of 14):** All-exchange volume, Whales, Liquidations, TAKEOFF, Futures lead, Order book, UT Bot line, Chart trend, Order flow score, Absorption / divergence, Support / resistance blocks, Supply / demand call, VWAP 5-min, Flip learner.

Flip learner: connected, but it fails its own test right now, so it counts for nothing until it passes (error 0.213, needs under 0.230).

| Bot | Bets | Won | Needs to break even | Fake P&L | First half | Second half |
|---|---|---|---|---|---|---|
| Blend (unchanged) | 185 | 70% | 68% | $+274.19 | $+417.44 | $-143.25 |
| Blend + everything | 168 | 70% | 68% | $+195.24 | $+508.85 | $-313.61 |

Rounds Blend bet that **Blend + everything skipped**: 17, and Blend made $+78.95 on them. If that number is below zero, adding everything is helping.

## Cashing out: the same Blend bets, each way

| Way | Bets | Ended ahead | Fake P&L | First half | Second half |
|---|---|---|---|---|---|
| Hold to the end (what Blend does) | 185 | 70% | $+274.19 | $+417.44 | $-143.25 |
| Sell at +10¢ | 185 | 89% | $-207.84 | $-198.20 | $-9.64 |
| Sell at +20¢ | 185 | 80% | $+26.34 | $+2.29 | $+24.05 |
| Sell at +30¢ | 185 | 73% | $+95.15 | $+125.70 | $-30.55 |
| Cut at -20¢ | 185 | 40% | $-461.70 | $-205.72 | $-255.98 |
| Sell at +20¢ or cut at -20¢ | 185 | 52% | $-467.99 | $-311.18 | $-156.81 |

## Last 20 bets

| When (UTC) | Bot | Side | Paid | Result | P&L |
|---|---|---|---|---|---|
| Dec 26 17:32 | Blend (unchanged) | YES | 59¢ | lost | $-49.41 |
| Dec 26 17:32 | Blend + everything | YES | 59¢ | lost | $-49.41 |
| Dec 26 17:17 | Blend (unchanged) | NO | 60¢ | won | $+30.40 |
| Dec 26 17:17 | Blend + everything | NO | 60¢ | won | $+30.40 |
| Dec 26 17:02 | Blend (unchanged) | YES | 75¢ | won | $+14.72 |
| Dec 26 17:02 | Blend + everything | YES | 75¢ | won | $+14.72 |
| Dec 26 16:48 | Blend (unchanged) | YES | 62¢ | won | $+28.08 |
| Dec 26 16:32 | Blend (unchanged) | YES | 64¢ | lost | $-49.50 |
| Dec 26 16:32 | Blend + everything | YES | 64¢ | lost | $-49.50 |
| Dec 26 16:18 | Blend (unchanged) | YES | 65¢ | lost | $-49.58 |
| Dec 26 16:18 | Blend + everything | YES | 65¢ | lost | $-49.58 |
| Dec 26 16:02 | Blend (unchanged) | NO | 56¢ | won | $+36.12 |
| Dec 26 16:02 | Blend + everything | NO | 56¢ | won | $+36.12 |
| Dec 26 15:50 | Blend (unchanged) | NO | 59¢ | lost | $-49.41 |
| Dec 26 15:50 | Blend + everything | NO | 59¢ | lost | $-49.41 |
| Dec 26 15:32 | Blend (unchanged) | YES | 61¢ | lost | $-49.77 |
| Dec 26 15:32 | Blend + everything | YES | 61¢ | lost | $-49.77 |
| Dec 26 15:17 | Blend (unchanged) | NO | 65¢ | lost | $-49.58 |
| Dec 26 15:17 | Blend + everything | NO | 65¢ | lost | $-49.58 |
| Dec 26 15:04 | Blend (unchanged) | YES | 58¢ | won | $+33.20 |
