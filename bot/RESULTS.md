# 📄 Paper bot results (fake money)

_Updated Wed, 16 Dec 2026 13:33:36 GMT_

## 🛑 ESCALATE: same failure two runs in a row

Failed again: **Both halves profitable**. Don't keep tweaking strategy settings, fix the layer that owns it (data, fills or code) and log the lesson in PROGRESS.md. The owner decides what happens next.

## 🔍 Evidence checks: DON'T TRUST these results

- ✅ **Live prices**
  - expected: prices change on 8%+ of seconds
  - saw: Kalshi prices changed on 48% of seconds
- ⚠️ **Data coverage**
  - expected: 80%+ of seconds recorded, 5 or fewer gaps
  - saw: 89% of seconds recorded, 45 gap(s) over 30s
  - look at: the run log for data errors; Kalshi/Coinbase blocking or rate limits
- ⚠️ **Fills were real**
  - expected: the buy price still there 1-2s later on 85%+ of buys
  - saw: 59 of 71 buys: the price was still there 1-2s later (12 were gone)
  - look at: bot/v32.mjs entries: buying moves that are already gone; add a delay or a resting order
- ✅ **Believable win rate**
  - expected: under 80% (real edges here are small)
  - saw: 35% won over 175 trades
- ❌ **Both halves profitable**
  - expected: profit in both the first and second half of trades
  - saw: first half $-13.01, second half $-12.94
  - look at: trades by rule in RESULTS.md: which rule loses in which half
- ✅ **Enough trades**
  - expected: 100+ trades
  - saw: 175 of 100


## NO EDGE — do not use real money

**Paper balance:** $4.05 (started $30) · **P&L:** $-25.95 · **62/175 won (35.4%)** · break-even 40.6%

| Rule | Trades | Won | P&L |
|---|---|---|---|
| Dip buys | 58 | 31 | $-0.06 |
| Bounce rule | 104 | 23 | $-24.31 |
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

**Brakes:** stop for the day after losing 10%; sit out 30 min after 3 losses in a row.

**Last 15 trades**

| Closed (UTC) | Rule | Side | Buy → Sell | Why | P&L |
|---|---|---|---|---|---|
| 12-16 13:29 | Dip buys | Up | 26¢ → 14¢ | cut (stop) | $-0.15 |
| 12-16 12:58 | Bounce rule | Up | 30¢ → 1¢ | loser exit | $-0.3 |
| 12-16 12:44 | Bounce rule | Up | 30¢ → 77¢ | trail stop | $0.45 |
| 12-16 11:43 | Bounce rule | Up | 28¢ → 1¢ | loser exit | $-0.28 |
| 12-16 10:30 | Bounce rule | Up | 22¢ → 0¢ | settled | $-0.44 |
| 12-16 09:43 | Bounce rule | Down | 22¢ → 1¢ | loser exit | $-0.43 |
| 12-16 08:15 | Bounce rule | Up | 29¢ → 0¢ | settled | $-0.29 |
| 12-16 08:00 | Bounce rule | Up | 15¢ → 100¢ | settled | $1.7 |
| 12-16 07:45 | Bounce rule | Up | 30¢ → 100¢ | settled | $0.7 |
| 12-16 07:30 | Bounce rule | Down | 27¢ → 0¢ | settled | $-0.27 |
| 12-16 06:14 | Bounce rule | Down | 24¢ → 44¢ | trail stop | $0.18 |
| 12-15 12:15 | Bounce rule | Down | 15¢ → 0¢ | settled | $-0.3 |
| 12-15 11:29 | Dip buys | Up | 25¢ → 18¢ | cut (stop) | $-0.11 |
| 12-15 10:58 | Bounce rule | Up | 30¢ → 13¢ | loser exit | $-0.18 |
| 12-15 08:00 | Bounce rule | Up | 30¢ → 0¢ | settled | $-0.3 |

**Patterns the finder has proven:** Down | 30m: flat + 3m: down 30+ + price 81¢+ · days of data recorded: 21
