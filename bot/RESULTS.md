# 📄 Paper bot results (fake money)

_Updated Tue, 15 Dec 2026 02:58:51 GMT_

## 🛑 ESCALATE: same failure two runs in a row

Failed again: **Both halves profitable**. Don't keep tweaking strategy settings, fix the layer that owns it (data, fills or code) and log the lesson in PROGRESS.md. The owner decides what happens next.

## 🔍 Evidence checks: DON'T TRUST these results

- ✅ **Live prices**
  - expected: prices change on 8%+ of seconds
  - saw: Kalshi prices changed on 48% of seconds
- ⚠️ **Data coverage**
  - expected: 80%+ of seconds recorded, 5 or fewer gaps
  - saw: 90% of seconds recorded, 39 gap(s) over 30s
  - look at: the run log for data errors; Kalshi/Coinbase blocking or rate limits
- ⚠️ **Fills were real**
  - expected: the buy price still there 1-2s later on 85%+ of buys
  - saw: 58 of 69 buys: the price was still there 1-2s later (11 were gone)
  - look at: bot/v32.mjs entries: buying moves that are already gone; add a delay or a resting order
- ✅ **Believable win rate**
  - expected: under 80% (real edges here are small)
  - saw: 36% won over 158 trades
- ❌ **Both halves profitable**
  - expected: profit in both the first and second half of trades
  - saw: first half $-15.98, second half $-10.35
  - look at: trades by rule in RESULTS.md: which rule loses in which half
- ✅ **Enough trades**
  - expected: 100+ trades
  - saw: 158 of 100


## NO EDGE — do not use real money

**Paper balance:** $3.67 (started $30) · **P&L:** $-26.33 · **57/158 won (36.1%)** · break-even 42.2%

| Rule | Trades | Won | P&L |
|---|---|---|---|
| Dip buys | 56 | 31 | $0.20 |
| Bounce rule | 89 | 18 | $-24.95 |
| 🚀 Takeoffs | 9 | 6 | $0.48 |
| Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | 3 | 2 | $-0.41 |
| Learned: Down · 3-6m left + 3m: down 30+ + price 81¢+ | 1 | 0 | $-1.65 |

**Wins by hour (Chicago time)**: which hours the rules actually work in (needs lots of trades to mean anything)

| Hour | Trades | Won | P&L |
|---|---|---|---|
| 12 am | 29 | 12 | $-7.68 |
| 1 am | 23 | 7 | $-3.61 |
| 2 am | 11 | 1 | $-7.76 |
| 3 am | 8 | 2 | $-1.93 |
| 4 am | 10 | 4 | $-1.87 |
| 5 am | 12 | 5 | $2.36 |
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
| 12-14 08:58 | Bounce rule | Down | 30¢ → 1¢ | loser exit | $-0.3 |
| 12-14 07:43 | Bounce rule | Down | 21¢ → 1¢ | loser exit | $-0.21 |
| 12-14 06:28 | Bounce rule | Up | 24¢ → 2¢ | loser exit | $-0.23 |
| 12-13 11:43 | Bounce rule | Up | 30¢ → 1¢ | loser exit | $-0.3 |
| 12-13 10:58 | Bounce rule | Down | 30¢ → 29¢ | loser exit | $-0.03 |
| 12-13 09:28 | Bounce rule | Down | 30¢ → 8¢ | loser exit | $-0.23 |
| 12-13 08:43 | Bounce rule | Down | 30¢ → 11¢ | loser exit | $-0.2 |
| 12-13 07:56 | Bounce rule | Up | 30¢ → 75¢ | trail stop | $0.43 |
| 12-13 06:43 | Bounce rule | Up | 29¢ → 1¢ | loser exit | $-0.29 |
| 12-12 09:28 | Bounce rule | Up | 16¢ → 1¢ | loser exit | $-0.46 |
| 12-12 06:43 | Bounce rule | Up | 30¢ → 2¢ | loser exit | $-0.57 |
| 12-11 08:13 | Bounce rule | Down | 30¢ → 1¢ | loser exit | $-0.59 |
| 12-11 07:48 | Dip buys | Down | 66¢ → 73¢ | profit (rode to 77c, came off the top) | $0.03 |
| 12-11 06:26 | Dip buys | Up | 68¢ → 50¢ | cut (stop) | $-0.22 |
| 12-10 19:28 | Bounce rule | Up | 28¢ → 23¢ | loser exit | $-0.13 |

**Patterns the finder has proven:** Up | 30m: flat + 3m: up 10-30 + price 51-65¢ · Up | 3-6m left + 3m: down 10-30 + price 36-50¢ · days of data recorded: 20
