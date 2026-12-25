# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 04:34:00 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $443.31 | 24 | 11 (46%) | $-47.30 | -20.3% |
| UT Bot line (1m) | $374.72 | 121 | 40 (33%) | $-115.89 | -9.9% |
| UT 1m, cash out at 1 ATR | $451.01 | 93 | 46 (49%) | $-39.60 | -4.4% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $307.96 | 223 | 46 (21%) | $-192.04 | -8.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 04:33 | UP | 77¢ | open |  | BUY call, TP 49627 SL 48631 |
| 12-25 04:16 | UP | 60¢ | lost | $-9.87 | BUY call, TP 49627 SL 48631 |
| 12-25 04:01 | UP | 53¢ | lost | $-9.86 | BUY call, TP 49627 SL 48631 |
| 12-25 03:46 | UP | 34¢ | lost | $-10.32 | BUY call, TP 49627 SL 48631 |
| 12-25 03:31 | UP | 60¢ | won | $6.13 | BUY call, TP 49627 SL 48631 |
| 12-25 03:16 | UP | 63¢ | lost | $-9.70 | BUY call, TP 49627 SL 48631 |
| 12-25 03:05 | UP | 32¢ | lost | $-10.40 | BUY call, TP 49627 SL 48631 |
| 12-25 02:46 | UP | 62¢ | lost | $-10.19 | BUY call, TP 49627 SL 48631 |
| 12-25 02:31 | UP | 63¢ | lost | $-9.70 | BUY call, TP 49627 SL 48631 |
| 12-25 02:16 | UP | 64¢ | won | $5.15 | BUY call, TP 49627 SL 48631 |
| 12-25 02:01 | UP | 53¢ | lost | $-9.86 | BUY call, TP 49627 SL 48631 |
| 12-25 01:46 | UP | 59¢ | won | $6.28 | BUY call, TP 49627 SL 48631 |
| 12-25 01:31 | UP | 56¢ | won | $7.18 | BUY call, TP 49627 SL 48631 |
| 12-25 01:16 | UP | 47¢ | lost | $-10.24 | BUY call, TP 49627 SL 48631 |
| 12-25 01:01 | UP | 67¢ | won | $4.40 | BUY call, TP 49627 SL 48631 |
| 12-25 00:46 | UP | 56¢ | won | $7.18 | BUY call, TP 49627 SL 48631 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 04:33 | UP | 77¢ | open |  | price above the UT line 49315 |
| 12-25 04:23 | DOWN | 45¢ | won | $11.71 | price below the UT line 49323 |
| 12-25 04:18 | UP | 62¢ | sold @ 55¢ (price below the UT line 49323) | $-1.67 | price above the UT line 49271 |
| 12-25 04:16 | DOWN | 41¢ | sold @ 38¢ (price above the UT line 49271) | $-1.53 | price below the UT line 49304 |
| 12-25 04:07 | DOWN | 59¢ | won | $6.28 | price below the UT line 49367 |
| 12-25 04:06 | UP | 70¢ | sold @ 41¢ (price below the UT line 49367) | $-4.51 | price above the UT line 49347 |
| 12-25 04:04 | DOWN | 66¢ | sold @ 30¢ (price above the UT line 49347) | $-5.87 | price below the UT line 49358 |
| 12-25 04:01 | UP | 53¢ | sold @ 34¢ (price below the UT line 49358) | $-4.03 | price above the UT line 49331 |
| 12-25 03:53 | UP | 40¢ | sold @ 14¢ (price below the UT line 49389) | $-7.14 | price above the UT line 49365 |
| 12-25 03:46 | DOWN | 72¢ | sold @ 60¢ (price above the UT line 49365) | $-1.97 | price below the UT line 49412 |
| 12-25 03:36 | UP | 59¢ | won | $6.28 | price above the UT line 49219 |
| 12-25 03:46 | UP | 34¢ | sold @ 28¢ (price below the UT line 49412) | $-2.61 | price above the UT line 49380 |
| 12-25 03:31 | DOWN | 41¢ | sold @ 41¢ (price above the UT line 49219) | $-0.82 | price below the UT line 49246 |
| 12-25 03:28 | DOWN | 32¢ | won | $20.60 | price below the UT line 49293 |
| 12-25 03:16 | UP | 65¢ | sold @ 90¢ (price below the UT line 49338) | $3.41 | price above the UT line 49221 |
| 12-25 03:07 | DOWN | 73¢ | won | $3.33 | price below the UT line 49312 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 04:33 | UP | 77¢ | open |  | price above the UT line 49315 |
| 12-25 04:23 | DOWN | 45¢ | sold @ 73¢ (BTC moved 1 ATR ($34) its way) | $5.46 | price below the UT line 49323 |
| 12-25 04:18 | UP | 62¢ | sold @ 79¢ (BTC moved 1 ATR ($34) its way) | $2.26 | price above the UT line 49271 |
| 12-25 04:07 | DOWN | 59¢ | sold @ 79¢ (BTC moved 1 ATR ($37) its way) | $2.73 | price below the UT line 49367 |
| 12-25 04:06 | UP | 70¢ | sold @ 41¢ (price below the UT line 49367) | $-4.51 | price above the UT line 49347 |
| 12-25 04:04 | DOWN | 66¢ | sold @ 30¢ (price above the UT line 49347) | $-5.87 | price below the UT line 49358 |
| 12-25 04:01 | UP | 53¢ | sold @ 34¢ (price below the UT line 49358) | $-4.03 | price above the UT line 49331 |
| 12-25 03:53 | UP | 40¢ | sold @ 14¢ (price below the UT line 49389) | $-7.14 | price above the UT line 49365 |
| 12-25 03:46 | DOWN | 72¢ | sold @ 60¢ (price above the UT line 49365) | $-1.97 | price below the UT line 49412 |
| 12-25 03:36 | UP | 59¢ | sold @ 83¢ (BTC moved 1 ATR ($37) its way) | $3.40 | price above the UT line 49219 |
| 12-25 03:31 | DOWN | 41¢ | sold @ 41¢ (price above the UT line 49219) | $-0.82 | price below the UT line 49246 |
| 12-25 03:28 | DOWN | 32¢ | won | $20.60 | price below the UT line 49293 |
| 12-25 03:16 | UP | 65¢ | sold @ 77¢ (BTC moved 1 ATR ($40) its way) | $1.37 | price above the UT line 49221 |
| 12-25 03:07 | DOWN | 73¢ | sold @ 95¢ (BTC moved 1 ATR ($49) its way) | $2.63 | price below the UT line 49312 |
| 12-25 03:06 | UP | 37¢ | sold @ 27¢ (price below the UT line 49312) | $-3.53 | price above the UT line 49263 |
| 12-25 02:47 | DOWN | 52¢ | sold @ 70¢ (BTC moved 1 ATR ($45) its way) | $2.80 | price below the UT line 49506 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 04:25 | DOWN | 77¢ | sold @ 76¢ (the candle turned green) | $-0.43 | price below the UT line 49286 |
| 12-25 04:24 | DOWN | 74¢ | sold @ 71¢ (the candle turned green) | $-0.76 | price below the UT line 49310 |
| 12-25 04:23 | DOWN | 49¢ | sold @ 43¢ (the candle turned green) | $-1.90 | price below the UT line 49323 |
| 12-25 04:22 | UP | 77¢ | sold @ 65¢ (the candle turned red) | $-1.79 | price above the UT line 49296 |
| 12-25 04:21 | UP | 78¢ | sold @ 71¢ (the candle turned red) | $-1.17 | price above the UT line 49296 |
| 12-25 04:20 | UP | 60¢ | sold @ 73¢ (the candle turned red) | $1.58 | price above the UT line 49271 |
| 12-25 04:19 | UP | 64¢ | sold @ 51¢ (the candle turned red) | $-2.47 | price above the UT line 49271 |
| 12-25 04:18 | UP | 60¢ | sold @ 57¢ (the candle turned red) | $-1.03 | price above the UT line 49271 |
| 12-25 04:16 | DOWN | 45¢ | sold @ 40¢ (the candle turned green) | $-1.86 | price below the UT line 49304 |
| 12-25 04:08 | DOWN | 77¢ | sold @ 74¢ (the candle turned green) | $-0.68 | price below the UT line 49342 |
| 12-25 04:07 | DOWN | 63¢ | sold @ 73¢ (the candle turned green) | $1.04 | price below the UT line 49367 |
| 12-25 04:06 | UP | 70¢ | sold @ 64¢ (the candle turned red) | $-1.28 | price above the UT line 49347 |
| 12-25 04:04 | DOWN | 66¢ | sold @ 54¢ (the candle turned green) | $-2.31 | price below the UT line 49358 |
| 12-25 04:02 | UP | 61¢ | sold @ 53¢ (the candle turned red) | $-1.83 | price above the UT line 49331 |
| 12-25 04:02 | UP | 51¢ | sold @ 45¢ (the candle turned red) | $-1.81 | price above the UT line 49331 |
