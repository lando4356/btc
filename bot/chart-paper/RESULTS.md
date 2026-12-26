# 🤖 Chart bot (fake money)

_Updated Sat, 26 Dec 2026 08:39:52 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $482.78 | 75 | 40 (53%) | $-17.22 | -2.4% |
| UT Bot line (1m) | $85.10 | 399 | 136 (34%) | $-404.65 | -10.4% |
| UT 1m, cash out at 1 ATR | $177.49 | 347 | 160 (46%) | $-312.26 | -9.3% |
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
| 12-26 08:39 | UP | 35¢ | open |  | price above the UT line 49068 |
| 12-26 08:35 | DOWN | 73¢ | sold @ 65¢ (price above the UT line 49068) | $-1.43 | price below the UT line 49102 |
| 12-26 08:32 | UP | 55¢ | sold @ 27¢ (price below the UT line 49102) | $-5.61 | price above the UT line 49089 |
| 12-26 08:31 | DOWN | 54¢ | sold @ 45¢ (price above the UT line 49089) | $-2.26 | price below the UT line 49111 |
| 12-26 08:31 | UP | 42¢ | sold @ 46¢ (price below the UT line 49111) | $0.12 | price above the UT line 49091 |
| 12-26 08:16 | DOWN | 66¢ | sold @ 100¢ (price above the UT line 49091) | $4.86 | price below the UT line 49244 |
| 12-26 08:09 | UP | 52¢ | sold @ 91¢ (price below the UT line 49244) | $6.96 | price above the UT line 49172 |
| 12-26 08:05 | DOWN | 77¢ | sold @ 48¢ (price above the UT line 49172) | $-3.84 | price below the UT line 49195 |
| 12-26 08:01 | UP | 48¢ | sold @ 23¢ (price below the UT line 49195) | $-5.60 | price above the UT line 49157 |
| 12-26 07:50 | UP | 78¢ | sold @ 97¢ (price below the UT line 49174) | $2.10 | price above the UT line 49016 |
| 12-26 07:46 | DOWN | 52¢ | sold @ 22¢ (price above the UT line 49016) | $-6.27 | price below the UT line 49017 |
| 12-26 07:38 | UP | 55¢ | sold @ 78¢ (price below the UT line 49020) | $3.60 | price above the UT line 48962 |
| 12-26 07:35 | DOWN | 39¢ | sold @ 45¢ (price above the UT line 48962) | $0.64 | price below the UT line 49016 |
| 12-26 07:31 | UP | 67¢ | sold @ 61¢ (price below the UT line 49016) | $-1.30 | price above the UT line 48989 |
| 12-26 07:31 | DOWN | 34¢ | sold @ 33¢ (price above the UT line 48989) | $-1.20 | price below the UT line 49001 |
| 12-26 07:19 | UP | 61¢ | sold @ 79¢ (price below the UT line 49002) | $2.42 | price above the UT line 48961 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 08:39 | UP | 35¢ | open |  | price above the UT line 49068 |
| 12-26 08:35 | DOWN | 73¢ | sold @ 65¢ (price above the UT line 49068) | $-1.43 | price below the UT line 49102 |
| 12-26 08:32 | UP | 55¢ | sold @ 27¢ (price below the UT line 49102) | $-5.61 | price above the UT line 49089 |
| 12-26 08:31 | DOWN | 54¢ | sold @ 45¢ (price above the UT line 49089) | $-2.26 | price below the UT line 49111 |
| 12-26 08:31 | UP | 42¢ | sold @ 46¢ (price below the UT line 49111) | $0.12 | price above the UT line 49091 |
| 12-26 08:16 | DOWN | 66¢ | sold @ 82¢ (BTC moved 1 ATR ($33) its way) | $2.00 | price below the UT line 49244 |
| 12-26 08:09 | UP | 52¢ | sold @ 71¢ (BTC moved 1 ATR ($35) its way) | $2.99 | price above the UT line 49172 |
| 12-26 08:05 | DOWN | 77¢ | sold @ 48¢ (price above the UT line 49172) | $-3.84 | price below the UT line 49195 |
| 12-26 08:01 | UP | 48¢ | sold @ 23¢ (price below the UT line 49195) | $-5.60 | price above the UT line 49157 |
| 12-26 07:50 | UP | 78¢ | sold @ 87¢ (BTC moved 1 ATR ($19) its way) | $0.83 | price above the UT line 49016 |
| 12-26 07:46 | DOWN | 52¢ | sold @ 22¢ (price above the UT line 49016) | $-6.27 | price below the UT line 49017 |
| 12-26 07:38 | UP | 55¢ | sold @ 76¢ (BTC moved 1 ATR ($21) its way) | $3.23 | price above the UT line 48962 |
| 12-26 07:35 | DOWN | 39¢ | sold @ 51¢ (BTC moved 1 ATR ($20) its way) | $2.14 | price below the UT line 49016 |
| 12-26 07:31 | UP | 67¢ | sold @ 61¢ (price below the UT line 49016) | $-1.30 | price above the UT line 48989 |
| 12-26 07:31 | DOWN | 34¢ | sold @ 33¢ (price above the UT line 48989) | $-1.20 | price below the UT line 49001 |
| 12-26 07:19 | UP | 61¢ | sold @ 86¢ (BTC moved 1 ATR ($23) its way) | $3.59 | price above the UT line 48961 |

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
