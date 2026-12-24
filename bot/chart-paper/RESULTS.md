# 🤖 Chart bot (fake money)

_Updated Thu, 24 Dec 2026 18:31:48 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $500.00 | 0 | 0 | $0.00 |  |
| UT Bot line (1m) | $444.59 | 14 | 5 (36%) | $-45.81 | -33.6% |
| UT 1m, cash out at 1 ATR | $494.74 | 3 | 2 (67%) | $4.34 | 14.8% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $502.99 | 2 | 2 (100%) | $2.99 | 15.4% |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 18:31 | DOWN | 67¢ | open |  | price below the UT line 48863 |
| 12-24 18:16 | DOWN | 59¢ | won | $6.28 | price below the UT line 49236 |
| 12-24 18:31 | UP | 32¢ | sold @ 33¢ (price below the UT line 48863) | $-0.65 | price above the UT line 48808 |
| 12-24 18:01 | DOWN | 54¢ | sold @ 98¢ (price above the UT line 49159) | $7.57 | price below the UT line 49686 |
| 12-24 17:46 | DOWN | 62¢ | won | $5.81 | price below the UT line 49815 |
| 12-24 17:35 | DOWN | 62¢ | lost | $-10.19 | price below the UT line 49815 |
| 12-24 17:31 | UP | 59¢ | sold @ 38¢ (price below the UT line 49815) | $-3.91 | price above the UT line 49652 |
| 12-24 17:16 | UP | 64¢ | lost | $-9.85 | price above the UT line 49592 |
| 12-24 17:01 | UP | 38¢ | lost | $-10.31 | price above the UT line 49576 |
| 12-24 16:46 | UP | 71¢ | won | $3.85 | price above the UT line 49576 |
| 12-24 16:31 | UP | 67¢ | won | $4.40 | price above the UT line 49555 |
| 12-24 16:16 | UP | 51¢ | lost | $-10.03 | price above the UT line 49457 |
| 12-24 16:01 | DOWN | 52¢ | sold @ 1¢ (price above the UT line 49405) | $-10.05 | price below the UT line 49475 |
| 12-24 15:46 | DOWN | 60¢ | lost | $-9.87 | price below the UT line 49530 |
| 12-24 15:31 | UP | 45¢ | sold @ 7¢ (price below the UT line 49530) | $-8.86 | price above the UT line 49253 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 18:31 | DOWN | 67¢ | open |  | price below the UT line 48863 |
| 12-24 18:31 | UP | 32¢ | sold @ 33¢ (price below the UT line 48863) | $-0.65 | price above the UT line 48808 |
| 12-24 18:16 | DOWN | 59¢ | sold @ 78¢ (BTC moved 1 ATR ($82) its way) | $2.56 | price below the UT line 49236 |
| 12-24 18:01 | DOWN | 62¢ | sold @ 80¢ (BTC moved 1 ATR ($84) its way) | $2.43 | price below the UT line 49577 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 18:16 | DOWN | 63¢ | sold @ 71¢ (the candle turned green) | $0.73 | price below the UT line 49220 |
| 12-24 18:01 | DOWN | 62¢ | sold @ 79¢ (the candle turned green) | $2.26 | price below the UT line 49577 |
