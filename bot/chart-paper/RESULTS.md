# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 22:07:41 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $462.83 | 69 | 36 (52%) | $-37.17 | -5.5% |
| UT Bot line (1m) | $188.07 | 293 | 97 (33%) | $-311.93 | -11.0% |
| UT 1m, cash out at 1 ATR | $278.44 | 251 | 116 (46%) | $-221.56 | -9.1% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $8.54 ⚠ out of money, no more bets | 567 | 105 (19%) | $-491.46 | -8.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 21:16 | UP | 57¢ | won | $7.01 | BUY call, TP 49739 SL 49226 |
| 12-25 21:01 | DOWN | 36¢ | sold @ 4¢ (BUY call, TP 49739 SL 49226) | $-9.16 | SELL call, TP 49037 SL 49483 |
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

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 22:01 | UP | 42¢ | sold @ 89¢ (price below the UT line 50138) | $10.25 | price above the UT line 49719 |
| 12-25 21:58 | DOWN | 78¢ | sold @ 11¢ (price above the UT line 49712) | $-8.28 | price below the UT line 49718 |
| 12-25 21:51 | UP | 41¢ | sold @ 6¢ (price below the UT line 49718) | $-8.91 | price above the UT line 49696 |
| 12-25 21:46 | DOWN | 68¢ | sold @ 59¢ (price above the UT line 49696) | $-1.72 | price below the UT line 49851 |
| 12-25 21:31 | UP | 46¢ | sold @ 100¢ (price below the UT line 49873) | $10.97 | price above the UT line 49634 |
| 12-25 21:21 | UP | 65¢ | won | $5.01 | price above the UT line 49429 |
| 12-25 21:16 | DOWN | 44¢ | sold @ 35¢ (price above the UT line 49429) | $-2.72 | price below the UT line 49454 |
| 12-25 21:07 | UP | 77¢ | sold @ 100¢ (price below the UT line 49469) | $2.61 | price above the UT line 49378 |
| 12-25 21:04 | DOWN | 48¢ | sold @ 23¢ (price above the UT line 49378) | $-5.60 | price below the UT line 49398 |
| 12-25 21:01 | UP | 65¢ | sold @ 52¢ (price below the UT line 49398) | $-2.46 | price above the UT line 49336 |
| 12-25 20:58 | UP | 38¢ | lost | $-10.31 | price above the UT line 49332 |
| 12-25 20:55 | DOWN | 78¢ | sold @ 62¢ (price above the UT line 49332) | $-2.27 | price below the UT line 49381 |
| 12-25 20:52 | UP | 54¢ | sold @ 22¢ (price below the UT line 49381) | $-6.30 | price above the UT line 49343 |
| 12-25 20:50 | DOWN | 67¢ | sold @ 46¢ (price above the UT line 49343) | $-3.41 | price below the UT line 49372 |
| 12-25 20:49 | UP | 66¢ | sold @ 33¢ (price below the UT line 49372) | $-5.43 | price above the UT line 49371 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 22:01 | UP | 42¢ | sold @ 59¢ (BTC moved 1 ATR ($64) its way) | $3.12 | price above the UT line 49719 |
| 12-25 21:58 | DOWN | 78¢ | sold @ 11¢ (price above the UT line 49712) | $-8.28 | price below the UT line 49718 |
| 12-25 21:51 | UP | 41¢ | sold @ 6¢ (price below the UT line 49718) | $-8.91 | price above the UT line 49696 |
| 12-25 21:46 | DOWN | 68¢ | sold @ 59¢ (price above the UT line 49696) | $-1.72 | price below the UT line 49851 |
| 12-25 21:21 | UP | 65¢ | sold @ 88¢ (BTC moved 1 ATR ($24) its way) | $3.09 | price above the UT line 49429 |
| 12-25 21:16 | DOWN | 44¢ | sold @ 35¢ (price above the UT line 49429) | $-2.72 | price below the UT line 49454 |
| 12-25 21:07 | UP | 77¢ | sold @ 92¢ (BTC moved 1 ATR ($26) its way) | $1.58 | price above the UT line 49378 |
| 12-25 21:04 | DOWN | 48¢ | sold @ 23¢ (price above the UT line 49378) | $-5.60 | price below the UT line 49398 |
| 12-25 21:01 | UP | 65¢ | sold @ 52¢ (price below the UT line 49398) | $-2.46 | price above the UT line 49336 |
| 12-25 20:58 | UP | 38¢ | lost | $-10.31 | price above the UT line 49332 |
| 12-25 20:55 | DOWN | 78¢ | sold @ 62¢ (price above the UT line 49332) | $-2.27 | price below the UT line 49381 |
| 12-25 20:52 | UP | 54¢ | sold @ 75¢ (BTC moved 1 ATR ($32) its way) | $3.22 | price above the UT line 49343 |
| 12-25 20:50 | DOWN | 67¢ | sold @ 46¢ (price above the UT line 49343) | $-3.41 | price below the UT line 49372 |
| 12-25 20:49 | UP | 66¢ | sold @ 33¢ (price below the UT line 49372) | $-5.43 | price above the UT line 49371 |
| 12-25 20:47 | DOWN | 56¢ | sold @ 34¢ (price above the UT line 49371) | $-4.31 | price below the UT line 49391 |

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
