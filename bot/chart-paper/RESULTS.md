# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 01:33:01 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $498.04 | 12 | 7 (58%) | $7.86 | 6.7% |
| UT Bot line (1m) | $347.76 | 86 | 26 (30%) | $-142.54 | -17.0% |
| UT 1m, cash out at 1 ATR | $426.22 | 65 | 30 (46%) | $-64.08 | -10.1% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $339.09 | 157 | 32 (20%) | $-151.06 | -9.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 01:31 | UP | 56¢ | open |  | BUY call, TP 49627 SL 48631 |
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
| 12-25 01:32 | UP | 63¢ | open |  | price above the UT line 49278 |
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
| 12-25 00:11 | UP | 50¢ | sold @ 17¢ (price below the UT line 49196) | $-7.15 | price above the UT line 49158 |
| 12-25 00:10 | DOWN | 69¢ | sold @ 50¢ (price above the UT line 49158) | $-3.12 | price below the UT line 49142 |
| 12-25 00:05 | UP | 37¢ | sold @ 6¢ (price below the UT line 49142) | $-8.93 | price above the UT line 49121 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 01:32 | UP | 63¢ | open |  | price above the UT line 49278 |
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
| 12-25 00:10 | DOWN | 69¢ | sold @ 50¢ (price above the UT line 49158) | $-3.12 | price below the UT line 49142 |
| 12-25 00:05 | UP | 37¢ | sold @ 6¢ (price below the UT line 49142) | $-8.93 | price above the UT line 49121 |
| 12-24 23:51 | UP | 51¢ | lost | $-10.03 | price above the UT line 49256 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 01:32 | UP | 64¢ | open |  | price above the UT line 49278 |
| 12-25 01:32 | UP | 63¢ | sold @ 58¢ (the candle turned red) | $-1.26 | price above the UT line 49278 |
| 12-25 01:31 | DOWN | 47¢ | sold @ 43¢ (the candle turned green) | $-1.58 | price below the UT line 49307 |
| 12-25 01:25 | DOWN | 78¢ | sold @ 79¢ (the candle turned green) | $-0.17 | price below the UT line 49430 |
| 12-25 01:23 | DOWN | 78¢ | sold @ 77¢ (the candle turned green) | $-0.42 | price below the UT line 49430 |
| 12-25 01:22 | DOWN | 70¢ | sold @ 65¢ (the candle turned green) | $-1.14 | price below the UT line 49430 |
| 12-25 01:22 | DOWN | 66¢ | sold @ 63¢ (the candle turned green) | $-0.94 | price below the UT line 49430 |
| 12-25 01:20 | DOWN | 75¢ | sold @ 69¢ (the candle turned green) | $-1.16 | price below the UT line 49439 |
| 12-25 01:18 | DOWN | 69¢ | sold @ 75¢ (the candle turned green) | $0.44 | price below the UT line 49482 |
| 12-25 01:17 | DOWN | 48¢ | sold @ 56¢ (the candle turned green) | $0.90 | price below the UT line 49482 |
| 12-25 01:17 | DOWN | 47¢ | sold @ 45¢ (the candle turned green) | $-1.16 | price below the UT line 49482 |
| 12-25 01:06 | DOWN | 32¢ | sold @ 35¢ (the candle turned green) | $-0.05 | price below the UT line 49398 |
| 12-25 01:05 | DOWN | 35¢ | sold @ 24¢ (the candle turned green) | $-3.89 | price below the UT line 49398 |
| 12-25 01:02 | UP | 72¢ | sold @ 78¢ (the candle turned red) | $0.43 | price above the UT line 49313 |
| 12-25 01:01 | UP | 69¢ | sold @ 63¢ (the candle turned red) | $-1.28 | price above the UT line 49300 |
| 12-25 00:56 | DOWN | 34¢ | sold @ 20¢ (the candle turned green) | $-4.85 | price below the UT line 49335 |
