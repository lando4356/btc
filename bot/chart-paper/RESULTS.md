# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 18:06:40 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $477.95 | 55 | 30 (55%) | $-12.02 | -2.2% |
| UT Bot line (1m) | $253.02 | 247 | 85 (34%) | $-236.76 | -9.9% |
| UT 1m, cash out at 1 ATR | $363.17 | 208 | 101 (49%) | $-126.61 | -6.3% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $46.00 | 539 | 103 (19%) | $-454.00 | -8.7% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 18:01 | DOWN | 46¢ | open |  | SELL call, TP 48963 SL 49589 |
| 12-25 17:46 | DOWN | 32¢ | lost | $-10.40 | SELL call, TP 48963 SL 49589 |
| 12-25 17:36 | DOWN | 75¢ | won | $3.07 | SELL call, TP 48963 SL 49589 |
| 12-25 17:31 | UP | 32¢ | sold @ 16¢ (SELL call, TP 48963 SL 49589) | $-5.74 | BUY call, TP 49848 SL 49290 |
| 12-25 17:16 | UP | 32¢ | lost | $-10.40 | BUY call, TP 49848 SL 49290 |
| 12-25 17:01 | UP | 35¢ | lost | $-10.25 | BUY call, TP 49848 SL 49290 |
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

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 18:04 | DOWN | 55¢ | open |  | price below the UT line 49385 |
| 12-25 18:01 | UP | 55¢ | sold @ 45¢ (price below the UT line 49385) | $-2.44 | price above the UT line 49337 |
| 12-25 17:54 | DOWN | 56¢ | lost | $-9.82 | price below the UT line 49391 |
| 12-25 17:46 | UP | 69¢ | sold @ 73¢ (price below the UT line 49391) | $0.15 | price above the UT line 49330 |
| 12-25 17:46 | DOWN | 32¢ | sold @ 31¢ (price above the UT line 49330) | $-1.26 | price below the UT line 49340 |
| 12-25 17:31 | DOWN | 76¢ | sold @ 75¢ (price above the UT line 49339) | $-0.48 | price below the UT line 49444 |
| 12-25 17:25 | DOWN | 74¢ | won | $3.20 | price below the UT line 49493 |
| 12-25 17:20 | UP | 34¢ | sold @ 26¢ (price below the UT line 49493) | $-3.18 | price above the UT line 49369 |
| 12-25 17:16 | DOWN | 69¢ | sold @ 75¢ (price above the UT line 49369) | $0.44 | price below the UT line 49499 |
| 12-25 17:07 | UP | 35¢ | sold @ 12¢ (price below the UT line 49505) | $-7.10 | price above the UT line 49471 |
| 12-25 17:01 | DOWN | 73¢ | sold @ 65¢ (price above the UT line 49471) | $-1.43 | price below the UT line 49506 |
| 12-25 16:49 | UP | 62¢ | won | $5.81 | price above the UT line 49348 |
| 12-25 16:48 | DOWN | 58¢ | sold @ 38¢ (price above the UT line 49348) | $-3.98 | price below the UT line 49375 |
| 12-25 16:46 | UP | 58¢ | sold @ 42¢ (price below the UT line 49375) | $-3.30 | price above the UT line 49344 |
| 12-25 16:34 | DOWN | 45¢ | won | $11.71 | price below the UT line 49446 |
| 12-25 16:46 | DOWN | 38¢ | sold @ 42¢ (price above the UT line 49344) | $0.16 | price below the UT line 49377 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 18:04 | DOWN | 55¢ | open |  | price below the UT line 49385 |
| 12-25 18:01 | UP | 55¢ | sold @ 45¢ (price below the UT line 49385) | $-2.44 | price above the UT line 49337 |
| 12-25 17:54 | DOWN | 56¢ | sold @ 77¢ (BTC moved 1 ATR ($31) its way) | $3.05 | price below the UT line 49391 |
| 12-25 17:46 | UP | 69¢ | sold @ 82¢ (BTC moved 1 ATR ($35) its way) | $1.46 | price above the UT line 49330 |
| 12-25 17:46 | DOWN | 32¢ | sold @ 31¢ (price above the UT line 49330) | $-1.26 | price below the UT line 49340 |
| 12-25 17:31 | DOWN | 76¢ | sold @ 89¢ (BTC moved 1 ATR ($38) its way) | $1.43 | price below the UT line 49444 |
| 12-25 17:25 | DOWN | 74¢ | won | $3.20 | price below the UT line 49493 |
| 12-25 17:20 | UP | 34¢ | sold @ 51¢ (BTC moved 1 ATR ($44) its way) | $3.96 | price above the UT line 49369 |
| 12-25 17:16 | DOWN | 69¢ | sold @ 77¢ (BTC moved 1 ATR ($38) its way) | $0.73 | price below the UT line 49499 |
| 12-25 17:07 | UP | 35¢ | sold @ 12¢ (price below the UT line 49505) | $-7.10 | price above the UT line 49471 |
| 12-25 17:01 | DOWN | 73¢ | sold @ 65¢ (price above the UT line 49471) | $-1.43 | price below the UT line 49506 |
| 12-25 16:49 | UP | 62¢ | sold @ 78¢ (BTC moved 1 ATR ($40) its way) | $2.09 | price above the UT line 49348 |
| 12-25 16:48 | DOWN | 58¢ | sold @ 38¢ (price above the UT line 49348) | $-3.98 | price below the UT line 49375 |
| 12-25 16:46 | UP | 58¢ | sold @ 42¢ (price below the UT line 49375) | $-3.30 | price above the UT line 49344 |
| 12-25 16:34 | DOWN | 45¢ | sold @ 64¢ (BTC moved 1 ATR ($42) its way) | $3.43 | price below the UT line 49446 |
| 12-25 16:31 | UP | 66¢ | sold @ 55¢ (price below the UT line 49446) | $-2.15 | price above the UT line 49369 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 18:05 | DOWN | 59¢ | sold @ 57¢ (the candle turned green) | $-0.88 | price below the UT line 49385 |
| 12-25 18:04 | DOWN | 58¢ | sold @ 53¢ (the candle turned green) | $-1.44 | price below the UT line 49385 |
| 12-25 18:03 | UP | 51¢ | sold @ 51¢ (the candle turned red) | $-0.68 | price above the UT line 49352 |
| 12-25 18:01 | UP | 60¢ | sold @ 54¢ (the candle turned red) | $-1.51 | price above the UT line 49340 |
| 12-25 18:01 | UP | 60¢ | sold @ 58¢ (the candle turned red) | $-0.87 | price above the UT line 49340 |
| 12-25 17:56 | DOWN | 69¢ | sold @ 62¢ (the candle turned green) | $-1.43 | price below the UT line 49361 |
| 12-25 17:54 | DOWN | 56¢ | sold @ 47¢ (the candle turned green) | $-2.13 | price below the UT line 49391 |
| 12-25 17:48 | UP | 76¢ | sold @ 81¢ (the candle turned red) | $0.33 | price above the UT line 49337 |
| 12-25 17:47 | UP | 69¢ | sold @ 75¢ (the candle turned red) | $0.44 | price above the UT line 49330 |
| 12-25 17:46 | UP | 72¢ | sold @ 68¢ (the candle turned red) | $-0.91 | price above the UT line 49330 |
| 12-25 17:31 | DOWN | 78¢ | sold @ 76¢ (the candle turned green) | $-0.55 | price below the UT line 49392 |
| 12-25 17:26 | DOWN | 78¢ | sold @ 80¢ (the candle turned green) | $-0.05 | price below the UT line 49489 |
| 12-25 17:25 | DOWN | 74¢ | sold @ 71¢ (the candle turned green) | $-0.76 | price below the UT line 49493 |
| 12-25 17:24 | UP | 48¢ | sold @ 38¢ (the candle turned red) | $-2.68 | price above the UT line 49467 |
| 12-25 17:20 | UP | 34¢ | sold @ 65¢ (the candle turned red) | $8.06 | price above the UT line 49369 |
