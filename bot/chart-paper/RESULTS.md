# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 18:36:43 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $478.83 | 57 | 31 (54%) | $-11.22 | -2.0% |
| UT Bot line (1m) | $240.80 | 252 | 86 (34%) | $-249.34 | -10.2% |
| UT 1m, cash out at 1 ATR | $354.66 | 213 | 103 (48%) | $-135.48 | -6.5% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $27.46 | 554 | 104 (19%) | $-472.54 | -8.8% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 18:31 | DOWN | 48¢ | open |  | SELL call, TP 48963 SL 49589 |
| 12-25 18:16 | DOWN | 39¢ | lost | $-10.17 | SELL call, TP 48963 SL 49589 |
| 12-25 18:01 | DOWN | 46¢ | won | $10.97 | SELL call, TP 48963 SL 49589 |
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

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 18:35 | UP | 53¢ | open |  | price above the UT line 49437 |
| 12-25 18:31 | DOWN | 48¢ | sold @ 47¢ (price above the UT line 49437) | $-0.90 | price below the UT line 49473 |
| 12-25 18:17 | UP | 69¢ | sold @ 92¢ (price below the UT line 49475) | $2.93 | price above the UT line 49350 |
| 12-25 18:16 | DOWN | 39¢ | sold @ 31¢ (price above the UT line 49350) | $-2.80 | price below the UT line 49377 |
| 12-25 18:10 | UP | 56¢ | sold @ 4¢ (price below the UT line 49377) | $-9.19 | price above the UT line 49342 |
| 12-25 18:04 | DOWN | 55¢ | sold @ 44¢ (price above the UT line 49342) | $-2.62 | price below the UT line 49385 |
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

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 18:35 | UP | 53¢ | open |  | price above the UT line 49437 |
| 12-25 18:31 | DOWN | 48¢ | sold @ 47¢ (price above the UT line 49437) | $-0.90 | price below the UT line 49473 |
| 12-25 18:17 | UP | 69¢ | sold @ 80¢ (BTC moved 1 ATR ($31) its way) | $1.17 | price above the UT line 49350 |
| 12-25 18:16 | DOWN | 39¢ | sold @ 31¢ (price above the UT line 49350) | $-2.80 | price below the UT line 49377 |
| 12-25 18:10 | UP | 56¢ | sold @ 4¢ (price below the UT line 49377) | $-9.19 | price above the UT line 49342 |
| 12-25 18:04 | DOWN | 55¢ | sold @ 74¢ (BTC moved 1 ATR ($35) its way) | $2.85 | price below the UT line 49385 |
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

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 18:36 | UP | 60¢ | sold @ 55¢ (the candle turned red) | $-1.35 | price above the UT line 49438 |
| 12-25 18:35 | UP | 64¢ | sold @ 57¢ (the candle turned red) | $-1.56 | price above the UT line 49437 |
| 12-25 18:33 | DOWN | 62¢ | sold @ 57¢ (the candle turned green) | $-1.35 | price below the UT line 49473 |
| 12-25 18:33 | DOWN | 55¢ | sold @ 53¢ (the candle turned green) | $-1.00 | price below the UT line 49473 |
| 12-25 18:31 | DOWN | 52¢ | sold @ 47¢ (the candle turned green) | $-1.63 | price below the UT line 49473 |
| 12-25 18:31 | DOWN | 49¢ | sold @ 47¢ (the candle turned green) | $-1.10 | price below the UT line 49473 |
| 12-25 18:17 | UP | 78¢ | sold @ 93¢ (the candle turned red) | $1.59 | price above the UT line 49350 |
| 12-25 18:17 | UP | 69¢ | sold @ 61¢ (the candle turned red) | $-1.57 | price above the UT line 49350 |
| 12-25 18:16 | DOWN | 40¢ | sold @ 31¢ (the candle turned green) | $-3.05 | price below the UT line 49377 |
| 12-25 18:12 | UP | 68¢ | sold @ 54¢ (the candle turned red) | $-2.43 | price above the UT line 49352 |
| 12-25 18:12 | UP | 51¢ | sold @ 48¢ (the candle turned red) | $-1.25 | price above the UT line 49352 |
| 12-25 18:10 | UP | 65¢ | sold @ 62¢ (the candle turned red) | $-0.94 | price above the UT line 49342 |
| 12-25 18:10 | UP | 62¢ | sold @ 57¢ (the candle turned red) | $-1.35 | price above the UT line 49342 |
| 12-25 18:09 | DOWN | 64¢ | sold @ 60¢ (the candle turned green) | $-1.11 | price below the UT line 49361 |
| 12-25 18:07 | DOWN | 67¢ | sold @ 67¢ (the candle turned green) | $-0.44 | price below the UT line 49379 |
