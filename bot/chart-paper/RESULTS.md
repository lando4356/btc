# 🤖 Chart bot (fake money)

_Updated Thu, 24 Dec 2026 20:31:57 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $500.00 | 0 | 0 | $0.00 |  |
| UT Bot line (1m) | $414.09 | 38 | 12 (32%) | $-76.09 | -20.6% |
| UT 1m, cash out at 1 ATR | $487.07 | 24 | 12 (50%) | $-3.11 | -1.3% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $467.71 | 49 | 15 (31%) | $-32.29 | -6.8% |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 20:31 | DOWN | 56¢ | open |  | price below the UT line 48345 |
| 12-24 20:19 | UP | 64¢ | sold @ 74¢ (price below the UT line 48372) | $1.04 | price above the UT line 48217 |
| 12-24 20:18 | DOWN | 66¢ | sold @ 36¢ (price above the UT line 48217) | $-4.99 | price below the UT line 48217 |
| 12-24 20:16 | UP | 49¢ | sold @ 34¢ (price below the UT line 48217) | $-3.67 | price above the UT line 48190 |
| 12-24 20:03 | UP | 39¢ | sold @ 20¢ (price below the UT line 48356) | $-5.45 | price above the UT line 48252 |
| 12-24 20:01 | DOWN | 70¢ | sold @ 61¢ (price above the UT line 48252) | $-1.71 | price below the UT line 48320 |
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

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 20:31 | DOWN | 56¢ | open |  | price below the UT line 48345 |
| 12-24 20:19 | UP | 64¢ | sold @ 78¢ (BTC moved 1 ATR ($47) its way) | $1.66 | price above the UT line 48217 |
| 12-24 20:18 | DOWN | 66¢ | sold @ 36¢ (price above the UT line 48217) | $-4.99 | price below the UT line 48217 |
| 12-24 20:16 | UP | 49¢ | sold @ 34¢ (price below the UT line 48217) | $-3.67 | price above the UT line 48190 |
| 12-24 20:03 | UP | 39¢ | sold @ 53¢ (BTC moved 1 ATR ($49) its way) | $2.64 | price above the UT line 48252 |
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

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 20:31 | DOWN | 59¢ | sold @ 55¢ (the candle turned green) | $-1.20 | price below the UT line 48345 |
| 12-24 20:19 | UP | 64¢ | sold @ 85¢ (the candle turned red) | $2.76 | price above the UT line 48217 |
| 12-24 20:09 | UP | 49¢ | sold @ 34¢ (the candle turned red) | $-3.67 | price above the UT line 48320 |
| 12-24 20:07 | UP | 64¢ | sold @ 56¢ (the candle turned red) | $-1.71 | price above the UT line 48320 |
| 12-24 20:06 | UP | 51¢ | sold @ 55¢ (the candle turned red) | $0.09 | price above the UT line 48304 |
| 12-24 20:04 | UP | 54¢ | sold @ 48¢ (the candle turned red) | $-1.72 | price above the UT line 48291 |
| 12-24 20:03 | UP | 39¢ | sold @ 46¢ (the candle turned red) | $0.89 | price above the UT line 48252 |
| 12-24 20:01 | DOWN | 70¢ | sold @ 74¢ (the candle turned green) | $0.16 | price below the UT line 48320 |
| 12-24 19:58 | UP | 74¢ | sold @ 74¢ (the candle turned red) | $-0.36 | price above the UT line 48319 |
| 12-24 19:56 | DOWN | 52¢ | sold @ 31¢ (the candle turned green) | $-4.62 | price below the UT line 48363 |
| 12-24 19:53 | UP | 67¢ | sold @ 56¢ (the candle turned red) | $-2.01 | price above the UT line 48302 |
| 12-24 19:52 | UP | 61¢ | sold @ 54¢ (the candle turned red) | $-1.67 | price above the UT line 48290 |
| 12-24 19:52 | UP | 56¢ | sold @ 48¢ (the candle turned red) | $-1.96 | price above the UT line 48290 |
| 12-24 19:49 | UP | 54¢ | sold @ 49¢ (the candle turned red) | $-1.54 | price above the UT line 48328 |
| 12-24 19:48 | UP | 67¢ | sold @ 63¢ (the candle turned red) | $-1.01 | price above the UT line 48328 |
