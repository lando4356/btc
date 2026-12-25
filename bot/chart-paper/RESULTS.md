# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 07:34:14 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $497.29 | 37 | 21 (57%) | $6.96 | 1.9% |
| UT Bot line (1m) | $353.15 | 152 | 52 (34%) | $-137.18 | -9.3% |
| UT 1m, cash out at 1 ATR | $433.65 | 122 | 62 (51%) | $-56.68 | -4.8% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $255.97 | 290 | 60 (21%) | $-234.52 | -8.3% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 07:31 | UP | 73¢ | open |  | BUY call, TP 50148 SL 49328 |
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
| 12-25 04:46 | UP | 33¢ | won | $19.63 | BUY call, TP 49627 SL 48631 |
| 12-25 04:33 | UP | 77¢ | won | $2.61 | BUY call, TP 49627 SL 48631 |
| 12-25 04:16 | UP | 60¢ | lost | $-9.87 | BUY call, TP 49627 SL 48631 |
| 12-25 04:01 | UP | 53¢ | lost | $-9.86 | BUY call, TP 49627 SL 48631 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 07:31 | UP | 73¢ | open |  | price above the UT line 49402 |
| 12-25 07:16 | DOWN | 51¢ | sold @ 100¢ (price above the UT line 49402) | $8.97 | price below the UT line 49786 |
| 12-25 07:06 | UP | 70¢ | sold @ 80¢ (price below the UT line 49796) | $1.03 | price above the UT line 49712 |
| 12-25 07:01 | DOWN | 61¢ | sold @ 30¢ (price above the UT line 49712) | $-5.47 | price below the UT line 49731 |
| 12-25 06:54 | UP | 74¢ | sold @ 87¢ (price below the UT line 49731) | $1.40 | price above the UT line 49661 |
| 12-25 06:51 | DOWN | 55¢ | sold @ 26¢ (price above the UT line 49661) | $-5.79 | price below the UT line 49696 |
| 12-25 06:49 | UP | 69¢ | sold @ 45¢ (price below the UT line 49696) | $-3.82 | price above the UT line 49670 |
| 12-25 06:46 | DOWN | 39¢ | sold @ 31¢ (price above the UT line 49670) | $-2.80 | price below the UT line 49697 |
| 12-25 06:38 | DOWN | 55¢ | won | $7.78 | price below the UT line 49758 |
| 12-25 06:31 | UP | 55¢ | sold @ 45¢ (price below the UT line 49758) | $-2.44 | price above the UT line 49709 |
| 12-25 06:23 | UP | 45¢ | won | $11.71 | price above the UT line 49656 |
| 12-25 06:21 | DOWN | 70¢ | sold @ 55¢ (price above the UT line 49656) | $-2.56 | price below the UT line 49694 |
| 12-25 06:17 | UP | 61¢ | sold @ 30¢ (price below the UT line 49694) | $-5.47 | price above the UT line 49698 |
| 12-25 06:16 | DOWN | 42¢ | sold @ 39¢ (price above the UT line 49698) | $-1.48 | price below the UT line 49736 |
| 12-25 06:01 | UP | 68¢ | sold @ 91¢ (price below the UT line 49762) | $2.91 | price above the UT line 49622 |
| 12-25 05:49 | DOWN | 61¢ | won | $5.97 | price below the UT line 49734 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 07:31 | UP | 73¢ | open |  | price above the UT line 49402 |
| 12-25 07:16 | DOWN | 51¢ | sold @ 76¢ (BTC moved 1 ATR ($35) its way) | $4.16 | price below the UT line 49786 |
| 12-25 07:06 | UP | 70¢ | sold @ 82¢ (BTC moved 1 ATR ($32) its way) | $1.32 | price above the UT line 49712 |
| 12-25 07:01 | DOWN | 61¢ | sold @ 30¢ (price above the UT line 49712) | $-5.47 | price below the UT line 49731 |
| 12-25 06:54 | UP | 74¢ | sold @ 93¢ (BTC moved 1 ATR ($31) its way) | $2.23 | price above the UT line 49661 |
| 12-25 06:51 | DOWN | 55¢ | sold @ 26¢ (price above the UT line 49661) | $-5.79 | price below the UT line 49696 |
| 12-25 06:49 | UP | 69¢ | sold @ 45¢ (price below the UT line 49696) | $-3.82 | price above the UT line 49670 |
| 12-25 06:38 | DOWN | 55¢ | sold @ 70¢ (BTC moved 1 ATR ($36) its way) | $2.11 | price below the UT line 49758 |
| 12-25 06:23 | UP | 45¢ | sold @ 82¢ (BTC moved 1 ATR ($41) its way) | $7.52 | price above the UT line 49656 |
| 12-25 06:21 | DOWN | 70¢ | sold @ 55¢ (price above the UT line 49656) | $-2.56 | price below the UT line 49694 |
| 12-25 06:17 | UP | 61¢ | sold @ 30¢ (price below the UT line 49694) | $-5.47 | price above the UT line 49698 |
| 12-25 06:16 | DOWN | 42¢ | sold @ 39¢ (price above the UT line 49698) | $-1.48 | price below the UT line 49736 |
| 12-25 06:01 | UP | 68¢ | sold @ 82¢ (BTC moved 1 ATR ($43) its way) | $1.59 | price above the UT line 49622 |
| 12-25 05:49 | DOWN | 61¢ | sold @ 84¢ (BTC moved 1 ATR ($47) its way) | $3.25 | price below the UT line 49734 |
| 12-25 05:46 | UP | 49¢ | sold @ 64¢ (BTC moved 1 ATR ($48) its way) | $2.32 | price above the UT line 49677 |
| 12-25 05:41 | UP | 69¢ | won | $4.13 | price above the UT line 49667 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 07:34 | UP | 78¢ | open |  | price above the UT line 49471 |
| 12-25 07:33 | UP | 64¢ | sold @ 63¢ (the candle turned red) | $-0.65 | price above the UT line 49471 |
| 12-25 07:32 | UP | 60¢ | sold @ 67¢ (the candle turned red) | $0.60 | price above the UT line 49471 |
| 12-25 07:23 | DOWN | 68¢ | sold @ 93¢ (the candle turned green) | $3.21 | price below the UT line 49776 |
| 12-25 07:21 | DOWN | 47¢ | sold @ 57¢ (the candle turned green) | $1.36 | price below the UT line 49778 |
| 12-25 07:20 | DOWN | 55¢ | sold @ 38¢ (the candle turned green) | $-3.68 | price below the UT line 49778 |
| 12-25 07:19 | DOWN | 61¢ | sold @ 45¢ (the candle turned green) | $-3.11 | price below the UT line 49778 |
| 12-25 07:18 | DOWN | 60¢ | sold @ 54¢ (the candle turned green) | $-1.51 | price below the UT line 49780 |
| 12-25 07:17 | DOWN | 55¢ | sold @ 56¢ (the candle turned green) | $-0.46 | price below the UT line 49786 |
| 12-25 07:16 | DOWN | 54¢ | sold @ 51¢ (the candle turned green) | $-1.18 | price below the UT line 49786 |
| 12-25 07:06 | UP | 70¢ | sold @ 75¢ (the candle turned red) | $0.30 | price above the UT line 49712 |
| 12-25 07:05 | DOWN | 56¢ | sold @ 53¢ (the candle turned green) | $-1.11 | price below the UT line 49702 |
| 12-25 07:02 | DOWN | 67¢ | sold @ 69¢ (the candle turned green) | $-0.15 | price below the UT line 49703 |
| 12-25 07:02 | DOWN | 66¢ | sold @ 65¢ (the candle turned green) | $-0.63 | price below the UT line 49703 |
| 12-25 07:01 | DOWN | 63¢ | sold @ 60¢ (the candle turned green) | $-0.96 | price below the UT line 49717 |
| 12-25 06:54 | UP | 76¢ | sold @ 91¢ (the candle turned red) | $1.70 | price above the UT line 49661 |
