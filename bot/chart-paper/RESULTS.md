# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 12:05:31 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $496.34 | 41 | 23 (56%) | $-3.66 | -0.9% |
| UT Bot line (1m) | $299.33 | 191 | 64 (34%) | $-190.95 | -10.3% |
| UT 1m, cash out at 1 ATR | $385.84 | 158 | 76 (48%) | $-114.16 | -7.4% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $172.88 | 391 | 78 (20%) | $-327.12 | -8.6% |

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
| 12-25 12:01 | DOWN | 59¢ | open |  | price below the UT line 50345 |
| 12-25 11:51 | UP | 35¢ | won | $17.75 | price above the UT line 50239 |
| 12-25 11:49 | DOWN | 76¢ | sold @ 65¢ (price above the UT line 50239) | $-1.81 | price below the UT line 50275 |
| 12-25 11:46 | UP | 45¢ | sold @ 24¢ (price below the UT line 50275) | $-5.30 | price above the UT line 50274 |
| 12-25 11:31 | DOWN | 42¢ | sold @ 9¢ (price above the UT line 50196) | $-8.13 | price below the UT line 50249 |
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

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 12:01 | DOWN | 59¢ | sold @ 62¢ (BTC moved 1 ATR ($36) its way) | $-0.07 | price below the UT line 50345 |
| 12-25 11:51 | UP | 35¢ | sold @ 61¢ (BTC moved 1 ATR ($40) its way) | $6.36 | price above the UT line 50239 |
| 12-25 11:49 | DOWN | 76¢ | sold @ 65¢ (price above the UT line 50239) | $-1.81 | price below the UT line 50275 |
| 12-25 11:46 | UP | 45¢ | sold @ 24¢ (price below the UT line 50275) | $-5.30 | price above the UT line 50274 |
| 12-25 11:31 | DOWN | 42¢ | sold @ 9¢ (price above the UT line 50196) | $-8.13 | price below the UT line 50249 |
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

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 12:05 | DOWN | 62¢ | sold @ 62¢ (the candle turned green) | $-0.54 | price below the UT line 50299 |
| 12-25 12:03 | DOWN | 61¢ | sold @ 60¢ (the candle turned green) | $-0.70 | price below the UT line 50317 |
| 12-25 12:02 | DOWN | 56¢ | sold @ 59¢ (the candle turned green) | $-0.08 | price below the UT line 50335 |
| 12-25 12:01 | DOWN | 53¢ | sold @ 52¢ (the candle turned green) | $-0.82 | price below the UT line 50335 |
| 12-25 11:56 | UP | 77¢ | sold @ 84¢ (the candle turned red) | $0.57 | price above the UT line 50314 |
| 12-25 11:54 | UP | 73¢ | sold @ 75¢ (the candle turned red) | $-0.10 | price above the UT line 50300 |
| 12-25 11:54 | UP | 64¢ | sold @ 57¢ (the candle turned red) | $-1.56 | price above the UT line 50300 |
| 12-25 11:52 | UP | 50¢ | sold @ 68¢ (the candle turned red) | $2.94 | price above the UT line 50259 |
| 12-25 11:51 | UP | 39¢ | sold @ 46¢ (the candle turned red) | $0.89 | price above the UT line 50239 |
| 12-25 11:50 | DOWN | 74¢ | sold @ 66¢ (the candle turned green) | $-1.43 | price below the UT line 50275 |
| 12-25 11:49 | DOWN | 76¢ | sold @ 74¢ (the candle turned green) | $-0.61 | price below the UT line 50275 |
| 12-25 11:46 | UP | 44¢ | sold @ 41¢ (the candle turned red) | $-1.42 | price above the UT line 50274 |
| 12-25 11:46 | UP | 47¢ | sold @ 42¢ (the candle turned red) | $-1.78 | price above the UT line 50274 |
| 12-25 11:39 | DOWN | 42¢ | sold @ 36¢ (the candle turned green) | $-2.16 | price below the UT line 50247 |
| 12-25 11:38 | DOWN | 33¢ | sold @ 31¢ (the candle turned green) | $-1.52 | price below the UT line 50247 |
