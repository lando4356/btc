# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 14:36:26 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $496.34 | 41 | 23 (56%) | $-3.66 | -0.9% |
| UT Bot line (1m) | $298.80 | 211 | 73 (35%) | $-191.16 | -9.3% |
| UT 1m, cash out at 1 ATR | $384.77 | 175 | 85 (49%) | $-115.23 | -6.8% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $115.52 | 451 | 89 (20%) | $-374.93 | -8.6% |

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
| 12-25 14:34 | DOWN | 54¢ | open |  | price below the UT line 49649 |
| 12-25 14:32 | UP | 65¢ | sold @ 46¢ (price below the UT line 49649) | $-3.36 | price above the UT line 49602 |
| 12-25 14:31 | DOWN | 46¢ | sold @ 35¢ (price above the UT line 49602) | $-3.02 | price below the UT line 49650 |
| 12-25 14:19 | UP | 53¢ | sold @ 14¢ (price below the UT line 49754) | $-7.50 | price above the UT line 49783 |
| 12-25 14:16 | DOWN | 58¢ | sold @ 47¢ (price above the UT line 49783) | $-2.46 | price below the UT line 49854 |
| 12-25 14:06 | UP | 74¢ | won | $3.20 | price above the UT line 49732 |
| 12-25 14:01 | DOWN | 38¢ | sold @ 26¢ (price above the UT line 49732) | $-3.91 | price below the UT line 49775 |
| 12-25 13:46 | UP | 74¢ | sold @ 85¢ (price below the UT line 49775) | $1.13 | price above the UT line 49590 |
| 12-25 13:43 | DOWN | 75¢ | lost | $-9.93 | price below the UT line 49603 |
| 12-25 13:31 | UP | 70¢ | sold @ 17¢ (price below the UT line 49603) | $-7.77 | price above the UT line 49474 |
| 12-25 13:16 | DOWN | 65¢ | sold @ 100¢ (price above the UT line 49474) | $5.01 | price below the UT line 49678 |
| 12-25 12:55 | DOWN | 78¢ | won | $2.49 | price below the UT line 50281 |
| 12-25 12:51 | UP | 35¢ | sold @ 15¢ (price below the UT line 50281) | $-6.30 | price above the UT line 50217 |
| 12-25 12:46 | DOWN | 59¢ | sold @ 74¢ (price above the UT line 50217) | $1.90 | price below the UT line 50323 |
| 12-25 12:39 | DOWN | 62¢ | won | $5.81 | price below the UT line 50368 |
| 12-25 12:31 | UP | 43¢ | sold @ 38¢ (price below the UT line 50368) | $-1.93 | price above the UT line 50312 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 14:34 | DOWN | 54¢ | sold @ 69¢ (BTC moved 1 ATR ($52) its way) | $2.11 | price below the UT line 49649 |
| 12-25 14:32 | UP | 65¢ | sold @ 46¢ (price below the UT line 49649) | $-3.36 | price above the UT line 49602 |
| 12-25 14:31 | DOWN | 46¢ | sold @ 35¢ (price above the UT line 49602) | $-3.02 | price below the UT line 49650 |
| 12-25 14:19 | UP | 53¢ | sold @ 14¢ (price below the UT line 49754) | $-7.50 | price above the UT line 49783 |
| 12-25 14:16 | DOWN | 58¢ | sold @ 47¢ (price above the UT line 49783) | $-2.46 | price below the UT line 49854 |
| 12-25 14:06 | UP | 74¢ | sold @ 98¢ (BTC moved 1 ATR ($56) its way) | $2.92 | price above the UT line 49732 |
| 12-25 14:01 | DOWN | 38¢ | sold @ 26¢ (price above the UT line 49732) | $-3.91 | price below the UT line 49775 |
| 12-25 13:46 | UP | 74¢ | sold @ 88¢ (BTC moved 1 ATR ($66) its way) | $1.54 | price above the UT line 49590 |
| 12-25 13:43 | DOWN | 75¢ | lost | $-9.93 | price below the UT line 49603 |
| 12-25 13:31 | UP | 70¢ | sold @ 17¢ (price below the UT line 49603) | $-7.77 | price above the UT line 49474 |
| 12-25 13:16 | DOWN | 65¢ | sold @ 99¢ (BTC moved 1 ATR ($95) its way) | $4.84 | price below the UT line 49678 |
| 12-25 12:55 | DOWN | 78¢ | won | $2.49 | price below the UT line 50281 |
| 12-25 12:51 | UP | 35¢ | sold @ 15¢ (price below the UT line 50281) | $-6.30 | price above the UT line 50217 |
| 12-25 12:39 | DOWN | 62¢ | sold @ 95¢ (BTC moved 1 ATR ($37) its way) | $4.95 | price below the UT line 50368 |
| 12-25 12:25 | UP | 34¢ | sold @ 80¢ (BTC moved 1 ATR ($38) its way) | $12.55 | price above the UT line 50200 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 14:35 | DOWN | 72¢ | open |  | price below the UT line 49619 |
| 12-25 14:34 | DOWN | 65¢ | sold @ 58¢ (the candle turned green) | $-1.55 | price below the UT line 49649 |
| 12-25 14:34 | DOWN | 54¢ | sold @ 52¢ (the candle turned green) | $-1.00 | price below the UT line 49649 |
| 12-25 14:32 | UP | 66¢ | sold @ 66¢ (the candle turned red) | $-0.48 | price above the UT line 49602 |
| 12-25 14:31 | DOWN | 45¢ | sold @ 41¢ (the candle turned green) | $-1.65 | price below the UT line 49650 |
| 12-25 14:20 | UP | 46¢ | sold @ 41¢ (the candle turned red) | $-1.78 | price above the UT line 49783 |
| 12-25 14:20 | UP | 43¢ | sold @ 40¢ (the candle turned red) | $-1.48 | price above the UT line 49783 |
| 12-25 14:19 | UP | 53¢ | sold @ 50¢ (the candle turned red) | $-1.18 | price above the UT line 49783 |
| 12-25 14:17 | DOWN | 62¢ | sold @ 63¢ (the candle turned green) | $-0.38 | price below the UT line 49838 |
| 12-25 14:16 | DOWN | 59¢ | sold @ 58¢ (the candle turned green) | $-0.72 | price below the UT line 49838 |
| 12-25 14:16 | DOWN | 57¢ | sold @ 56¢ (the candle turned green) | $-0.77 | price below the UT line 49838 |
| 12-25 14:08 | UP | 77¢ | sold @ 75¢ (the candle turned red) | $-0.55 | price above the UT line 49732 |
| 12-25 14:07 | UP | 76¢ | sold @ 72¢ (the candle turned red) | $-0.88 | price above the UT line 49732 |
| 12-25 14:05 | DOWN | 41¢ | sold @ 37¢ (the candle turned green) | $-1.77 | price below the UT line 49771 |
| 12-25 14:04 | DOWN | 50¢ | sold @ 40¢ (the candle turned green) | $-2.69 | price below the UT line 49771 |
| 12-25 14:03 | DOWN | 44¢ | sold @ 41¢ (the candle turned green) | $-1.42 | price below the UT line 49774 |
