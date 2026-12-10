# 📄 Paper bot results (fake money)

_Updated Thu, 10 Dec 2026 02:01:23 GMT_

## 🛑 ESCALATE: same failure two runs in a row

Failed again: **Both halves profitable**. Don't keep tweaking strategy settings, fix the layer that owns it (data, fills or code) and log the lesson in PROGRESS.md. The owner decides what happens next.

## 🔍 Evidence checks: DON'T TRUST these results

- ✅ **Live prices**
  - expected: prices change on 8%+ of seconds
  - saw: Kalshi prices changed on 48% of seconds
- ⚠️ **Data coverage**
  - expected: 80%+ of seconds recorded, 5 or fewer gaps
  - saw: 91% of seconds recorded, 18 gap(s) over 30s
  - look at: the run log for data errors; Kalshi/Coinbase blocking or rate limits
- ✅ **Fills were real**
  - expected: the buy price still there 1-2s later on 85%+ of buys
  - saw: 51 of 60 buys: the price was still there 1-2s later (9 were gone)
- ✅ **Believable win rate**
  - expected: under 80% (real edges here are small)
  - saw: 39% won over 132 trades
- ❌ **Both halves profitable**
  - expected: profit in both the first and second half of trades
  - saw: first half $-11.36, second half $-10.99
  - look at: trades by rule in RESULTS.md: which rule loses in which half
- ✅ **Enough trades**
  - expected: 100+ trades
  - saw: 132 of 100


## NO EDGE — do not use real money

**Paper balance:** $7.65 (started $30) · **P&L:** $-22.35 · **52/132 won (39.4%)** · break-even 43%

| Rule | Trades | Won | P&L |
|---|---|---|---|
| Dip buys | 47 | 28 | $1.02 |
| Bounce rule | 72 | 16 | $-21.79 |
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
| 9 am | 4 | 0 | $-3.89 |
| 10 am | 5 | 2 | $0.07 |
| 11 am | 5 | 1 | $-2.52 |
| 12 pm | 2 | 1 | $-0.36 |
| 1 pm | 3 | 2 | $2.89 |
| 2 pm | 2 | 0 | $-0.98 |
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
| 12-09 20:28 | Bounce rule | Up | 19¢ → 1¢ | loser exit | $-0.73 |
| 12-09 20:14 | Dip buys | Up | 23¢ → 17¢ | cut (stop) | $-0.25 |
| 12-09 19:43 | Bounce rule | Down | 30¢ → 3¢ | loser exit | $-0.82 |
| 12-09 18:37 | Dip buys | Up | 63¢ → 71¢ | profit (rode to 75c, came off the top) | $0.04 |
| 12-09 17:43 | Bounce rule | Down | 30¢ → 7¢ | loser exit | $-0.71 |
| 12-09 16:58 | Bounce rule | Down | 30¢ → 26¢ | loser exit | $-0.17 |
| 12-09 16:13 | Bounce rule | Down | 30¢ → 1¢ | loser exit | $-0.88 |
| 12-09 15:28 | Bounce rule | Down | 24¢ → 1¢ | loser exit | $-1.16 |
| 12-09 15:12 | Dip buys | Down | 18¢ → 12¢ | cut (stop) | $-0.56 |
| 12-09 15:11 | Dip buys | Down | 35¢ → 24¢ | cut (stop) | $-0.42 |
| 12-09 14:06 | Dip buys | Up | 70¢ → 75¢ | profit (rode to 79c, came off the top) | $0.01 |
| 12-09 13:14 | Dip buys | Down | 76¢ → 100¢ | profit (nothing left to squeeze) | $0.22 |
| 12-09 13:13 | Bounce rule | Up | 30¢ → 27¢ | loser exit | $-0.18 |
| 12-09 12:52 | Bounce rule | Up | 28¢ → 77¢ | trail stop | $1.91 |
| 12-09 12:25 | Dip buys | Up | 64¢ → 95¢ | profit (nothing left to squeeze) | $0.28 |

**Patterns the finder has proven:** none yet · days of data recorded: 15
