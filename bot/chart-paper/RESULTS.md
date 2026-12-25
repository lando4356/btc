# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 08:35:12 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $496.34 | 41 | 23 (56%) | $-3.66 | -0.9% |
| UT Bot line (1m) | $316.61 | 162 | 54 (33%) | $-173.33 | -11.0% |
| UT 1m, cash out at 1 ATR | $403.79 | 132 | 65 (49%) | $-86.15 | -6.7% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $239.07 | 311 | 65 (21%) | $-250.76 | -8.3% |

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
| 12-25 08:34 | DOWN | 42¢ | open |  | price below the UT line 49848 |
| 12-25 08:31 | UP | 71¢ | sold @ 58¢ (price below the UT line 49848) | $-2.27 | price above the UT line 49740 |
| 12-25 08:26 | UP | 61¢ | won | $5.97 | price above the UT line 49653 |
| 12-25 08:19 | DOWN | 74¢ | sold @ 39¢ (price above the UT line 49653) | $-4.95 | price below the UT line 49685 |
| 12-25 08:17 | UP | 68¢ | sold @ 26¢ (price below the UT line 49685) | $-6.29 | price above the UT line 49702 |
| 12-25 08:16 | DOWN | 41¢ | sold @ 32¢ (price above the UT line 49702) | $-2.94 | price below the UT line 49774 |
| 12-25 08:02 | UP | 43¢ | lost | $-10.29 | price above the UT line 49751 |
| 12-25 08:01 | DOWN | 78¢ | sold @ 57¢ (price above the UT line 49751) | $-2.88 | price below the UT line 49846 |
| 12-25 07:46 | UP | 76¢ | sold @ 100¢ (price below the UT line 50099) | $2.95 | price above the UT line 49440 |
| 12-25 07:43 | DOWN | 68¢ | lost | $-9.74 | price below the UT line 49507 |
| 12-25 07:31 | UP | 73¢ | sold @ 32¢ (price below the UT line 49507) | $-5.71 | price above the UT line 49402 |
| 12-25 07:16 | DOWN | 51¢ | sold @ 100¢ (price above the UT line 49402) | $8.97 | price below the UT line 49786 |
| 12-25 07:06 | UP | 70¢ | sold @ 80¢ (price below the UT line 49796) | $1.03 | price above the UT line 49712 |
| 12-25 07:01 | DOWN | 61¢ | sold @ 30¢ (price above the UT line 49712) | $-5.47 | price below the UT line 49731 |
| 12-25 06:54 | UP | 74¢ | sold @ 87¢ (price below the UT line 49731) | $1.40 | price above the UT line 49661 |
| 12-25 06:51 | DOWN | 55¢ | sold @ 26¢ (price above the UT line 49661) | $-5.79 | price below the UT line 49696 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 08:34 | DOWN | 42¢ | open |  | price below the UT line 49848 |
| 12-25 08:31 | UP | 71¢ | sold @ 58¢ (price below the UT line 49848) | $-2.27 | price above the UT line 49740 |
| 12-25 08:26 | UP | 61¢ | won | $5.97 | price above the UT line 49653 |
| 12-25 08:19 | DOWN | 74¢ | sold @ 39¢ (price above the UT line 49653) | $-4.95 | price below the UT line 49685 |
| 12-25 08:17 | UP | 68¢ | sold @ 26¢ (price below the UT line 49685) | $-6.29 | price above the UT line 49702 |
| 12-25 08:16 | DOWN | 41¢ | sold @ 32¢ (price above the UT line 49702) | $-2.94 | price below the UT line 49774 |
| 12-25 08:02 | UP | 43¢ | lost | $-10.29 | price above the UT line 49751 |
| 12-25 08:01 | DOWN | 78¢ | sold @ 57¢ (price above the UT line 49751) | $-2.88 | price below the UT line 49846 |
| 12-25 07:46 | UP | 76¢ | sold @ 95¢ (BTC moved 1 ATR ($67) its way) | $2.25 | price above the UT line 49440 |
| 12-25 07:43 | DOWN | 68¢ | lost | $-9.74 | price below the UT line 49507 |
| 12-25 07:31 | UP | 73¢ | sold @ 88¢ (BTC moved 1 ATR ($54) its way) | $1.67 | price above the UT line 49402 |
| 12-25 07:16 | DOWN | 51¢ | sold @ 76¢ (BTC moved 1 ATR ($35) its way) | $4.16 | price below the UT line 49786 |
| 12-25 07:06 | UP | 70¢ | sold @ 82¢ (BTC moved 1 ATR ($32) its way) | $1.32 | price above the UT line 49712 |
| 12-25 07:01 | DOWN | 61¢ | sold @ 30¢ (price above the UT line 49712) | $-5.47 | price below the UT line 49731 |
| 12-25 06:54 | UP | 74¢ | sold @ 93¢ (BTC moved 1 ATR ($31) its way) | $2.23 | price above the UT line 49661 |
| 12-25 06:51 | DOWN | 55¢ | sold @ 26¢ (price above the UT line 49661) | $-5.79 | price below the UT line 49696 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 08:35 | DOWN | 39¢ | open |  | price below the UT line 49848 |
| 12-25 08:34 | DOWN | 48¢ | sold @ 42¢ (the candle turned green) | $-1.90 | price below the UT line 49848 |
| 12-25 08:31 | UP | 72¢ | sold @ 79¢ (the candle turned red) | $0.56 | price above the UT line 49802 |
| 12-25 08:27 | UP | 48¢ | sold @ 74¢ (the candle turned red) | $4.58 | price above the UT line 49653 |
| 12-25 08:26 | UP | 61¢ | sold @ 47¢ (the candle turned red) | $-2.79 | price above the UT line 49653 |
| 12-25 08:25 | DOWN | 73¢ | sold @ 67¢ (the candle turned green) | $-1.17 | price below the UT line 49685 |
| 12-25 08:21 | DOWN | 76¢ | sold @ 75¢ (the candle turned green) | $-0.48 | price below the UT line 49685 |
| 12-25 08:20 | DOWN | 75¢ | sold @ 75¢ (the candle turned green) | $-0.36 | price below the UT line 49685 |
| 12-25 08:17 | UP | 69¢ | sold @ 65¢ (the candle turned red) | $-1.00 | price above the UT line 49702 |
| 12-25 08:16 | DOWN | 42¢ | sold @ 38¢ (the candle turned green) | $-1.70 | price below the UT line 49774 |
| 12-25 08:09 | UP | 32¢ | sold @ 20¢ (the candle turned red) | $-4.55 | price above the UT line 49828 |
| 12-25 08:06 | UP | 49¢ | sold @ 43¢ (the candle turned red) | $-1.90 | price above the UT line 49820 |
| 12-25 08:05 | UP | 43¢ | sold @ 48¢ (the candle turned red) | $0.34 | price above the UT line 49807 |
| 12-25 08:05 | UP | 42¢ | sold @ 41¢ (the candle turned red) | $-1.02 | price above the UT line 49807 |
| 12-25 08:04 | UP | 39¢ | sold @ 37¢ (the candle turned red) | $-1.33 | price above the UT line 49807 |
| 12-25 08:02 | UP | 48¢ | sold @ 46¢ (the candle turned red) | $-1.10 | price above the UT line 49751 |
