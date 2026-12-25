# 🤖 Chart bot (fake money)

_Updated Fri, 25 Dec 2026 06:04:07 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $486.86 | 31 | 17 (55%) | $-3.40 | -1.1% |
| UT Bot line (1m) | $349.11 | 138 | 46 (33%) | $-141.15 | -10.5% |
| UT 1m, cash out at 1 ATR | $450.57 | 111 | 57 (51%) | $-49.43 | -4.6% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $291.63 | 253 | 52 (21%) | $-208.37 | -8.5% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 06:01 | UP | 68¢ | open |  | BUY call, TP 50148 SL 49328 |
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
| 12-25 02:46 | UP | 62¢ | lost | $-10.19 | BUY call, TP 49627 SL 48631 |
| 12-25 02:31 | UP | 63¢ | lost | $-9.70 | BUY call, TP 49627 SL 48631 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 06:01 | UP | 68¢ | open |  | price above the UT line 49622 |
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
| 12-25 05:01 | DOWN | 71¢ | sold @ 42¢ (price above the UT line 49302) | $-4.51 | price below the UT line 49321 |
| 12-25 04:56 | UP | 71¢ | won | $3.85 | price above the UT line 49305 |
| 12-25 05:01 | UP | 33¢ | sold @ 29¢ (price below the UT line 49321) | $-2.11 | price above the UT line 49316 |
| 12-25 04:52 | DOWN | 64¢ | sold @ 16¢ (price above the UT line 49305) | $-7.60 | price below the UT line 49340 |
| 12-25 04:49 | UP | 43¢ | sold @ 36¢ (price below the UT line 49340) | $-2.39 | price above the UT line 49251 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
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
| 12-25 05:01 | DOWN | 71¢ | sold @ 42¢ (price above the UT line 49302) | $-4.51 | price below the UT line 49321 |
| 12-25 04:56 | UP | 71¢ | won | $3.85 | price above the UT line 49305 |
| 12-25 05:01 | UP | 33¢ | sold @ 29¢ (price below the UT line 49321) | $-2.11 | price above the UT line 49316 |
| 12-25 04:52 | DOWN | 64¢ | sold @ 16¢ (price above the UT line 49305) | $-7.60 | price below the UT line 49340 |

## UT 1m, cash on a hollow candle, 30 s cooldown

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-25 06:01 | UP | 70¢ | sold @ 78¢ (the candle turned red) | $0.74 | price above the UT line 49646 |
| 12-25 05:51 | DOWN | 70¢ | sold @ 64¢ (the candle turned green) | $-1.28 | price below the UT line 49727 |
| 12-25 05:50 | DOWN | 60¢ | sold @ 63¢ (the candle turned green) | $-0.06 | price below the UT line 49734 |
| 12-25 05:47 | UP | 63¢ | sold @ 61¢ (the candle turned red) | $-0.80 | price above the UT line 49716 |
| 12-25 05:46 | UP | 50¢ | sold @ 62¢ (the candle turned red) | $1.72 | price above the UT line 49677 |
| 12-25 05:42 | UP | 70¢ | sold @ 100¢ (the candle turned red) | $3.99 | price above the UT line 49667 |
| 12-25 05:42 | UP | 51¢ | sold @ 38¢ (the candle turned red) | $-3.13 | price above the UT line 49667 |
| 12-25 05:39 | DOWN | 58¢ | sold @ 57¢ (the candle turned green) | $-0.76 | price below the UT line 49724 |
| 12-25 05:37 | UP | 65¢ | sold @ 63¢ (the candle turned red) | $-0.79 | price above the UT line 49692 |
| 12-25 05:35 | UP | 76¢ | sold @ 69¢ (the candle turned red) | $-1.28 | price above the UT line 49692 |
| 12-25 05:33 | DOWN | 63¢ | sold @ 59¢ (the candle turned green) | $-1.11 | price below the UT line 49712 |
| 12-25 05:32 | DOWN | 61¢ | sold @ 60¢ (the candle turned green) | $-0.70 | price below the UT line 49719 |
| 12-25 05:31 | UP | 66¢ | sold @ 54¢ (the candle turned red) | $-2.31 | price above the UT line 49676 |
| 12-25 05:25 | DOWN | 32¢ | sold @ 13¢ (the candle turned green) | $-6.62 | price below the UT line 49637 |
| 12-25 05:18 | UP | 56¢ | sold @ 89¢ (the candle turned red) | $5.19 | price above the UT line 49525 |
