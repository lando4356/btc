# 🤖 Chart bot (fake money)

_Updated Sat, 26 Dec 2026 17:11:18 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $394.30 | 99 | 49 (49%) | $-95.96 | -10.0% |
| UT Bot line (1m) | $99.76 | 497 | 170 (34%) | $-390.44 | -8.1% |
| UT 1m, cash out at 1 ATR | $150.16 | 432 | 199 (46%) | $-349.84 | -8.3% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $8.54 ⚠ out of money, no more bets | 567 | 105 (19%) | $-491.46 | -8.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 17:01 | UP | 68¢ | open |  | BUY call, TP 49563 SL 49157 |
| 12-26 16:46 | UP | 53¢ | won | $8.14 | BUY call, TP 49563 SL 49157 |
| 12-26 16:31 | UP | 67¢ | lost | $-9.60 | BUY call, TP 49563 SL 49157 |
| 12-26 16:16 | UP | 49¢ | lost | $-10.15 | BUY call, TP 49563 SL 49157 |
| 12-26 16:01 | UP | 44¢ | lost | $-10.06 | BUY call, TP 49563 SL 49157 |
| 12-26 15:46 | UP | 43¢ | won | $12.71 | BUY call, TP 49563 SL 49157 |
| 12-26 15:31 | UP | 52¢ | lost | $-10.22 | BUY call, TP 49563 SL 49157 |
| 12-26 15:16 | UP | 51¢ | won | $8.97 | BUY call, TP 49563 SL 49157 |
| 12-26 15:01 | UP | 61¢ | won | $5.97 | BUY call, TP 49563 SL 49157 |
| 12-26 14:46 | UP | 36¢ | lost | $-10.16 | BUY call, TP 49563 SL 49157 |
| 12-26 14:31 | UP | 65¢ | won | $5.01 | BUY call, TP 49563 SL 49157 |
| 12-26 14:16 | UP | 48¢ | lost | $-9.95 | BUY call, TP 49563 SL 49157 |
| 12-26 14:01 | UP | 57¢ | lost | $-9.99 | BUY call, TP 49563 SL 49157 |
| 12-26 13:46 | UP | 66¢ | won | $4.86 | BUY call, TP 49563 SL 49157 |
| 12-26 13:31 | UP | 43¢ | lost | $-10.29 | BUY call, TP 49563 SL 49157 |
| 12-26 13:16 | UP | 60¢ | lost | $-9.87 | BUY call, TP 49563 SL 49157 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 17:07 | UP | 74¢ | open |  | price above the UT line 49340 |
| 12-26 17:05 | DOWN | 45¢ | sold @ 26¢ (price above the UT line 49340) | $-4.87 | price below the UT line 49354 |
| 12-26 17:01 | UP | 68¢ | sold @ 55¢ (price below the UT line 49354) | $-2.29 | price above the UT line 49305 |
| 12-26 16:54 | UP | 65¢ | won | $5.01 | price above the UT line 49271 |
| 12-26 16:46 | DOWN | 48¢ | sold @ 35¢ (price above the UT line 49271) | $-3.27 | price below the UT line 49308 |
| 12-26 16:44 | DOWN | 56¢ | won | $7.18 | price below the UT line 49309 |
| 12-26 16:42 | UP | 61¢ | sold @ 21¢ (price below the UT line 49309) | $-6.86 | price above the UT line 49277 |
| 12-26 16:40 | DOWN | 54¢ | sold @ 39¢ (price above the UT line 49277) | $-3.32 | price below the UT line 49298 |
| 12-26 16:35 | UP | 56¢ | sold @ 46¢ (price below the UT line 49298) | $-2.30 | price above the UT line 49270 |
| 12-26 16:33 | DOWN | 66¢ | sold @ 44¢ (price above the UT line 49270) | $-3.80 | price below the UT line 49302 |
| 12-26 16:31 | UP | 67¢ | sold @ 34¢ (price below the UT line 49302) | $-5.06 | price above the UT line 49286 |
| 12-26 16:25 | DOWN | 32¢ | won | $20.60 | price below the UT line 49359 |
| 12-26 16:31 | DOWN | 34¢ | sold @ 33¢ (price above the UT line 49286) | $-1.20 | price below the UT line 49302 |
| 12-26 16:19 | UP | 66¢ | sold @ 82¢ (price below the UT line 49359) | $2.00 | price above the UT line 49299 |
| 12-26 16:16 | DOWN | 52¢ | sold @ 34¢ (price above the UT line 49299) | $-4.06 | price below the UT line 49317 |
| 12-26 16:09 | DOWN | 33¢ | won | $19.63 | price below the UT line 49388 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 17:07 | UP | 74¢ | sold @ 96¢ (BTC moved 1 ATR ($25) its way) | $2.64 | price above the UT line 49340 |
| 12-26 17:05 | DOWN | 45¢ | sold @ 26¢ (price above the UT line 49340) | $-4.87 | price below the UT line 49354 |
| 12-26 16:54 | UP | 65¢ | sold @ 94¢ (BTC moved 1 ATR ($25) its way) | $4.05 | price above the UT line 49271 |
| 12-26 16:46 | DOWN | 48¢ | sold @ 35¢ (price above the UT line 49271) | $-3.27 | price below the UT line 49308 |
| 12-26 16:44 | DOWN | 56¢ | won | $7.18 | price below the UT line 49309 |
| 12-26 16:42 | UP | 61¢ | sold @ 21¢ (price below the UT line 49309) | $-6.86 | price above the UT line 49277 |
| 12-26 16:40 | DOWN | 54¢ | sold @ 39¢ (price above the UT line 49277) | $-3.32 | price below the UT line 49298 |
| 12-26 16:35 | UP | 56¢ | sold @ 46¢ (price below the UT line 49298) | $-2.30 | price above the UT line 49270 |
| 12-26 16:33 | DOWN | 66¢ | sold @ 71¢ (BTC moved 1 ATR ($26) its way) | $0.29 | price below the UT line 49302 |
| 12-26 16:31 | UP | 67¢ | sold @ 34¢ (price below the UT line 49302) | $-5.06 | price above the UT line 49286 |
| 12-26 16:25 | DOWN | 32¢ | sold @ 51¢ (BTC moved 1 ATR ($28) its way) | $4.86 | price below the UT line 49359 |
| 12-26 16:19 | UP | 66¢ | sold @ 82¢ (BTC moved 1 ATR ($27) its way) | $2.00 | price above the UT line 49299 |
| 12-26 16:09 | DOWN | 33¢ | sold @ 52¢ (BTC moved 1 ATR ($25) its way) | $4.70 | price below the UT line 49388 |
| 12-26 16:05 | UP | 45¢ | sold @ 69¢ (BTC moved 1 ATR ($21) its way) | $4.56 | price above the UT line 49320 |
| 12-26 16:02 | DOWN | 56¢ | sold @ 55¢ (price above the UT line 49320) | $-0.77 | price below the UT line 49343 |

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
