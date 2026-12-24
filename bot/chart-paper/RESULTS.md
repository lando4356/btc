# 🤖 Chart bot (fake money)

_Updated Thu, 24 Dec 2026 21:01:59 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $500.00 | 0 | 0 | $0.00 |  |
| UT Bot line (1m) | $429.28 | 43 | 14 (33%) | $-60.43 | -14.5% |
| UT 1m, cash out at 1 ATR | $504.18 | 28 | 14 (50%) | $4.18 | 1.5% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $445.33 | 64 | 17 (27%) | $-44.72 | -7.2% |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 21:01 | UP | 45¢ | open |  | price above the UT line 48537 |
| 12-24 20:52 | UP | 37¢ | won | $16.56 | price above the UT line 48343 |
| 12-24 20:49 | DOWN | 73¢ | sold @ 63¢ (price above the UT line 48343) | $-1.70 | price below the UT line 48372 |
| 12-24 20:46 | UP | 35¢ | sold @ 27¢ (price below the UT line 48372) | $-3.08 | price above the UT line 48370 |
| 12-24 20:32 | UP | 58¢ | won | $6.85 | price above the UT line 48306 |
| 12-24 20:31 | DOWN | 56¢ | sold @ 42¢ (price above the UT line 48306) | $-2.97 | price below the UT line 48345 |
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

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 20:52 | UP | 37¢ | sold @ 60¢ (BTC moved 1 ATR ($35) its way) | $5.30 | price above the UT line 48343 |
| 12-24 20:49 | DOWN | 73¢ | sold @ 63¢ (price above the UT line 48343) | $-1.70 | price below the UT line 48372 |
| 12-24 20:32 | UP | 58¢ | sold @ 99¢ (BTC moved 1 ATR ($48) its way) | $6.66 | price above the UT line 48306 |
| 12-24 20:31 | DOWN | 56¢ | sold @ 42¢ (price above the UT line 48306) | $-2.97 | price below the UT line 48345 |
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

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 21:01 | UP | 48¢ | open |  | price above the UT line 48537 |
| 12-24 20:54 | UP | 67¢ | sold @ 100¢ (the candle turned red) | $4.40 | price above the UT line 48375 |
| 12-24 20:53 | UP | 48¢ | sold @ 50¢ (the candle turned red) | $-0.30 | price above the UT line 48359 |
| 12-24 20:52 | UP | 44¢ | sold @ 40¢ (the candle turned red) | $-1.63 | price above the UT line 48343 |
| 12-24 20:52 | UP | 37¢ | sold @ 36¢ (the candle turned red) | $-1.16 | price above the UT line 48343 |
| 12-24 20:50 | DOWN | 74¢ | sold @ 70¢ (the candle turned green) | $-0.90 | price below the UT line 48372 |
| 12-24 20:49 | DOWN | 73¢ | sold @ 70¢ (the candle turned green) | $-0.77 | price below the UT line 48372 |
| 12-24 20:48 | UP | 38¢ | sold @ 33¢ (the candle turned red) | $-2.14 | price above the UT line 48370 |
| 12-24 20:46 | UP | 42¢ | sold @ 36¢ (the candle turned red) | $-2.16 | price above the UT line 48370 |
| 12-24 20:41 | UP | 69¢ | sold @ 62¢ (the candle turned red) | $-1.43 | price above the UT line 48345 |
| 12-24 20:39 | UP | 78¢ | sold @ 73¢ (the candle turned red) | $-0.92 | price above the UT line 48343 |
| 12-24 20:38 | UP | 55¢ | sold @ 63¢ (the candle turned red) | $0.82 | price above the UT line 48311 |
| 12-24 20:37 | UP | 49¢ | sold @ 49¢ (the candle turned red) | $-0.70 | price above the UT line 48311 |
| 12-24 20:36 | UP | 46¢ | sold @ 38¢ (the candle turned red) | $-2.40 | price above the UT line 48311 |
| 12-24 20:33 | UP | 50¢ | sold @ 45¢ (the candle turned red) | $-1.70 | price above the UT line 48306 |
| 12-24 20:32 | UP | 58¢ | sold @ 53¢ (the candle turned red) | $-1.44 | price above the UT line 48306 |
