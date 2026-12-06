# 📄 Paper bot results (fake money)

_Updated Sun, 06 Dec 2026 11:38:44 GMT_

## 🛑 ESCALATE: same failure two runs in a row

Failed again: **Both halves profitable**. Don't keep tweaking strategy settings, fix the layer that owns it (data, fills or code) and log the lesson in PROGRESS.md. The owner decides what happens next.

## 🔍 Evidence checks: DON'T TRUST these results

- ✅ **Live prices**
  - expected: prices change on 8%+ of seconds
  - saw: Kalshi prices changed on 47% of seconds
- ⚠️ **Data coverage**
  - expected: 80%+ of seconds recorded, 5 or fewer gaps
  - saw: 92% of seconds recorded, 6 gap(s) over 30s
  - look at: the run log for data errors; Kalshi/Coinbase blocking or rate limits
- ✅ **Fills were real**
  - expected: the buy price still there 1-2s later on 85%+ of buys
  - saw: 39 of 44 buys: the price was still there 1-2s later (5 were gone)
- ✅ **Believable win rate**
  - expected: under 80% (real edges here are small)
  - saw: 43% won over 92 trades
- ❌ **Both halves profitable**
  - expected: profit in both the first and second half of trades
  - saw: first half $-10.96, second half $-1.86
  - look at: trades by rule in RESULTS.md: which rule loses in which half
- ⚠️ **Enough trades**
  - expected: 100+ trades
  - saw: 92 of 100


## NOT PROVEN — 92/100 paper trades

**Paper balance:** $17.18 (started $30) · **P&L:** $-12.82 · **40/92 won (43.5%)** · break-even 44.8%

| Rule | Trades | Won | P&L |
|---|---|---|---|
| Dip buys | 33 | 20 | $-0.68 |
| Bounce rule | 48 | 13 | $-10.73 |
| 🚀 Takeoffs | 7 | 5 | $0.65 |
| Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | 3 | 2 | $-0.41 |
| Learned: Down · 3-6m left + 3m: down 30+ + price 81¢+ | 1 | 0 | $-1.65 |

**Wins by hour (Chicago time)**: which hours the rules actually work in (needs lots of trades to mean anything)

| Hour | Trades | Won | P&L |
|---|---|---|---|
| 12 am | 18 | 9 | $-6.75 |
| 1 am | 13 | 4 | $-3.08 |
| 2 am | 6 | 1 | $-6.13 |
| 3 am | 5 | 2 | $-0.35 |
| 4 am | 5 | 2 | $-1.50 |
| 5 am | 6 | 3 | $1.99 |
| 6 am | 2 | 2 | $5.55 |
| 7 am | 2 | 0 | $-1.94 |
| 8 am | 1 | 0 | $-1.24 |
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
| 12-06 11:29 | Dip buys | Down | 22¢ → 15¢ | cut (stop) | $-0.74 |
| 12-06 11:28 | Dip buys | Down | 25¢ → 30¢ | profit (rode to 34c, came off the top) | $0.14 |
| 12-06 11:28 | Bounce rule | Up | 30¢ → 81¢ | trail stop | $2.49 |
| 12-06 10:58 | Bounce rule | Down | 26¢ → 1¢ | loser exit | $-1.51 |
| 12-06 10:43 | Bounce rule | Up | 16¢ → 15¢ | loser exit | $-0.19 |
| 12-06 10:11 | Dip buys | Up | 58¢ → 64¢ | profit (rode to 71c, came off the top) | $0.04 |
| 12-06 09:50 | Dip buys | Up | 76¢ → 83¢ | profit (rode to 87c, came off the top) | $0.09 |
| 12-06 08:44 | Bounce rule | Down | 30¢ → 26¢ | loser exit | $-0.27 |
| 12-06 08:13 | Bounce rule | Up | 30¢ → 3¢ | loser exit | $-1.64 |
| 12-06 07:49 | Bounce rule | Up | 21¢ → 74¢ | trail stop | $3.61 |
| 12-06 07:14 | Dip buys | Up | 68¢ → 99¢ | profit (nothing left to squeeze) | $0.57 |
| 12-06 06:29 | Dip buys | Down | 78¢ → 100¢ | profit (nothing left to squeeze) | $0.2 |
| 12-06 06:13 | Dip buys | Up | 47¢ → 69¢ | profit (model says it will drop back) | $0.37 |
| 12-05 07:13 | Bounce rule | Up | 30¢ → 6¢ | loser exit | $-1.22 |
| 12-05 06:15 | Bounce rule | Down | 22¢ → 0¢ | settled | $-1.54 |

**Patterns the finder has proven:** none yet · days of data recorded: 11
