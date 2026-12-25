# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 00:02:54 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $488.77 | 6 | 3 (50%) | $-0.86 | -1.5% |
| UT Bot line (1m) | $393.09 | 70 | 23 (33%) | $-97.17 | -14.3% |
| UT 1m, cash out at 1 ATR | $460.51 | 51 | 24 (47%) | $-39.49 | -8.0% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $383.20 | 125 | 25 (20%) | $-116.80 | -9.6% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 00:01 | UP | 33¢ | open |  | BUY call, TP 49627 SL 48631 |
| 12-24 23:46 | UP | 41¢ | lost | $-10.25 | BUY call, TP 49627 SL 48631 |
| 12-24 23:31 | UP | 49¢ | won | $9.85 | BUY call, TP 49627 SL 48631 |
| 12-24 23:16 | UP | 51¢ | lost | $-10.03 | BUY call, TP 49627 SL 48631 |
| 12-24 23:01 | UP | 58¢ | won | $6.85 | BUY call, TP 49627 SL 48631 |
| 12-24 22:46 | UP | 42¢ | won | $12.94 | BUY call, TP 49627 SL 48631 |
| 12-24 22:31 | UP | 52¢ | lost | $-10.22 | BUY call, TP 49627 SL 48631 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 00:01 | DOWN | 68¢ | open |  | price below the UT line 49223 |
| 12-24 23:51 | UP | 51¢ | lost | $-10.03 | price above the UT line 49256 |
| 12-24 23:47 | DOWN | 67¢ | sold @ 49¢ (price above the UT line 49256) | $-2.99 | price below the UT line 49302 |
| 12-24 23:46 | UP | 41¢ | sold @ 33¢ (price below the UT line 49302) | $-2.71 | price above the UT line 49268 |
| 12-24 23:31 | UP | 49¢ | sold @ 97¢ (price below the UT line 49301) | $9.20 | price above the UT line 49049 |
| 12-24 23:26 | UP | 40¢ | lost | $-10.42 | price above the UT line 49049 |
| 12-24 23:19 | DOWN | 58¢ | sold @ 60¢ (price above the UT line 49049) | $-0.24 | price below the UT line 49165 |
| 12-24 23:16 | UP | 51¢ | sold @ 42¢ (price below the UT line 49165) | $-2.38 | price above the UT line 49109 |
| 12-24 23:07 | UP | 78¢ | won | $2.49 | price above the UT line 49058 |
| 12-24 23:01 | DOWN | 43¢ | sold @ 22¢ (price above the UT line 49058) | $-5.51 | price below the UT line 49102 |
| 12-24 22:46 | DOWN | 59¢ | sold @ 13¢ (price above the UT line 49000) | $-7.77 | price below the UT line 48982 |
| 12-24 22:34 | DOWN | 73¢ | won | $3.33 | price below the UT line 49355 |
| 12-24 22:31 | UP | 52¢ | sold @ 27¢ (price below the UT line 49355) | $-5.36 | price above the UT line 49271 |
| 12-24 22:16 | UP | 34¢ | won | $18.68 | price above the UT line 48753 |
| 12-24 22:05 | UP | 61¢ | won | $5.97 | price above the UT line 48553 |
| 12-24 22:03 | DOWN | 63¢ | sold @ 39¢ (price above the UT line 48553) | $-4.10 | price below the UT line 48571 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 23:51 | UP | 51¢ | lost | $-10.03 | price above the UT line 49256 |
| 12-25 00:01 | DOWN | 68¢ | sold @ 73¢ (BTC moved 1 ATR ($44) its way) | $0.28 | price below the UT line 49223 |
| 12-24 23:47 | DOWN | 67¢ | sold @ 49¢ (price above the UT line 49256) | $-2.99 | price below the UT line 49302 |
| 12-24 23:46 | UP | 41¢ | sold @ 33¢ (price below the UT line 49302) | $-2.71 | price above the UT line 49268 |
| 12-24 23:31 | UP | 49¢ | sold @ 80¢ (BTC moved 1 ATR ($56) its way) | $5.62 | price above the UT line 49049 |
| 12-24 23:26 | UP | 40¢ | lost | $-10.42 | price above the UT line 49049 |
| 12-24 23:19 | DOWN | 58¢ | sold @ 87¢ (BTC moved 1 ATR ($63) its way) | $4.50 | price below the UT line 49165 |
| 12-24 23:16 | UP | 51¢ | sold @ 42¢ (price below the UT line 49165) | $-2.38 | price above the UT line 49109 |
| 12-24 23:07 | UP | 78¢ | won | $2.49 | price above the UT line 49058 |
| 12-24 23:01 | DOWN | 43¢ | sold @ 22¢ (price above the UT line 49058) | $-5.51 | price below the UT line 49102 |
| 12-24 22:34 | DOWN | 73¢ | sold @ 94¢ (BTC moved 1 ATR ($93) its way) | $2.49 | price below the UT line 49355 |
| 12-24 22:05 | UP | 61¢ | sold @ 77¢ (BTC moved 1 ATR ($41) its way) | $2.09 | price above the UT line 48553 |
| 12-24 22:03 | DOWN | 63¢ | sold @ 39¢ (price above the UT line 48553) | $-4.10 | price below the UT line 48571 |
| 12-24 21:52 | UP | 75¢ | sold @ 98¢ (BTC moved 1 ATR ($41) its way) | $2.79 | price above the UT line 48480 |
| 12-24 21:51 | DOWN | 58¢ | sold @ 17¢ (price above the UT line 48480) | $-7.43 | price below the UT line 48473 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 00:01 | DOWN | 71¢ | sold @ 75¢ (the candle turned green) | $0.16 | price below the UT line 49194 |
| 12-25 00:01 | DOWN | 67¢ | sold @ 72¢ (the candle turned green) | $0.28 | price below the UT line 49194 |
| 12-24 23:55 | UP | 36¢ | sold @ 34¢ (the candle turned red) | $-1.41 | price above the UT line 49256 |
| 12-24 23:54 | UP | 34¢ | sold @ 28¢ (the candle turned red) | $-2.61 | price above the UT line 49256 |
| 12-24 23:54 | UP | 32¢ | sold @ 31¢ (the candle turned red) | $-1.26 | price above the UT line 49256 |
| 12-24 23:53 | UP | 42¢ | sold @ 28¢ (the candle turned red) | $-3.95 | price above the UT line 49256 |
| 12-24 23:52 | UP | 50¢ | sold @ 43¢ (the candle turned red) | $-2.10 | price above the UT line 49256 |
| 12-24 23:51 | UP | 53¢ | sold @ 48¢ (the candle turned red) | $-1.54 | price above the UT line 49256 |
| 12-24 23:48 | DOWN | 63¢ | sold @ 61¢ (the candle turned green) | $-0.80 | price below the UT line 49302 |
| 12-24 23:48 | DOWN | 61¢ | sold @ 58¢ (the candle turned green) | $-1.03 | price below the UT line 49302 |
| 12-24 23:46 | UP | 40¢ | sold @ 37¢ (the candle turned red) | $-1.58 | price above the UT line 49268 |
| 12-24 23:34 | UP | 40¢ | sold @ 79¢ (the candle turned red) | $9.03 | price above the UT line 49052 |
| 12-24 23:32 | UP | 51¢ | sold @ 48¢ (the candle turned red) | $-1.25 | price above the UT line 49052 |
| 12-24 23:31 | UP | 51¢ | sold @ 45¢ (the candle turned red) | $-1.81 | price above the UT line 49049 |
| 12-24 23:26 | UP | 40¢ | sold @ 36¢ (the candle turned red) | $-1.83 | price above the UT line 49049 |
