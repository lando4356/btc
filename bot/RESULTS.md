# 📄 Paper bot results (fake money)

_Updated Thu, 17 Dec 2026 01:05:01 GMT_

## 🛑 ESCALATE: same failure two runs in a row

Failed again: **Both halves profitable**. Don't keep tweaking strategy settings, fix the layer that owns it (data, fills or code) and log the lesson in PROGRESS.md. The owner decides what happens next.

## 🔍 Evidence checks: DON'T TRUST these results

- ✅ **Live prices**
  - expected: prices change on 8%+ of seconds
  - saw: Kalshi prices changed on 48% of seconds
- ⚠️ **Data coverage**
  - expected: 80%+ of seconds recorded, 5 or fewer gaps
  - saw: 89% of seconds recorded, 47 gap(s) over 30s
  - look at: the run log for data errors; Kalshi/Coinbase blocking or rate limits
- ⚠️ **Fills were real**
  - expected: the buy price still there 1-2s later on 85%+ of buys
  - saw: 59 of 73 buys: the price was still there 1-2s later (14 were gone)
  - look at: bot/v32.mjs entries: buying moves that are already gone; add a delay or a resting order
- ✅ **Believable win rate**
  - expected: under 80% (real edges here are small)
  - saw: 34% won over 186 trades
- ❌ **Both halves profitable**
  - expected: profit in both the first and second half of trades
  - saw: first half $-12.12, second half $-14.85
  - look at: trades by rule in RESULTS.md: which rule loses in which half
- ✅ **Enough trades**
  - expected: 100+ trades
  - saw: 186 of 100


## NO EDGE — do not use real money

**Paper balance:** $3.03 (started $30) · **P&L:** $-26.97 · **63/186 won (33.9%)** · break-even 39.9%

| Rule | Trades | Won | P&L |
|---|---|---|---|
| Dip buys | 60 | 32 | $0.44 |
| Bounce rule | 113 | 23 | $-25.83 |
| 🚀 Takeoffs | 9 | 6 | $0.48 |
| Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | 3 | 2 | $-0.41 |
| Learned: Down · 3-6m left + 3m: down 30+ + price 81¢+ | 1 | 0 | $-1.65 |

**Wins by hour (Chicago time)**: which hours the rules actually work in (needs lots of trades to mean anything)

| Hour | Trades | Won | P&L |
|---|---|---|---|
| 12 am | 31 | 14 | $-6.80 |
| 1 am | 28 | 9 | $-2.08 |
| 2 am | 12 | 1 | $-8.05 |
| 3 am | 9 | 2 | $-2.36 |
| 4 am | 12 | 4 | $-2.49 |
| 5 am | 14 | 5 | $1.97 |
| 6 am | 9 | 6 | $5.85 |
| 7 am | 7 | 1 | $-4.40 |
| 8 am | 5 | 2 | $-1.39 |
| 9 am | 6 | 0 | $-4.37 |
| 10 am | 9 | 3 | $-0.11 |
| 11 am | 8 | 1 | $-3.14 |
| 12 pm | 3 | 1 | $-0.60 |
| 1 pm | 5 | 2 | $2.70 |
| 2 pm | 2 | 0 | $-0.98 |
| 3 pm | 3 | 2 | $0.62 |
| 4 pm | 3 | 0 | $-3.92 |
| 5 pm | 4 | 1 | $0.18 |
| 6 pm | 5 | 2 | $-1.66 |
| 7 pm | 1 | 0 | $-0.40 |
| 8 pm | 3 | 2 | $0.17 |
| 9 pm | 2 | 1 | $-1.35 |
| 10 pm | 3 | 2 | $-0.02 |
| 11 pm | 2 | 2 | $5.66 |

**Brakes:** stop for the day after losing 10%; sit out 30 min after 3 losses in a row. **Now:** 3 losses in a row: pausing 30 min

**Last 15 trades**

| Closed (UTC) | Rule | Side | Buy → Sell | Why | P&L |
|---|---|---|---|---|---|
| 12-17 00:58 | Bounce rule | Up | 30¢ → 6¢ | loser exit | $-0.25 |
| 12-16 23:58 | Bounce rule | Down | 19¢ → 1¢ | loser exit | $-0.19 |
| 12-16 23:13 | Bounce rule | Down | 30¢ → 28¢ | loser exit | $-0.04 |
| 12-16 19:29 | Bounce rule | Up | 29¢ → 25¢ | loser exit | $-0.06 |
| 12-16 18:28 | Bounce rule | Down | 30¢ → 7¢ | loser exit | $-0.24 |
| 12-16 17:44 | Dip buys | Up | 23¢ → 13¢ | cut (stop) | $-0.13 |
| 12-16 17:28 | Bounce rule | Up | 30¢ → 25¢ | loser exit | $-0.07 |
| 12-16 16:58 | Bounce rule | Down | 30¢ → 13¢ | loser exit | $-0.18 |
| 12-16 16:44 | Dip buys | Up | 33¢ → 99¢ | profit (nothing left to squeeze) | $0.63 |
| 12-16 15:58 | Bounce rule | Down | 30¢ → 10¢ | loser exit | $-0.21 |
| 12-16 14:43 | Bounce rule | Down | 28¢ → 1¢ | loser exit | $-0.28 |
| 12-16 13:29 | Dip buys | Up | 26¢ → 14¢ | cut (stop) | $-0.15 |
| 12-16 12:58 | Bounce rule | Up | 30¢ → 1¢ | loser exit | $-0.3 |
| 12-16 12:44 | Bounce rule | Up | 30¢ → 77¢ | trail stop | $0.45 |
| 12-16 11:43 | Bounce rule | Up | 28¢ → 1¢ | loser exit | $-0.28 |

**Patterns the finder has proven:** Down | 30m: flat + 3m: down 30+ + price 81¢+ · days of data recorded: 22
