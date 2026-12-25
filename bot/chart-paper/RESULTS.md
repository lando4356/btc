# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 16:36:34 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $504.01 | 48 | 28 (58%) | $14.26 | 3.1% |
| UT Bot line (1m) | $264.47 | 232 | 79 (34%) | $-225.24 | -10.0% |
| UT 1m, cash out at 1 ATR | $376.98 | 195 | 94 (48%) | $-123.02 | -6.5% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $62.11 | 507 | 96 (19%) | $-437.89 | -8.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 16:31 | DOWN | 35¢ | open |  | SELL call, TP 48551 SL 49592 |
| 12-25 16:16 | DOWN | 39¢ | won | $14.83 | SELL call, TP 48551 SL 49592 |
| 12-25 16:01 | DOWN | 72¢ | won | $3.45 | SELL call, TP 48551 SL 49592 |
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

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 16:34 | DOWN | 45¢ | open |  | price below the UT line 49446 |
| 12-25 16:31 | UP | 66¢ | sold @ 55¢ (price below the UT line 49446) | $-2.15 | price above the UT line 49369 |
| 12-25 16:21 | DOWN | 57¢ | sold @ 92¢ (price above the UT line 49347) | $5.56 | price below the UT line 49428 |
| 12-25 16:16 | UP | 62¢ | sold @ 43¢ (price below the UT line 49428) | $-3.59 | price above the UT line 49357 |
| 12-25 16:12 | UP | 35¢ | lost | $-10.25 | price above the UT line 49346 |
| 12-25 16:11 | DOWN | 75¢ | sold @ 71¢ (price above the UT line 49346) | $-0.89 | price below the UT line 49370 |
| 12-25 16:03 | UP | 36¢ | sold @ 12¢ (price below the UT line 49377) | $-7.12 | price above the UT line 49340 |
| 12-25 16:01 | DOWN | 71¢ | sold @ 64¢ (price above the UT line 49340) | $-1.42 | price below the UT line 49405 |
| 12-25 15:48 | UP | 70¢ | won | $3.99 | price above the UT line 49232 |
| 12-25 15:46 | DOWN | 48¢ | sold @ 30¢ (price above the UT line 49232) | $-4.25 | price below the UT line 49264 |
| 12-25 15:41 | DOWN | 77¢ | won | $2.61 | price below the UT line 49304 |
| 12-25 15:33 | UP | 48¢ | sold @ 23¢ (price below the UT line 49304) | $-5.60 | price above the UT line 49248 |
| 12-25 15:31 | DOWN | 64¢ | sold @ 52¢ (price above the UT line 49248) | $-2.32 | price below the UT line 49325 |
| 12-25 15:17 | UP | 68¢ | won | $4.26 | price above the UT line 49185 |
| 12-25 15:16 | DOWN | 38¢ | sold @ 32¢ (price above the UT line 49185) | $-2.39 | price below the UT line 49254 |
| 12-25 15:06 | DOWN | 59¢ | won | $6.28 | price below the UT line 49454 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 16:34 | DOWN | 45¢ | sold @ 64¢ (BTC moved 1 ATR ($42) its way) | $3.43 | price below the UT line 49446 |
| 12-25 16:31 | UP | 66¢ | sold @ 55¢ (price below the UT line 49446) | $-2.15 | price above the UT line 49369 |
| 12-25 16:21 | DOWN | 57¢ | sold @ 92¢ (price above the UT line 49347) | $5.56 | price below the UT line 49428 |
| 12-25 16:16 | UP | 62¢ | sold @ 43¢ (price below the UT line 49428) | $-3.59 | price above the UT line 49357 |
| 12-25 16:12 | UP | 35¢ | lost | $-10.25 | price above the UT line 49346 |
| 12-25 16:11 | DOWN | 75¢ | sold @ 71¢ (price above the UT line 49346) | $-0.89 | price below the UT line 49370 |
| 12-25 16:03 | UP | 36¢ | sold @ 12¢ (price below the UT line 49377) | $-7.12 | price above the UT line 49340 |
| 12-25 16:01 | DOWN | 71¢ | sold @ 64¢ (price above the UT line 49340) | $-1.42 | price below the UT line 49405 |
| 12-25 15:48 | UP | 70¢ | sold @ 90¢ (BTC moved 1 ATR ($51) its way) | $2.50 | price above the UT line 49232 |
| 12-25 15:46 | DOWN | 48¢ | sold @ 30¢ (price above the UT line 49232) | $-4.25 | price below the UT line 49264 |
| 12-25 15:41 | DOWN | 77¢ | won | $2.61 | price below the UT line 49304 |
| 12-25 15:33 | UP | 48¢ | sold @ 75¢ (BTC moved 1 ATR ($52) its way) | $4.78 | price above the UT line 49248 |
| 12-25 15:31 | DOWN | 64¢ | sold @ 52¢ (price above the UT line 49248) | $-2.32 | price below the UT line 49325 |
| 12-25 15:17 | UP | 68¢ | sold @ 93¢ (BTC moved 1 ATR ($72) its way) | $3.21 | price above the UT line 49185 |
| 12-25 15:06 | DOWN | 59¢ | sold @ 85¢ (BTC moved 1 ATR ($64) its way) | $3.73 | price below the UT line 49454 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 16:35 | DOWN | 60¢ | sold @ 60¢ (the candle turned green) | $-0.54 | price below the UT line 49431 |
| 12-25 16:34 | DOWN | 45¢ | sold @ 44¢ (the candle turned green) | $-0.99 | price below the UT line 49446 |
| 12-25 16:32 | UP | 70¢ | sold @ 67¢ (the candle turned red) | $-0.85 | price above the UT line 49395 |
| 12-25 16:31 | UP | 68¢ | sold @ 63¢ (the candle turned red) | $-1.15 | price above the UT line 49395 |
| 12-25 16:31 | UP | 67¢ | sold @ 62¢ (the candle turned red) | $-1.16 | price above the UT line 49395 |
| 12-25 16:28 | DOWN | 74¢ | sold @ 69¢ (the candle turned green) | $-1.03 | price below the UT line 49385 |
| 12-25 16:28 | DOWN | 70¢ | sold @ 63¢ (the candle turned green) | $-1.42 | price below the UT line 49385 |
| 12-25 16:26 | DOWN | 62¢ | sold @ 84¢ (the candle turned green) | $3.09 | price below the UT line 49423 |
| 12-25 16:25 | DOWN | 53¢ | sold @ 48¢ (the candle turned green) | $-1.54 | price below the UT line 49423 |
| 12-25 16:24 | DOWN | 55¢ | sold @ 50¢ (the candle turned green) | $-1.54 | price below the UT line 49423 |
| 12-25 16:22 | DOWN | 61¢ | sold @ 55¢ (the candle turned green) | $-1.51 | price below the UT line 49423 |
| 12-25 16:21 | DOWN | 56¢ | sold @ 55¢ (the candle turned green) | $-0.77 | price below the UT line 49428 |
| 12-25 16:19 | UP | 72¢ | sold @ 67¢ (the candle turned red) | $-1.05 | price above the UT line 49402 |
| 12-25 16:19 | UP | 72¢ | sold @ 63¢ (the candle turned red) | $-1.58 | price above the UT line 49402 |
| 12-25 16:18 | UP | 61¢ | sold @ 58¢ (the candle turned red) | $-1.03 | price above the UT line 49395 |
