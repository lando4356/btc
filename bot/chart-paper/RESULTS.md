# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 01:02:59 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $504.10 | 10 | 6 (60%) | $13.70 | 14.0% |
| UT Bot line (1m) | $351.30 | 82 | 25 (30%) | $-138.83 | -17.4% |
| UT 1m, cash out at 1 ATR | $429.63 | 63 | 28 (44%) | $-70.37 | -11.5% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $349.39 | 144 | 29 (20%) | $-141.06 | -10.1% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 01:01 | UP | 67¢ | open |  | BUY call, TP 49627 SL 48631 |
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
| 12-25 01:01 | UP | 69¢ | open |  | price above the UT line 49300 |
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
| 12-25 00:01 | DOWN | 68¢ | sold @ 63¢ (price above the UT line 49121) | $-1.15 | price below the UT line 49223 |
| 12-24 23:51 | UP | 51¢ | lost | $-10.03 | price above the UT line 49256 |
| 12-24 23:47 | DOWN | 67¢ | sold @ 49¢ (price above the UT line 49256) | $-2.99 | price below the UT line 49302 |
| 12-24 23:46 | UP | 41¢ | sold @ 33¢ (price below the UT line 49302) | $-2.71 | price above the UT line 49268 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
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
| 12-25 00:01 | DOWN | 68¢ | sold @ 73¢ (BTC moved 1 ATR ($44) its way) | $0.28 | price below the UT line 49223 |
| 12-24 23:47 | DOWN | 67¢ | sold @ 49¢ (price above the UT line 49256) | $-2.99 | price below the UT line 49302 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 01:02 | UP | 72¢ | open |  | price above the UT line 49313 |
| 12-25 01:01 | UP | 69¢ | sold @ 63¢ (the candle turned red) | $-1.28 | price above the UT line 49300 |
| 12-25 00:56 | DOWN | 34¢ | sold @ 20¢ (the candle turned green) | $-4.85 | price below the UT line 49335 |
| 12-25 00:48 | UP | 65¢ | sold @ 63¢ (the candle turned red) | $-0.79 | price above the UT line 49292 |
| 12-25 00:46 | UP | 57¢ | sold @ 70¢ (the candle turned red) | $1.66 | price above the UT line 49241 |
| 12-25 00:39 | DOWN | 34¢ | sold @ 52¢ (the candle turned green) | $4.25 | price below the UT line 49236 |
| 12-25 00:38 | DOWN | 35¢ | sold @ 24¢ (the candle turned green) | $-3.89 | price below the UT line 49237 |
| 12-25 00:37 | DOWN | 32¢ | sold @ 28¢ (the candle turned green) | $-2.16 | price below the UT line 49237 |
| 12-25 00:35 | UP | 76¢ | sold @ 75¢ (the candle turned red) | $-0.48 | price above the UT line 49201 |
| 12-25 00:34 | UP | 73¢ | sold @ 73¢ (the candle turned red) | $-0.36 | price above the UT line 49201 |
| 12-25 00:32 | DOWN | 54¢ | sold @ 51¢ (the candle turned green) | $-1.18 | price below the UT line 49184 |
| 12-25 00:31 | DOWN | 57¢ | sold @ 52¢ (the candle turned green) | $-1.45 | price below the UT line 49184 |
| 12-25 00:31 | DOWN | 60¢ | sold @ 50¢ (the candle turned green) | $-2.15 | price below the UT line 49184 |
| 12-25 00:17 | UP | 71¢ | sold @ 79¢ (the candle turned red) | $0.74 | price above the UT line 49116 |
| 12-25 00:16 | DOWN | 38¢ | sold @ 34¢ (the candle turned green) | $-1.88 | price below the UT line 49152 |
| 12-25 00:11 | UP | 50¢ | sold @ 33¢ (the candle turned red) | $-4.06 | price above the UT line 49158 |
