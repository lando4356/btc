# 🤖 Chart bot (fake money)

_Updated Sat, 26 Dec 2026 16:11:13 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $415.65 | 95 | 48 (51%) | $-74.29 | -8.0% |
| UT Bot line (1m) | $81.80 | 482 | 165 (34%) | $-407.83 | -8.7% |
| UT 1m, cash out at 1 ATR | $154.82 | 420 | 193 (46%) | $-345.18 | -8.5% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $8.54 ⚠ out of money, no more bets | 567 | 105 (19%) | $-491.46 | -8.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 16:01 | UP | 44¢ | open |  | BUY call, TP 49563 SL 49157 |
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
| 12-26 13:01 | UP | 55¢ | won | $7.78 | BUY call, TP 49835 SL 49031 |
| 12-26 12:46 | UP | 41¢ | lost | $-10.25 | BUY call, TP 49835 SL 49031 |
| 12-26 12:31 | UP | 45¢ | lost | $-10.29 | BUY call, TP 49835 SL 49031 |
| 12-26 12:16 | UP | 45¢ | won | $11.71 | BUY call, TP 49835 SL 49031 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 16:09 | DOWN | 33¢ | open |  | price below the UT line 49388 |
| 12-26 16:05 | UP | 45¢ | sold @ 67¢ (price below the UT line 49388) | $4.10 | price above the UT line 49320 |
| 12-26 16:02 | DOWN | 56¢ | sold @ 55¢ (price above the UT line 49320) | $-0.77 | price below the UT line 49343 |
| 12-26 16:01 | UP | 44¢ | sold @ 44¢ (price below the UT line 49343) | $-0.76 | price above the UT line 49323 |
| 12-26 15:46 | UP | 43¢ | won | $12.71 | price above the UT line 49311 |
| 12-26 15:33 | DOWN | 55¢ | sold @ 88¢ (price above the UT line 49291) | $5.48 | price below the UT line 49417 |
| 12-26 15:32 | UP | 63¢ | sold @ 45¢ (price below the UT line 49417) | $-3.21 | price above the UT line 49392 |
| 12-26 15:31 | DOWN | 49¢ | sold @ 37¢ (price above the UT line 49392) | $-3.08 | price below the UT line 49402 |
| 12-26 15:19 | UP | 61¢ | sold @ 86¢ (price below the UT line 49402) | $3.59 | price above the UT line 49328 |
| 12-26 15:18 | DOWN | 64¢ | sold @ 39¢ (price above the UT line 49328) | $-4.25 | price below the UT line 49340 |
| 12-26 15:16 | UP | 51¢ | sold @ 36¢ (price below the UT line 49340) | $-3.50 | price above the UT line 49309 |
| 12-26 15:12 | DOWN | 66¢ | sold @ 4¢ (price above the UT line 49284) | $-9.59 | price below the UT line 49296 |
| 12-26 15:08 | UP | 72¢ | sold @ 34¢ (price below the UT line 49296) | $-5.34 | price above the UT line 49279 |
| 12-26 15:04 | DOWN | 59¢ | sold @ 28¢ (price above the UT line 49279) | $-5.47 | price below the UT line 49303 |
| 12-26 15:01 | UP | 54¢ | sold @ 41¢ (price below the UT line 49303) | $-2.97 | price above the UT line 49281 |
| 12-26 15:01 | DOWN | 40¢ | sold @ 46¢ (price above the UT line 49281) | $0.64 | price below the UT line 49294 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 16:09 | DOWN | 33¢ | sold @ 52¢ (BTC moved 1 ATR ($25) its way) | $4.70 | price below the UT line 49388 |
| 12-26 16:05 | UP | 45¢ | sold @ 69¢ (BTC moved 1 ATR ($21) its way) | $4.56 | price above the UT line 49320 |
| 12-26 16:02 | DOWN | 56¢ | sold @ 55¢ (price above the UT line 49320) | $-0.77 | price below the UT line 49343 |
| 12-26 15:46 | UP | 43¢ | sold @ 54¢ (BTC moved 1 ATR ($28) its way) | $1.73 | price above the UT line 49311 |
| 12-26 15:33 | DOWN | 55¢ | sold @ 68¢ (BTC moved 1 ATR ($26) its way) | $1.74 | price below the UT line 49417 |
| 12-26 15:32 | UP | 63¢ | sold @ 45¢ (price below the UT line 49417) | $-3.21 | price above the UT line 49392 |
| 12-26 15:31 | DOWN | 49¢ | sold @ 37¢ (price above the UT line 49392) | $-3.08 | price below the UT line 49402 |
| 12-26 15:19 | UP | 61¢ | sold @ 78¢ (BTC moved 1 ATR ($27) its way) | $2.25 | price above the UT line 49328 |
| 12-26 15:18 | DOWN | 64¢ | sold @ 39¢ (price above the UT line 49328) | $-4.25 | price below the UT line 49340 |
| 12-26 15:16 | UP | 51¢ | sold @ 36¢ (price below the UT line 49340) | $-3.50 | price above the UT line 49309 |
| 12-26 15:12 | DOWN | 66¢ | sold @ 4¢ (price above the UT line 49284) | $-9.59 | price below the UT line 49296 |
| 12-26 15:08 | UP | 72¢ | sold @ 34¢ (price below the UT line 49296) | $-5.34 | price above the UT line 49279 |
| 12-26 15:04 | DOWN | 59¢ | sold @ 28¢ (price above the UT line 49279) | $-5.47 | price below the UT line 49303 |
| 12-26 15:01 | UP | 54¢ | sold @ 41¢ (price below the UT line 49303) | $-2.97 | price above the UT line 49281 |
| 12-26 15:01 | DOWN | 40¢ | sold @ 46¢ (BTC moved 1 ATR ($24) its way) | $0.64 | price below the UT line 49294 |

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
