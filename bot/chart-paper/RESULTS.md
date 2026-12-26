# 🤖 Chart bot (fake money)

_Updated Sat, 26 Dec 2026 02:38:41 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $462.83 | 69 | 36 (52%) | $-37.17 | -5.5% |
| UT Bot line (1m) | $171.40 | 339 | 115 (34%) | $-318.16 | -9.7% |
| UT 1m, cash out at 1 ATR | $257.46 | 291 | 135 (46%) | $-232.10 | -8.2% |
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
| 12-26 02:35 | DOWN | 37¢ | open |  | price below the UT line 50056 |
| 12-26 02:31 | UP | 55¢ | sold @ 63¢ (price below the UT line 50056) | $0.82 | price above the UT line 49995 |
| 12-26 02:31 | DOWN | 46¢ | sold @ 45¢ (price above the UT line 49995) | $-0.95 | price below the UT line 50020 |
| 12-26 02:16 | UP | 60¢ | sold @ 85¢ (price below the UT line 50027) | $3.58 | price above the UT line 49915 |
| 12-26 02:16 | DOWN | 38¢ | sold @ 40¢ (price above the UT line 49915) | $-0.35 | price below the UT line 49937 |
| 12-26 02:05 | DOWN | 46¢ | won | $10.97 | price below the UT line 49986 |
| 12-26 02:01 | UP | 65¢ | sold @ 54¢ (price below the UT line 49986) | $-2.16 | price above the UT line 49974 |
| 12-26 01:57 | DOWN | 58¢ | won | $6.85 | price below the UT line 50002 |
| 12-26 02:01 | DOWN | 36¢ | sold @ 35¢ (price above the UT line 49974) | $-1.14 | price below the UT line 49987 |
| 12-26 01:56 | UP | 75¢ | sold @ 42¢ (price below the UT line 50002) | $-4.70 | price above the UT line 49979 |
| 12-26 01:52 | DOWN | 47¢ | sold @ 25¢ (price above the UT line 49979) | $-5.27 | price below the UT line 50009 |
| 12-26 01:49 | UP | 66¢ | sold @ 53¢ (price below the UT line 50009) | $-2.46 | price above the UT line 49982 |
| 12-26 01:46 | DOWN | 62¢ | sold @ 34¢ (price above the UT line 49982) | $-5.01 | price below the UT line 49997 |
| 12-26 01:36 | UP | 71¢ | sold @ 73¢ (price below the UT line 50006) | $-0.13 | price above the UT line 49985 |
| 12-26 01:34 | DOWN | 49¢ | sold @ 29¢ (price above the UT line 49985) | $-4.64 | price below the UT line 50016 |
| 12-26 01:31 | UP | 59¢ | sold @ 51¢ (price below the UT line 50016) | $-1.84 | price above the UT line 49948 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 02:35 | DOWN | 37¢ | open |  | price below the UT line 50056 |
| 12-26 02:31 | UP | 55¢ | sold @ 70¢ (BTC moved 1 ATR ($29) its way) | $2.11 | price above the UT line 49995 |
| 12-26 02:31 | DOWN | 46¢ | sold @ 45¢ (price above the UT line 49995) | $-0.95 | price below the UT line 50020 |
| 12-26 02:16 | UP | 60¢ | sold @ 71¢ (BTC moved 1 ATR ($27) its way) | $1.25 | price above the UT line 49915 |
| 12-26 02:05 | DOWN | 46¢ | sold @ 89¢ (BTC moved 1 ATR ($27) its way) | $8.51 | price below the UT line 49986 |
| 12-26 02:01 | UP | 65¢ | sold @ 54¢ (price below the UT line 49986) | $-2.16 | price above the UT line 49974 |
| 12-26 01:57 | DOWN | 58¢ | won | $6.85 | price below the UT line 50002 |
| 12-26 02:01 | DOWN | 36¢ | sold @ 35¢ (price above the UT line 49974) | $-1.14 | price below the UT line 49987 |
| 12-26 01:56 | UP | 75¢ | sold @ 42¢ (price below the UT line 50002) | $-4.70 | price above the UT line 49979 |
| 12-26 01:52 | DOWN | 47¢ | sold @ 25¢ (price above the UT line 49979) | $-5.27 | price below the UT line 50009 |
| 12-26 01:49 | UP | 66¢ | sold @ 53¢ (price below the UT line 50009) | $-2.46 | price above the UT line 49982 |
| 12-26 01:46 | DOWN | 62¢ | sold @ 34¢ (price above the UT line 49982) | $-5.01 | price below the UT line 49997 |
| 12-26 01:36 | UP | 71¢ | sold @ 73¢ (price below the UT line 50006) | $-0.13 | price above the UT line 49985 |
| 12-26 01:34 | DOWN | 49¢ | sold @ 29¢ (price above the UT line 49985) | $-4.64 | price below the UT line 50016 |
| 12-26 01:16 | UP | 78¢ | sold @ 95¢ (BTC moved 1 ATR ($39) its way) | $1.85 | price above the UT line 49872 |
| 12-26 00:54 | DOWN | 33¢ | sold @ 56¢ (BTC moved 1 ATR ($39) its way) | $5.91 | price below the UT line 49957 |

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
