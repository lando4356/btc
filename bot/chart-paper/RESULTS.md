# 🤖 Chart bot (fake money)

_Updated Thu, 24 Dec 2026 23:02:50 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $492.57 | 2 | 1 (50%) | $2.72 | 13.9% |
| UT Bot line (1m) | $415.13 | 61 | 21 (34%) | $-74.58 | -12.6% |
| UT 1m, cash out at 1 ATR | $471.37 | 41 | 20 (49%) | $-18.34 | -4.6% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $404.68 | 101 | 21 (21%) | $-95.32 | -9.7% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 23:01 | UP | 58¢ | open |  | BUY call, TP 49627 SL 48631 |
| 12-24 22:46 | UP | 42¢ | won | $12.94 | BUY call, TP 49627 SL 48631 |
| 12-24 22:31 | UP | 52¢ | lost | $-10.22 | BUY call, TP 49627 SL 48631 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 23:01 | DOWN | 43¢ | open |  | price below the UT line 49102 |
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
| 12-24 21:31 | DOWN | 62¢ | won | $5.81 | price below the UT line 48478 |
| 12-24 21:27 | UP | 39¢ | lost | $-10.17 | price above the UT line 48421 |
| 12-24 21:31 | UP | 38¢ | sold @ 38¢ (price below the UT line 48478) | $-0.86 | price above the UT line 48447 |
| 12-24 21:17 | DOWN | 64¢ | sold @ 84¢ (price above the UT line 48421) | $2.60 | price below the UT line 48511 |
| 12-24 21:16 | UP | 43¢ | sold @ 36¢ (price below the UT line 48511) | $-2.39 | price above the UT line 48470 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 23:01 | DOWN | 43¢ | open |  | price below the UT line 49102 |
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
| 12-24 21:16 | UP | 43¢ | sold @ 36¢ (price below the UT line 48511) | $-2.39 | price above the UT line 48470 |
| 12-24 21:13 | UP | 51¢ | lost | $-10.03 | price above the UT line 48464 |
| 12-24 21:04 | DOWN | 60¢ | sold @ 77¢ (BTC moved 1 ATR ($45) its way) | $2.25 | price below the UT line 48574 |
| 12-24 20:52 | UP | 37¢ | sold @ 60¢ (BTC moved 1 ATR ($35) its way) | $5.30 | price above the UT line 48343 |
| 12-24 20:49 | DOWN | 73¢ | sold @ 63¢ (price above the UT line 48343) | $-1.70 | price below the UT line 48372 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 23:02 | DOWN | 40¢ | sold @ 33¢ (the candle turned green) | $-2.56 | price below the UT line 49102 |
| 12-24 23:01 | DOWN | 46¢ | sold @ 40¢ (the candle turned green) | $-1.99 | price below the UT line 49102 |
| 12-24 22:49 | DOWN | 51¢ | sold @ 59¢ (the candle turned green) | $0.85 | price below the UT line 48935 |
| 12-24 22:47 | DOWN | 57¢ | sold @ 62¢ (the candle turned green) | $0.26 | price below the UT line 48950 |
| 12-24 22:46 | DOWN | 61¢ | sold @ 58¢ (the candle turned green) | $-1.03 | price below the UT line 48950 |
| 12-24 22:34 | DOWN | 77¢ | sold @ 74¢ (the candle turned green) | $-0.68 | price below the UT line 49355 |
| 12-24 22:32 | UP | 52¢ | sold @ 48¢ (the candle turned red) | $-1.44 | price above the UT line 49308 |
| 12-24 22:31 | UP | 54¢ | sold @ 52¢ (the candle turned red) | $-1.00 | price above the UT line 49308 |
| 12-24 22:16 | UP | 76¢ | sold @ 85¢ (the candle turned red) | $0.88 | price above the UT line 48753 |
| 12-24 22:16 | UP | 34¢ | sold @ 31¢ (the candle turned red) | $-1.77 | price above the UT line 48753 |
| 12-24 22:05 | UP | 61¢ | sold @ 59¢ (the candle turned red) | $-0.87 | price above the UT line 48553 |
| 12-24 22:04 | DOWN | 57¢ | sold @ 56¢ (the candle turned green) | $-0.77 | price below the UT line 48571 |
| 12-24 22:03 | DOWN | 63¢ | sold @ 62¢ (the candle turned green) | $-0.65 | price below the UT line 48571 |
| 12-24 22:01 | UP | 56¢ | sold @ 53¢ (the candle turned red) | $-1.11 | price above the UT line 48539 |
| 12-24 22:01 | UP | 52¢ | sold @ 46¢ (the candle turned red) | $-1.82 | price above the UT line 48539 |
