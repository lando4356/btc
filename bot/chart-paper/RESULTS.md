# 🤖 Chart bot (fake money)

_Updated Thu, 24 Dec 2026 23:32:52 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $489.39 | 4 | 2 (50%) | $-0.46 | -1.2% |
| UT Bot line (1m) | $399.21 | 66 | 22 (33%) | $-90.64 | -14.1% |
| UT 1m, cash out at 1 ATR | $460.19 | 46 | 22 (48%) | $-29.66 | -6.6% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $390.01 | 113 | 22 (19%) | $-109.99 | -10.0% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 23:31 | UP | 49¢ | open |  | BUY call, TP 49627 SL 48631 |
| 12-24 23:16 | UP | 51¢ | lost | $-10.03 | BUY call, TP 49627 SL 48631 |
| 12-24 23:01 | UP | 58¢ | won | $6.85 | BUY call, TP 49627 SL 48631 |
| 12-24 22:46 | UP | 42¢ | won | $12.94 | BUY call, TP 49627 SL 48631 |
| 12-24 22:31 | UP | 52¢ | lost | $-10.22 | BUY call, TP 49627 SL 48631 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 23:31 | UP | 49¢ | open |  | price above the UT line 49049 |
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
| 12-24 22:01 | UP | 63¢ | sold @ 37¢ (price below the UT line 48571) | $-4.40 | price above the UT line 48532 |
| 12-24 21:52 | UP | 75¢ | won | $3.07 | price above the UT line 48480 |
| 12-24 21:51 | DOWN | 58¢ | sold @ 17¢ (price above the UT line 48480) | $-7.43 | price below the UT line 48473 |
| 12-24 21:46 | UP | 78¢ | sold @ 42¢ (price below the UT line 48473) | $-4.68 | price above the UT line 48416 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 23:31 | UP | 49¢ | open |  | price above the UT line 49049 |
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
| 12-24 21:46 | UP | 78¢ | sold @ 42¢ (price below the UT line 48473) | $-4.68 | price above the UT line 48416 |
| 12-24 21:31 | DOWN | 62¢ | sold @ 92¢ (BTC moved 1 ATR ($38) its way) | $4.44 | price below the UT line 48478 |
| 12-24 21:27 | UP | 39¢ | lost | $-10.17 | price above the UT line 48421 |
| 12-24 21:31 | UP | 38¢ | sold @ 38¢ (price below the UT line 48478) | $-0.86 | price above the UT line 48447 |
| 12-24 21:17 | DOWN | 64¢ | sold @ 87¢ (BTC moved 1 ATR ($42) its way) | $3.08 | price below the UT line 48511 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 23:32 | UP | 51¢ | sold @ 48¢ (the candle turned red) | $-1.25 | price above the UT line 49052 |
| 12-24 23:31 | UP | 51¢ | sold @ 45¢ (the candle turned red) | $-1.81 | price above the UT line 49049 |
| 12-24 23:26 | UP | 40¢ | sold @ 36¢ (the candle turned red) | $-1.83 | price above the UT line 49049 |
| 12-24 23:23 | DOWN | 78¢ | sold @ 76¢ (the candle turned green) | $-0.55 | price below the UT line 49120 |
| 12-24 23:22 | DOWN | 59¢ | sold @ 76¢ (the candle turned green) | $2.23 | price below the UT line 49138 |
| 12-24 23:21 | DOWN | 53¢ | sold @ 54¢ (the candle turned green) | $-0.46 | price below the UT line 49138 |
| 12-24 23:20 | DOWN | 66¢ | sold @ 43¢ (the candle turned green) | $-3.95 | price below the UT line 49138 |
| 12-24 23:19 | DOWN | 58¢ | sold @ 61¢ (the candle turned green) | $-0.07 | price below the UT line 49165 |
| 12-24 23:16 | UP | 57¢ | sold @ 50¢ (the candle turned red) | $-1.79 | price above the UT line 49109 |
| 12-24 23:16 | UP | 55¢ | sold @ 53¢ (the candle turned red) | $-1.00 | price above the UT line 49109 |
| 12-24 23:04 | DOWN | 40¢ | sold @ 41¢ (the candle turned green) | $-0.60 | price below the UT line 49102 |
| 12-24 23:03 | DOWN | 45¢ | sold @ 32¢ (the candle turned green) | $-3.59 | price below the UT line 49102 |
| 12-24 23:02 | DOWN | 40¢ | sold @ 33¢ (the candle turned green) | $-2.56 | price below the UT line 49102 |
| 12-24 23:01 | DOWN | 46¢ | sold @ 40¢ (the candle turned green) | $-1.99 | price below the UT line 49102 |
| 12-24 22:49 | DOWN | 51¢ | sold @ 59¢ (the candle turned green) | $0.85 | price below the UT line 48935 |
