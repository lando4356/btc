# 🤖 Chart bot (fake money)

_Updated Sat, 26 Dec 2026 06:39:37 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $482.78 | 75 | 40 (53%) | $-17.22 | -2.4% |
| UT Bot line (1m) | $106.02 | 376 | 128 (34%) | $-384.12 | -10.5% |
| UT 1m, cash out at 1 ATR | $188.65 | 324 | 150 (46%) | $-301.49 | -9.6% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $8.54 ⚠ out of money, no more bets | 567 | 105 (19%) | $-491.46 | -8.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 04:16 | DOWN | 63¢ | sold @ 93¢ (TP line touched) | $4.18 | SELL call, TP 48744 SL 49706 |
| 12-26 04:01 | DOWN | 44¢ | won | $11.94 | SELL call, TP 48744 SL 49706 |
| 12-26 03:46 | DOWN | 43¢ | won | $12.71 | SELL call, TP 48744 SL 49706 |
| 12-26 03:31 | DOWN | 47¢ | lost | $-10.24 | SELL call, TP 48744 SL 49706 |
| 12-26 03:16 | DOWN | 50¢ | lost | $-10.35 | SELL call, TP 48744 SL 49706 |
| 12-26 03:01 | DOWN | 45¢ | won | $11.71 | SELL call, TP 48941 SL 49835 |
| 12-25 21:16 | UP | 57¢ | won | $7.01 | BUY call, TP 49739 SL 49226 |
| 12-25 21:01 | DOWN | 36¢ | sold @ 4¢ (BUY call, TP 49739 SL 49226) | $-9.16 | SELL call, TP 49037 SL 49483 |
| 12-25 20:46 | DOWN | 47¢ | won | $10.76 | SELL call, TP 49037 SL 49483 |
| 12-25 20:31 | DOWN | 71¢ | lost | $-10.15 | SELL call, TP 49037 SL 49483 |
| 12-25 20:16 | DOWN | 77¢ | won | $2.61 | SELL call, TP 48963 SL 49589 |
| 12-25 20:01 | DOWN | 40¢ | won | $14.58 | SELL call, TP 48963 SL 49589 |
| 12-25 19:46 | DOWN | 57¢ | lost | $-9.99 | SELL call, TP 48963 SL 49589 |
| 12-25 19:31 | DOWN | 39¢ | lost | $-10.17 | SELL call, TP 48963 SL 49589 |
| 12-25 19:16 | DOWN | 38¢ | lost | $-10.31 | SELL call, TP 48963 SL 49589 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 06:33 | UP | 53¢ | open |  | price above the UT line 48912 |
| 12-26 06:31 | DOWN | 66¢ | sold @ 47¢ (price above the UT line 48912) | $-3.36 | price below the UT line 48926 |
| 12-26 06:24 | DOWN | 44¢ | lost | $-10.06 | price below the UT line 48944 |
| 12-26 06:17 | UP | 63¢ | sold @ 56¢ (price below the UT line 48944) | $-1.56 | price above the UT line 48892 |
| 12-26 06:16 | DOWN | 49¢ | sold @ 37¢ (price above the UT line 48892) | $-3.08 | price below the UT line 48918 |
| 12-26 06:11 | UP | 63¢ | sold @ 10¢ (price below the UT line 48957) | $-8.30 | price above the UT line 48941 |
| 12-26 06:04 | DOWN | 51¢ | sold @ 37¢ (price above the UT line 48941) | $-3.32 | price below the UT line 48984 |
| 12-26 06:01 | UP | 63¢ | sold @ 49¢ (price below the UT line 48984) | $-2.62 | price above the UT line 48945 |
| 12-26 05:51 | DOWN | 33¢ | sold @ 96¢ (price above the UT line 48936) | $18.34 | price below the UT line 49025 |
| 12-26 05:46 | UP | 52¢ | sold @ 74¢ (price below the UT line 49025) | $3.58 | price above the UT line 48949 |
| 12-26 05:42 | DOWN | 34¢ | lost | $-10.32 | price below the UT line 48964 |
| 12-26 05:36 | UP | 57¢ | sold @ 66¢ (price below the UT line 48964) | $0.96 | price above the UT line 48915 |
| 12-26 05:34 | DOWN | 67¢ | sold @ 43¢ (price above the UT line 48915) | $-3.83 | price below the UT line 48928 |
| 12-26 05:31 | UP | 45¢ | sold @ 33¢ (price below the UT line 48928) | $-3.38 | price above the UT line 48907 |
| 12-26 05:27 | DOWN | 70¢ | sold @ 4¢ (price above the UT line 48906) | $-9.49 | price below the UT line 48925 |
| 12-26 05:21 | UP | 65¢ | sold @ 30¢ (price below the UT line 48925) | $-5.72 | price above the UT line 48919 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 06:33 | UP | 53¢ | open |  | price above the UT line 48912 |
| 12-26 06:31 | DOWN | 66¢ | sold @ 47¢ (price above the UT line 48912) | $-3.36 | price below the UT line 48926 |
| 12-26 06:24 | DOWN | 44¢ | lost | $-10.06 | price below the UT line 48944 |
| 12-26 06:17 | UP | 63¢ | sold @ 74¢ (BTC moved 1 ATR ($27) its way) | $1.19 | price above the UT line 48892 |
| 12-26 06:16 | DOWN | 49¢ | sold @ 37¢ (price above the UT line 48892) | $-3.08 | price below the UT line 48918 |
| 12-26 06:11 | UP | 63¢ | sold @ 10¢ (price below the UT line 48957) | $-8.30 | price above the UT line 48941 |
| 12-26 06:04 | DOWN | 51¢ | sold @ 67¢ (BTC moved 1 ATR ($25) its way) | $2.40 | price below the UT line 48984 |
| 12-26 06:01 | UP | 63¢ | sold @ 49¢ (price below the UT line 48984) | $-2.62 | price above the UT line 48945 |
| 12-26 05:51 | DOWN | 33¢ | sold @ 51¢ (BTC moved 1 ATR ($21) its way) | $4.40 | price below the UT line 49025 |
| 12-26 05:46 | UP | 52¢ | sold @ 62¢ (BTC moved 1 ATR ($23) its way) | $1.24 | price above the UT line 48949 |
| 12-26 05:42 | DOWN | 34¢ | lost | $-10.32 | price below the UT line 48964 |
| 12-26 05:36 | UP | 57¢ | sold @ 72¢ (BTC moved 1 ATR ($29) its way) | $2.01 | price above the UT line 48915 |
| 12-26 05:34 | DOWN | 67¢ | sold @ 43¢ (price above the UT line 48915) | $-3.83 | price below the UT line 48928 |
| 12-26 05:31 | UP | 45¢ | sold @ 33¢ (price below the UT line 48928) | $-3.38 | price above the UT line 48907 |
| 12-26 05:27 | DOWN | 70¢ | sold @ 4¢ (price above the UT line 48906) | $-9.49 | price below the UT line 48925 |
| 12-26 05:21 | UP | 65¢ | sold @ 85¢ (BTC moved 1 ATR ($29) its way) | $2.62 | price above the UT line 48919 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 18:55 | UP | 61¢ | sold @ 48¢ (the candle turned red) | $-2.63 | price above the UT line 49437 |
| 12-25 18:54 | UP | 62¢ | sold @ 49¢ (the candle turned red) | $-2.63 | price above the UT line 49437 |
| 12-25 18:53 | UP | 52¢ | sold @ 46¢ (the candle turned red) | $-1.82 | price above the UT line 49428 |
| 12-25 18:51 | DOWN | 64¢ | sold @ 61¢ (the candle turned green) | $-0.95 | price below the UT line 49443 |
| 12-25 18:50 | DOWN | 74¢ | sold @ 62¢ (the candle turned green) | $-1.96 | price below the UT line 49443 |
| 12-25 18:49 | DOWN | 70¢ | sold @ 65¢ (the candle turned green) | $-1.14 | price below the UT line 49443 |
| 12-25 18:48 | DOWN | 68¢ | sold @ 62¢ (the candle turned green) | $-1.30 | price below the UT line 49451 |
| 12-25 18:48 | DOWN | 65¢ | sold @ 61¢ (the candle turned green) | $-1.09 | price below the UT line 49451 |
| 12-25 18:47 | UP | 44¢ | sold @ 43¢ (the candle turned red) | $-0.98 | price above the UT line 49431 |
| 12-25 18:46 | UP | 55¢ | sold @ 49¢ (the candle turned red) | $-1.72 | price above the UT line 49431 |
| 12-25 18:39 | DOWN | 70¢ | sold @ 81¢ (the candle turned green) | $1.17 | price below the UT line 49454 |
| 12-25 18:38 | UP | 41¢ | sold @ 33¢ (the candle turned red) | $-2.71 | price above the UT line 49438 |
| 12-25 18:37 | UP | 47¢ | sold @ 45¢ (the candle turned red) | $-1.16 | price above the UT line 49438 |
| 12-25 18:36 | UP | 60¢ | sold @ 55¢ (the candle turned red) | $-1.35 | price above the UT line 49438 |
| 12-25 18:35 | UP | 64¢ | sold @ 57¢ (the candle turned red) | $-1.56 | price above the UT line 49437 |
