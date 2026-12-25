# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 02:03:03 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $511.46 | 14 | 9 (64%) | $21.32 | 15.7% |
| UT Bot line (1m) | $353.00 | 89 | 28 (31%) | $-136.86 | -15.8% |
| UT 1m, cash out at 1 ATR | $436.65 | 68 | 32 (47%) | $-63.35 | -9.6% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $341.67 | 167 | 33 (20%) | $-158.33 | -9.8% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 02:01 | UP | 53¢ | open |  | BUY call, TP 49627 SL 48631 |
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
| 12-24 22:31 | UP | 52¢ | lost | $-10.22 | BUY call, TP 49627 SL 48631 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 02:02 | DOWN | 66¢ | open |  | price below the UT line 49540 |
| 12-25 02:01 | UP | 53¢ | sold @ 34¢ (price below the UT line 49540) | $-4.03 | price above the UT line 49481 |
| 12-25 01:46 | UP | 59¢ | sold @ 89¢ (price below the UT line 49535) | $4.41 | price above the UT line 49389 |
| 12-25 01:32 | UP | 63¢ | won | $5.30 | price above the UT line 49278 |
| 12-25 01:31 | DOWN | 45¢ | sold @ 37¢ (price above the UT line 49278) | $-2.51 | price below the UT line 49307 |
| 12-25 01:16 | DOWN | 54¢ | won | $7.96 | price below the UT line 49482 |
| 12-25 01:05 | DOWN | 35¢ | sold @ 8¢ (price above the UT line 49368) | $-8.16 | price below the UT line 49398 |
| 12-25 01:01 | UP | 69¢ | sold @ 65¢ (price below the UT line 49398) | $-1.00 | price above the UT line 49300 |
| 12-25 01:01 | DOWN | 34¢ | sold @ 31¢ (price above the UT line 49300) | $-1.77 | price below the UT line 49322 |
| 12-25 00:56 | DOWN | 34¢ | lost | $-10.32 | price below the UT line 49335 |
| 12-25 00:46 | UP | 56¢ | sold @ 83¢ (price below the UT line 49350) | $4.12 | price above the UT line 49241 |
| 12-25 00:37 | DOWN | 32¢ | sold @ 17¢ (price above the UT line 49162) | $-5.44 | price below the UT line 49237 |
| 12-25 00:34 | UP | 73¢ | sold @ 68¢ (price below the UT line 49237) | $-1.03 | price above the UT line 49201 |
| 12-25 00:31 | DOWN | 57¢ | sold @ 27¢ (price above the UT line 49201) | $-5.64 | price below the UT line 49202 |
| 12-25 00:17 | UP | 71¢ | sold @ 88¢ (price below the UT line 49248) | $2.06 | price above the UT line 49116 |
| 12-25 00:16 | DOWN | 39¢ | sold @ 29¢ (price above the UT line 49116) | $-3.29 | price below the UT line 49152 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 02:02 | DOWN | 66¢ | sold @ 77¢ (BTC moved 1 ATR ($42) its way) | $1.22 | price below the UT line 49540 |
| 12-25 02:01 | UP | 53¢ | sold @ 34¢ (price below the UT line 49540) | $-4.03 | price above the UT line 49481 |
| 12-25 01:32 | UP | 63¢ | sold @ 89¢ (BTC moved 1 ATR ($47) its way) | $3.54 | price above the UT line 49278 |
| 12-25 01:16 | DOWN | 54¢ | sold @ 74¢ (BTC moved 1 ATR ($55) its way) | $3.03 | price below the UT line 49482 |
| 12-25 01:05 | DOWN | 35¢ | sold @ 50¢ (BTC moved 1 ATR ($41) its way) | $3.26 | price below the UT line 49398 |
| 12-25 01:01 | UP | 69¢ | sold @ 76¢ (BTC moved 1 ATR ($39) its way) | $0.59 | price above the UT line 49300 |
| 12-25 01:01 | DOWN | 34¢ | sold @ 31¢ (price above the UT line 49300) | $-1.77 | price below the UT line 49322 |
| 12-25 00:56 | DOWN | 34¢ | lost | $-10.32 | price below the UT line 49335 |
| 12-25 00:46 | UP | 56¢ | sold @ 72¢ (BTC moved 1 ATR ($42) its way) | $2.18 | price above the UT line 49241 |
| 12-25 00:37 | DOWN | 32¢ | sold @ 56¢ (BTC moved 1 ATR ($41) its way) | $6.42 | price below the UT line 49237 |
| 12-25 00:34 | UP | 73¢ | sold @ 68¢ (price below the UT line 49237) | $-1.03 | price above the UT line 49201 |
| 12-25 00:31 | DOWN | 57¢ | sold @ 27¢ (price above the UT line 49201) | $-5.64 | price below the UT line 49202 |
| 12-25 00:17 | UP | 71¢ | sold @ 82¢ (BTC moved 1 ATR ($45) its way) | $1.18 | price above the UT line 49116 |
| 12-25 00:16 | DOWN | 39¢ | sold @ 29¢ (price above the UT line 49116) | $-3.29 | price below the UT line 49152 |
| 12-25 00:11 | UP | 50¢ | sold @ 17¢ (price below the UT line 49196) | $-7.15 | price above the UT line 49158 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 02:02 | DOWN | 66¢ | sold @ 56¢ (the candle turned green) | $-2.00 | price below the UT line 49540 |
| 12-25 02:01 | UP | 53¢ | sold @ 52¢ (the candle turned red) | $-0.82 | price above the UT line 49508 |
| 12-25 01:49 | UP | 68¢ | sold @ 67¢ (the candle turned red) | $-0.58 | price above the UT line 49415 |
| 12-25 01:49 | UP | 62¢ | sold @ 57¢ (the candle turned red) | $-1.35 | price above the UT line 49415 |
| 12-25 01:48 | UP | 64¢ | sold @ 64¢ (the candle turned red) | $-0.50 | price above the UT line 49415 |
| 12-25 01:47 | UP | 62¢ | sold @ 64¢ (the candle turned red) | $-0.21 | price above the UT line 49404 |
| 12-25 01:46 | UP | 62¢ | sold @ 52¢ (the candle turned red) | $-2.15 | price above the UT line 49400 |
| 12-25 01:36 | UP | 75¢ | sold @ 88¢ (the candle turned red) | $1.41 | price above the UT line 49295 |
| 12-25 01:34 | UP | 69¢ | sold @ 69¢ (the candle turned red) | $-0.42 | price above the UT line 49288 |
| 12-25 01:32 | UP | 64¢ | sold @ 63¢ (the candle turned red) | $-0.65 | price above the UT line 49278 |
| 12-25 01:32 | UP | 63¢ | sold @ 58¢ (the candle turned red) | $-1.26 | price above the UT line 49278 |
| 12-25 01:31 | DOWN | 47¢ | sold @ 43¢ (the candle turned green) | $-1.58 | price below the UT line 49307 |
| 12-25 01:25 | DOWN | 78¢ | sold @ 79¢ (the candle turned green) | $-0.17 | price below the UT line 49430 |
| 12-25 01:23 | DOWN | 78¢ | sold @ 77¢ (the candle turned green) | $-0.42 | price below the UT line 49430 |
| 12-25 01:22 | DOWN | 70¢ | sold @ 65¢ (the candle turned green) | $-1.14 | price below the UT line 49430 |
