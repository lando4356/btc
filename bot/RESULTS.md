# 📄 Paper bot results (fake money)

_Updated Wed, 09 Dec 2026 08:44:38 GMT_

## 🛑 ESCALATE: same failure two runs in a row

Failed again: **Both halves profitable**. Don't keep tweaking strategy settings, fix the layer that owns it (data, fills or code) and log the lesson in PROGRESS.md. The owner decides what happens next.

## 🔍 Evidence checks: DON'T TRUST these results

- ✅ **Live prices**
  - expected: prices change on 8%+ of seconds
  - saw: Kalshi prices changed on 48% of seconds
- ⚠️ **Data coverage**
  - expected: 80%+ of seconds recorded, 5 or fewer gaps
  - saw: 91% of seconds recorded, 15 gap(s) over 30s
  - look at: the run log for data errors; Kalshi/Coinbase blocking or rate limits
- ✅ **Fills were real**
  - expected: the buy price still there 1-2s later on 85%+ of buys
  - saw: 43 of 50 buys: the price was still there 1-2s later (7 were gone)
- ✅ **Believable win rate**
  - expected: under 80% (real edges here are small)
  - saw: 40% won over 110 trades
- ❌ **Both halves profitable**
  - expected: profit in both the first and second half of trades
  - saw: first half $-10.83, second half $-7.14
  - look at: trades by rule in RESULTS.md: which rule loses in which half
- ✅ **Enough trades**
  - expected: 100+ trades
  - saw: 110 of 100


## NO EDGE — do not use real money

**Paper balance:** $12.03 (started $30) · **P&L:** $-17.97 · **44/110 won (40%)** · break-even 43.5%

| Rule | Trades | Won | P&L |
|---|---|---|---|
| Dip buys | 38 | 23 | $1.77 |
| Bounce rule | 60 | 14 | $-18.14 |
| 🚀 Takeoffs | 8 | 5 | $0.46 |
| Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | 3 | 2 | $-0.41 |
| Learned: Down · 3-6m left + 3m: down 30+ + price 81¢+ | 1 | 0 | $-1.65 |

**Wins by hour (Chicago time)**: which hours the rules actually work in (needs lots of trades to mean anything)

| Hour | Trades | Won | P&L |
|---|---|---|---|
| 12 am | 23 | 11 | $-6.48 |
| 1 am | 19 | 5 | $-3.27 |
| 2 am | 8 | 1 | $-6.67 |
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

**Brakes:** stop for the day after losing 10%; sit out 30 min after 3 losses in a row. **Now:** 3 losses in a row: pausing 30 min

**Last 15 trades**

| Closed (UTC) | Rule | Side | Buy → Sell | Why | P&L |
|---|---|---|---|---|---|
| 12-09 08:18 | Dip buys | Down | 44¢ → 37¢ | cut (stop) | $-0.22 |
| 12-09 08:06 | Dip buys | Down | 60¢ → 48¢ | cut (stop) | $-0.32 |
| 12-09 07:58 | Bounce rule | Up | 30¢ → 25¢ | loser exit | $-0.26 |
| 12-09 07:45 | Bounce rule | Up | 30¢ → 100¢ | settled | $2.1 |
| 12-09 07:28 | Bounce rule | Up | 30¢ → 28¢ | loser exit | $-0.11 |
| 12-09 06:14 | Dip buys | Up | 27¢ → 98¢ | profit (nothing left to squeeze) | $2.07 |
| 12-08 07:43 | Bounce rule | Down | 30¢ → 2¢ | loser exit | $-0.85 |
| 12-08 07:02 | 🚀 Takeoffs | Down | 70¢ → 55¢ | cut (stop) | $-0.19 |
| 12-08 06:58 | Bounce rule | Up | 30¢ → 10¢ | loser exit | $-0.62 |
| 12-08 06:44 | Dip buys | Up | 74¢ → 99¢ | profit (nothing left to squeeze) | $0.22 |
| 12-08 06:13 | Bounce rule | Up | 30¢ → 17¢ | loser exit | $-0.42 |
| 12-07 07:58 | Bounce rule | Down | 30¢ → 1¢ | loser exit | $-0.88 |
| 12-07 06:28 | Bounce rule | Up | 30¢ → 6¢ | loser exit | $-0.98 |
| 12-06 15:00 | Bounce rule | Up | 16¢ → 0¢ | settled | $-1.28 |
| 12-06 13:58 | Bounce rule | Down | 30¢ → 2¢ | loser exit | $-1.13 |

**Patterns the finder has proven:** none yet · days of data recorded: 14
