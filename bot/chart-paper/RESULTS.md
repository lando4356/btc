# 🤖 Chart bot (fake money)

_Updated Sat, 26 Dec 2026 05:38:53 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $482.78 | 75 | 40 (53%) | $-17.22 | -2.4% |
| UT Bot line (1m) | $125.63 | 365 | 125 (34%) | $-364.38 | -10.3% |
| UT 1m, cash out at 1 ATR | $227.02 | 314 | 146 (46%) | $-272.98 | -8.9% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $8.54 ⚠ out of money, no more bets | 567 | 105 (19%) | $-491.46 | -8.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 04:16 | DOWN | 63¢ | sold @ 93¢ (TP line touched) | $4.18 | SELL call, TP 48744 SL 49706 |
| 12-26 04:01 | DOWN | 44¢ | won | $11.94 | SELL call, TP 48744 SL 49706 |
| 12-26 03:46 | DOWN | 43¢ | won | $12.71 | SELL call, TP 48744 SL 49706 |
| 12-26 03:31 | DOWN | 47¢ | lost | $-10.24 | SELL call, TP 48744 SL 49706 |
| 12-26 03:16 | DOWN | 50¢ | lost | $-10.35 | SELL call, TP 48744 SL 49706 |
| 12-26 03:01 | DOWN | 45¢ | won | $11.71 | SELL call, TP 48941 SL 49835 |
| 12-25 21:16 | UP | 57¢ | won | $7.01 | BUY call, TP 49739 SL 49226 |
| 12-25 21:01 | DOWN | 36¢ | sold @ 4¢ (BUY call, TP 49739 SL 49226) | $-9.16 | SELL call, TP 49037 SL 49483 |
| 12-25 20:46 | DOWN | 47¢ | won | $10.76 | SELL call, TP 49037 SL 49483 |
| 12-25 20:31 | DOWN | 71¢ | lost | $-10.15 | SELL call, TP 49037 SL 49483 |
| 12-25 20:16 | DOWN | 77¢ | won | $2.61 | SELL call, TP 48963 SL 49589 |
| 12-25 20:01 | DOWN | 40¢ | won | $14.58 | SELL call, TP 48963 SL 49589 |
| 12-25 19:46 | DOWN | 57¢ | lost | $-9.99 | SELL call, TP 48963 SL 49589 |
| 12-25 19:31 | DOWN | 39¢ | lost | $-10.17 | SELL call, TP 48963 SL 49589 |
| 12-25 19:16 | DOWN | 38¢ | lost | $-10.31 | SELL call, TP 48963 SL 49589 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 05:36 | UP | 57¢ | open |  | price above the UT line 48915 |
| 12-26 05:34 | DOWN | 67¢ | sold @ 43¢ (price above the UT line 48915) | $-3.83 | price below the UT line 48928 |
| 12-26 05:31 | UP | 45¢ | sold @ 33¢ (price below the UT line 48928) | $-3.38 | price above the UT line 48907 |
| 12-26 05:27 | DOWN | 70¢ | sold @ 4¢ (price above the UT line 48906) | $-9.49 | price below the UT line 48925 |
| 12-26 05:21 | UP | 65¢ | sold @ 30¢ (price below the UT line 48925) | $-5.72 | price above the UT line 48919 |
| 12-26 05:16 | DOWN | 42¢ | sold @ 35¢ (price above the UT line 48919) | $-2.38 | price below the UT line 48943 |
| 12-26 05:06 | DOWN | 70¢ | won | $3.99 | price below the UT line 49040 |
| 12-26 05:01 | UP | 40¢ | sold @ 30¢ (price below the UT line 49040) | $-3.29 | price above the UT line 49015 |
| 12-26 04:52 | UP | 76¢ | won | $2.95 | price above the UT line 48904 |
| 12-26 04:46 | DOWN | 44¢ | sold @ 24¢ (price above the UT line 48904) | $-5.07 | price below the UT line 48924 |
| 12-26 04:31 | UP | 66¢ | won | $4.86 | price above the UT line 48788 |
| 12-26 04:17 | DOWN | 71¢ | sold @ 100¢ (price above the UT line 48752) | $3.85 | price below the UT line 48879 |
| 12-26 04:16 | UP | 38¢ | sold @ 29¢ (price below the UT line 48879) | $-3.15 | price above the UT line 48825 |
| 12-26 04:04 | DOWN | 67¢ | sold @ 100¢ (price above the UT line 48825) | $4.40 | price below the UT line 48991 |
| 12-26 04:01 | UP | 57¢ | sold @ 33¢ (price below the UT line 48991) | $-4.65 | price above the UT line 48888 |
| 12-26 03:46 | UP | 61¢ | sold @ 9¢ (price below the UT line 49324) | $-8.69 | price above the UT line 49438 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 05:36 | UP | 57¢ | sold @ 72¢ (BTC moved 1 ATR ($29) its way) | $2.01 | price above the UT line 48915 |
| 12-26 05:34 | DOWN | 67¢ | sold @ 43¢ (price above the UT line 48915) | $-3.83 | price below the UT line 48928 |
| 12-26 05:31 | UP | 45¢ | sold @ 33¢ (price below the UT line 48928) | $-3.38 | price above the UT line 48907 |
| 12-26 05:27 | DOWN | 70¢ | sold @ 4¢ (price above the UT line 48906) | $-9.49 | price below the UT line 48925 |
| 12-26 05:21 | UP | 65¢ | sold @ 85¢ (BTC moved 1 ATR ($29) its way) | $2.62 | price above the UT line 48919 |
| 12-26 05:06 | DOWN | 70¢ | sold @ 94¢ (BTC moved 1 ATR ($37) its way) | $3.09 | price below the UT line 49040 |
| 12-26 04:52 | UP | 76¢ | sold @ 94¢ (BTC moved 1 ATR ($35) its way) | $2.11 | price above the UT line 48904 |
| 12-26 04:46 | DOWN | 44¢ | sold @ 24¢ (price above the UT line 48904) | $-5.07 | price below the UT line 48924 |
| 12-26 04:31 | UP | 66¢ | sold @ 80¢ (BTC moved 1 ATR ($59) its way) | $1.69 | price above the UT line 48788 |
| 12-26 04:17 | DOWN | 71¢ | sold @ 95¢ (BTC moved 1 ATR ($75) its way) | $3.10 | price below the UT line 48879 |
| 12-26 04:16 | UP | 38¢ | sold @ 29¢ (price below the UT line 48879) | $-3.15 | price above the UT line 48825 |
| 12-26 04:04 | DOWN | 67¢ | sold @ 88¢ (BTC moved 1 ATR ($90) its way) | $2.61 | price below the UT line 48991 |
| 12-26 04:01 | UP | 57¢ | sold @ 33¢ (price below the UT line 48991) | $-4.65 | price above the UT line 48888 |
| 12-26 03:46 | UP | 61¢ | sold @ 9¢ (price below the UT line 49324) | $-8.69 | price above the UT line 49438 |
| 12-26 03:46 | DOWN | 43¢ | sold @ 39¢ (price above the UT line 49438) | $-1.71 | price below the UT line 49466 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 18:55 | UP | 61¢ | sold @ 48¢ (the candle turned red) | $-2.63 | price above the UT line 49437 |
| 12-25 18:54 | UP | 62¢ | sold @ 49¢ (the candle turned red) | $-2.63 | price above the UT line 49437 |
| 12-25 18:53 | UP | 52¢ | sold @ 46¢ (the candle turned red) | $-1.82 | price above the UT line 49428 |
| 12-25 18:51 | DOWN | 64¢ | sold @ 61¢ (the candle turned green) | $-0.95 | price below the UT line 49443 |
| 12-25 18:50 | DOWN | 74¢ | sold @ 62¢ (the candle turned green) | $-1.96 | price below the UT line 49443 |
| 12-25 18:49 | DOWN | 70¢ | sold @ 65¢ (the candle turned green) | $-1.14 | price below the UT line 49443 |
| 12-25 18:48 | DOWN | 68¢ | sold @ 62¢ (the candle turned green) | $-1.30 | price below the UT line 49451 |
| 12-25 18:48 | DOWN | 65¢ | sold @ 61¢ (the candle turned green) | $-1.09 | price below the UT line 49451 |
| 12-25 18:47 | UP | 44¢ | sold @ 43¢ (the candle turned red) | $-0.98 | price above the UT line 49431 |
| 12-25 18:46 | UP | 55¢ | sold @ 49¢ (the candle turned red) | $-1.72 | price above the UT line 49431 |
| 12-25 18:39 | DOWN | 70¢ | sold @ 81¢ (the candle turned green) | $1.17 | price below the UT line 49454 |
| 12-25 18:38 | UP | 41¢ | sold @ 33¢ (the candle turned red) | $-2.71 | price above the UT line 49438 |
| 12-25 18:37 | UP | 47¢ | sold @ 45¢ (the candle turned red) | $-1.16 | price above the UT line 49438 |
| 12-25 18:36 | UP | 60¢ | sold @ 55¢ (the candle turned red) | $-1.35 | price above the UT line 49438 |
| 12-25 18:35 | UP | 64¢ | sold @ 57¢ (the candle turned red) | $-1.56 | price above the UT line 49437 |
