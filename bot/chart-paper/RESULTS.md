# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 20:37:35 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $454.22 | 65 | 34 (52%) | $-35.63 | -5.6% |
| UT Bot line (1m) | $193.39 | 275 | 92 (33%) | $-296.24 | -11.1% |
| UT 1m, cash out at 1 ATR | $309.58 | 235 | 111 (47%) | $-180.05 | -7.9% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $8.54 ⚠ out of money, no more bets | 567 | 105 (19%) | $-491.46 | -8.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 20:31 | DOWN | 71¢ | open |  | SELL call, TP 49037 SL 49483 |
| 12-25 20:16 | DOWN | 77¢ | won | $2.61 | SELL call, TP 48963 SL 49589 |
| 12-25 20:01 | DOWN | 40¢ | won | $14.58 | SELL call, TP 48963 SL 49589 |
| 12-25 19:46 | DOWN | 57¢ | lost | $-9.99 | SELL call, TP 48963 SL 49589 |
| 12-25 19:31 | DOWN | 39¢ | lost | $-10.17 | SELL call, TP 48963 SL 49589 |
| 12-25 19:16 | DOWN | 38¢ | lost | $-10.31 | SELL call, TP 48963 SL 49589 |
| 12-25 19:01 | DOWN | 51¢ | won | $8.97 | SELL call, TP 48963 SL 49589 |
| 12-25 18:46 | DOWN | 49¢ | lost | $-10.15 | SELL call, TP 48963 SL 49589 |
| 12-25 18:31 | DOWN | 48¢ | lost | $-9.95 | SELL call, TP 48963 SL 49589 |
| 12-25 18:16 | DOWN | 39¢ | lost | $-10.17 | SELL call, TP 48963 SL 49589 |
| 12-25 18:01 | DOWN | 46¢ | won | $10.97 | SELL call, TP 48963 SL 49589 |
| 12-25 17:46 | DOWN | 32¢ | lost | $-10.40 | SELL call, TP 48963 SL 49589 |
| 12-25 17:36 | DOWN | 75¢ | won | $3.07 | SELL call, TP 48963 SL 49589 |
| 12-25 17:31 | UP | 32¢ | sold @ 16¢ (SELL call, TP 48963 SL 49589) | $-5.74 | BUY call, TP 49848 SL 49290 |
| 12-25 17:16 | UP | 32¢ | lost | $-10.40 | BUY call, TP 49848 SL 49290 |
| 12-25 17:01 | UP | 35¢ | lost | $-10.25 | BUY call, TP 49848 SL 49290 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 20:36 | UP | 33¢ | open |  | price above the UT line 49247 |
| 12-25 20:31 | DOWN | 71¢ | sold @ 74¢ (price above the UT line 49247) | $0.02 | price below the UT line 49368 |
| 12-25 20:29 | DOWN | 44¢ | won | $11.94 | price below the UT line 49375 |
| 12-25 20:19 | UP | 32¢ | sold @ 56¢ (price below the UT line 49375) | $6.42 | price above the UT line 49258 |
| 12-25 20:16 | DOWN | 77¢ | sold @ 70¢ (price above the UT line 49258) | $-1.17 | price below the UT line 49350 |
| 12-25 20:04 | DOWN | 47¢ | won | $10.76 | price below the UT line 49457 |
| 12-25 20:01 | UP | 60¢ | sold @ 53¢ (price below the UT line 49457) | $-1.67 | price above the UT line 49424 |
| 12-25 19:55 | DOWN | 48¢ | lost | $-9.95 | price below the UT line 49447 |
| 12-25 20:01 | DOWN | 40¢ | sold @ 40¢ (price above the UT line 49424) | $-0.84 | price below the UT line 49440 |
| 12-25 19:49 | UP | 64¢ | sold @ 52¢ (price below the UT line 49447) | $-2.32 | price above the UT line 49415 |
| 12-25 19:46 | DOWN | 57¢ | sold @ 36¢ (price above the UT line 49415) | $-4.15 | price below the UT line 49442 |
| 12-25 19:32 | UP | 77¢ | sold @ 85¢ (price below the UT line 49461) | $0.70 | price above the UT line 49406 |
| 12-25 19:31 | DOWN | 39¢ | sold @ 23¢ (price above the UT line 49406) | $-4.73 | price below the UT line 49399 |
| 12-25 19:24 | UP | 75¢ | sold @ 71¢ (price below the UT line 49400) | $-0.89 | price above the UT line 49382 |
| 12-25 19:20 | DOWN | 46¢ | sold @ 19¢ (price above the UT line 49382) | $-6.27 | price below the UT line 49396 |
| 12-25 19:16 | UP | 63¢ | sold @ 54¢ (price below the UT line 49396) | $-1.87 | price above the UT line 49350 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 20:36 | UP | 33¢ | open |  | price above the UT line 49247 |
| 12-25 20:31 | DOWN | 71¢ | sold @ 85¢ (BTC moved 1 ATR ($27) its way) | $1.62 | price below the UT line 49368 |
| 12-25 20:29 | DOWN | 44¢ | won | $11.94 | price below the UT line 49375 |
| 12-25 20:19 | UP | 32¢ | sold @ 51¢ (BTC moved 1 ATR ($27) its way) | $4.86 | price above the UT line 49258 |
| 12-25 20:04 | DOWN | 47¢ | sold @ 72¢ (BTC moved 1 ATR ($20) its way) | $4.58 | price below the UT line 49457 |
| 12-25 20:01 | UP | 60¢ | sold @ 53¢ (price below the UT line 49457) | $-1.67 | price above the UT line 49424 |
| 12-25 19:55 | DOWN | 48¢ | lost | $-9.95 | price below the UT line 49447 |
| 12-25 20:01 | DOWN | 40¢ | sold @ 40¢ (price above the UT line 49424) | $-0.84 | price below the UT line 49440 |
| 12-25 19:49 | UP | 64¢ | sold @ 75¢ (BTC moved 1 ATR ($22) its way) | $1.20 | price above the UT line 49415 |
| 12-25 19:46 | DOWN | 57¢ | sold @ 36¢ (price above the UT line 49415) | $-4.15 | price below the UT line 49442 |
| 12-25 19:32 | UP | 77¢ | sold @ 87¢ (BTC moved 1 ATR ($26) its way) | $0.95 | price above the UT line 49406 |
| 12-25 19:31 | DOWN | 39¢ | sold @ 23¢ (price above the UT line 49406) | $-4.73 | price below the UT line 49399 |
| 12-25 19:24 | UP | 75¢ | sold @ 71¢ (price below the UT line 49400) | $-0.89 | price above the UT line 49382 |
| 12-25 19:20 | DOWN | 46¢ | sold @ 19¢ (price above the UT line 49382) | $-6.27 | price below the UT line 49396 |
| 12-25 19:16 | UP | 63¢ | sold @ 75¢ (BTC moved 1 ATR ($24) its way) | $1.35 | price above the UT line 49350 |
| 12-25 19:03 | DOWN | 66¢ | sold @ 76¢ (BTC moved 1 ATR ($21) its way) | $1.06 | price below the UT line 49453 |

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
