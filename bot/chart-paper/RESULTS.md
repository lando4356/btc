# 🤖 Chart bot (fake money)

_Updated Sat, 26 Dec 2026 14:11:05 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $423.38 | 87 | 44 (51%) | $-66.63 | -7.9% |
| UT Bot line (1m) | $77.05 | 459 | 157 (34%) | $-412.55 | -9.2% |
| UT 1m, cash out at 1 ATR | $171.55 | 398 | 185 (46%) | $-318.05 | -8.2% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $8.54 ⚠ out of money, no more bets | 567 | 105 (19%) | $-491.46 | -8.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 14:01 | UP | 57¢ | open |  | BUY call, TP 49563 SL 49157 |
| 12-26 13:46 | UP | 66¢ | won | $4.86 | BUY call, TP 49563 SL 49157 |
| 12-26 13:31 | UP | 43¢ | lost | $-10.29 | BUY call, TP 49563 SL 49157 |
| 12-26 13:16 | UP | 60¢ | lost | $-9.87 | BUY call, TP 49563 SL 49157 |
| 12-26 13:01 | UP | 55¢ | won | $7.78 | BUY call, TP 49835 SL 49031 |
| 12-26 12:46 | UP | 41¢ | lost | $-10.25 | BUY call, TP 49835 SL 49031 |
| 12-26 12:31 | UP | 45¢ | lost | $-10.29 | BUY call, TP 49835 SL 49031 |
| 12-26 12:16 | UP | 45¢ | won | $11.71 | BUY call, TP 49835 SL 49031 |
| 12-26 12:01 | UP | 43¢ | lost | $-10.29 | BUY call, TP 49835 SL 49031 |
| 12-26 11:46 | UP | 55¢ | won | $7.78 | BUY call, TP 49835 SL 49031 |
| 12-26 11:31 | UP | 61¢ | lost | $-10.03 | BUY call, TP 49835 SL 49031 |
| 12-26 11:16 | UP | 49¢ | lost | $-10.15 | BUY call, TP 49835 SL 49031 |
| 12-26 11:01 | UP | 33¢ | lost | $-10.37 | BUY call, TP 49835 SL 49031 |
| 12-26 04:16 | DOWN | 63¢ | sold @ 93¢ (TP line touched) | $4.18 | SELL call, TP 48744 SL 49706 |
| 12-26 04:01 | DOWN | 44¢ | won | $11.94 | SELL call, TP 48744 SL 49706 |
| 12-26 03:46 | DOWN | 43¢ | won | $12.71 | SELL call, TP 48744 SL 49706 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 14:07 | DOWN | 32¢ | open |  | price below the UT line 49473 |
| 12-26 14:01 | UP | 57¢ | sold @ 69¢ (price below the UT line 49473) | $1.48 | price above the UT line 49371 |
| 12-26 13:47 | UP | 74¢ | won | $3.20 | price above the UT line 49267 |
| 12-26 13:46 | DOWN | 35¢ | sold @ 26¢ (price above the UT line 49267) | $-3.35 | price below the UT line 49294 |
| 12-26 13:41 | DOWN | 35¢ | won | $17.75 | price below the UT line 49364 |
| 12-26 13:32 | UP | 78¢ | sold @ 75¢ (price below the UT line 49389) | $-0.67 | price above the UT line 49336 |
| 12-26 13:31 | DOWN | 58¢ | sold @ 22¢ (price above the UT line 49336) | $-6.62 | price below the UT line 49314 |
| 12-26 13:25 | DOWN | 65¢ | won | $5.01 | price below the UT line 49359 |
| 12-26 13:16 | UP | 60¢ | sold @ 35¢ (price below the UT line 49359) | $-4.53 | price above the UT line 49329 |
| 12-26 13:06 | DOWN | 33¢ | sold @ 6¢ (price above the UT line 49296) | $-8.69 | price below the UT line 49272 |
| 12-26 13:02 | UP | 77¢ | sold @ 71¢ (price below the UT line 49272) | $-1.05 | price above the UT line 49250 |
| 12-26 13:01 | DOWN | 46¢ | sold @ 21¢ (price above the UT line 49250) | $-5.87 | price below the UT line 49228 |
| 12-26 12:57 | DOWN | 50¢ | won | $9.65 | price below the UT line 49230 |
| 12-26 12:54 | UP | 59¢ | sold @ 50¢ (price below the UT line 49230) | $-2.00 | price above the UT line 49202 |
| 12-26 12:50 | DOWN | 68¢ | sold @ 41¢ (price above the UT line 49202) | $-4.24 | price below the UT line 49215 |
| 12-26 12:47 | UP | 56¢ | sold @ 32¢ (price below the UT line 49215) | $-4.64 | price above the UT line 49207 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 14:07 | DOWN | 32¢ | open |  | price below the UT line 49473 |
| 12-26 13:47 | UP | 74¢ | sold @ 88¢ (BTC moved 1 ATR ($30) its way) | $1.54 | price above the UT line 49267 |
| 12-26 13:41 | DOWN | 35¢ | sold @ 93¢ (BTC moved 1 ATR ($30) its way) | $15.66 | price below the UT line 49364 |
| 12-26 13:32 | UP | 78¢ | sold @ 85¢ (BTC moved 1 ATR ($33) its way) | $0.58 | price above the UT line 49336 |
| 12-26 13:25 | DOWN | 65¢ | sold @ 95¢ (BTC moved 1 ATR ($27) its way) | $4.21 | price below the UT line 49359 |
| 12-26 13:16 | UP | 60¢ | sold @ 68¢ (BTC moved 1 ATR ($32) its way) | $0.76 | price above the UT line 49329 |
| 12-26 13:06 | DOWN | 33¢ | sold @ 6¢ (price above the UT line 49296) | $-8.69 | price below the UT line 49272 |
| 12-26 13:02 | UP | 77¢ | sold @ 71¢ (price below the UT line 49272) | $-1.05 | price above the UT line 49250 |
| 12-26 13:01 | DOWN | 46¢ | sold @ 21¢ (price above the UT line 49250) | $-5.87 | price below the UT line 49228 |
| 12-26 12:57 | DOWN | 50¢ | won | $9.65 | price below the UT line 49230 |
| 12-26 12:54 | UP | 59¢ | sold @ 50¢ (price below the UT line 49230) | $-2.00 | price above the UT line 49202 |
| 12-26 12:50 | DOWN | 68¢ | sold @ 41¢ (price above the UT line 49202) | $-4.24 | price below the UT line 49215 |
| 12-26 12:47 | UP | 56¢ | sold @ 32¢ (price below the UT line 49215) | $-4.64 | price above the UT line 49207 |
| 12-26 12:46 | DOWN | 57¢ | sold @ 44¢ (price above the UT line 49207) | $-2.81 | price below the UT line 49218 |
| 12-26 12:41 | UP | 39¢ | sold @ 70¢ (BTC moved 1 ATR ($21) its way) | $6.96 | price above the UT line 49192 |
| 12-26 12:31 | DOWN | 57¢ | sold @ 81¢ (BTC moved 1 ATR ($23) its way) | $3.59 | price below the UT line 49228 |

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
