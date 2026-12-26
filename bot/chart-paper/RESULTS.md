# 🤖 Chart bot (fake money)

_Updated Sat, 26 Dec 2026 11:10:03 GMT_

Buys and sells with the chart's lines: TP / SL calls on 5-minute candles, the UT Bot line on 1-minute candles (the hollow rule also sells when the candle being drawn turns against it). $10 a bet on a fresh $500 for each rule, real Kalshi prices and fees. **Not proven.**

| Rule | Balance | Bets | Won | P&L | P&L per $ bet |
|---|---|---|---|---|---|
| TP / SL lines | $472.41 | 75 | 40 (53%) | $-17.22 | -2.4% |
| UT Bot line (1m) | $108.99 | 421 | 145 (34%) | $-380.98 | -9.3% |
| UT 1m, cash out at 1 ATR | $187.44 | 367 | 172 (47%) | $-302.53 | -8.5% |
| UT 1m, cash on a hollow candle, 30 s cooldown | $8.54 ⚠ out of money, no more bets | 567 | 105 (19%) | $-491.46 | -8.9% |

## TP / SL lines

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 11:01 | UP | 33¢ | open |  | BUY call, TP 49835 SL 49031 |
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
| 12-26 11:06 | UP | 61¢ | open |  | price above the UT line 49328 |
| 12-26 11:01 | DOWN | 72¢ | sold @ 39¢ (price above the UT line 49328) | $-4.70 | price below the UT line 49347 |
| 12-26 10:46 | UP | 63¢ | won | $5.30 | price above the UT line 48992 |
| 12-26 10:46 | DOWN | 37¢ | sold @ 37¢ (price above the UT line 48992) | $-0.90 | price below the UT line 49011 |
| 12-26 10:31 | UP | 47¢ | sold @ 87¢ (price below the UT line 49058) | $7.86 | price above the UT line 48870 |
| 12-26 10:21 | DOWN | 44¢ | lost | $-10.06 | price below the UT line 48920 |
| 12-26 10:16 | UP | 58¢ | sold @ 56¢ (price below the UT line 48920) | $-0.93 | price above the UT line 48831 |
| 12-26 10:12 | UP | 55¢ | won | $7.78 | price above the UT line 48744 |
| 12-26 10:03 | DOWN | 52¢ | sold @ 45¢ (price above the UT line 48744) | $-2.00 | price below the UT line 48817 |
| 12-26 10:02 | UP | 65¢ | sold @ 48¢ (price below the UT line 48817) | $-3.06 | price above the UT line 48785 |
| 12-26 10:01 | DOWN | 48¢ | sold @ 35¢ (price above the UT line 48785) | $-3.27 | price below the UT line 48804 |
| 12-26 09:48 | DOWN | 48¢ | won | $10.05 | price below the UT line 48962 |
| 12-26 09:46 | UP | 68¢ | sold @ 52¢ (price below the UT line 48962) | $-2.71 | price above the UT line 48926 |
| 12-26 09:34 | DOWN | 37¢ | sold @ 100¢ (price above the UT line 48926) | $16.56 | price below the UT line 49101 |
| 12-26 09:31 | UP | 77¢ | sold @ 63¢ (price below the UT line 49101) | $-2.03 | price above the UT line 49078 |
| 12-26 09:16 | DOWN | 74¢ | won | $3.20 | price below the UT line 49121 |

## UT 1m, cash out at 1 ATR

| When (UTC) | Side | Paid | Result | P&L | Why |
|---|---|---|---|---|---|
| 12-26 11:06 | UP | 61¢ | open |  | price above the UT line 49328 |
| 12-26 11:01 | DOWN | 72¢ | sold @ 39¢ (price above the UT line 49328) | $-4.70 | price below the UT line 49347 |
| 12-26 10:46 | UP | 63¢ | sold @ 78¢ (BTC moved 1 ATR ($32) its way) | $1.81 | price above the UT line 48992 |
| 12-26 10:46 | DOWN | 37¢ | sold @ 37¢ (price above the UT line 48992) | $-0.90 | price below the UT line 49011 |
| 12-26 10:31 | UP | 47¢ | sold @ 76¢ (BTC moved 1 ATR ($34) its way) | $5.45 | price above the UT line 48870 |
| 12-26 10:21 | DOWN | 44¢ | lost | $-10.06 | price below the UT line 48920 |
| 12-26 10:12 | UP | 55¢ | sold @ 100¢ (BTC moved 1 ATR ($46) its way) | $7.78 | price above the UT line 48744 |
| 12-26 10:03 | DOWN | 52¢ | sold @ 74¢ (BTC moved 1 ATR ($39) its way) | $3.58 | price below the UT line 48817 |
| 12-26 10:02 | UP | 65¢ | sold @ 48¢ (price below the UT line 48817) | $-3.06 | price above the UT line 48785 |
| 12-26 09:48 | DOWN | 48¢ | sold @ 68¢ (BTC moved 1 ATR ($28) its way) | $3.34 | price below the UT line 48962 |
| 12-26 09:46 | UP | 68¢ | sold @ 52¢ (price below the UT line 48962) | $-2.71 | price above the UT line 48926 |
| 12-26 09:34 | DOWN | 37¢ | sold @ 56¢ (BTC moved 1 ATR ($20) its way) | $4.21 | price below the UT line 49101 |
| 12-26 09:31 | UP | 77¢ | sold @ 63¢ (price below the UT line 49101) | $-2.03 | price above the UT line 49078 |
| 12-26 09:16 | DOWN | 74¢ | sold @ 100¢ (BTC moved 1 ATR ($22) its way) | $3.20 | price below the UT line 49121 |
| 12-26 09:10 | UP | 47¢ | sold @ 80¢ (BTC moved 1 ATR ($21) its way) | $6.32 | price above the UT line 49063 |
| 12-26 09:03 | DOWN | 50¢ | sold @ 70¢ (BTC moved 1 ATR ($22) its way) | $3.35 | price below the UT line 49113 |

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
