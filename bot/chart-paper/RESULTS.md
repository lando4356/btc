# 🤖 Chart bot (fake money)

_Updated Sat, 26 Dec 2026 12:40:58 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $451.14 | 81 | 42 (52%) | $-38.57 | -4.9% |
| UT Bot line (1m) | $95.27 | 440 | 151 (34%) | $-394.74 | -9.2% |
| UT 1m, cash out at 1 ATR | $171.89 | 384 | 178 (46%) | $-328.11 | -8.8% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $8.54 ⚠ out of money, no more bets | 567 | 105 (19%) | $-491.46 | -8.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 12:31 | UP | 45¢ | open |  | BUY call, TP 49835 SL 49031 |
| 12-26 12:16 | UP | 45¢ | won | $11.71 | BUY call, TP 49835 SL 49031 |
| 12-26 12:01 | UP | 43¢ | lost | $-10.29 | BUY call, TP 49835 SL 49031 |
| 12-26 11:46 | UP | 55¢ | won | $7.78 | BUY call, TP 49835 SL 49031 |
| 12-26 11:31 | UP | 61¢ | lost | $-10.03 | BUY call, TP 49835 SL 49031 |
| 12-26 11:16 | UP | 49¢ | lost | $-10.15 | BUY call, TP 49835 SL 49031 |
| 12-26 11:01 | UP | 33¢ | lost | $-10.37 | BUY call, TP 49835 SL 49031 |
| 12-26 04:16 | DOWN | 63¢ | sold @ 93¢ (TP line touched) | $4.18 | SELL call, TP 48744 SL 49706 |
| 12-26 04:01 | DOWN | 44¢ | won | $11.94 | SELL call, TP 48744 SL 49706 |
| 12-26 03:46 | DOWN | 43¢ | won | $12.71 | SELL call, TP 48744 SL 49706 |
| 12-26 03:31 | DOWN | 47¢ | lost | $-10.24 | SELL call, TP 48744 SL 49706 |
| 12-26 03:16 | DOWN | 50¢ | lost | $-10.35 | SELL call, TP 48744 SL 49706 |
| 12-26 03:01 | DOWN | 45¢ | won | $11.71 | SELL call, TP 48941 SL 49835 |
| 12-25 21:16 | UP | 57¢ | won | $7.01 | BUY call, TP 49739 SL 49226 |
| 12-25 21:01 | DOWN | 36¢ | sold @ 4¢ (BUY call, TP 49739 SL 49226) | $-9.16 | SELL call, TP 49037 SL 49483 |
| 12-25 20:46 | DOWN | 47¢ | won | $10.76 | SELL call, TP 49037 SL 49483 |

## UT Bot line (1m)

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 12:31 | DOWN | 57¢ | open |  | price below the UT line 49228 |
| 12-26 12:21 | UP | 57¢ | won | $7.01 | price above the UT line 49177 |
| 12-26 12:31 | UP | 45¢ | sold @ 43¢ (price below the UT line 49228) | $-1.21 | price above the UT line 49205 |
| 12-26 12:19 | DOWN | 61¢ | sold @ 43¢ (price above the UT line 49177) | $-3.43 | price below the UT line 49195 |
| 12-26 12:17 | UP | 59¢ | sold @ 39¢ (price below the UT line 49195) | $-3.75 | price above the UT line 49183 |
| 12-26 12:16 | DOWN | 56¢ | sold @ 41¢ (price above the UT line 49183) | $-3.14 | price below the UT line 49199 |
| 12-26 12:08 | DOWN | 35¢ | won | $17.75 | price below the UT line 49292 |
| 12-26 12:04 | UP | 48¢ | sold @ 65¢ (price below the UT line 49292) | $2.73 | price above the UT line 49214 |
| 12-26 12:01 | DOWN | 62¢ | sold @ 52¢ (price above the UT line 49214) | $-2.15 | price below the UT line 49242 |
| 12-26 11:51 | DOWN | 38¢ | lost | $-10.31 | price below the UT line 49256 |
| 12-26 12:01 | UP | 43¢ | sold @ 38¢ (price below the UT line 49242) | $-1.93 | price above the UT line 49231 |
| 12-26 11:47 | UP | 74¢ | sold @ 62¢ (price below the UT line 49256) | $-1.96 | price above the UT line 49234 |
| 12-26 11:46 | DOWN | 46¢ | sold @ 26¢ (price above the UT line 49234) | $-4.86 | price below the UT line 49230 |
| 12-26 11:42 | DOWN | 71¢ | won | $3.85 | price below the UT line 49235 |
| 12-26 11:39 | UP | 61¢ | sold @ 29¢ (price below the UT line 49235) | $-5.63 | price above the UT line 49209 |
| 12-26 11:32 | DOWN | 54¢ | sold @ 39¢ (price above the UT line 49209) | $-3.32 | price below the UT line 49243 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 12:31 | DOWN | 57¢ | sold @ 81¢ (BTC moved 1 ATR ($23) its way) | $3.59 | price below the UT line 49228 |
| 12-26 12:21 | UP | 57¢ | sold @ 91¢ (BTC moved 1 ATR ($27) its way) | $5.38 | price above the UT line 49177 |
| 12-26 12:19 | DOWN | 61¢ | sold @ 43¢ (price above the UT line 49177) | $-3.43 | price below the UT line 49195 |
| 12-26 12:17 | UP | 59¢ | sold @ 39¢ (price below the UT line 49195) | $-3.75 | price above the UT line 49183 |
| 12-26 12:08 | DOWN | 35¢ | sold @ 68¢ (BTC moved 1 ATR ($24) its way) | $8.36 | price below the UT line 49292 |
| 12-26 12:04 | UP | 48¢ | sold @ 55¢ (BTC moved 1 ATR ($21) its way) | $0.70 | price above the UT line 49214 |
| 12-26 12:01 | DOWN | 62¢ | sold @ 52¢ (price above the UT line 49214) | $-2.15 | price below the UT line 49242 |
| 12-26 11:51 | DOWN | 38¢ | lost | $-10.31 | price below the UT line 49256 |
| 12-26 12:01 | UP | 43¢ | sold @ 38¢ (price below the UT line 49242) | $-1.93 | price above the UT line 49231 |
| 12-26 11:47 | UP | 74¢ | sold @ 62¢ (price below the UT line 49256) | $-1.96 | price above the UT line 49234 |
| 12-26 11:46 | DOWN | 46¢ | sold @ 26¢ (price above the UT line 49234) | $-4.86 | price below the UT line 49230 |
| 12-26 11:42 | DOWN | 71¢ | won | $3.85 | price below the UT line 49235 |
| 12-26 11:39 | UP | 61¢ | sold @ 29¢ (price below the UT line 49235) | $-5.63 | price above the UT line 49209 |
| 12-26 11:32 | DOWN | 54¢ | sold @ 39¢ (price above the UT line 49209) | $-3.32 | price below the UT line 49243 |
| 12-26 11:31 | UP | 56¢ | sold @ 46¢ (price below the UT line 49243) | $-2.30 | price above the UT line 49217 |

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
