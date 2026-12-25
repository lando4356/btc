# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 04:03:58 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $462.57 | 22 | 11 (50%) | $-27.57 | -12.9% |
| UT Bot line (1m) | $373.87 | 114 | 38 (33%) | $-116.27 | -10.5% |
| UT 1m, cash out at 1 ATR | $454.50 | 87 | 43 (49%) | $-35.64 | -4.2% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $321.02 | 210 | 44 (21%) | $-178.98 | -8.8% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 04:01 | UP | 53¢ | open |  | BUY call, TP 49627 SL 48631 |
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
| 12-25 00:31 | UP | 44¢ | won | $11.94 | BUY call, TP 49627 SL 48631 |
| 12-25 00:16 | UP | 62¢ | won | $5.81 | BUY call, TP 49627 SL 48631 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 04:01 | UP | 53¢ | open |  | price above the UT line 49331 |
| 12-25 03:53 | UP | 40¢ | sold @ 14¢ (price below the UT line 49389) | $-7.14 | price above the UT line 49365 |
| 12-25 03:46 | DOWN | 72¢ | sold @ 60¢ (price above the UT line 49365) | $-1.97 | price below the UT line 49412 |
| 12-25 03:36 | UP | 59¢ | won | $6.28 | price above the UT line 49219 |
| 12-25 03:46 | UP | 34¢ | sold @ 28¢ (price below the UT line 49412) | $-2.61 | price above the UT line 49380 |
| 12-25 03:31 | DOWN | 41¢ | sold @ 41¢ (price above the UT line 49219) | $-0.82 | price below the UT line 49246 |
| 12-25 03:28 | DOWN | 32¢ | won | $20.60 | price below the UT line 49293 |
| 12-25 03:16 | UP | 65¢ | sold @ 90¢ (price below the UT line 49338) | $3.41 | price above the UT line 49221 |
| 12-25 03:07 | DOWN | 73¢ | won | $3.33 | price below the UT line 49312 |
| 12-25 03:16 | DOWN | 38¢ | sold @ 35¢ (price above the UT line 49221) | $-1.63 | price below the UT line 49241 |
| 12-25 03:06 | UP | 37¢ | sold @ 27¢ (price below the UT line 49312) | $-3.53 | price above the UT line 49263 |
| 12-25 03:01 | DOWN | 77¢ | sold @ 63¢ (price above the UT line 49263) | $-2.03 | price below the UT line 49376 |
| 12-25 02:47 | DOWN | 52¢ | won | $8.78 | price below the UT line 49506 |
| 12-25 02:46 | UP | 60¢ | sold @ 48¢ (price below the UT line 49506) | $-2.47 | price above the UT line 49459 |
| 12-25 02:41 | DOWN | 38¢ | won | $15.69 | price below the UT line 49540 |
| 12-25 02:46 | DOWN | 39¢ | sold @ 40¢ (price above the UT line 49459) | $-0.59 | price below the UT line 49490 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 04:01 | UP | 53¢ | open |  | price above the UT line 49331 |
| 12-25 03:53 | UP | 40¢ | sold @ 14¢ (price below the UT line 49389) | $-7.14 | price above the UT line 49365 |
| 12-25 03:46 | DOWN | 72¢ | sold @ 60¢ (price above the UT line 49365) | $-1.97 | price below the UT line 49412 |
| 12-25 03:36 | UP | 59¢ | sold @ 83¢ (BTC moved 1 ATR ($37) its way) | $3.40 | price above the UT line 49219 |
| 12-25 03:31 | DOWN | 41¢ | sold @ 41¢ (price above the UT line 49219) | $-0.82 | price below the UT line 49246 |
| 12-25 03:28 | DOWN | 32¢ | won | $20.60 | price below the UT line 49293 |
| 12-25 03:16 | UP | 65¢ | sold @ 77¢ (BTC moved 1 ATR ($40) its way) | $1.37 | price above the UT line 49221 |
| 12-25 03:07 | DOWN | 73¢ | sold @ 95¢ (BTC moved 1 ATR ($49) its way) | $2.63 | price below the UT line 49312 |
| 12-25 03:06 | UP | 37¢ | sold @ 27¢ (price below the UT line 49312) | $-3.53 | price above the UT line 49263 |
| 12-25 02:47 | DOWN | 52¢ | sold @ 70¢ (BTC moved 1 ATR ($45) its way) | $2.80 | price below the UT line 49506 |
| 12-25 02:46 | UP | 60¢ | sold @ 48¢ (price below the UT line 49506) | $-2.47 | price above the UT line 49459 |
| 12-25 02:41 | DOWN | 38¢ | sold @ 97¢ (BTC moved 1 ATR ($38) its way) | $14.85 | price below the UT line 49540 |
| 12-25 02:31 | UP | 63¢ | sold @ 71¢ (BTC moved 1 ATR ($41) its way) | $0.73 | price above the UT line 49452 |
| 12-25 02:26 | UP | 73¢ | won | $3.33 | price above the UT line 49415 |
| 12-25 02:24 | DOWN | 76¢ | sold @ 20¢ (price above the UT line 49415) | $-7.60 | price below the UT line 49437 |
| 12-25 02:23 | UP | 46¢ | sold @ 24¢ (price below the UT line 49437) | $-5.26 | price above the UT line 49395 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 04:02 | UP | 61¢ | sold @ 53¢ (the candle turned red) | $-1.83 | price above the UT line 49331 |
| 12-25 04:02 | UP | 51¢ | sold @ 45¢ (the candle turned red) | $-1.81 | price above the UT line 49331 |
| 12-25 04:01 | UP | 59¢ | sold @ 49¢ (the candle turned red) | $-2.16 | price above the UT line 49331 |
| 12-25 03:52 | DOWN | 75¢ | sold @ 71¢ (the candle turned green) | $-0.89 | price below the UT line 49391 |
| 12-25 03:51 | DOWN | 78¢ | sold @ 75¢ (the candle turned green) | $-0.67 | price below the UT line 49391 |
| 12-25 03:50 | DOWN | 78¢ | sold @ 75¢ (the candle turned green) | $-0.67 | price below the UT line 49410 |
| 12-25 03:49 | DOWN | 59¢ | sold @ 60¢ (the candle turned green) | $-0.39 | price below the UT line 49410 |
| 12-25 03:49 | DOWN | 53¢ | sold @ 51¢ (the candle turned green) | $-1.00 | price below the UT line 49410 |
| 12-25 03:48 | DOWN | 60¢ | sold @ 60¢ (the candle turned green) | $-0.54 | price below the UT line 49410 |
| 12-25 03:46 | DOWN | 72¢ | sold @ 60¢ (the candle turned green) | $-1.97 | price below the UT line 49412 |
| 12-25 03:37 | UP | 76¢ | sold @ 86¢ (the candle turned red) | $1.02 | price above the UT line 49226 |
| 12-25 03:36 | UP | 70¢ | sold @ 69¢ (the candle turned red) | $-0.56 | price above the UT line 49219 |
| 12-25 03:34 | DOWN | 50¢ | sold @ 46¢ (the candle turned green) | $-1.50 | price below the UT line 49246 |
| 12-25 03:34 | DOWN | 42¢ | sold @ 45¢ (the candle turned green) | $-0.11 | price below the UT line 49246 |
| 12-25 03:32 | DOWN | 44¢ | sold @ 46¢ (the candle turned green) | $-0.33 | price below the UT line 49246 |
