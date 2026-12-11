# 📄 Paper bot results (fake money)

_Updated Fri, 11 Dec 2026 12:34:40 GMT_

## 🛑 ESCALATE: same failure two runs in a row

Failed again: **Both halves profitable**. Don't keep tweaking strategy settings, fix the layer that owns it (data, fills or code) and log the lesson in PROGRESS.md. The owner decides what happens next.

## 🔍 Evidence checks: DON'T TRUST these results

- ✅ **Live prices**
  - expected: prices change on 8%+ of seconds
  - saw: Kalshi prices changed on 49% of seconds
- ⚠️ **Data coverage**
  - expected: 80%+ of seconds recorded, 5 or fewer gaps
  - saw: 90% of seconds recorded, 25 gap(s) over 30s
  - look at: the run log for data errors; Kalshi/Coinbase blocking or rate limits
- ⚠️ **Fills were real**
  - expected: the buy price still there 1-2s later on 85%+ of buys
  - saw: 58 of 69 buys: the price was still there 1-2s later (11 were gone)
  - look at: bot/v32.mjs entries: buying moves that are already gone; add a delay or a resting order
- ✅ **Believable win rate**
  - expected: under 80% (real edges here are small)
  - saw: 38% won over 147 trades
- ❌ **Both halves profitable**
  - expected: profit in both the first and second half of trades
  - saw: first half $-7.07, second half $-16.87
  - look at: trades by rule in RESULTS.md: which rule loses in which half
- ✅ **Enough trades**
  - expected: 100+ trades
  - saw: 147 of 100


## NO EDGE — do not use real money

**Paper balance:** $6.06 (started $30) · **P&L:** $-23.94 · **56/147 won (38.1%)** · break-even 43.3%

| Rule | Trades | Won | P&L |
|---|---|---|---|
| Dip buys | 56 | 31 | $0.20 |
| Bounce rule | 78 | 17 | $-22.56 |
| 🚀 Takeoffs | 9 | 6 | $0.48 |
| Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | 3 | 2 | $-0.41 |
| Learned: Down · 3-6m left + 3m: down 30+ + price 81¢+ | 1 | 0 | $-1.65 |

**Wins by hour (Chicago time)**: which hours the rules actually work in (needs lots of trades to mean anything)

| Hour | Trades | Won | P&L |
|---|---|---|---|
| 12 am | 26 | 12 | $-6.59 |
| 1 am | 21 | 6 | $-3.83 |
| 2 am | 9 | 1 | $-7.26 |
| 3 am | 6 | 2 | $-1.24 |
| 4 am | 9 | 4 | $-1.84 |
| 5 am | 11 | 5 | $2.66 |
| 6 am | 6 | 5 | $6.00 |
| 7 am | 6 | 1 | $-4.25 |
| 8 am | 4 | 2 | $-1.11 |
| 9 am | 5 | 0 | $-4.16 |
| 10 am | 7 | 2 | $-0.56 |
| 11 am | 6 | 1 | $-2.94 |
| 12 pm | 2 | 1 | $-0.36 |
| 1 pm | 4 | 2 | $2.76 |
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
| 12-11 08:13 | Bounce rule | Down | 30¢ → 1¢ | loser exit | $-0.59 |
| 12-11 07:48 | Dip buys | Down | 66¢ → 73¢ | profit (rode to 77c, came off the top) | $0.03 |
| 12-11 06:26 | Dip buys | Up | 68¢ → 50¢ | cut (stop) | $-0.22 |
| 12-10 19:28 | Bounce rule | Up | 28¢ → 23¢ | loser exit | $-0.13 |
| 12-10 17:44 | Dip buys | Up | 16¢ → 7¢ | cut (stop) | $-0.42 |
| 12-10 16:21 | Dip buys | Up | 70¢ → 70¢ | stale (2 min) | $-0.04 |
| 12-10 16:13 | Bounce rule | Down | 30¢ → 1¢ | loser exit | $-0.59 |
| 12-10 15:43 | Bounce rule | Down | 30¢ → 18¢ | loser exit | $-0.27 |
| 12-10 15:00 | Bounce rule | Down | 30¢ → 100¢ | settled | $1.4 |
| 12-10 11:54 | Dip buys | Down | 65¢ → 49¢ | cut (stop) | $-0.2 |
| 12-10 10:43 | Dip buys | Up | 31¢ → 25¢ | cut (stop) | $-0.18 |
| 12-10 10:24 | Dip buys | Up | 66¢ → 80¢ | profit (rode to 86c, came off the top) | $0.1 |
| 12-10 07:13 | Bounce rule | Up | 30¢ → 1¢ | loser exit | $-0.59 |
| 12-10 06:33 | Dip buys | Down | 62¢ → 47¢ | cut (stop) | $-0.19 |
| 12-10 06:14 | Dip buys | Up | 66¢ → 99¢ | profit (nothing left to squeeze) | $0.3 |

**Patterns the finder has proven:** none yet · days of data recorded: 16
