# 📄 Paper bot results (fake money)

_Updated Wed, 02 Dec 2026 21:17:14 GMT_

## 🔍 Evidence checks: NOT PROVEN yet

- ✅ **Live prices**
  - expected: prices change on 8%+ of seconds
  - saw: Kalshi prices changed on 44% of seconds
- ✅ **Data coverage**
  - expected: 80%+ of seconds recorded, 5 or fewer gaps
  - saw: 92% of seconds recorded, 2 gap(s) over 30s
- ✅ **Fills were real**
  - expected: the buy price still there 1-2s later on 85%+ of buys
  - saw: 22 of 24 buys: the price was still there 1-2s later (2 were gone)
- ✅ **Believable win rate**
  - expected: under 80% (real edges here are small)
  - saw: 38% won over 55 trades
- ⚠️ **Both halves profitable**
  - expected: profit in both the first and second half of trades
  - saw: first half $-16.51, second half $5.68
  - look at: trades by rule in RESULTS.md: which rule loses in which half
- ⚠️ **Enough trades**
  - expected: 100+ trades
  - saw: 55 of 100


## NOT PROVEN — 55/100 paper trades

**Paper balance:** $19.17 (started $30) · **P&L:** $-10.83 · **21/55 won (38.2%)** · break-even 43.3%

| Rule | Trades | Won | P&L |
|---|---|---|---|
| Dip buys | 15 | 6 | $-3.03 |
| Bounce rule | 31 | 9 | $-6.48 |
| 🚀 Takeoffs | 5 | 4 | $0.74 |
| Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | 3 | 2 | $-0.41 |
| Learned: Down · 3-6m left + 3m: down 30+ + price 81¢+ | 1 | 0 | $-1.65 |

**Wins by hour (Chicago time)**: which hours the rules actually work in (needs lots of trades to mean anything)

| Hour | Trades | Won | P&L |
|---|---|---|---|
| 12 am | 12 | 7 | $-1.32 |
| 1 am | 9 | 2 | $-4.35 |
| 2 am | 4 | 1 | $-4.22 |
| 3 am | 4 | 1 | $-0.44 |
| 4 am | 2 | 1 | $0.16 |
| 5 am | 3 | 1 | $0.10 |
| 6 am | 2 | 2 | $5.55 |
| 7 am | 2 | 0 | $-1.94 |
| 8 am | 1 | 0 | $-1.24 |
| 9 am | 1 | 0 | $-1.75 |
| 10 am | 3 | 2 | $1.12 |
| 11 am | 4 | 1 | $-1.81 |
| 12 pm | 1 | 0 | $-0.40 |
| 1 pm | 2 | 2 | $3.71 |
| 3 pm | 1 | 1 | $0.27 |
| 4 pm | 1 | 0 | $-1.78 |
| 5 pm | 1 | 0 | $-0.31 |
| 6 pm | 2 | 0 | $-2.18 |

**Brakes:** stop for the day after losing 10%; sit out 30 min after 3 losses in a row.

**Last 15 trades**

| Closed (UTC) | Rule | Side | Buy → Sell | Why | P&L |
|---|---|---|---|---|---|
| 12-02 19:29 | Dip buys | Up | 59¢ → 100¢ | profit (nothing left to squeeze) | $1.17 |
| 12-02 19:27 | Bounce rule | Up | 30¢ → 82¢ | trail stop | $2.54 |
| 12-02 18:36 | Dip buys | Down | 65¢ → 49¢ | cut (stop) | $-0.4 |
| 12-02 17:33 | Dip buys | Up | 71¢ → 72¢ | profit (2 min) | $-0.04 |
| 12-02 17:28 | Bounce rule | Down | 30¢ → 24¢ | loser exit | $-0.37 |
| 12-02 17:15 | Bounce rule | Up | 30¢ → 0¢ | settled | $-1.5 |
| 12-02 17:07 | Dip buys | Down | 59¢ → 68¢ | profit (rode to 75c, came off the top) | $0.1 |
| 12-02 16:59 | Dip buys | Down | 77¢ → 100¢ | profit (nothing left to squeeze) | $0.43 |
| 12-02 16:30 | Bounce rule | Up | 30¢ → 0¢ | settled | $-1.8 |
| 12-02 16:10 | Bounce rule | Up | 30¢ → 81¢ | trail stop | $2.49 |
| 12-02 15:28 | Bounce rule | Down | 30¢ → 1¢ | loser exit | $-1.75 |
| 12-02 14:28 | Bounce rule | Down | 30¢ → 10¢ | loser exit | $-1.24 |
| 12-02 13:29 | Dip buys | Down | 46¢ → 34¢ | cut (stop) | $-0.62 |
| 12-02 13:28 | Bounce rule | Down | 30¢ → 12¢ | loser exit | $-1.32 |
| 12-02 12:59 | Bounce rule | Down | 30¢ → 78¢ | trail stop | $2.8 |

**Patterns the finder has proven:** none yet · days of data recorded: 7
