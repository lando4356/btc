# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 21:07:37 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $454.82 | 67 | 35 (52%) | $-35.02 | -5.4% |
| UT Bot line (1m) | $171.47 | 285 | 93 (33%) | $-319.14 | -11.5% |
| UT 1m, cash out at 1 ATR | $282.89 | 244 | 113 (46%) | $-207.72 | -8.8% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $8.54 ⚠ out of money, no more bets | 567 | 105 (19%) | $-491.46 | -8.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 21:01 | DOWN | 36¢ | open |  | SELL call, TP 49037 SL 49483 |
| 12-25 20:46 | DOWN | 47¢ | won | $10.76 | SELL call, TP 49037 SL 49483 |
| 12-25 20:31 | DOWN | 71¢ | lost | $-10.15 | SELL call, TP 49037 SL 49483 |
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

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 21:07 | UP | 77¢ | open |  | price above the UT line 49378 |
| 12-25 21:04 | DOWN | 48¢ | sold @ 23¢ (price above the UT line 49378) | $-5.60 | price below the UT line 49398 |
| 12-25 21:01 | UP | 65¢ | sold @ 52¢ (price below the UT line 49398) | $-2.46 | price above the UT line 49336 |
| 12-25 20:58 | UP | 38¢ | lost | $-10.31 | price above the UT line 49332 |
| 12-25 20:55 | DOWN | 78¢ | sold @ 62¢ (price above the UT line 49332) | $-2.27 | price below the UT line 49381 |
| 12-25 20:52 | UP | 54¢ | sold @ 22¢ (price below the UT line 49381) | $-6.30 | price above the UT line 49343 |
| 12-25 20:50 | DOWN | 67¢ | sold @ 46¢ (price above the UT line 49343) | $-3.41 | price below the UT line 49372 |
| 12-25 20:49 | UP | 66¢ | sold @ 33¢ (price below the UT line 49372) | $-5.43 | price above the UT line 49371 |
| 12-25 20:47 | DOWN | 56¢ | sold @ 34¢ (price above the UT line 49371) | $-4.31 | price below the UT line 49391 |
| 12-25 20:46 | UP | 54¢ | sold @ 44¢ (price below the UT line 49391) | $-2.44 | price above the UT line 49375 |
| 12-25 20:36 | UP | 33¢ | won | $19.63 | price above the UT line 49247 |
| 12-25 20:31 | DOWN | 71¢ | sold @ 74¢ (price above the UT line 49247) | $0.02 | price below the UT line 49368 |
| 12-25 20:29 | DOWN | 44¢ | won | $11.94 | price below the UT line 49375 |
| 12-25 20:19 | UP | 32¢ | sold @ 56¢ (price below the UT line 49375) | $6.42 | price above the UT line 49258 |
| 12-25 20:16 | DOWN | 77¢ | sold @ 70¢ (price above the UT line 49258) | $-1.17 | price below the UT line 49350 |
| 12-25 20:04 | DOWN | 47¢ | won | $10.76 | price below the UT line 49457 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 21:07 | UP | 77¢ | open |  | price above the UT line 49378 |
| 12-25 21:04 | DOWN | 48¢ | sold @ 23¢ (price above the UT line 49378) | $-5.60 | price below the UT line 49398 |
| 12-25 21:01 | UP | 65¢ | sold @ 52¢ (price below the UT line 49398) | $-2.46 | price above the UT line 49336 |
| 12-25 20:58 | UP | 38¢ | lost | $-10.31 | price above the UT line 49332 |
| 12-25 20:55 | DOWN | 78¢ | sold @ 62¢ (price above the UT line 49332) | $-2.27 | price below the UT line 49381 |
| 12-25 20:52 | UP | 54¢ | sold @ 75¢ (BTC moved 1 ATR ($32) its way) | $3.22 | price above the UT line 49343 |
| 12-25 20:50 | DOWN | 67¢ | sold @ 46¢ (price above the UT line 49343) | $-3.41 | price below the UT line 49372 |
| 12-25 20:49 | UP | 66¢ | sold @ 33¢ (price below the UT line 49372) | $-5.43 | price above the UT line 49371 |
| 12-25 20:47 | DOWN | 56¢ | sold @ 34¢ (price above the UT line 49371) | $-4.31 | price below the UT line 49391 |
| 12-25 20:36 | UP | 33¢ | sold @ 46¢ (BTC moved 1 ATR ($30) its way) | $2.90 | price above the UT line 49247 |
| 12-25 20:31 | DOWN | 71¢ | sold @ 85¢ (BTC moved 1 ATR ($27) its way) | $1.62 | price below the UT line 49368 |
| 12-25 20:29 | DOWN | 44¢ | won | $11.94 | price below the UT line 49375 |
| 12-25 20:19 | UP | 32¢ | sold @ 51¢ (BTC moved 1 ATR ($27) its way) | $4.86 | price above the UT line 49258 |
| 12-25 20:04 | DOWN | 47¢ | sold @ 72¢ (BTC moved 1 ATR ($20) its way) | $4.58 | price below the UT line 49457 |
| 12-25 20:01 | UP | 60¢ | sold @ 53¢ (price below the UT line 49457) | $-1.67 | price above the UT line 49424 |
| 12-25 19:55 | DOWN | 48¢ | lost | $-9.95 | price below the UT line 49447 |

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
