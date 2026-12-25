# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 06:34:09 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $496.92 | 33 | 19 (58%) | $7.14 | 2.2% |
| UT Bot line (1m) | $353.74 | 143 | 48 (34%) | $-136.04 | -9.8% |
| UT 1m, cash out at 1 ATR | $448.58 | 115 | 58 (50%) | $-51.42 | -4.6% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $288.61 | 262 | 55 (21%) | $-211.39 | -8.3% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 06:31 | UP | 55¢ | open |  | BUY call, TP 50148 SL 49328 |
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
| 12-25 03:46 | UP | 34¢ | lost | $-10.32 | BUY call, TP 49627 SL 48631 |
| 12-25 03:31 | UP | 60¢ | won | $6.13 | BUY call, TP 49627 SL 48631 |
| 12-25 03:16 | UP | 63¢ | lost | $-9.70 | BUY call, TP 49627 SL 48631 |
| 12-25 03:05 | UP | 32¢ | lost | $-10.40 | BUY call, TP 49627 SL 48631 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 06:31 | UP | 55¢ | open |  | price above the UT line 49709 |
| 12-25 06:23 | UP | 45¢ | won | $11.71 | price above the UT line 49656 |
| 12-25 06:21 | DOWN | 70¢ | sold @ 55¢ (price above the UT line 49656) | $-2.56 | price below the UT line 49694 |
| 12-25 06:17 | UP | 61¢ | sold @ 30¢ (price below the UT line 49694) | $-5.47 | price above the UT line 49698 |
| 12-25 06:16 | DOWN | 42¢ | sold @ 39¢ (price above the UT line 49698) | $-1.48 | price below the UT line 49736 |
| 12-25 06:01 | UP | 68¢ | sold @ 91¢ (price below the UT line 49762) | $2.91 | price above the UT line 49622 |
| 12-25 05:49 | DOWN | 61¢ | won | $5.97 | price below the UT line 49734 |
| 12-25 05:46 | UP | 49¢ | sold @ 39¢ (price below the UT line 49734) | $-2.69 | price above the UT line 49677 |
| 12-25 05:41 | UP | 69¢ | won | $4.13 | price above the UT line 49667 |
| 12-25 05:39 | DOWN | 58¢ | sold @ 31¢ (price above the UT line 49667) | $-5.14 | price below the UT line 49724 |
| 12-25 05:35 | UP | 65¢ | sold @ 42¢ (price below the UT line 49724) | $-3.95 | price above the UT line 49692 |
| 12-25 05:32 | DOWN | 55¢ | sold @ 35¢ (price above the UT line 49692) | $-4.21 | price below the UT line 49719 |
| 12-25 05:31 | UP | 64¢ | sold @ 45¢ (price below the UT line 49719) | $-3.36 | price above the UT line 49635 |
| 12-25 05:25 | DOWN | 32¢ | lost | $-10.40 | price below the UT line 49637 |
| 12-25 05:16 | UP | 55¢ | sold @ 75¢ (price below the UT line 49644) | $3.04 | price above the UT line 49489 |
| 12-25 05:04 | UP | 58¢ | sold @ 99¢ (price below the UT line 49497) | $6.66 | price above the UT line 49302 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 06:23 | UP | 45¢ | sold @ 82¢ (BTC moved 1 ATR ($41) its way) | $7.52 | price above the UT line 49656 |
| 12-25 06:21 | DOWN | 70¢ | sold @ 55¢ (price above the UT line 49656) | $-2.56 | price below the UT line 49694 |
| 12-25 06:17 | UP | 61¢ | sold @ 30¢ (price below the UT line 49694) | $-5.47 | price above the UT line 49698 |
| 12-25 06:16 | DOWN | 42¢ | sold @ 39¢ (price above the UT line 49698) | $-1.48 | price below the UT line 49736 |
| 12-25 06:01 | UP | 68¢ | sold @ 82¢ (BTC moved 1 ATR ($43) its way) | $1.59 | price above the UT line 49622 |
| 12-25 05:49 | DOWN | 61¢ | sold @ 84¢ (BTC moved 1 ATR ($47) its way) | $3.25 | price below the UT line 49734 |
| 12-25 05:46 | UP | 49¢ | sold @ 64¢ (BTC moved 1 ATR ($48) its way) | $2.32 | price above the UT line 49677 |
| 12-25 05:41 | UP | 69¢ | won | $4.13 | price above the UT line 49667 |
| 12-25 05:39 | DOWN | 58¢ | sold @ 31¢ (price above the UT line 49667) | $-5.14 | price below the UT line 49724 |
| 12-25 05:35 | UP | 65¢ | sold @ 79¢ (BTC moved 1 ATR ($52) its way) | $1.68 | price above the UT line 49692 |
| 12-25 05:32 | DOWN | 55¢ | sold @ 35¢ (price above the UT line 49692) | $-4.21 | price below the UT line 49719 |
| 12-25 05:31 | UP | 64¢ | sold @ 45¢ (price below the UT line 49719) | $-3.36 | price above the UT line 49635 |
| 12-25 05:25 | DOWN | 32¢ | lost | $-10.40 | price below the UT line 49637 |
| 12-25 05:16 | UP | 55¢ | sold @ 76¢ (BTC moved 1 ATR ($38) its way) | $3.23 | price above the UT line 49489 |
| 12-25 05:04 | UP | 58¢ | sold @ 74¢ (BTC moved 1 ATR ($32) its way) | $2.20 | price above the UT line 49302 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 06:32 | UP | 64¢ | sold @ 63¢ (the candle turned red) | $-0.65 | price above the UT line 49727 |
| 12-25 06:31 | UP | 57¢ | sold @ 65¢ (the candle turned red) | $0.78 | price above the UT line 49709 |
| 12-25 06:25 | UP | 73¢ | sold @ 77¢ (the candle turned red) | $0.17 | price above the UT line 49681 |
| 12-25 06:24 | UP | 39¢ | sold @ 59¢ (the candle turned red) | $4.15 | price above the UT line 49656 |
| 12-25 06:23 | UP | 48¢ | sold @ 42¢ (the candle turned red) | $-1.90 | price above the UT line 49656 |
| 12-25 06:19 | UP | 64¢ | sold @ 63¢ (the candle turned red) | $-0.65 | price above the UT line 49698 |
| 12-25 06:18 | UP | 66¢ | sold @ 61¢ (the candle turned red) | $-1.24 | price above the UT line 49698 |
| 12-25 06:17 | UP | 66¢ | sold @ 60¢ (the candle turned red) | $-1.40 | price above the UT line 49698 |
| 12-25 06:16 | DOWN | 44¢ | sold @ 37¢ (the candle turned green) | $-2.28 | price below the UT line 49736 |
| 12-25 06:01 | UP | 70¢ | sold @ 78¢ (the candle turned red) | $0.74 | price above the UT line 49646 |
| 12-25 05:51 | DOWN | 70¢ | sold @ 64¢ (the candle turned green) | $-1.28 | price below the UT line 49727 |
| 12-25 05:50 | DOWN | 60¢ | sold @ 63¢ (the candle turned green) | $-0.06 | price below the UT line 49734 |
| 12-25 05:47 | UP | 63¢ | sold @ 61¢ (the candle turned red) | $-0.80 | price above the UT line 49716 |
| 12-25 05:46 | UP | 50¢ | sold @ 62¢ (the candle turned red) | $1.72 | price above the UT line 49677 |
| 12-25 05:42 | UP | 70¢ | sold @ 100¢ (the candle turned red) | $3.99 | price above the UT line 49667 |
