# 🤖 Chart bot (fake money)

_Updated Thu, 24 Dec 2026 19:31:53 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $500.00 | 0 | 0 | $0.00 |  |
| UT Bot line (1m) | $451.45 | 24 | 9 (38%) | $-38.36 | -16.5% |
| UT 1m, cash out at 1 ATR | $501.20 | 11 | 6 (55%) | $11.39 | 10.7% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $490.24 | 24 | 8 (33%) | $-9.76 | -4.2% |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 19:31 | DOWN | 62¢ | open |  | price below the UT line 48394 |
| 12-24 19:18 | UP | 56¢ | won | $7.18 | price above the UT line 48384 |
| 12-24 19:31 | UP | 35¢ | sold @ 38¢ (price below the UT line 48394) | $-0.08 | price above the UT line 48405 |
| 12-24 19:16 | DOWN | 53¢ | sold @ 44¢ (price above the UT line 48384) | $-2.26 | price below the UT line 48451 |
| 12-24 19:01 | DOWN | 62¢ | won | $5.81 | price below the UT line 48656 |
| 12-24 18:58 | UP | 63¢ | won | $5.30 | price above the UT line 48572 |
| 12-24 19:01 | UP | 37¢ | sold @ 38¢ (price below the UT line 48656) | $-0.63 | price above the UT line 48593 |
| 12-24 18:54 | DOWN | 70¢ | sold @ 37¢ (price above the UT line 48572) | $-5.06 | price below the UT line 48628 |
| 12-24 18:49 | UP | 54¢ | sold @ 30¢ (price below the UT line 48628) | $-4.91 | price above the UT line 48523 |
| 12-24 18:46 | DOWN | 56¢ | sold @ 46¢ (price above the UT line 48523) | $-2.30 | price below the UT line 48677 |
| 12-24 18:31 | DOWN | 67¢ | won | $4.40 | price below the UT line 48863 |
| 12-24 18:16 | DOWN | 59¢ | won | $6.28 | price below the UT line 49236 |
| 12-24 18:31 | UP | 32¢ | sold @ 33¢ (price below the UT line 48863) | $-0.65 | price above the UT line 48808 |
| 12-24 18:01 | DOWN | 54¢ | sold @ 98¢ (price above the UT line 49159) | $7.57 | price below the UT line 49686 |
| 12-24 17:46 | DOWN | 62¢ | won | $5.81 | price below the UT line 49815 |
| 12-24 17:35 | DOWN | 62¢ | lost | $-10.19 | price below the UT line 49815 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 19:31 | DOWN | 62¢ | open |  | price below the UT line 48394 |
| 12-24 19:18 | UP | 56¢ | won | $7.18 | price above the UT line 48384 |
| 12-24 19:31 | UP | 35¢ | sold @ 38¢ (price below the UT line 48394) | $-0.08 | price above the UT line 48405 |
| 12-24 19:01 | DOWN | 62¢ | sold @ 83¢ (BTC moved 1 ATR ($75) its way) | $2.93 | price below the UT line 48656 |
| 12-24 18:58 | UP | 63¢ | won | $5.30 | price above the UT line 48572 |
| 12-24 19:01 | UP | 37¢ | sold @ 38¢ (price below the UT line 48656) | $-0.63 | price above the UT line 48593 |
| 12-24 18:54 | DOWN | 70¢ | sold @ 37¢ (price above the UT line 48572) | $-5.06 | price below the UT line 48628 |
| 12-24 18:49 | UP | 54¢ | sold @ 30¢ (price below the UT line 48628) | $-4.91 | price above the UT line 48523 |
| 12-24 18:31 | DOWN | 67¢ | sold @ 86¢ (BTC moved 1 ATR ($88) its way) | $2.32 | price below the UT line 48863 |
| 12-24 18:31 | UP | 32¢ | sold @ 33¢ (price below the UT line 48863) | $-0.65 | price above the UT line 48808 |
| 12-24 18:16 | DOWN | 59¢ | sold @ 78¢ (BTC moved 1 ATR ($82) its way) | $2.56 | price below the UT line 49236 |
| 12-24 18:01 | DOWN | 62¢ | sold @ 80¢ (BTC moved 1 ATR ($84) its way) | $2.43 | price below the UT line 49577 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-24 19:25 | UP | 78¢ | sold @ 82¢ (the candle turned red) | $0.20 | price above the UT line 48394 |
| 12-24 19:23 | UP | 62¢ | sold @ 65¢ (the candle turned red) | $-0.05 | price above the UT line 48384 |
| 12-24 19:22 | UP | 58¢ | sold @ 52¢ (the candle turned red) | $-1.61 | price above the UT line 48384 |
| 12-24 19:20 | UP | 57¢ | sold @ 62¢ (the candle turned red) | $0.26 | price above the UT line 48384 |
| 12-24 19:19 | UP | 51¢ | sold @ 49¢ (the candle turned red) | $-1.06 | price above the UT line 48384 |
| 12-24 19:16 | DOWN | 56¢ | sold @ 55¢ (the candle turned green) | $-0.77 | price below the UT line 48446 |
| 12-24 19:16 | DOWN | 56¢ | sold @ 55¢ (the candle turned green) | $-0.77 | price below the UT line 48446 |
| 12-24 19:04 | DOWN | 73¢ | sold @ 79¢ (the candle turned green) | $0.44 | price below the UT line 48626 |
| 12-24 19:03 | DOWN | 71¢ | sold @ 67¢ (the candle turned green) | $-0.99 | price below the UT line 48626 |
| 12-24 19:02 | DOWN | 67¢ | sold @ 66¢ (the candle turned green) | $-0.58 | price below the UT line 48650 |
| 12-24 19:01 | DOWN | 62¢ | sold @ 57¢ (the candle turned green) | $-1.35 | price below the UT line 48656 |
| 12-24 18:56 | DOWN | 78¢ | sold @ 70¢ (the candle turned green) | $-1.29 | price below the UT line 48628 |
| 12-24 18:55 | DOWN | 59¢ | sold @ 57¢ (the candle turned green) | $-0.88 | price below the UT line 48628 |
| 12-24 18:53 | UP | 42¢ | sold @ 38¢ (the candle turned red) | $-1.70 | price above the UT line 48576 |
| 12-24 18:51 | UP | 48¢ | sold @ 56¢ (the candle turned red) | $0.90 | price above the UT line 48576 |
