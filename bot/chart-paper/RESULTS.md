# 🤖 Chart bot (fake money)

_Updated Thu, 24 Dec 2026 22:02:45 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $500.00 | 0 | 0 | $0.00 |  |
| UT Bot line (1m) | $409.37 | 54 | 18 (33%) | $-80.93 | -15.4% |
| UT 1m, cash out at 1 ATR | $481.18 | 38 | 18 (47%) | $-18.82 | -5.1% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $415.45 | 88 | 18 (20%) | $-84.55 | -9.9% |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 22:01 | UP | 63¢ | open |  | price above the UT line 48532 |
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
| 12-24 20:52 | UP | 37¢ | won | $16.56 | price above the UT line 48343 |
| 12-24 20:49 | DOWN | 73¢ | sold @ 63¢ (price above the UT line 48343) | $-1.70 | price below the UT line 48372 |
| 12-24 20:46 | UP | 35¢ | sold @ 27¢ (price below the UT line 48372) | $-3.08 | price above the UT line 48370 |
| 12-24 20:32 | UP | 58¢ | won | $6.85 | price above the UT line 48306 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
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
| 12-24 20:31 | DOWN | 56¢ | sold @ 42¢ (price above the UT line 48306) | $-2.97 | price below the UT line 48345 |
| 12-24 20:19 | UP | 64¢ | sold @ 78¢ (BTC moved 1 ATR ($47) its way) | $1.66 | price above the UT line 48217 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 22:01 | UP | 56¢ | sold @ 53¢ (the candle turned red) | $-1.11 | price above the UT line 48539 |
| 12-24 22:01 | UP | 52¢ | sold @ 46¢ (the candle turned red) | $-1.82 | price above the UT line 48539 |
| 12-24 21:51 | DOWN | 58¢ | sold @ 45¢ (the candle turned green) | $-2.80 | price below the UT line 48473 |
| 12-24 21:49 | UP | 73¢ | sold @ 69¢ (the candle turned red) | $-0.90 | price above the UT line 48471 |
| 12-24 21:47 | UP | 76¢ | sold @ 72¢ (the candle turned red) | $-0.88 | price above the UT line 48470 |
| 12-24 21:47 | UP | 73¢ | sold @ 71¢ (the candle turned red) | $-0.63 | price above the UT line 48470 |
| 12-24 21:46 | UP | 76¢ | sold @ 73¢ (the candle turned red) | $-0.74 | price above the UT line 48470 |
| 12-24 21:38 | DOWN | 76¢ | sold @ 71¢ (the candle turned green) | $-1.01 | price below the UT line 48458 |
| 12-24 21:36 | DOWN | 78¢ | sold @ 77¢ (the candle turned green) | $-0.42 | price below the UT line 48458 |
| 12-24 21:35 | DOWN | 75¢ | sold @ 73¢ (the candle turned green) | $-0.62 | price below the UT line 48478 |
| 12-24 21:34 | DOWN | 60¢ | sold @ 59¢ (the candle turned green) | $-0.71 | price below the UT line 48478 |
| 12-24 21:34 | DOWN | 57¢ | sold @ 57¢ (the candle turned green) | $-0.60 | price below the UT line 48478 |
| 12-24 21:32 | DOWN | 60¢ | sold @ 54¢ (the candle turned green) | $-1.51 | price below the UT line 48478 |
| 12-24 21:32 | DOWN | 56¢ | sold @ 51¢ (the candle turned green) | $-1.45 | price below the UT line 48478 |
| 12-24 21:27 | UP | 39¢ | sold @ 16¢ (the candle turned red) | $-6.41 | price above the UT line 48421 |
