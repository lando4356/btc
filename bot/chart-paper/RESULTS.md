# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 00:32:57 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $484.52 | 8 | 4 (50%) | $-5.42 | -6.9% |
| UT Bot line (1m) | $371.26 | 76 | 24 (32%) | $-118.75 | -16.1% |
| UT 1m, cash out at 1 ATR | $429.21 | 56 | 25 (45%) | $-60.80 | -11.2% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $366.84 | 135 | 27 (20%) | $-133.16 | -10.2% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 00:31 | UP | 44¢ | open |  | BUY call, TP 49627 SL 48631 |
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
| 12-25 00:31 | DOWN | 57¢ | open |  | price below the UT line 49202 |
| 12-25 00:17 | UP | 71¢ | sold @ 88¢ (price below the UT line 49248) | $2.06 | price above the UT line 49116 |
| 12-25 00:16 | DOWN | 39¢ | sold @ 29¢ (price above the UT line 49116) | $-3.29 | price below the UT line 49152 |
| 12-25 00:11 | UP | 50¢ | sold @ 17¢ (price below the UT line 49196) | $-7.15 | price above the UT line 49158 |
| 12-25 00:10 | DOWN | 69¢ | sold @ 50¢ (price above the UT line 49158) | $-3.12 | price below the UT line 49142 |
| 12-25 00:05 | UP | 37¢ | sold @ 6¢ (price below the UT line 49142) | $-8.93 | price above the UT line 49121 |
| 12-25 00:01 | DOWN | 68¢ | sold @ 63¢ (price above the UT line 49121) | $-1.15 | price below the UT line 49223 |
| 12-24 23:51 | UP | 51¢ | lost | $-10.03 | price above the UT line 49256 |
| 12-24 23:47 | DOWN | 67¢ | sold @ 49¢ (price above the UT line 49256) | $-2.99 | price below the UT line 49302 |
| 12-24 23:46 | UP | 41¢ | sold @ 33¢ (price below the UT line 49302) | $-2.71 | price above the UT line 49268 |
| 12-24 23:31 | UP | 49¢ | sold @ 97¢ (price below the UT line 49301) | $9.20 | price above the UT line 49049 |
| 12-24 23:26 | UP | 40¢ | lost | $-10.42 | price above the UT line 49049 |
| 12-24 23:19 | DOWN | 58¢ | sold @ 60¢ (price above the UT line 49049) | $-0.24 | price below the UT line 49165 |
| 12-24 23:16 | UP | 51¢ | sold @ 42¢ (price below the UT line 49165) | $-2.38 | price above the UT line 49109 |
| 12-24 23:07 | UP | 78¢ | won | $2.49 | price above the UT line 49058 |
| 12-24 23:01 | DOWN | 43¢ | sold @ 22¢ (price above the UT line 49058) | $-5.51 | price below the UT line 49102 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 00:31 | DOWN | 57¢ | open |  | price below the UT line 49202 |
| 12-25 00:17 | UP | 71¢ | sold @ 82¢ (BTC moved 1 ATR ($45) its way) | $1.18 | price above the UT line 49116 |
| 12-25 00:16 | DOWN | 39¢ | sold @ 29¢ (price above the UT line 49116) | $-3.29 | price below the UT line 49152 |
| 12-25 00:11 | UP | 50¢ | sold @ 17¢ (price below the UT line 49196) | $-7.15 | price above the UT line 49158 |
| 12-25 00:10 | DOWN | 69¢ | sold @ 50¢ (price above the UT line 49158) | $-3.12 | price below the UT line 49142 |
| 12-25 00:05 | UP | 37¢ | sold @ 6¢ (price below the UT line 49142) | $-8.93 | price above the UT line 49121 |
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

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 00:32 | DOWN | 54¢ | sold @ 51¢ (the candle turned green) | $-1.18 | price below the UT line 49184 |
| 12-25 00:31 | DOWN | 57¢ | sold @ 52¢ (the candle turned green) | $-1.45 | price below the UT line 49184 |
| 12-25 00:31 | DOWN | 60¢ | sold @ 50¢ (the candle turned green) | $-2.15 | price below the UT line 49184 |
| 12-25 00:17 | UP | 71¢ | sold @ 79¢ (the candle turned red) | $0.74 | price above the UT line 49116 |
| 12-25 00:16 | DOWN | 38¢ | sold @ 34¢ (the candle turned green) | $-1.88 | price below the UT line 49152 |
| 12-25 00:11 | UP | 50¢ | sold @ 33¢ (the candle turned red) | $-4.06 | price above the UT line 49158 |
| 12-25 00:06 | UP | 40¢ | sold @ 30¢ (the candle turned red) | $-3.29 | price above the UT line 49125 |
| 12-25 00:05 | UP | 37¢ | sold @ 32¢ (the candle turned red) | $-2.22 | price above the UT line 49121 |
| 12-25 00:05 | UP | 37¢ | sold @ 36¢ (the candle turned red) | $-1.16 | price above the UT line 49121 |
| 12-25 00:03 | DOWN | 72¢ | sold @ 77¢ (the candle turned green) | $0.29 | price below the UT line 49161 |
| 12-25 00:01 | DOWN | 71¢ | sold @ 75¢ (the candle turned green) | $0.16 | price below the UT line 49194 |
| 12-25 00:01 | DOWN | 67¢ | sold @ 72¢ (the candle turned green) | $0.28 | price below the UT line 49194 |
| 12-24 23:55 | UP | 36¢ | sold @ 34¢ (the candle turned red) | $-1.41 | price above the UT line 49256 |
| 12-24 23:54 | UP | 34¢ | sold @ 28¢ (the candle turned red) | $-2.61 | price above the UT line 49256 |
| 12-24 23:54 | UP | 32¢ | sold @ 31¢ (the candle turned red) | $-1.26 | price above the UT line 49256 |
