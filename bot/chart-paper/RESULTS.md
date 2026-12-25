# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 09:35:21 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $496.34 | 41 | 23 (56%) | $-3.66 | -0.9% |
| UT Bot line (1m) | $303.65 | 171 | 57 (33%) | $-186.53 | -11.2% |
| UT 1m, cash out at 1 ATR | $393.65 | 140 | 69 (49%) | $-96.53 | -7.1% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $223.84 | 334 | 69 (21%) | $-276.16 | -8.5% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 08:16 | UP | 60¢ | sold @ 23¢ (SL line touched) | $-6.39 | BUY call, TP 50793 SL 49662 |
| 12-25 08:01 | UP | 33¢ | lost | $-10.37 | BUY call, TP 50793 SL 49662 |
| 12-25 07:46 | UP | 76¢ | sold @ 99¢ (TP line touched) | $2.81 | BUY call, TP 50148 SL 49328 |
| 12-25 07:31 | UP | 73¢ | won | $3.33 | BUY call, TP 50148 SL 49328 |
| 12-25 07:16 | UP | 50¢ | lost | $-10.35 | BUY call, TP 50148 SL 49328 |
| 12-25 07:01 | UP | 40¢ | won | $14.58 | BUY call, TP 50148 SL 49328 |
| 12-25 06:46 | UP | 62¢ | won | $5.81 | BUY call, TP 50148 SL 49328 |
| 12-25 06:31 | UP | 55¢ | lost | $-10.22 | BUY call, TP 50148 SL 49328 |
| 12-25 06:16 | UP | 59¢ | won | $6.28 | BUY call, TP 50148 SL 49328 |
| 12-25 06:01 | UP | 68¢ | won | $4.26 | BUY call, TP 50148 SL 49328 |
| 12-25 05:46 | UP | 49¢ | lost | $-10.15 | BUY call, TP 50148 SL 49328 |
| 12-25 05:31 | UP | 64¢ | won | $5.15 | BUY call, TP 50148 SL 49328 |
| 12-25 05:22 | UP | 78¢ | won | $2.49 | BUY call, TP 50148 SL 49328 |
| 12-25 05:16 | UP | 55¢ | sold @ 83¢ (TP line touched) | $4.54 | BUY call, TP 49627 SL 48631 |
| 12-25 05:01 | UP | 33¢ | won | $19.63 | BUY call, TP 49627 SL 48631 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 09:35 | UP | 56¢ | open |  | price above the UT line 50051 |
| 12-25 09:33 | DOWN | 49¢ | sold @ 44¢ (price above the UT line 50051) | $-1.70 | price below the UT line 50079 |
| 12-25 09:31 | UP | 61¢ | sold @ 51¢ (price below the UT line 50079) | $-2.15 | price above the UT line 50024 |
| 12-25 09:18 | UP | 64¢ | sold @ 89¢ (price below the UT line 50033) | $3.39 | price above the UT line 49962 |
| 12-25 09:16 | DOWN | 40¢ | sold @ 36¢ (price above the UT line 49962) | $-1.83 | price below the UT line 50007 |
| 12-25 09:12 | UP | 33¢ | lost | $-10.37 | price above the UT line 49929 |
| 12-25 09:02 | DOWN | 71¢ | sold @ 96¢ (price above the UT line 49929) | $3.25 | price below the UT line 50027 |
| 12-25 09:01 | UP | 36¢ | sold @ 29¢ (price below the UT line 50027) | $-2.72 | price above the UT line 50006 |
| 12-25 08:46 | UP | 53¢ | won | $8.14 | price above the UT line 49829 |
| 12-25 08:34 | DOWN | 42¢ | sold @ 4¢ (price above the UT line 49799) | $-9.21 | price below the UT line 49848 |
| 12-25 08:31 | UP | 71¢ | sold @ 58¢ (price below the UT line 49848) | $-2.27 | price above the UT line 49740 |
| 12-25 08:26 | UP | 61¢ | won | $5.97 | price above the UT line 49653 |
| 12-25 08:19 | DOWN | 74¢ | sold @ 39¢ (price above the UT line 49653) | $-4.95 | price below the UT line 49685 |
| 12-25 08:17 | UP | 68¢ | sold @ 26¢ (price below the UT line 49685) | $-6.29 | price above the UT line 49702 |
| 12-25 08:16 | DOWN | 41¢ | sold @ 32¢ (price above the UT line 49702) | $-2.94 | price below the UT line 49774 |
| 12-25 08:02 | UP | 43¢ | lost | $-10.29 | price above the UT line 49751 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 09:35 | UP | 56¢ | open |  | price above the UT line 50051 |
| 12-25 09:33 | DOWN | 49¢ | sold @ 44¢ (price above the UT line 50051) | $-1.70 | price below the UT line 50079 |
| 12-25 09:31 | UP | 61¢ | sold @ 71¢ (BTC moved 1 ATR ($43) its way) | $1.09 | price above the UT line 50024 |
| 12-25 09:18 | UP | 64¢ | sold @ 95¢ (BTC moved 1 ATR ($50) its way) | $4.35 | price above the UT line 49962 |
| 12-25 09:16 | DOWN | 40¢ | sold @ 36¢ (price above the UT line 49962) | $-1.83 | price below the UT line 50007 |
| 12-25 09:12 | UP | 33¢ | lost | $-10.37 | price above the UT line 49929 |
| 12-25 09:02 | DOWN | 71¢ | sold @ 99¢ (BTC moved 1 ATR ($55) its way) | $3.70 | price below the UT line 50027 |
| 12-25 08:46 | UP | 53¢ | sold @ 76¢ (BTC moved 1 ATR ($54) its way) | $3.59 | price above the UT line 49829 |
| 12-25 08:34 | DOWN | 42¢ | sold @ 4¢ (price above the UT line 49799) | $-9.21 | price below the UT line 49848 |
| 12-25 08:31 | UP | 71¢ | sold @ 58¢ (price below the UT line 49848) | $-2.27 | price above the UT line 49740 |
| 12-25 08:26 | UP | 61¢ | won | $5.97 | price above the UT line 49653 |
| 12-25 08:19 | DOWN | 74¢ | sold @ 39¢ (price above the UT line 49653) | $-4.95 | price below the UT line 49685 |
| 12-25 08:17 | UP | 68¢ | sold @ 26¢ (price below the UT line 49685) | $-6.29 | price above the UT line 49702 |
| 12-25 08:16 | DOWN | 41¢ | sold @ 32¢ (price above the UT line 49702) | $-2.94 | price below the UT line 49774 |
| 12-25 08:02 | UP | 43¢ | lost | $-10.29 | price above the UT line 49751 |
| 12-25 08:01 | DOWN | 78¢ | sold @ 57¢ (price above the UT line 49751) | $-2.88 | price below the UT line 49846 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 09:34 | DOWN | 55¢ | sold @ 44¢ (the candle turned green) | $-2.62 | price below the UT line 50079 |
| 12-25 09:32 | UP | 60¢ | sold @ 58¢ (the candle turned red) | $-0.87 | price above the UT line 50046 |
| 12-25 09:31 | UP | 70¢ | sold @ 59¢ (the candle turned red) | $-1.99 | price above the UT line 50046 |
| 12-25 09:24 | UP | 77¢ | sold @ 77¢ (the candle turned red) | $-0.30 | price above the UT line 49968 |
| 12-25 09:24 | UP | 78¢ | sold @ 77¢ (the candle turned red) | $-0.42 | price above the UT line 49968 |
| 12-25 09:23 | UP | 74¢ | sold @ 70¢ (the candle turned red) | $-0.90 | price above the UT line 49968 |
| 12-25 09:22 | UP | 71¢ | sold @ 69¢ (the candle turned red) | $-0.70 | price above the UT line 49962 |
| 12-25 09:21 | UP | 70¢ | sold @ 62¢ (the candle turned red) | $-1.57 | price above the UT line 49962 |
| 12-25 09:20 | UP | 67¢ | sold @ 63¢ (the candle turned red) | $-1.01 | price above the UT line 49962 |
| 12-25 09:19 | UP | 65¢ | sold @ 62¢ (the candle turned red) | $-0.94 | price above the UT line 49962 |
| 12-25 09:18 | UP | 64¢ | sold @ 63¢ (the candle turned red) | $-0.65 | price above the UT line 49962 |
| 12-25 09:17 | DOWN | 42¢ | sold @ 37¢ (the candle turned green) | $-1.93 | price below the UT line 50007 |
| 12-25 09:12 | UP | 33¢ | sold @ 18¢ (the candle turned red) | $-5.28 | price above the UT line 49929 |
| 12-25 09:04 | DOWN | 69¢ | sold @ 79¢ (the candle turned green) | $1.02 | price below the UT line 50027 |
| 12-25 09:03 | DOWN | 72¢ | sold @ 67¢ (the candle turned green) | $-1.05 | price below the UT line 50027 |
