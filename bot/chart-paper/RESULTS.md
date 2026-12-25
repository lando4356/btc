# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 16:06:32 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $486.43 | 46 | 26 (57%) | $-4.02 | -0.9% |
| UT Bot line (1m) | $283.04 | 226 | 78 (35%) | $-206.80 | -9.4% |
| UT 1m, cash out at 1 ATR | $381.83 | 188 | 92 (49%) | $-108.01 | -5.9% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $86.05 | 489 | 95 (19%) | $-413.95 | -8.7% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 16:01 | DOWN | 72¢ | open |  | SELL call, TP 48551 SL 49592 |
| 12-25 15:46 | DOWN | 48¢ | lost | $-9.95 | SELL call, TP 48551 SL 49592 |
| 12-25 15:31 | DOWN | 64¢ | won | $5.15 | SELL call, TP 48551 SL 49592 |
| 12-25 15:16 | DOWN | 38¢ | lost | $-10.31 | SELL call, TP 48551 SL 49592 |
| 12-25 15:01 | DOWN | 52¢ | won | $8.78 | SELL call, TP 48849 SL 49896 |
| 12-25 14:46 | DOWN | 61¢ | won | $5.97 | SELL call, TP 48849 SL 49896 |
| 12-25 08:16 | UP | 60¢ | sold @ 23¢ (SL line touched) | $-6.39 | BUY call, TP 50793 SL 49662 |
| 12-25 08:01 | UP | 33¢ | lost | $-10.37 | BUY call, TP 50793 SL 49662 |
| 12-25 07:46 | UP | 76¢ | sold @ 99¢ (TP line touched) | $2.81 | BUY call, TP 50148 SL 49328 |
| 12-25 07:31 | UP | 73¢ | won | $3.33 | BUY call, TP 50148 SL 49328 |
| 12-25 07:16 | UP | 50¢ | lost | $-10.35 | BUY call, TP 50148 SL 49328 |
| 12-25 07:01 | UP | 40¢ | won | $14.58 | BUY call, TP 50148 SL 49328 |
| 12-25 06:46 | UP | 62¢ | won | $5.81 | BUY call, TP 50148 SL 49328 |
| 12-25 06:31 | UP | 55¢ | lost | $-10.22 | BUY call, TP 50148 SL 49328 |
| 12-25 06:16 | UP | 59¢ | won | $6.28 | BUY call, TP 50148 SL 49328 |
| 12-25 06:01 | UP | 68¢ | won | $4.26 | BUY call, TP 50148 SL 49328 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 16:03 | UP | 36¢ | open |  | price above the UT line 49340 |
| 12-25 16:01 | DOWN | 71¢ | sold @ 64¢ (price above the UT line 49340) | $-1.42 | price below the UT line 49405 |
| 12-25 15:48 | UP | 70¢ | won | $3.99 | price above the UT line 49232 |
| 12-25 15:46 | DOWN | 48¢ | sold @ 30¢ (price above the UT line 49232) | $-4.25 | price below the UT line 49264 |
| 12-25 15:41 | DOWN | 77¢ | won | $2.61 | price below the UT line 49304 |
| 12-25 15:33 | UP | 48¢ | sold @ 23¢ (price below the UT line 49304) | $-5.60 | price above the UT line 49248 |
| 12-25 15:31 | DOWN | 64¢ | sold @ 52¢ (price above the UT line 49248) | $-2.32 | price below the UT line 49325 |
| 12-25 15:17 | UP | 68¢ | won | $4.26 | price above the UT line 49185 |
| 12-25 15:16 | DOWN | 38¢ | sold @ 32¢ (price above the UT line 49185) | $-2.39 | price below the UT line 49254 |
| 12-25 15:06 | DOWN | 59¢ | won | $6.28 | price below the UT line 49454 |
| 12-25 15:03 | UP | 56¢ | sold @ 41¢ (price below the UT line 49454) | $-3.14 | price above the UT line 49376 |
| 12-25 15:01 | DOWN | 52¢ | sold @ 44¢ (price above the UT line 49376) | $-2.19 | price below the UT line 49486 |
| 12-25 14:53 | UP | 40¢ | sold @ 3¢ (price below the UT line 49490) | $-9.73 | price above the UT line 49430 |
| 12-25 14:48 | DOWN | 76¢ | sold @ 60¢ (price above the UT line 49430) | $-2.47 | price below the UT line 49455 |
| 12-25 14:46 | UP | 40¢ | sold @ 24¢ (price below the UT line 49455) | $-4.74 | price above the UT line 49449 |
| 12-25 14:34 | DOWN | 54¢ | sold @ 87¢ (price above the UT line 49406) | $5.47 | price below the UT line 49649 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 16:03 | UP | 36¢ | open |  | price above the UT line 49340 |
| 12-25 16:01 | DOWN | 71¢ | sold @ 64¢ (price above the UT line 49340) | $-1.42 | price below the UT line 49405 |
| 12-25 15:48 | UP | 70¢ | sold @ 90¢ (BTC moved 1 ATR ($51) its way) | $2.50 | price above the UT line 49232 |
| 12-25 15:46 | DOWN | 48¢ | sold @ 30¢ (price above the UT line 49232) | $-4.25 | price below the UT line 49264 |
| 12-25 15:41 | DOWN | 77¢ | won | $2.61 | price below the UT line 49304 |
| 12-25 15:33 | UP | 48¢ | sold @ 75¢ (BTC moved 1 ATR ($52) its way) | $4.78 | price above the UT line 49248 |
| 12-25 15:31 | DOWN | 64¢ | sold @ 52¢ (price above the UT line 49248) | $-2.32 | price below the UT line 49325 |
| 12-25 15:17 | UP | 68¢ | sold @ 93¢ (BTC moved 1 ATR ($72) its way) | $3.21 | price above the UT line 49185 |
| 12-25 15:06 | DOWN | 59¢ | sold @ 85¢ (BTC moved 1 ATR ($64) its way) | $3.73 | price below the UT line 49454 |
| 12-25 15:03 | UP | 56¢ | sold @ 41¢ (price below the UT line 49454) | $-3.14 | price above the UT line 49376 |
| 12-25 15:01 | DOWN | 52¢ | sold @ 66¢ (BTC moved 1 ATR ($54) its way) | $2.02 | price below the UT line 49486 |
| 12-25 14:53 | UP | 40¢ | sold @ 70¢ (BTC moved 1 ATR ($58) its way) | $6.71 | price above the UT line 49430 |
| 12-25 14:48 | DOWN | 76¢ | sold @ 60¢ (price above the UT line 49430) | $-2.47 | price below the UT line 49455 |
| 12-25 14:46 | UP | 40¢ | sold @ 24¢ (price below the UT line 49455) | $-4.74 | price above the UT line 49449 |
| 12-25 14:34 | DOWN | 54¢ | sold @ 69¢ (BTC moved 1 ATR ($52) its way) | $2.11 | price below the UT line 49649 |
| 12-25 14:32 | UP | 65¢ | sold @ 46¢ (price below the UT line 49649) | $-3.36 | price above the UT line 49602 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 16:05 | UP | 35¢ | sold @ 22¢ (the candle turned red) | $-4.43 | price above the UT line 49340 |
| 12-25 16:04 | UP | 33¢ | sold @ 28¢ (the candle turned red) | $-2.40 | price above the UT line 49340 |
| 12-25 16:04 | UP | 34¢ | sold @ 30¢ (the candle turned red) | $-2.05 | price above the UT line 49340 |
| 12-25 16:01 | DOWN | 72¢ | sold @ 72¢ (the candle turned green) | $-0.38 | price below the UT line 49405 |
| 12-25 16:01 | DOWN | 73¢ | sold @ 69¢ (the candle turned green) | $-0.90 | price below the UT line 49405 |
| 12-25 15:51 | UP | 71¢ | sold @ 82¢ (the candle turned red) | $1.18 | price above the UT line 49250 |
| 12-25 15:50 | UP | 73¢ | sold @ 68¢ (the candle turned red) | $-1.03 | price above the UT line 49250 |
| 12-25 15:48 | UP | 77¢ | sold @ 69¢ (the candle turned red) | $-1.29 | price above the UT line 49232 |
| 12-25 15:48 | UP | 74¢ | sold @ 70¢ (the candle turned red) | $-0.90 | price above the UT line 49232 |
| 12-25 15:47 | DOWN | 43¢ | sold @ 37¢ (the candle turned green) | $-2.16 | price below the UT line 49263 |
| 12-25 15:46 | DOWN | 51¢ | sold @ 45¢ (the candle turned green) | $-1.81 | price below the UT line 49263 |
| 12-25 15:43 | DOWN | 37¢ | sold @ 33¢ (the candle turned green) | $-1.95 | price below the UT line 49299 |
| 12-25 15:41 | DOWN | 77¢ | sold @ 75¢ (the candle turned green) | $-0.55 | price below the UT line 49304 |
| 12-25 15:39 | UP | 58¢ | sold @ 42¢ (the candle turned red) | $-3.30 | price above the UT line 49269 |
| 12-25 15:36 | UP | 66¢ | sold @ 60¢ (the candle turned red) | $-1.40 | price above the UT line 49263 |
