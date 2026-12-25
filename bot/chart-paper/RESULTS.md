# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 13:35:36 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $496.34 | 41 | 23 (56%) | $-3.66 | -0.9% |
| UT Bot line (1m) | $332.45 | 202 | 71 (35%) | $-157.54 | -8.0% |
| UT 1m, cash out at 1 ATR | $406.14 | 165 | 82 (50%) | $-83.85 | -5.2% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $150.39 | 425 | 87 (20%) | $-340.10 | -8.3% |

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
| 12-25 13:31 | UP | 70¢ | open |  | price above the UT line 49474 |
| 12-25 13:16 | DOWN | 65¢ | sold @ 100¢ (price above the UT line 49474) | $5.01 | price below the UT line 49678 |
| 12-25 12:55 | DOWN | 78¢ | won | $2.49 | price below the UT line 50281 |
| 12-25 12:51 | UP | 35¢ | sold @ 15¢ (price below the UT line 50281) | $-6.30 | price above the UT line 50217 |
| 12-25 12:46 | DOWN | 59¢ | sold @ 74¢ (price above the UT line 50217) | $1.90 | price below the UT line 50323 |
| 12-25 12:39 | DOWN | 62¢ | won | $5.81 | price below the UT line 50368 |
| 12-25 12:31 | UP | 43¢ | sold @ 38¢ (price below the UT line 50368) | $-1.93 | price above the UT line 50312 |
| 12-25 12:25 | UP | 34¢ | won | $18.68 | price above the UT line 50200 |
| 12-25 12:16 | DOWN | 71¢ | sold @ 88¢ (price above the UT line 50152) | $2.06 | price below the UT line 50308 |
| 12-25 12:12 | DOWN | 49¢ | won | $9.85 | price below the UT line 50340 |
| 12-25 12:06 | UP | 55¢ | sold @ 51¢ (price below the UT line 50340) | $-1.36 | price above the UT line 50284 |
| 12-25 12:01 | DOWN | 59¢ | sold @ 45¢ (price above the UT line 50284) | $-2.80 | price below the UT line 50345 |
| 12-25 11:51 | UP | 35¢ | won | $17.75 | price above the UT line 50239 |
| 12-25 11:49 | DOWN | 76¢ | sold @ 65¢ (price above the UT line 50239) | $-1.81 | price below the UT line 50275 |
| 12-25 11:46 | UP | 45¢ | sold @ 24¢ (price below the UT line 50275) | $-5.30 | price above the UT line 50274 |
| 12-25 11:31 | DOWN | 42¢ | sold @ 9¢ (price above the UT line 50196) | $-8.13 | price below the UT line 50249 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 13:31 | UP | 70¢ | open |  | price above the UT line 49474 |
| 12-25 13:16 | DOWN | 65¢ | sold @ 99¢ (BTC moved 1 ATR ($95) its way) | $4.84 | price below the UT line 49678 |
| 12-25 12:55 | DOWN | 78¢ | won | $2.49 | price below the UT line 50281 |
| 12-25 12:51 | UP | 35¢ | sold @ 15¢ (price below the UT line 50281) | $-6.30 | price above the UT line 50217 |
| 12-25 12:39 | DOWN | 62¢ | sold @ 95¢ (BTC moved 1 ATR ($37) its way) | $4.95 | price below the UT line 50368 |
| 12-25 12:25 | UP | 34¢ | sold @ 80¢ (BTC moved 1 ATR ($38) its way) | $12.55 | price above the UT line 50200 |
| 12-25 12:12 | DOWN | 49¢ | sold @ 100¢ (BTC moved 1 ATR ($35) its way) | $9.85 | price below the UT line 50340 |
| 12-25 12:06 | UP | 55¢ | sold @ 69¢ (BTC moved 1 ATR ($37) its way) | $1.93 | price above the UT line 50284 |
| 12-25 12:01 | DOWN | 59¢ | sold @ 62¢ (BTC moved 1 ATR ($36) its way) | $-0.07 | price below the UT line 50345 |
| 12-25 11:51 | UP | 35¢ | sold @ 61¢ (BTC moved 1 ATR ($40) its way) | $6.36 | price above the UT line 50239 |
| 12-25 11:49 | DOWN | 76¢ | sold @ 65¢ (price above the UT line 50239) | $-1.81 | price below the UT line 50275 |
| 12-25 11:46 | UP | 45¢ | sold @ 24¢ (price below the UT line 50275) | $-5.30 | price above the UT line 50274 |
| 12-25 11:31 | DOWN | 42¢ | sold @ 9¢ (price above the UT line 50196) | $-8.13 | price below the UT line 50249 |
| 12-25 11:17 | UP | 75¢ | sold @ 94¢ (BTC moved 1 ATR ($70) its way) | $2.23 | price above the UT line 50134 |
| 12-25 11:01 | DOWN | 48¢ | sold @ 64¢ (BTC moved 1 ATR ($61) its way) | $2.52 | price below the UT line 50453 |
| 12-25 10:53 | UP | 47¢ | sold @ 4¢ (price below the UT line 50499) | $-9.46 | price above the UT line 50487 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 13:35 | UP | 78¢ | open |  | price above the UT line 49557 |
| 12-25 13:33 | UP | 67¢ | sold @ 65¢ (the candle turned red) | $-0.73 | price above the UT line 49557 |
| 12-25 13:32 | UP | 56¢ | sold @ 60¢ (the candle turned red) | $0.09 | price above the UT line 49557 |
| 12-25 13:32 | UP | 57¢ | sold @ 54¢ (the candle turned red) | $-1.11 | price above the UT line 49557 |
| 12-25 13:21 | DOWN | 73¢ | sold @ 70¢ (the candle turned green) | $-0.77 | price below the UT line 49569 |
| 12-25 13:21 | DOWN | 70¢ | sold @ 71¢ (the candle turned green) | $-0.28 | price below the UT line 49569 |
| 12-25 13:19 | DOWN | 77¢ | sold @ 71¢ (the candle turned green) | $-1.05 | price below the UT line 49569 |
| 12-25 13:18 | DOWN | 77¢ | sold @ 77¢ (the candle turned green) | $-0.30 | price below the UT line 49569 |
| 12-25 13:16 | DOWN | 66¢ | sold @ 65¢ (the candle turned green) | $-0.63 | price below the UT line 49644 |
| 12-25 12:53 | UP | 35¢ | sold @ 30¢ (the candle turned red) | $-2.27 | price above the UT line 50250 |
| 12-25 12:51 | UP | 35¢ | sold @ 39¢ (the candle turned red) | $0.20 | price above the UT line 50217 |
| 12-25 12:47 | DOWN | 77¢ | sold @ 79¢ (the candle turned green) | $-0.05 | price below the UT line 50277 |
| 12-25 12:46 | DOWN | 76¢ | sold @ 67¢ (the candle turned green) | $-1.55 | price below the UT line 50307 |
| 12-25 12:46 | DOWN | 62¢ | sold @ 56¢ (the candle turned green) | $-1.51 | price below the UT line 50307 |
| 12-25 12:42 | DOWN | 70¢ | sold @ 94¢ (the candle turned green) | $3.09 | price below the UT line 50359 |
| 12-25 12:40 | DOWN | 69¢ | sold @ 57¢ (the candle turned green) | $-2.14 | price below the UT line 50368 |
