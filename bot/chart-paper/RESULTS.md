# 🤖 Chart bot (fake money)

_Updated Sat, 26 Dec 2026 01:38:36 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $462.83 | 69 | 36 (52%) | $-37.17 | -5.5% |
| UT Bot line (1m) | $171.64 | 326 | 111 (34%) | $-318.21 | -10.0% |
| UT 1m, cash out at 1 ATR | $260.85 | 279 | 131 (47%) | $-229.00 | -8.4% |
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
| 12-26 01:36 | UP | 71¢ | open |  | price above the UT line 49985 |
| 12-26 01:34 | DOWN | 49¢ | sold @ 29¢ (price above the UT line 49985) | $-4.64 | price below the UT line 50016 |
| 12-26 01:31 | UP | 59¢ | sold @ 51¢ (price below the UT line 50016) | $-1.84 | price above the UT line 49948 |
| 12-26 01:16 | UP | 78¢ | won | $2.49 | price above the UT line 49872 |
| 12-26 01:01 | DOWN | 62¢ | won | $5.81 | price below the UT line 49915 |
| 12-26 00:54 | DOWN | 33¢ | won | $19.63 | price below the UT line 49957 |
| 12-26 00:50 | UP | 71¢ | sold @ 70¢ (price below the UT line 49957) | $-0.56 | price above the UT line 49876 |
| 12-26 00:47 | DOWN | 58¢ | sold @ 29¢ (price above the UT line 49876) | $-5.47 | price below the UT line 49887 |
| 12-26 00:46 | UP | 36¢ | sold @ 42¢ (price below the UT line 49887) | $0.71 | price above the UT line 49865 |
| 12-26 00:31 | UP | 77¢ | sold @ 94¢ (price below the UT line 49889) | $1.84 | price above the UT line 49731 |
| 12-26 00:24 | DOWN | 34¢ | sold @ 8¢ (price above the UT line 49702) | $-8.15 | price below the UT line 49782 |
| 12-26 00:16 | UP | 62¢ | sold @ 78¢ (price below the UT line 49782) | $2.09 | price above the UT line 49699 |
| 12-26 00:16 | DOWN | 43¢ | sold @ 38¢ (price above the UT line 49699) | $-1.93 | price below the UT line 49735 |
| 12-26 00:10 | DOWN | 76¢ | sold @ 89¢ (price above the UT line 49788) | $1.43 | price below the UT line 49819 |
| 12-26 00:07 | UP | 45¢ | sold @ 15¢ (price below the UT line 49819) | $-7.19 | price above the UT line 49815 |
| 12-26 00:01 | DOWN | 43¢ | sold @ 55¢ (price above the UT line 49815) | $1.96 | price below the UT line 49885 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 01:36 | UP | 71¢ | open |  | price above the UT line 49985 |
| 12-26 01:34 | DOWN | 49¢ | sold @ 29¢ (price above the UT line 49985) | $-4.64 | price below the UT line 50016 |
| 12-26 01:16 | UP | 78¢ | sold @ 95¢ (BTC moved 1 ATR ($39) its way) | $1.85 | price above the UT line 49872 |
| 12-26 00:54 | DOWN | 33¢ | sold @ 56¢ (BTC moved 1 ATR ($39) its way) | $5.91 | price below the UT line 49957 |
| 12-26 00:50 | UP | 71¢ | sold @ 82¢ (BTC moved 1 ATR ($29) its way) | $1.18 | price above the UT line 49876 |
| 12-26 00:47 | DOWN | 58¢ | sold @ 29¢ (price above the UT line 49876) | $-5.47 | price below the UT line 49887 |
| 12-26 00:46 | UP | 36¢ | sold @ 42¢ (price below the UT line 49887) | $0.71 | price above the UT line 49865 |
| 12-26 00:31 | UP | 77¢ | sold @ 84¢ (BTC moved 1 ATR ($33) its way) | $0.57 | price above the UT line 49731 |
| 12-26 00:24 | DOWN | 34¢ | sold @ 60¢ (BTC moved 1 ATR ($33) its way) | $6.59 | price below the UT line 49782 |
| 12-26 00:16 | UP | 62¢ | sold @ 75¢ (BTC moved 1 ATR ($35) its way) | $1.60 | price above the UT line 49699 |
| 12-26 00:16 | DOWN | 43¢ | sold @ 38¢ (price above the UT line 49699) | $-1.93 | price below the UT line 49735 |
| 12-26 00:10 | DOWN | 76¢ | sold @ 89¢ (price above the UT line 49788) | $1.43 | price below the UT line 49819 |
| 12-26 00:07 | UP | 45¢ | sold @ 15¢ (price below the UT line 49819) | $-7.19 | price above the UT line 49815 |
| 12-25 23:52 | DOWN | 72¢ | sold @ 98¢ (BTC moved 1 ATR ($38) its way) | $3.17 | price below the UT line 49933 |
| 12-25 23:51 | UP | 51¢ | sold @ 28¢ (price below the UT line 49933) | $-4.98 | price above the UT line 49902 |
| 12-25 23:49 | DOWN | 62¢ | sold @ 49¢ (price above the UT line 49902) | $-2.63 | price below the UT line 49937 |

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
