# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 02:33:05 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $506.91 | 16 | 10 (63%) | $16.61 | 10.7% |
| UT Bot line (1m) | $336.76 | 98 | 31 (32%) | $-153.54 | -16.1% |
| UT 1m, cash out at 1 ATR | $434.64 | 76 | 37 (49%) | $-65.36 | -8.9% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $336.30 | 180 | 37 (21%) | $-163.70 | -9.4% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 02:31 | UP | 63¢ | open |  | BUY call, TP 49627 SL 48631 |
| 12-25 02:16 | UP | 64¢ | won | $5.15 | BUY call, TP 49627 SL 48631 |
| 12-25 02:01 | UP | 53¢ | lost | $-9.86 | BUY call, TP 49627 SL 48631 |
| 12-25 01:46 | UP | 59¢ | won | $6.28 | BUY call, TP 49627 SL 48631 |
| 12-25 01:31 | UP | 56¢ | won | $7.18 | BUY call, TP 49627 SL 48631 |
| 12-25 01:16 | UP | 47¢ | lost | $-10.24 | BUY call, TP 49627 SL 48631 |
| 12-25 01:01 | UP | 67¢ | won | $4.40 | BUY call, TP 49627 SL 48631 |
| 12-25 00:46 | UP | 56¢ | won | $7.18 | BUY call, TP 49627 SL 48631 |
| 12-25 00:31 | UP | 44¢ | won | $11.94 | BUY call, TP 49627 SL 48631 |
| 12-25 00:16 | UP | 62¢ | won | $5.81 | BUY call, TP 49627 SL 48631 |
| 12-25 00:01 | UP | 33¢ | lost | $-10.37 | BUY call, TP 49627 SL 48631 |
| 12-24 23:46 | UP | 41¢ | lost | $-10.25 | BUY call, TP 49627 SL 48631 |
| 12-24 23:31 | UP | 49¢ | won | $9.85 | BUY call, TP 49627 SL 48631 |
| 12-24 23:16 | UP | 51¢ | lost | $-10.03 | BUY call, TP 49627 SL 48631 |
| 12-24 23:01 | UP | 58¢ | won | $6.85 | BUY call, TP 49627 SL 48631 |
| 12-24 22:46 | UP | 42¢ | won | $12.94 | BUY call, TP 49627 SL 48631 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 02:31 | UP | 63¢ | open |  | price above the UT line 49452 |
| 12-25 02:26 | UP | 73¢ | won | $3.33 | price above the UT line 49415 |
| 12-25 02:24 | DOWN | 76¢ | sold @ 20¢ (price above the UT line 49415) | $-7.60 | price below the UT line 49437 |
| 12-25 02:23 | UP | 46¢ | sold @ 24¢ (price below the UT line 49437) | $-5.26 | price above the UT line 49395 |
| 12-25 02:20 | DOWN | 50¢ | sold @ 54¢ (price above the UT line 49395) | $0.10 | price below the UT line 49483 |
| 12-25 02:16 | UP | 62¢ | sold @ 50¢ (price below the UT line 49483) | $-2.47 | price above the UT line 49446 |
| 12-25 02:11 | DOWN | 77¢ | won | $2.61 | price below the UT line 49548 |
| 12-25 02:16 | DOWN | 37¢ | sold @ 38¢ (price above the UT line 49446) | $-0.63 | price below the UT line 49467 |
| 12-25 02:05 | UP | 42¢ | sold @ 23¢ (price below the UT line 49548) | $-5.06 | price above the UT line 49480 |
| 12-25 02:02 | DOWN | 66¢ | sold @ 58¢ (price above the UT line 49480) | $-1.70 | price below the UT line 49540 |
| 12-25 02:01 | UP | 53¢ | sold @ 34¢ (price below the UT line 49540) | $-4.03 | price above the UT line 49481 |
| 12-25 01:46 | UP | 59¢ | sold @ 89¢ (price below the UT line 49535) | $4.41 | price above the UT line 49389 |
| 12-25 01:32 | UP | 63¢ | won | $5.30 | price above the UT line 49278 |
| 12-25 01:31 | DOWN | 45¢ | sold @ 37¢ (price above the UT line 49278) | $-2.51 | price below the UT line 49307 |
| 12-25 01:16 | DOWN | 54¢ | won | $7.96 | price below the UT line 49482 |
| 12-25 01:05 | DOWN | 35¢ | sold @ 8¢ (price above the UT line 49368) | $-8.16 | price below the UT line 49398 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 02:31 | UP | 63¢ | sold @ 71¢ (BTC moved 1 ATR ($41) its way) | $0.73 | price above the UT line 49452 |
| 12-25 02:26 | UP | 73¢ | won | $3.33 | price above the UT line 49415 |
| 12-25 02:24 | DOWN | 76¢ | sold @ 20¢ (price above the UT line 49415) | $-7.60 | price below the UT line 49437 |
| 12-25 02:23 | UP | 46¢ | sold @ 24¢ (price below the UT line 49437) | $-5.26 | price above the UT line 49395 |
| 12-25 02:20 | DOWN | 50¢ | sold @ 71¢ (BTC moved 1 ATR ($41) its way) | $3.56 | price below the UT line 49483 |
| 12-25 02:16 | UP | 62¢ | sold @ 50¢ (price below the UT line 49483) | $-2.47 | price above the UT line 49446 |
| 12-25 02:11 | DOWN | 77¢ | sold @ 98¢ (BTC moved 1 ATR ($48) its way) | $2.35 | price below the UT line 49548 |
| 12-25 02:05 | UP | 42¢ | sold @ 60¢ (BTC moved 1 ATR ($43) its way) | $3.35 | price above the UT line 49480 |
| 12-25 02:02 | DOWN | 66¢ | sold @ 77¢ (BTC moved 1 ATR ($42) its way) | $1.22 | price below the UT line 49540 |
| 12-25 02:01 | UP | 53¢ | sold @ 34¢ (price below the UT line 49540) | $-4.03 | price above the UT line 49481 |
| 12-25 01:32 | UP | 63¢ | sold @ 89¢ (BTC moved 1 ATR ($47) its way) | $3.54 | price above the UT line 49278 |
| 12-25 01:16 | DOWN | 54¢ | sold @ 74¢ (BTC moved 1 ATR ($55) its way) | $3.03 | price below the UT line 49482 |
| 12-25 01:05 | DOWN | 35¢ | sold @ 50¢ (BTC moved 1 ATR ($41) its way) | $3.26 | price below the UT line 49398 |
| 12-25 01:01 | UP | 69¢ | sold @ 76¢ (BTC moved 1 ATR ($39) its way) | $0.59 | price above the UT line 49300 |
| 12-25 01:01 | DOWN | 34¢ | sold @ 31¢ (price above the UT line 49300) | $-1.77 | price below the UT line 49322 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 02:32 | UP | 76¢ | sold @ 79¢ (the candle turned red) | $0.06 | price above the UT line 49504 |
| 12-25 02:31 | UP | 72¢ | sold @ 72¢ (the candle turned red) | $-0.38 | price above the UT line 49458 |
| 12-25 02:26 | UP | 73¢ | sold @ 85¢ (the candle turned red) | $1.26 | price above the UT line 49415 |
| 12-25 02:24 | DOWN | 78¢ | sold @ 73¢ (the candle turned green) | $-0.92 | price below the UT line 49437 |
| 12-25 02:24 | DOWN | 76¢ | sold @ 73¢ (the candle turned green) | $-0.74 | price below the UT line 49437 |
| 12-25 02:20 | DOWN | 55¢ | sold @ 75¢ (the candle turned green) | $3.04 | price below the UT line 49483 |
| 12-25 02:18 | UP | 59¢ | sold @ 51¢ (the candle turned red) | $-1.84 | price above the UT line 49446 |
| 12-25 02:17 | UP | 63¢ | sold @ 62¢ (the candle turned red) | $-0.65 | price above the UT line 49446 |
| 12-25 02:11 | DOWN | 77¢ | sold @ 88¢ (the candle turned green) | $1.08 | price below the UT line 49548 |
| 12-25 02:09 | UP | 63¢ | sold @ 56¢ (the candle turned red) | $-1.56 | price above the UT line 49514 |
| 12-25 02:08 | UP | 70¢ | sold @ 54¢ (the candle turned red) | $-2.70 | price above the UT line 49514 |
| 12-25 02:06 | UP | 56¢ | sold @ 56¢ (the candle turned red) | $-0.60 | price above the UT line 49480 |
| 12-25 02:04 | DOWN | 71¢ | sold @ 64¢ (the candle turned green) | $-1.42 | price below the UT line 49494 |
| 12-25 02:02 | DOWN | 66¢ | sold @ 56¢ (the candle turned green) | $-2.00 | price below the UT line 49540 |
| 12-25 02:01 | UP | 53¢ | sold @ 52¢ (the candle turned red) | $-0.82 | price above the UT line 49508 |
