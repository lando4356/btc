# 🤖 Chart bot (fake money)

_Updated Thu, 24 Dec 2026 22:32:48 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $489.78 | 0 | 0 | $0.00 |  |
| UT Bot line (1m) | $425.00 | 58 | 20 (34%) | $-64.78 | -11.5% |
| UT 1m, cash out at 1 ATR | $479.17 | 40 | 19 (48%) | $-20.83 | -5.4% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $409.83 | 95 | 19 (20%) | $-90.17 | -9.8% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 22:31 | UP | 52¢ | open |  | BUY call, TP 49627 SL 48631 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 22:31 | UP | 52¢ | open |  | price above the UT line 49271 |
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
| 12-24 21:13 | UP | 51¢ | lost | $-10.03 | price above the UT line 48464 |
| 12-24 21:04 | DOWN | 60¢ | sold @ 96¢ (price above the UT line 48414) | $5.44 | price below the UT line 48574 |
| 12-24 21:01 | UP | 45¢ | sold @ 40¢ (price below the UT line 48574) | $-1.86 | price above the UT line 48537 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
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
| 12-24 20:32 | UP | 58¢ | sold @ 99¢ (BTC moved 1 ATR ($48) its way) | $6.66 | price above the UT line 48306 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 22:32 | UP | 52¢ | sold @ 48¢ (the candle turned red) | $-1.44 | price above the UT line 49308 |
| 12-24 22:31 | UP | 54¢ | sold @ 52¢ (the candle turned red) | $-1.00 | price above the UT line 49308 |
| 12-24 22:16 | UP | 76¢ | sold @ 85¢ (the candle turned red) | $0.88 | price above the UT line 48753 |
| 12-24 22:16 | UP | 34¢ | sold @ 31¢ (the candle turned red) | $-1.77 | price above the UT line 48753 |
| 12-24 22:05 | UP | 61¢ | sold @ 59¢ (the candle turned red) | $-0.87 | price above the UT line 48553 |
| 12-24 22:04 | DOWN | 57¢ | sold @ 56¢ (the candle turned green) | $-0.77 | price below the UT line 48571 |
| 12-24 22:03 | DOWN | 63¢ | sold @ 62¢ (the candle turned green) | $-0.65 | price below the UT line 48571 |
| 12-24 22:01 | UP | 56¢ | sold @ 53¢ (the candle turned red) | $-1.11 | price above the UT line 48539 |
| 12-24 22:01 | UP | 52¢ | sold @ 46¢ (the candle turned red) | $-1.82 | price above the UT line 48539 |
| 12-24 21:51 | DOWN | 58¢ | sold @ 45¢ (the candle turned green) | $-2.80 | price below the UT line 48473 |
| 12-24 21:49 | UP | 73¢ | sold @ 69¢ (the candle turned red) | $-0.90 | price above the UT line 48471 |
| 12-24 21:47 | UP | 76¢ | sold @ 72¢ (the candle turned red) | $-0.88 | price above the UT line 48470 |
| 12-24 21:47 | UP | 73¢ | sold @ 71¢ (the candle turned red) | $-0.63 | price above the UT line 48470 |
| 12-24 21:46 | UP | 76¢ | sold @ 73¢ (the candle turned red) | $-0.74 | price above the UT line 48470 |
| 12-24 21:38 | DOWN | 76¢ | sold @ 71¢ (the candle turned green) | $-1.01 | price below the UT line 48458 |
