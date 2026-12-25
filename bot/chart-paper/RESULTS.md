# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 10:05:23 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $496.34 | 41 | 23 (56%) | $-3.66 | -0.9% |
| UT Bot line (1m) | $300.30 | 174 | 58 (33%) | $-189.83 | -11.2% |
| UT 1m, cash out at 1 ATR | $402.30 | 142 | 71 (50%) | $-87.83 | -6.4% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $198.83 | 349 | 69 (20%) | $-301.17 | -8.9% |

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
| 12-25 10:01 | UP | 60¢ | open |  | price above the UT line 50244 |
| 12-25 09:53 | DOWN | 38¢ | sold @ 2¢ (price above the UT line 50209) | $-9.83 | price below the UT line 50350 |
| 12-25 09:46 | UP | 63¢ | sold @ 62¢ (price below the UT line 50350) | $-0.65 | price above the UT line 50161 |
| 12-25 09:35 | UP | 56¢ | won | $7.18 | price above the UT line 50051 |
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

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 10:01 | UP | 60¢ | open |  | price above the UT line 50244 |
| 12-25 09:53 | DOWN | 38¢ | sold @ 65¢ (BTC moved 1 ATR ($72) its way) | $6.17 | price below the UT line 50350 |
| 12-25 09:35 | UP | 56¢ | sold @ 74¢ (BTC moved 1 ATR ($49) its way) | $2.53 | price above the UT line 50051 |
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

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 10:05 | UP | 45¢ | sold @ 43¢ (the candle turned red) | $-1.21 | price above the UT line 50301 |
| 12-25 10:03 | UP | 52¢ | sold @ 52¢ (the candle turned red) | $-0.68 | price above the UT line 50301 |
| 12-25 10:02 | UP | 59¢ | sold @ 55¢ (the candle turned red) | $-1.20 | price above the UT line 50301 |
| 12-25 10:01 | UP | 61¢ | sold @ 56¢ (the candle turned red) | $-1.35 | price above the UT line 50301 |
| 12-25 09:57 | DOWN | 72¢ | sold @ 9¢ (the candle turned green) | $-8.46 | price below the UT line 50262 |
| 12-25 09:56 | DOWN | 76¢ | sold @ 71¢ (the candle turned green) | $-1.01 | price below the UT line 50262 |
| 12-25 09:54 | DOWN | 76¢ | sold @ 78¢ (the candle turned green) | $-0.07 | price below the UT line 50325 |
| 12-25 09:53 | DOWN | 43¢ | sold @ 45¢ (the candle turned green) | $-0.34 | price below the UT line 50350 |
| 12-25 09:53 | DOWN | 39¢ | sold @ 32¢ (the candle turned green) | $-2.56 | price below the UT line 50350 |
| 12-25 09:51 | UP | 77¢ | sold @ 75¢ (the candle turned red) | $-0.55 | price above the UT line 50300 |
| 12-25 09:49 | UP | 75¢ | sold @ 74¢ (the candle turned red) | $-0.49 | price above the UT line 50238 |
| 12-25 09:47 | UP | 64¢ | sold @ 45¢ (the candle turned red) | $-3.36 | price above the UT line 50238 |
| 12-25 09:46 | UP | 62¢ | sold @ 58¢ (the candle turned red) | $-1.19 | price above the UT line 50238 |
| 12-25 09:46 | UP | 65¢ | sold @ 60¢ (the candle turned red) | $-1.25 | price above the UT line 50238 |
| 12-25 09:36 | UP | 75¢ | sold @ 68¢ (the candle turned red) | $-1.29 | price above the UT line 50051 |
