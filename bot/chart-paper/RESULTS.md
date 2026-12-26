# 🤖 Chart bot (fake money)

_Updated Sat, 26 Dec 2026 15:11:09 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $398.25 | 91 | 45 (49%) | $-91.72 | -10.3% |
| UT Bot line (1m) | $87.24 | 470 | 161 (34%) | $-403.21 | -8.8% |
| UT 1m, cash out at 1 ATR | $160.03 | 408 | 188 (46%) | $-330.42 | -8.3% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $8.54 ⚠ out of money, no more bets | 567 | 105 (19%) | $-491.46 | -8.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 15:01 | UP | 61¢ | open |  | BUY call, TP 49563 SL 49157 |
| 12-26 14:46 | UP | 36¢ | lost | $-10.16 | BUY call, TP 49563 SL 49157 |
| 12-26 14:31 | UP | 65¢ | won | $5.01 | BUY call, TP 49563 SL 49157 |
| 12-26 14:16 | UP | 48¢ | lost | $-9.95 | BUY call, TP 49563 SL 49157 |
| 12-26 14:01 | UP | 57¢ | lost | $-9.99 | BUY call, TP 49563 SL 49157 |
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

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 15:08 | UP | 72¢ | open |  | price above the UT line 49279 |
| 12-26 15:04 | DOWN | 59¢ | sold @ 28¢ (price above the UT line 49279) | $-5.47 | price below the UT line 49303 |
| 12-26 15:01 | UP | 54¢ | sold @ 41¢ (price below the UT line 49303) | $-2.97 | price above the UT line 49281 |
| 12-26 15:01 | DOWN | 40¢ | sold @ 46¢ (price above the UT line 49281) | $0.64 | price below the UT line 49294 |
| 12-26 14:48 | UP | 48¢ | sold @ 19¢ (price below the UT line 49351) | $-6.37 | price above the UT line 49334 |
| 12-26 14:46 | DOWN | 65¢ | sold @ 52¢ (price above the UT line 49334) | $-2.46 | price below the UT line 49372 |
| 12-26 14:33 | UP | 67¢ | won | $4.40 | price above the UT line 49306 |
| 12-26 14:32 | DOWN | 41¢ | sold @ 33¢ (price above the UT line 49306) | $-2.71 | price below the UT line 49331 |
| 12-26 14:31 | UP | 65¢ | sold @ 59¢ (price below the UT line 49331) | $-1.40 | price above the UT line 49312 |
| 12-26 14:31 | DOWN | 36¢ | sold @ 35¢ (price above the UT line 49312) | $-1.14 | price below the UT line 49329 |
| 12-26 14:16 | DOWN | 53¢ | sold @ 90¢ (price above the UT line 49317) | $6.22 | price below the UT line 49416 |
| 12-26 14:07 | DOWN | 32¢ | won | $20.60 | price below the UT line 49473 |
| 12-26 14:01 | UP | 57¢ | sold @ 69¢ (price below the UT line 49473) | $1.48 | price above the UT line 49371 |
| 12-26 13:47 | UP | 74¢ | won | $3.20 | price above the UT line 49267 |
| 12-26 13:46 | DOWN | 35¢ | sold @ 26¢ (price above the UT line 49267) | $-3.35 | price below the UT line 49294 |
| 12-26 13:41 | DOWN | 35¢ | won | $17.75 | price below the UT line 49364 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 15:08 | UP | 72¢ | open |  | price above the UT line 49279 |
| 12-26 15:04 | DOWN | 59¢ | sold @ 28¢ (price above the UT line 49279) | $-5.47 | price below the UT line 49303 |
| 12-26 15:01 | UP | 54¢ | sold @ 41¢ (price below the UT line 49303) | $-2.97 | price above the UT line 49281 |
| 12-26 15:01 | DOWN | 40¢ | sold @ 46¢ (BTC moved 1 ATR ($24) its way) | $0.64 | price below the UT line 49294 |
| 12-26 14:48 | UP | 48¢ | sold @ 19¢ (price below the UT line 49351) | $-6.37 | price above the UT line 49334 |
| 12-26 14:46 | DOWN | 65¢ | sold @ 52¢ (price above the UT line 49334) | $-2.46 | price below the UT line 49372 |
| 12-26 14:33 | UP | 67¢ | sold @ 87¢ (BTC moved 1 ATR ($27) its way) | $2.46 | price above the UT line 49306 |
| 12-26 14:32 | DOWN | 41¢ | sold @ 33¢ (price above the UT line 49306) | $-2.71 | price below the UT line 49331 |
| 12-26 14:31 | UP | 65¢ | sold @ 59¢ (price below the UT line 49331) | $-1.40 | price above the UT line 49312 |
| 12-26 14:31 | DOWN | 36¢ | sold @ 35¢ (price above the UT line 49312) | $-1.14 | price below the UT line 49329 |
| 12-26 14:07 | DOWN | 32¢ | sold @ 58¢ (BTC moved 1 ATR ($44) its way) | $7.05 | price below the UT line 49473 |
| 12-26 13:47 | UP | 74¢ | sold @ 88¢ (BTC moved 1 ATR ($30) its way) | $1.54 | price above the UT line 49267 |
| 12-26 13:41 | DOWN | 35¢ | sold @ 93¢ (BTC moved 1 ATR ($30) its way) | $15.66 | price below the UT line 49364 |
| 12-26 13:32 | UP | 78¢ | sold @ 85¢ (BTC moved 1 ATR ($33) its way) | $0.58 | price above the UT line 49336 |
| 12-26 13:25 | DOWN | 65¢ | sold @ 95¢ (BTC moved 1 ATR ($27) its way) | $4.21 | price below the UT line 49359 |
| 12-26 13:16 | UP | 60¢ | sold @ 68¢ (BTC moved 1 ATR ($32) its way) | $0.76 | price above the UT line 49329 |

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
