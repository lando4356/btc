# 🤖 Chart bot (fake money)

_Updated Sat, 26 Dec 2026 04:08:46 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $456.60 | 73 | 38 (52%) | $-33.34 | -4.7% |
| UT Bot line (1m) | $142.28 | 352 | 120 (34%) | $-348.12 | -10.2% |
| UT 1m, cash out at 1 ATR | $237.32 | 303 | 140 (46%) | $-262.68 | -8.9% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $8.54 ⚠ out of money, no more bets | 567 | 105 (19%) | $-491.46 | -8.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 04:01 | DOWN | 44¢ | open |  | SELL call, TP 48744 SL 49706 |
| 12-26 03:46 | DOWN | 43¢ | won | $12.71 | SELL call, TP 48744 SL 49706 |
| 12-26 03:31 | DOWN | 47¢ | lost | $-10.24 | SELL call, TP 48744 SL 49706 |
| 12-26 03:16 | DOWN | 50¢ | lost | $-10.35 | SELL call, TP 48744 SL 49706 |
| 12-26 03:01 | DOWN | 45¢ | won | $11.71 | SELL call, TP 48941 SL 49835 |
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

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 04:04 | DOWN | 67¢ | open |  | price below the UT line 48991 |
| 12-26 04:01 | UP | 57¢ | sold @ 33¢ (price below the UT line 48991) | $-4.65 | price above the UT line 48888 |
| 12-26 03:46 | UP | 61¢ | sold @ 9¢ (price below the UT line 49324) | $-8.69 | price above the UT line 49438 |
| 12-26 03:46 | DOWN | 43¢ | sold @ 39¢ (price above the UT line 49438) | $-1.71 | price below the UT line 49466 |
| 12-26 03:35 | UP | 77¢ | sold @ 96¢ (price below the UT line 49482) | $2.09 | price above the UT line 49423 |
| 12-26 03:31 | DOWN | 47¢ | sold @ 23¢ (price above the UT line 49423) | $-5.68 | price below the UT line 49430 |
| 12-26 03:27 | DOWN | 36¢ | lost | $-10.16 | price below the UT line 49435 |
| 12-26 03:19 | UP | 71¢ | sold @ 81¢ (price below the UT line 49445) | $1.03 | price above the UT line 49343 |
| 12-26 03:16 | DOWN | 50¢ | sold @ 29¢ (price above the UT line 49343) | $-4.84 | price below the UT line 49390 |
| 12-26 03:01 | DOWN | 45¢ | won | $11.71 | price below the UT line 49565 |
| 12-26 02:46 | DOWN | 69¢ | sold @ 75¢ (price above the UT line 49640) | $0.44 | price below the UT line 49827 |
| 12-26 02:40 | DOWN | 77¢ | won | $2.61 | price below the UT line 49980 |
| 12-26 02:39 | UP | 73¢ | sold @ 9¢ (price below the UT line 49980) | $-8.58 | price above the UT line 50018 |
| 12-26 02:35 | DOWN | 37¢ | sold @ 27¢ (price above the UT line 50018) | $-3.53 | price below the UT line 50056 |
| 12-26 02:31 | UP | 55¢ | sold @ 63¢ (price below the UT line 50056) | $0.82 | price above the UT line 49995 |
| 12-26 02:31 | DOWN | 46¢ | sold @ 45¢ (price above the UT line 49995) | $-0.95 | price below the UT line 50020 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 04:04 | DOWN | 67¢ | sold @ 88¢ (BTC moved 1 ATR ($90) its way) | $2.61 | price below the UT line 48991 |
| 12-26 04:01 | UP | 57¢ | sold @ 33¢ (price below the UT line 48991) | $-4.65 | price above the UT line 48888 |
| 12-26 03:46 | UP | 61¢ | sold @ 9¢ (price below the UT line 49324) | $-8.69 | price above the UT line 49438 |
| 12-26 03:46 | DOWN | 43¢ | sold @ 39¢ (price above the UT line 49438) | $-1.71 | price below the UT line 49466 |
| 12-26 03:35 | UP | 77¢ | sold @ 96¢ (price below the UT line 49482) | $2.09 | price above the UT line 49423 |
| 12-26 03:31 | DOWN | 47¢ | sold @ 23¢ (price above the UT line 49423) | $-5.68 | price below the UT line 49430 |
| 12-26 03:27 | DOWN | 36¢ | lost | $-10.16 | price below the UT line 49435 |
| 12-26 03:19 | UP | 71¢ | sold @ 81¢ (price below the UT line 49445) | $1.03 | price above the UT line 49343 |
| 12-26 03:01 | DOWN | 45¢ | sold @ 72¢ (BTC moved 1 ATR ($72) its way) | $5.23 | price below the UT line 49565 |
| 12-26 02:40 | DOWN | 77¢ | sold @ 91¢ (BTC moved 1 ATR ($39) its way) | $1.46 | price below the UT line 49980 |
| 12-26 02:39 | UP | 73¢ | sold @ 9¢ (price below the UT line 49980) | $-8.58 | price above the UT line 50018 |
| 12-26 02:35 | DOWN | 37¢ | sold @ 27¢ (price above the UT line 50018) | $-3.53 | price below the UT line 50056 |
| 12-26 02:31 | UP | 55¢ | sold @ 70¢ (BTC moved 1 ATR ($29) its way) | $2.11 | price above the UT line 49995 |
| 12-26 02:31 | DOWN | 46¢ | sold @ 45¢ (price above the UT line 49995) | $-0.95 | price below the UT line 50020 |
| 12-26 02:16 | UP | 60¢ | sold @ 71¢ (BTC moved 1 ATR ($27) its way) | $1.25 | price above the UT line 49915 |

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
