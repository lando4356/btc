# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 05:34:05 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $491.75 | 29 | 16 (55%) | $1.60 | 0.6% |
| UT Bot line (1m) | $354.52 | 132 | 44 (33%) | $-135.26 | -10.5% |
| UT 1m, cash out at 1 ATR | $436.73 | 104 | 52 (50%) | $-53.05 | -5.2% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $293.28 | 243 | 49 (20%) | $-206.72 | -8.8% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 05:31 | UP | 64¢ | open |  | BUY call, TP 50148 SL 49328 |
| 12-25 05:22 | UP | 78¢ | won | $2.49 | BUY call, TP 50148 SL 49328 |
| 12-25 05:16 | UP | 55¢ | sold @ 83¢ (TP line touched) | $4.54 | BUY call, TP 49627 SL 48631 |
| 12-25 05:01 | UP | 33¢ | won | $19.63 | BUY call, TP 49627 SL 48631 |
| 12-25 04:46 | UP | 33¢ | won | $19.63 | BUY call, TP 49627 SL 48631 |
| 12-25 04:33 | UP | 77¢ | won | $2.61 | BUY call, TP 49627 SL 48631 |
| 12-25 04:16 | UP | 60¢ | lost | $-9.87 | BUY call, TP 49627 SL 48631 |
| 12-25 04:01 | UP | 53¢ | lost | $-9.86 | BUY call, TP 49627 SL 48631 |
| 12-25 03:46 | UP | 34¢ | lost | $-10.32 | BUY call, TP 49627 SL 48631 |
| 12-25 03:31 | UP | 60¢ | won | $6.13 | BUY call, TP 49627 SL 48631 |
| 12-25 03:16 | UP | 63¢ | lost | $-9.70 | BUY call, TP 49627 SL 48631 |
| 12-25 03:05 | UP | 32¢ | lost | $-10.40 | BUY call, TP 49627 SL 48631 |
| 12-25 02:46 | UP | 62¢ | lost | $-10.19 | BUY call, TP 49627 SL 48631 |
| 12-25 02:31 | UP | 63¢ | lost | $-9.70 | BUY call, TP 49627 SL 48631 |
| 12-25 02:16 | UP | 64¢ | won | $5.15 | BUY call, TP 49627 SL 48631 |
| 12-25 02:01 | UP | 53¢ | lost | $-9.86 | BUY call, TP 49627 SL 48631 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 05:32 | DOWN | 55¢ | open |  | price below the UT line 49719 |
| 12-25 05:31 | UP | 64¢ | sold @ 45¢ (price below the UT line 49719) | $-3.36 | price above the UT line 49635 |
| 12-25 05:25 | DOWN | 32¢ | lost | $-10.40 | price below the UT line 49637 |
| 12-25 05:16 | UP | 55¢ | sold @ 75¢ (price below the UT line 49644) | $3.04 | price above the UT line 49489 |
| 12-25 05:04 | UP | 58¢ | sold @ 99¢ (price below the UT line 49497) | $6.66 | price above the UT line 49302 |
| 12-25 05:01 | DOWN | 71¢ | sold @ 42¢ (price above the UT line 49302) | $-4.51 | price below the UT line 49321 |
| 12-25 04:56 | UP | 71¢ | won | $3.85 | price above the UT line 49305 |
| 12-25 05:01 | UP | 33¢ | sold @ 29¢ (price below the UT line 49321) | $-2.11 | price above the UT line 49316 |
| 12-25 04:52 | DOWN | 64¢ | sold @ 16¢ (price above the UT line 49305) | $-7.60 | price below the UT line 49340 |
| 12-25 04:49 | UP | 43¢ | sold @ 36¢ (price below the UT line 49340) | $-2.39 | price above the UT line 49251 |
| 12-25 04:46 | DOWN | 74¢ | sold @ 57¢ (price above the UT line 49251) | $-2.62 | price below the UT line 49328 |
| 12-25 04:33 | UP | 77¢ | sold @ 80¢ (price below the UT line 49347) | $0.07 | price above the UT line 49315 |
| 12-25 04:23 | DOWN | 45¢ | won | $11.71 | price below the UT line 49323 |
| 12-25 04:18 | UP | 62¢ | sold @ 55¢ (price below the UT line 49323) | $-1.67 | price above the UT line 49271 |
| 12-25 04:16 | DOWN | 41¢ | sold @ 38¢ (price above the UT line 49271) | $-1.53 | price below the UT line 49304 |
| 12-25 04:07 | DOWN | 59¢ | won | $6.28 | price below the UT line 49367 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 05:32 | DOWN | 55¢ | open |  | price below the UT line 49719 |
| 12-25 05:31 | UP | 64¢ | sold @ 45¢ (price below the UT line 49719) | $-3.36 | price above the UT line 49635 |
| 12-25 05:25 | DOWN | 32¢ | lost | $-10.40 | price below the UT line 49637 |
| 12-25 05:16 | UP | 55¢ | sold @ 76¢ (BTC moved 1 ATR ($38) its way) | $3.23 | price above the UT line 49489 |
| 12-25 05:04 | UP | 58¢ | sold @ 74¢ (BTC moved 1 ATR ($32) its way) | $2.20 | price above the UT line 49302 |
| 12-25 05:01 | DOWN | 71¢ | sold @ 42¢ (price above the UT line 49302) | $-4.51 | price below the UT line 49321 |
| 12-25 04:56 | UP | 71¢ | won | $3.85 | price above the UT line 49305 |
| 12-25 05:01 | UP | 33¢ | sold @ 29¢ (price below the UT line 49321) | $-2.11 | price above the UT line 49316 |
| 12-25 04:52 | DOWN | 64¢ | sold @ 16¢ (price above the UT line 49305) | $-7.60 | price below the UT line 49340 |
| 12-25 04:49 | UP | 43¢ | sold @ 64¢ (BTC moved 1 ATR ($39) its way) | $4.05 | price above the UT line 49251 |
| 12-25 04:46 | DOWN | 74¢ | sold @ 85¢ (BTC moved 1 ATR ($31) its way) | $1.13 | price below the UT line 49328 |
| 12-25 04:33 | UP | 77¢ | sold @ 80¢ (price below the UT line 49347) | $0.07 | price above the UT line 49315 |
| 12-25 04:23 | DOWN | 45¢ | sold @ 73¢ (BTC moved 1 ATR ($34) its way) | $5.46 | price below the UT line 49323 |
| 12-25 04:18 | UP | 62¢ | sold @ 79¢ (BTC moved 1 ATR ($34) its way) | $2.26 | price above the UT line 49271 |
| 12-25 04:07 | DOWN | 59¢ | sold @ 79¢ (BTC moved 1 ATR ($37) its way) | $2.73 | price below the UT line 49367 |
| 12-25 04:06 | UP | 70¢ | sold @ 41¢ (price below the UT line 49367) | $-4.51 | price above the UT line 49347 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 05:33 | DOWN | 63¢ | sold @ 59¢ (the candle turned green) | $-1.11 | price below the UT line 49712 |
| 12-25 05:32 | DOWN | 61¢ | sold @ 60¢ (the candle turned green) | $-0.70 | price below the UT line 49719 |
| 12-25 05:31 | UP | 66¢ | sold @ 54¢ (the candle turned red) | $-2.31 | price above the UT line 49676 |
| 12-25 05:25 | DOWN | 32¢ | sold @ 13¢ (the candle turned green) | $-6.62 | price below the UT line 49637 |
| 12-25 05:18 | UP | 56¢ | sold @ 89¢ (the candle turned red) | $5.19 | price above the UT line 49525 |
| 12-25 05:17 | UP | 60¢ | sold @ 58¢ (the candle turned red) | $-0.87 | price above the UT line 49525 |
| 12-25 05:16 | UP | 62¢ | sold @ 54¢ (the candle turned red) | $-1.83 | price above the UT line 49514 |
| 12-25 05:04 | UP | 58¢ | sold @ 87¢ (the candle turned red) | $4.50 | price above the UT line 49302 |
| 12-25 05:02 | DOWN | 62¢ | sold @ 59¢ (the candle turned green) | $-1.03 | price below the UT line 49321 |
| 12-25 05:01 | DOWN | 71¢ | sold @ 65¢ (the candle turned green) | $-1.28 | price below the UT line 49321 |
| 12-25 04:55 | DOWN | 59¢ | sold @ 49¢ (the candle turned green) | $-2.16 | price below the UT line 49336 |
| 12-25 04:53 | DOWN | 57¢ | sold @ 55¢ (the candle turned green) | $-0.94 | price below the UT line 49339 |
| 12-25 04:52 | DOWN | 63¢ | sold @ 56¢ (the candle turned green) | $-1.56 | price below the UT line 49340 |
| 12-25 04:52 | DOWN | 58¢ | sold @ 53¢ (the candle turned green) | $-1.44 | price below the UT line 49340 |
| 12-25 04:51 | UP | 46¢ | sold @ 45¢ (the candle turned red) | $-0.95 | price above the UT line 49307 |
