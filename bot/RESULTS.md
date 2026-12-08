# 📄 Paper bot results (fake money)

_Updated Tue, 08 Dec 2026 03:57:05 GMT_

## 🛑 ESCALATE: same failure two runs in a row

Failed again: **Both halves profitable**. Don't keep tweaking strategy settings, fix the layer that owns it (data, fills or code) and log the lesson in PROGRESS.md. The owner decides what happens next.

## 🔍 Evidence checks: DON'T TRUST these results

- ✅ **Live prices**
  - expected: prices change on 8%+ of seconds
  - saw: Kalshi prices changed on 47% of seconds
- ⚠️ **Data coverage**
  - expected: 80%+ of seconds recorded, 5 or fewer gaps
  - saw: 90% of seconds recorded, 10 gap(s) over 30s
  - look at: the run log for data errors; Kalshi/Coinbase blocking or rate limits
- ✅ **Fills were real**
  - expected: the buy price still there 1-2s later on 85%+ of buys
  - saw: 39 of 45 buys: the price was still there 1-2s later (6 were gone)
- ✅ **Believable win rate**
  - expected: under 80% (real edges here are small)
  - saw: 41% won over 99 trades
- ❌ **Both halves profitable**
  - expected: profit in both the first and second half of trades
  - saw: first half $-12.23, second half $-7.14
  - look at: trades by rule in RESULTS.md: which rule loses in which half
- ⚠️ **Enough trades**
  - expected: 100+ trades
  - saw: 99 of 100


## NOT PROVEN — 99/100 paper trades

**Paper balance:** $10.63 (started $30) · **P&L:** $-19.37 · **41/99 won (41.4%)** · break-even 43.8%

| Rule | Trades | Won | P&L |
|---|---|---|---|
| Dip buys | 34 | 21 | $0.02 |
| Bounce rule | 54 | 13 | $-17.98 |
| 🚀 Takeoffs | 7 | 5 | $0.65 |
| Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | 3 | 2 | $-0.41 |
| Learned: Down · 3-6m left + 3m: down 30+ + price 81¢+ | 1 | 0 | $-1.65 |

**Wins by hour (Chicago time)**: which hours the rules actually work in (needs lots of trades to mean anything)

| Hour | Trades | Won | P&L |
|---|---|---|---|
| 12 am | 19 | 9 | $-7.73 |
| 1 am | 14 | 4 | $-3.96 |
| 2 am | 6 | 1 | $-6.13 |
| 3 am | 5 | 2 | $-0.35 |
| 4 am | 5 | 2 | $-1.50 |
| 5 am | 7 | 4 | $2.69 |
| 6 am | 3 | 2 | $3.79 |
| 7 am | 4 | 0 | $-4.29 |
| 8 am | 2 | 0 | $-2.52 |
| 9 am | 1 | 0 | $-1.75 |
| 10 am | 3 | 2 | $1.12 |
| 11 am | 4 | 1 | $-1.81 |
| 12 pm | 1 | 0 | $-0.40 |
| 1 pm | 2 | 2 | $3.71 |
| 3 pm | 3 | 2 | $0.62 |
| 4 pm | 3 | 0 | $-3.92 |
| 5 pm | 2 | 1 | $0.41 |
| 6 pm | 4 | 2 | $-1.41 |
| 7 pm | 1 | 0 | $-0.40 |
| 8 pm | 3 | 2 | $0.17 |
| 9 pm | 2 | 1 | $-1.35 |
| 10 pm | 3 | 2 | $-0.02 |
| 11 pm | 2 | 2 | $5.66 |

**Brakes:** stop for the day after losing 10%; sit out 30 min after 3 losses in a row. **Now:** daily stop: down 10% today, done until tomorrow

**Last 15 trades**

| Closed (UTC) | Rule | Side | Buy → Sell | Why | P&L |
|---|---|---|---|---|---|
| 12-07 07:58 | Bounce rule | Down | 30¢ → 1¢ | loser exit | $-0.88 |
| 12-07 06:28 | Bounce rule | Up | 30¢ → 6¢ | loser exit | $-0.98 |
| 12-06 15:00 | Bounce rule | Up | 16¢ → 0¢ | settled | $-1.28 |
| 12-06 13:58 | Bounce rule | Down | 30¢ → 2¢ | loser exit | $-1.13 |
| 12-06 13:13 | Bounce rule | Down | 24¢ → 4¢ | loser exit | $-1.22 |
| 12-06 13:00 | Bounce rule | Up | 16¢ → 0¢ | settled | $-1.76 |
| 12-06 11:44 | Dip buys | Up | 63¢ → 100¢ | profit (nothing left to squeeze) | $0.7 |
| 12-06 11:29 | Dip buys | Down | 22¢ → 15¢ | cut (stop) | $-0.74 |
| 12-06 11:28 | Dip buys | Down | 25¢ → 30¢ | profit (rode to 34c, came off the top) | $0.14 |
| 12-06 11:28 | Bounce rule | Up | 30¢ → 81¢ | trail stop | $2.49 |
| 12-06 10:58 | Bounce rule | Down | 26¢ → 1¢ | loser exit | $-1.51 |
| 12-06 10:43 | Bounce rule | Up | 16¢ → 15¢ | loser exit | $-0.19 |
| 12-06 10:11 | Dip buys | Up | 58¢ → 64¢ | profit (rode to 71c, came off the top) | $0.04 |
| 12-06 09:50 | Dip buys | Up | 76¢ → 83¢ | profit (rode to 87c, came off the top) | $0.09 |
| 12-06 08:44 | Bounce rule | Down | 30¢ → 26¢ | loser exit | $-0.27 |

**Patterns the finder has proven:** none yet · days of data recorded: 13
