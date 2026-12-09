# 📄 Paper bot results (fake money)

_Updated Wed, 09 Dec 2026 14:30:09 GMT_

## 🛑 ESCALATE: same failure two runs in a row

Failed again: **Both halves profitable**. Don't keep tweaking strategy settings, fix the layer that owns it (data, fills or code) and log the lesson in PROGRESS.md. The owner decides what happens next.

## 🔍 Evidence checks: DON'T TRUST these results

- ✅ **Live prices**
  - expected: prices change on 8%+ of seconds
  - saw: Kalshi prices changed on 48% of seconds
- ⚠️ **Data coverage**
  - expected: 80%+ of seconds recorded, 5 or fewer gaps
  - saw: 91% of seconds recorded, 16 gap(s) over 30s
  - look at: the run log for data errors; Kalshi/Coinbase blocking or rate limits
- ✅ **Fills were real**
  - expected: the buy price still there 1-2s later on 85%+ of buys
  - saw: 48 of 56 buys: the price was still there 1-2s later (8 were gone)
- ✅ **Believable win rate**
  - expected: under 80% (real edges here are small)
  - saw: 42% won over 122 trades
- ❌ **Both halves profitable**
  - expected: profit in both the first and second half of trades
  - saw: first half $-11.62, second half $-5.07
  - look at: trades by rule in RESULTS.md: which rule loses in which half
- ✅ **Enough trades**
  - expected: 100+ trades
  - saw: 122 of 100


## NO EDGE — do not use real money

**Paper balance:** $13.31 (started $30) · **P&L:** $-16.69 · **51/122 won (41.8%)** · break-even 44%

| Rule | Trades | Won | P&L |
|---|---|---|---|
| Dip buys | 43 | 27 | $2.21 |
| Bounce rule | 66 | 16 | $-17.32 |
| 🚀 Takeoffs | 9 | 6 | $0.48 |
| Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | 3 | 2 | $-0.41 |
| Learned: Down · 3-6m left + 3m: down 30+ + price 81¢+ | 1 | 0 | $-1.65 |

**Wins by hour (Chicago time)**: which hours the rules actually work in (needs lots of trades to mean anything)

| Hour | Trades | Won | P&L |
|---|---|---|---|
| 12 am | 23 | 11 | $-6.48 |
| 1 am | 19 | 5 | $-3.27 |
| 2 am | 8 | 1 | $-6.67 |
| 3 am | 6 | 2 | $-1.24 |
| 4 am | 7 | 3 | $-1.76 |
| 5 am | 10 | 5 | $2.86 |
| 6 am | 6 | 5 | $6.00 |
| 7 am | 6 | 1 | $-4.25 |
| 8 am | 3 | 1 | $-2.51 |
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

**Brakes:** stop for the day after losing 10%; sit out 30 min after 3 losses in a row.

**Last 15 trades**

| Closed (UTC) | Rule | Side | Buy → Sell | Why | P&L |
|---|---|---|---|---|---|
| 12-09 14:06 | Dip buys | Up | 70¢ → 75¢ | profit (rode to 79c, came off the top) | $0.01 |
| 12-09 13:14 | Dip buys | Down | 76¢ → 100¢ | profit (nothing left to squeeze) | $0.22 |
| 12-09 13:13 | Bounce rule | Up | 30¢ → 27¢ | loser exit | $-0.18 |
| 12-09 12:52 | Bounce rule | Up | 28¢ → 77¢ | trail stop | $1.91 |
| 12-09 12:25 | Dip buys | Up | 64¢ → 95¢ | profit (nothing left to squeeze) | $0.28 |
| 12-09 12:18 | 🚀 Takeoffs | Up | 64¢ → 70¢ | profit (rode to 79c, came off the top) | $0.02 |
| 12-09 11:43 | Bounce rule | Up | 30¢ → 5¢ | loser exit | $-1.02 |
| 12-09 11:39 | Dip buys | Up | 70¢ → 62¢ | stale (2 min) | $-0.12 |
| 12-09 11:13 | Bounce rule | Down | 30¢ → 75¢ | trail stop | $1.31 |
| 12-09 10:58 | Bounce rule | Down | 30¢ → 21¢ | loser exit | $-0.31 |
| 12-09 10:20 | Dip buys | Up | 67¢ → 76¢ | profit (2 min) | $0.05 |
| 12-09 09:13 | Bounce rule | Up | 25¢ → 3¢ | loser exit | $-0.89 |
| 12-09 08:18 | Dip buys | Down | 44¢ → 37¢ | cut (stop) | $-0.22 |
| 12-09 08:06 | Dip buys | Down | 60¢ → 48¢ | cut (stop) | $-0.32 |
| 12-09 07:58 | Bounce rule | Up | 30¢ → 25¢ | loser exit | $-0.26 |

**Patterns the finder has proven:** none yet · days of data recorded: 14
