# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 11:35:29 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $496.34 | 41 | 23 (56%) | $-3.66 | -0.9% |
| UT Bot line (1m) | $296.48 | 187 | 63 (34%) | $-193.46 | -10.6% |
| UT 1m, cash out at 1 ATR | $384.73 | 153 | 75 (49%) | $-105.21 | -7.1% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $181.55 | 375 | 75 (20%) | $-318.45 | -8.8% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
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
| 12-25 05:22 | UP | 78¢ | won | $2.49 | BUY call, TP 50148 SL 49328 |
| 12-25 05:16 | UP | 55¢ | sold @ 83¢ (TP line touched) | $4.54 | BUY call, TP 49627 SL 48631 |
| 12-25 05:01 | UP | 33¢ | won | $19.63 | BUY call, TP 49627 SL 48631 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 11:31 | DOWN | 42¢ | open |  | price below the UT line 50249 |
| 12-25 11:17 | UP | 75¢ | sold @ 99¢ (price below the UT line 50280) | $2.93 | price above the UT line 50134 |
| 12-25 11:16 | DOWN | 36¢ | sold @ 25¢ (price above the UT line 50134) | $-3.77 | price below the UT line 50179 |
| 12-25 11:01 | DOWN | 48¢ | won | $10.05 | price below the UT line 50453 |
| 12-25 10:53 | UP | 47¢ | sold @ 4¢ (price below the UT line 50499) | $-9.46 | price above the UT line 50487 |
| 12-25 10:47 | DOWN | 65¢ | sold @ 53¢ (price above the UT line 50487) | $-2.31 | price below the UT line 50550 |
| 12-25 10:46 | UP | 59¢ | sold @ 35¢ (price below the UT line 50550) | $-4.38 | price above the UT line 50515 |
| 12-25 10:31 | UP | 46¢ | sold @ 77¢ (price below the UT line 50581) | $5.87 | price above the UT line 50424 |
| 12-25 10:23 | UP | 51¢ | won | $8.97 | price above the UT line 50352 |
| 12-25 10:16 | DOWN | 67¢ | sold @ 49¢ (price above the UT line 50352) | $-2.99 | price below the UT line 50396 |
| 12-25 10:12 | UP | 72¢ | won | $3.45 | price above the UT line 50304 |
| 12-25 10:16 | UP | 35¢ | sold @ 33¢ (price below the UT line 50396) | $-1.45 | price above the UT line 50353 |
| 12-25 10:06 | DOWN | 65¢ | sold @ 28¢ (price above the UT line 50304) | $-6.01 | price below the UT line 50367 |
| 12-25 10:01 | UP | 60¢ | sold @ 35¢ (price below the UT line 50367) | $-4.53 | price above the UT line 50244 |
| 12-25 09:53 | DOWN | 38¢ | sold @ 2¢ (price above the UT line 50209) | $-9.83 | price below the UT line 50350 |
| 12-25 09:46 | UP | 63¢ | sold @ 62¢ (price below the UT line 50350) | $-0.65 | price above the UT line 50161 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 11:31 | DOWN | 42¢ | open |  | price below the UT line 50249 |
| 12-25 11:17 | UP | 75¢ | sold @ 94¢ (BTC moved 1 ATR ($70) its way) | $2.23 | price above the UT line 50134 |
| 12-25 11:01 | DOWN | 48¢ | sold @ 64¢ (BTC moved 1 ATR ($61) its way) | $2.52 | price below the UT line 50453 |
| 12-25 10:53 | UP | 47¢ | sold @ 4¢ (price below the UT line 50499) | $-9.46 | price above the UT line 50487 |
| 12-25 10:47 | DOWN | 65¢ | sold @ 53¢ (price above the UT line 50487) | $-2.31 | price below the UT line 50550 |
| 12-25 10:46 | UP | 59¢ | sold @ 35¢ (price below the UT line 50550) | $-4.38 | price above the UT line 50515 |
| 12-25 10:23 | UP | 51¢ | sold @ 83¢ (BTC moved 1 ATR ($58) its way) | $5.55 | price above the UT line 50352 |
| 12-25 10:16 | DOWN | 67¢ | sold @ 49¢ (price above the UT line 50352) | $-2.99 | price below the UT line 50396 |
| 12-25 10:12 | UP | 72¢ | won | $3.45 | price above the UT line 50304 |
| 12-25 10:16 | UP | 35¢ | sold @ 33¢ (price below the UT line 50396) | $-1.45 | price above the UT line 50353 |
| 12-25 10:06 | DOWN | 65¢ | sold @ 28¢ (price above the UT line 50304) | $-6.01 | price below the UT line 50367 |
| 12-25 10:01 | UP | 60¢ | sold @ 35¢ (price below the UT line 50367) | $-4.53 | price above the UT line 50244 |
| 12-25 09:53 | DOWN | 38¢ | sold @ 65¢ (BTC moved 1 ATR ($72) its way) | $6.17 | price below the UT line 50350 |
| 12-25 09:35 | UP | 56¢ | sold @ 74¢ (BTC moved 1 ATR ($49) its way) | $2.53 | price above the UT line 50051 |
| 12-25 09:33 | DOWN | 49¢ | sold @ 44¢ (price above the UT line 50051) | $-1.70 | price below the UT line 50079 |
| 12-25 09:31 | UP | 61¢ | sold @ 71¢ (BTC moved 1 ATR ($43) its way) | $1.09 | price above the UT line 50024 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 11:35 | DOWN | 32¢ | sold @ 28¢ (the candle turned green) | $-2.16 | price below the UT line 50249 |
| 12-25 11:34 | DOWN | 37¢ | sold @ 31¢ (the candle turned green) | $-2.48 | price below the UT line 50249 |
| 12-25 11:32 | DOWN | 43¢ | sold @ 41¢ (the candle turned green) | $-1.25 | price below the UT line 50249 |
| 12-25 11:31 | DOWN | 46¢ | sold @ 40¢ (the candle turned green) | $-1.99 | price below the UT line 50249 |
| 12-25 11:19 | UP | 73¢ | sold @ 72¢ (the candle turned red) | $-0.50 | price above the UT line 50138 |
| 12-25 11:17 | UP | 77¢ | sold @ 75¢ (the candle turned red) | $-0.55 | price above the UT line 50134 |
| 12-25 11:01 | DOWN | 49¢ | sold @ 63¢ (the candle turned green) | $2.12 | price below the UT line 50453 |
| 12-25 10:49 | DOWN | 70¢ | sold @ 76¢ (the candle turned green) | $0.45 | price below the UT line 50550 |
| 12-25 10:47 | DOWN | 65¢ | sold @ 63¢ (the candle turned green) | $-0.79 | price below the UT line 50550 |
| 12-25 10:47 | DOWN | 70¢ | sold @ 68¢ (the candle turned green) | $-0.71 | price below the UT line 50550 |
| 12-25 10:46 | UP | 59¢ | sold @ 56¢ (the candle turned red) | $-1.04 | price above the UT line 50515 |
| 12-25 10:35 | UP | 73¢ | sold @ 79¢ (the candle turned red) | $0.44 | price above the UT line 50448 |
| 12-25 10:34 | UP | 59¢ | sold @ 55¢ (the candle turned red) | $-1.20 | price above the UT line 50434 |
| 12-25 10:33 | UP | 48¢ | sold @ 53¢ (the candle turned red) | $0.30 | price above the UT line 50424 |
| 12-25 10:32 | UP | 44¢ | sold @ 43¢ (the candle turned red) | $-0.98 | price above the UT line 50424 |
