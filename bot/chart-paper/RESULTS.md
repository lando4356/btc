# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 15:36:30 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $490.93 | 44 | 25 (57%) | $0.78 | 0.2% |
| UT Bot line (1m) | $287.92 | 221 | 76 (34%) | $-202.13 | -9.4% |
| UT 1m, cash out at 1 ATR | $377.82 | 183 | 89 (49%) | $-112.23 | -6.3% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $109.42 | 474 | 94 (20%) | $-390.58 | -8.5% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 15:31 | DOWN | 64¢ | open |  | SELL call, TP 48551 SL 49592 |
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
| 12-25 05:46 | UP | 49¢ | lost | $-10.15 | BUY call, TP 50148 SL 49328 |
| 12-25 05:31 | UP | 64¢ | won | $5.15 | BUY call, TP 50148 SL 49328 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 15:33 | UP | 48¢ | open |  | price above the UT line 49248 |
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
| 12-25 14:32 | UP | 65¢ | sold @ 46¢ (price below the UT line 49649) | $-3.36 | price above the UT line 49602 |
| 12-25 14:31 | DOWN | 46¢ | sold @ 35¢ (price above the UT line 49602) | $-3.02 | price below the UT line 49650 |
| 12-25 14:19 | UP | 53¢ | sold @ 14¢ (price below the UT line 49754) | $-7.50 | price above the UT line 49783 |
| 12-25 14:16 | DOWN | 58¢ | sold @ 47¢ (price above the UT line 49783) | $-2.46 | price below the UT line 49854 |
| 12-25 14:06 | UP | 74¢ | won | $3.20 | price above the UT line 49732 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 15:33 | UP | 48¢ | open |  | price above the UT line 49248 |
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
| 12-25 14:31 | DOWN | 46¢ | sold @ 35¢ (price above the UT line 49602) | $-3.02 | price below the UT line 49650 |
| 12-25 14:19 | UP | 53¢ | sold @ 14¢ (price below the UT line 49754) | $-7.50 | price above the UT line 49783 |
| 12-25 14:16 | DOWN | 58¢ | sold @ 47¢ (price above the UT line 49783) | $-2.46 | price below the UT line 49854 |
| 12-25 14:06 | UP | 74¢ | sold @ 98¢ (BTC moved 1 ATR ($56) its way) | $2.92 | price above the UT line 49732 |
| 12-25 14:01 | DOWN | 38¢ | sold @ 26¢ (price above the UT line 49732) | $-3.91 | price below the UT line 49775 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 15:36 | UP | 48¢ | sold @ 50¢ (the candle turned red) | $-0.30 | price above the UT line 49263 |
| 12-25 15:33 | UP | 55¢ | sold @ 53¢ (the candle turned red) | $-1.00 | price above the UT line 49248 |
| 12-25 15:32 | DOWN | 54¢ | sold @ 50¢ (the candle turned green) | $-1.36 | price below the UT line 49290 |
| 12-25 15:31 | DOWN | 65¢ | sold @ 62¢ (the candle turned green) | $-0.94 | price below the UT line 49290 |
| 12-25 15:22 | UP | 76¢ | sold @ 95¢ (the candle turned red) | $2.25 | price above the UT line 49211 |
| 12-25 15:22 | UP | 72¢ | sold @ 63¢ (the candle turned red) | $-1.58 | price above the UT line 49211 |
| 12-25 15:19 | UP | 69¢ | sold @ 71¢ (the candle turned red) | $-0.14 | price above the UT line 49185 |
| 12-25 15:18 | UP | 65¢ | sold @ 65¢ (the candle turned red) | $-0.48 | price above the UT line 49185 |
| 12-25 15:18 | UP | 64¢ | sold @ 61¢ (the candle turned red) | $-0.95 | price above the UT line 49185 |
| 12-25 15:16 | DOWN | 37¢ | sold @ 36¢ (the candle turned green) | $-1.16 | price below the UT line 49254 |
| 12-25 15:08 | DOWN | 75¢ | sold @ 71¢ (the candle turned green) | $-0.89 | price below the UT line 49404 |
| 12-25 15:06 | DOWN | 65¢ | sold @ 73¢ (the candle turned green) | $0.75 | price below the UT line 49454 |
| 12-25 15:04 | UP | 68¢ | sold @ 63¢ (the candle turned red) | $-1.15 | price above the UT line 49413 |
| 12-25 15:03 | UP | 58¢ | sold @ 67¢ (the candle turned red) | $0.97 | price above the UT line 49376 |
| 12-25 15:01 | DOWN | 53¢ | sold @ 58¢ (the candle turned green) | $0.27 | price below the UT line 49472 |
