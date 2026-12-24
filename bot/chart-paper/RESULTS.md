# 🤖 Chart bot (fake money)

_Updated Thu, 24 Dec 2026 21:32:38 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $500.00 | 0 | 0 | $0.00 |  |
| UT Bot line (1m) | $412.11 | 50 | 16 (32%) | $-77.70 | -16.0% |
| UT 1m, cash out at 1 ATR | $475.87 | 34 | 16 (47%) | $-13.94 | -4.2% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $429.20 | 75 | 18 (24%) | $-70.80 | -9.8% |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 21:31 | DOWN | 62¢ | open |  | price below the UT line 48478 |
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
| 12-24 20:31 | DOWN | 56¢ | sold @ 42¢ (price above the UT line 48306) | $-2.97 | price below the UT line 48345 |
| 12-24 20:19 | UP | 64¢ | sold @ 74¢ (price below the UT line 48372) | $1.04 | price above the UT line 48217 |
| 12-24 20:18 | DOWN | 66¢ | sold @ 36¢ (price above the UT line 48217) | $-4.99 | price below the UT line 48217 |
| 12-24 20:16 | UP | 49¢ | sold @ 34¢ (price below the UT line 48217) | $-3.67 | price above the UT line 48190 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 21:31 | DOWN | 62¢ | open |  | price below the UT line 48478 |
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
| 12-24 20:18 | DOWN | 66¢ | sold @ 36¢ (price above the UT line 48217) | $-4.99 | price below the UT line 48217 |
| 12-24 20:16 | UP | 49¢ | sold @ 34¢ (price below the UT line 48217) | $-3.67 | price above the UT line 48190 |
| 12-24 20:03 | UP | 39¢ | sold @ 53¢ (BTC moved 1 ATR ($49) its way) | $2.64 | price above the UT line 48252 |
| 12-24 20:01 | DOWN | 70¢ | sold @ 81¢ (BTC moved 1 ATR ($45) its way) | $1.17 | price below the UT line 48320 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 21:32 | DOWN | 56¢ | sold @ 51¢ (the candle turned green) | $-1.45 | price below the UT line 48478 |
| 12-24 21:27 | UP | 39¢ | sold @ 16¢ (the candle turned red) | $-6.41 | price above the UT line 48421 |
| 12-24 21:19 | DOWN | 78¢ | sold @ 73¢ (the candle turned green) | $-0.92 | price below the UT line 48491 |
| 12-24 21:18 | DOWN | 75¢ | sold @ 69¢ (the candle turned green) | $-1.16 | price below the UT line 48491 |
| 12-24 21:17 | DOWN | 64¢ | sold @ 67¢ (the candle turned green) | $-0.04 | price below the UT line 48511 |
| 12-24 21:16 | UP | 43¢ | sold @ 41¢ (the candle turned red) | $-1.25 | price above the UT line 48470 |
| 12-24 21:13 | UP | 51¢ | sold @ 2¢ (the candle turned red) | $-9.68 | price above the UT line 48464 |
| 12-24 21:04 | DOWN | 64¢ | sold @ 69¢ (the candle turned green) | $0.27 | price below the UT line 48574 |
| 12-24 21:04 | DOWN | 53¢ | sold @ 54¢ (the candle turned green) | $-0.46 | price below the UT line 48574 |
| 12-24 21:03 | UP | 50¢ | sold @ 44¢ (the candle turned red) | $-1.90 | price above the UT line 48537 |
| 12-24 21:01 | UP | 48¢ | sold @ 36¢ (the candle turned red) | $-3.08 | price above the UT line 48537 |
| 12-24 20:54 | UP | 67¢ | sold @ 100¢ (the candle turned red) | $4.40 | price above the UT line 48375 |
| 12-24 20:53 | UP | 48¢ | sold @ 50¢ (the candle turned red) | $-0.30 | price above the UT line 48359 |
| 12-24 20:52 | UP | 44¢ | sold @ 40¢ (the candle turned red) | $-1.63 | price above the UT line 48343 |
| 12-24 20:52 | UP | 37¢ | sold @ 36¢ (the candle turned red) | $-1.16 | price above the UT line 48343 |
