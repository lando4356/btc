# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 17:06:36 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $511.45 | 50 | 29 (58%) | $21.70 | 4.5% |
| UT Bot line (1m) | $275.49 | 237 | 82 (35%) | $-214.84 | -9.3% |
| UT 1m, cash out at 1 ATR | $362.12 | 198 | 95 (48%) | $-128.21 | -6.7% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $50.41 | 522 | 99 (19%) | $-449.59 | -8.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 17:01 | UP | 35¢ | open |  | BUY call, TP 49848 SL 49290 |
| 12-25 16:46 | DOWN | 38¢ | lost | $-10.31 | SELL call, TP 48551 SL 49592 |
| 12-25 16:31 | DOWN | 35¢ | won | $17.75 | SELL call, TP 48551 SL 49592 |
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

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 17:01 | DOWN | 73¢ | open |  | price below the UT line 49506 |
| 12-25 16:49 | UP | 62¢ | won | $5.81 | price above the UT line 49348 |
| 12-25 16:48 | DOWN | 58¢ | sold @ 38¢ (price above the UT line 49348) | $-3.98 | price below the UT line 49375 |
| 12-25 16:46 | UP | 58¢ | sold @ 42¢ (price below the UT line 49375) | $-3.30 | price above the UT line 49344 |
| 12-25 16:34 | DOWN | 45¢ | won | $11.71 | price below the UT line 49446 |
| 12-25 16:46 | DOWN | 38¢ | sold @ 42¢ (price above the UT line 49344) | $0.16 | price below the UT line 49377 |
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

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 17:01 | DOWN | 73¢ | open |  | price below the UT line 49506 |
| 12-25 16:49 | UP | 62¢ | sold @ 78¢ (BTC moved 1 ATR ($40) its way) | $2.09 | price above the UT line 49348 |
| 12-25 16:48 | DOWN | 58¢ | sold @ 38¢ (price above the UT line 49348) | $-3.98 | price below the UT line 49375 |
| 12-25 16:46 | UP | 58¢ | sold @ 42¢ (price below the UT line 49375) | $-3.30 | price above the UT line 49344 |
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

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 17:05 | DOWN | 68¢ | sold @ 72¢ (the candle turned green) | $0.14 | price below the UT line 49506 |
| 12-25 17:05 | DOWN | 69¢ | sold @ 64¢ (the candle turned green) | $-1.14 | price below the UT line 49506 |
| 12-25 17:02 | DOWN | 65¢ | sold @ 61¢ (the candle turned green) | $-1.09 | price below the UT line 49506 |
| 12-25 17:02 | DOWN | 64¢ | sold @ 62¢ (the candle turned green) | $-0.80 | price below the UT line 49506 |
| 12-25 17:01 | DOWN | 73¢ | sold @ 65¢ (the candle turned green) | $-1.43 | price below the UT line 49506 |
| 12-25 16:50 | UP | 78¢ | sold @ 80¢ (the candle turned red) | $-0.05 | price above the UT line 49372 |
| 12-25 16:49 | UP | 73¢ | sold @ 66¢ (the candle turned red) | $-1.30 | price above the UT line 49348 |
| 12-25 16:48 | DOWN | 58¢ | sold @ 53¢ (the candle turned green) | $-1.44 | price below the UT line 49375 |
| 12-25 16:47 | UP | 50¢ | sold @ 41¢ (the candle turned red) | $-2.49 | price above the UT line 49344 |
| 12-25 16:46 | UP | 58¢ | sold @ 57¢ (the candle turned red) | $-0.76 | price above the UT line 49344 |
| 12-25 16:40 | DOWN | 64¢ | sold @ 81¢ (the candle turned green) | $2.13 | price below the UT line 49390 |
| 12-25 16:40 | DOWN | 62¢ | sold @ 58¢ (the candle turned green) | $-1.19 | price below the UT line 49390 |
| 12-25 16:38 | DOWN | 56¢ | sold @ 66¢ (the candle turned green) | $1.13 | price below the UT line 49390 |
| 12-25 16:37 | DOWN | 61¢ | sold @ 49¢ (the candle turned green) | $-2.47 | price below the UT line 49390 |
| 12-25 16:37 | DOWN | 56¢ | sold @ 54¢ (the candle turned green) | $-0.94 | price below the UT line 49390 |
