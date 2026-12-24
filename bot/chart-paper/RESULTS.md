# 🤖 Chart bot (fake money)

_Updated Thu, 24 Dec 2026 20:01:55 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $500.00 | 0 | 0 | $0.00 |  |
| UT Bot line (1m) | $428.68 | 33 | 11 (33%) | $-61.31 | -19.1% |
| UT 1m, cash out at 1 ATR | $501.25 | 20 | 10 (50%) | $1.25 | 0.6% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $462.10 | 41 | 11 (27%) | $-27.89 | -7.0% |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 20:01 | DOWN | 70¢ | open |  | price below the UT line 48320 |
| 12-24 19:57 | UP | 73¢ | won | $3.33 | price above the UT line 48319 |
| 12-24 19:55 | DOWN | 58¢ | sold @ 27¢ (price above the UT line 48319) | $-5.80 | price below the UT line 48363 |
| 12-24 19:52 | UP | 56¢ | sold @ 42¢ (price below the UT line 48363) | $-2.97 | price above the UT line 48290 |
| 12-24 19:50 | DOWN | 63¢ | sold @ 44¢ (price above the UT line 48290) | $-3.36 | price below the UT line 48333 |
| 12-24 19:48 | UP | 65¢ | sold @ 37¢ (price below the UT line 48333) | $-4.69 | price above the UT line 48328 |
| 12-24 19:46 | DOWN | 45¢ | sold @ 35¢ (price above the UT line 48328) | $-2.95 | price below the UT line 48349 |
| 12-24 19:41 | DOWN | 74¢ | won | $3.20 | price below the UT line 48436 |
| 12-24 19:33 | UP | 58¢ | sold @ 26¢ (price below the UT line 48436) | $-5.96 | price above the UT line 48343 |
| 12-24 19:31 | DOWN | 62¢ | sold @ 42¢ (price above the UT line 48343) | $-3.75 | price below the UT line 48394 |
| 12-24 19:18 | UP | 56¢ | won | $7.18 | price above the UT line 48384 |
| 12-24 19:31 | UP | 35¢ | sold @ 38¢ (price below the UT line 48394) | $-0.08 | price above the UT line 48405 |
| 12-24 19:16 | DOWN | 53¢ | sold @ 44¢ (price above the UT line 48384) | $-2.26 | price below the UT line 48451 |
| 12-24 19:01 | DOWN | 62¢ | won | $5.81 | price below the UT line 48656 |
| 12-24 18:58 | UP | 63¢ | won | $5.30 | price above the UT line 48572 |
| 12-24 19:01 | UP | 37¢ | sold @ 38¢ (price below the UT line 48656) | $-0.63 | price above the UT line 48593 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 20:01 | DOWN | 70¢ | sold @ 81¢ (BTC moved 1 ATR ($45) its way) | $1.17 | price below the UT line 48320 |
| 12-24 19:57 | UP | 73¢ | won | $3.33 | price above the UT line 48319 |
| 12-24 19:55 | DOWN | 58¢ | sold @ 27¢ (price above the UT line 48319) | $-5.80 | price below the UT line 48363 |
| 12-24 19:52 | UP | 56¢ | sold @ 42¢ (price below the UT line 48363) | $-2.97 | price above the UT line 48290 |
| 12-24 19:50 | DOWN | 63¢ | sold @ 44¢ (price above the UT line 48290) | $-3.36 | price below the UT line 48333 |
| 12-24 19:48 | UP | 65¢ | sold @ 37¢ (price below the UT line 48333) | $-4.69 | price above the UT line 48328 |
| 12-24 19:41 | DOWN | 74¢ | sold @ 95¢ (BTC moved 1 ATR ($61) its way) | $2.50 | price below the UT line 48436 |
| 12-24 19:33 | UP | 58¢ | sold @ 81¢ (BTC moved 1 ATR ($56) its way) | $3.43 | price above the UT line 48343 |
| 12-24 19:31 | DOWN | 62¢ | sold @ 42¢ (price above the UT line 48343) | $-3.75 | price below the UT line 48394 |
| 12-24 19:18 | UP | 56¢ | won | $7.18 | price above the UT line 48384 |
| 12-24 19:31 | UP | 35¢ | sold @ 38¢ (price below the UT line 48394) | $-0.08 | price above the UT line 48405 |
| 12-24 19:01 | DOWN | 62¢ | sold @ 83¢ (BTC moved 1 ATR ($75) its way) | $2.93 | price below the UT line 48656 |
| 12-24 18:58 | UP | 63¢ | won | $5.30 | price above the UT line 48572 |
| 12-24 19:01 | UP | 37¢ | sold @ 38¢ (price below the UT line 48656) | $-0.63 | price above the UT line 48593 |
| 12-24 18:54 | DOWN | 70¢ | sold @ 37¢ (price above the UT line 48572) | $-5.06 | price below the UT line 48628 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 20:01 | DOWN | 70¢ | open |  | price below the UT line 48320 |
| 12-24 19:58 | UP | 74¢ | sold @ 74¢ (the candle turned red) | $-0.36 | price above the UT line 48319 |
| 12-24 19:56 | DOWN | 52¢ | sold @ 31¢ (the candle turned green) | $-4.62 | price below the UT line 48363 |
| 12-24 19:53 | UP | 67¢ | sold @ 56¢ (the candle turned red) | $-2.01 | price above the UT line 48302 |
| 12-24 19:52 | UP | 61¢ | sold @ 54¢ (the candle turned red) | $-1.67 | price above the UT line 48290 |
| 12-24 19:52 | UP | 56¢ | sold @ 48¢ (the candle turned red) | $-1.96 | price above the UT line 48290 |
| 12-24 19:49 | UP | 54¢ | sold @ 49¢ (the candle turned red) | $-1.54 | price above the UT line 48328 |
| 12-24 19:48 | UP | 67¢ | sold @ 63¢ (the candle turned red) | $-1.01 | price above the UT line 48328 |
| 12-24 19:46 | DOWN | 45¢ | sold @ 43¢ (the candle turned green) | $-1.21 | price below the UT line 48349 |
| 12-24 19:46 | DOWN | 49¢ | sold @ 46¢ (the candle turned green) | $-1.30 | price below the UT line 48349 |
| 12-24 19:41 | DOWN | 74¢ | sold @ 94¢ (the candle turned green) | $2.36 | price below the UT line 48436 |
| 12-24 19:39 | UP | 78¢ | sold @ 70¢ (the candle turned red) | $-1.29 | price above the UT line 48443 |
| 12-24 19:39 | UP | 77¢ | sold @ 71¢ (the candle turned red) | $-1.05 | price above the UT line 48443 |
| 12-24 19:36 | UP | 62¢ | sold @ 72¢ (the candle turned red) | $1.10 | price above the UT line 48403 |
| 12-24 19:35 | UP | 62¢ | sold @ 56¢ (the candle turned red) | $-1.51 | price above the UT line 48403 |
| 12-24 19:34 | UP | 65¢ | sold @ 60¢ (the candle turned red) | $-1.25 | price above the UT line 48403 |
