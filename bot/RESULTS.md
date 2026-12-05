# 📄 Paper bot results (fake money)

_Updated Sat, 05 Dec 2026 18:22:30 GMT_

## 🛑 ESCALATE: same failure two runs in a row

Failed again: **Both halves profitable**. Don't keep tweaking strategy settings, fix the layer that owns it (data, fills or code) and log the lesson in PROGRESS.md. The owner decides what happens next.

## 🔍 Evidence checks: DON'T TRUST these results

- ✅ **Live prices**
  - expected: prices change on 8%+ of seconds
  - saw: Kalshi prices changed on 46% of seconds
- ⚠️ **Data coverage**
  - expected: 80%+ of seconds recorded, 5 or fewer gaps
  - saw: 92% of seconds recorded, 6 gap(s) over 30s
  - look at: the run log for data errors; Kalshi/Coinbase blocking or rate limits
- ✅ **Fills were real**
  - expected: the buy price still there 1-2s later on 85%+ of buys
  - saw: 34 of 37 buys: the price was still there 1-2s later (3 were gone)
- ✅ **Believable win rate**
  - expected: under 80% (real edges here are small)
  - saw: 41% won over 79 trades
- ❌ **Both halves profitable**
  - expected: profit in both the first and second half of trades
  - saw: first half $-14.07, second half $-1.91
  - look at: trades by rule in RESULTS.md: which rule loses in which half
- ⚠️ **Enough trades**
  - expected: 100+ trades
  - saw: 79 of 100


## NOT PROVEN — 79/100 paper trades

**Paper balance:** $14.02 (started $30) · **P&L:** $-15.98 · **32/79 won (40.5%)** · break-even 45.5%

| Rule | Trades | Won | P&L |
|---|---|---|---|
| Dip buys | 26 | 14 | $-1.35 |
| Bounce rule | 42 | 11 | $-13.22 |
| 🚀 Takeoffs | 7 | 5 | $0.65 |
| Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | 3 | 2 | $-0.41 |
| Learned: Down · 3-6m left + 3m: down 30+ + price 81¢+ | 1 | 0 | $-1.65 |

**Wins by hour (Chicago time)**: which hours the rules actually work in (needs lots of trades to mean anything)

| Hour | Trades | Won | P&L |
|---|---|---|---|
| 12 am | 16 | 7 | $-7.32 |
| 1 am | 11 | 2 | $-7.26 |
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
| 12-05 07:13 | Bounce rule | Up | 30¢ → 6¢ | loser exit | $-1.22 |
| 12-05 06:15 | Bounce rule | Down | 22¢ → 0¢ | settled | $-1.54 |
| 12-04 07:28 | Bounce rule | Down | 25¢ → 1¢ | loser exit | $-1.69 |
| 12-04 06:13 | Bounce rule | Down | 30¢ → 1¢ | loser exit | $-1.75 |
| 12-03 06:43 | Bounce rule | Up | 30¢ → 20¢ | loser exit | $-0.67 |
| 12-03 06:28 | Bounce rule | Down | 30¢ → 1¢ | loser exit | $-2.04 |
| 12-03 05:42 | Bounce rule | Down | 30¢ → 88¢ | trail stop | $3.43 |
| 12-03 05:14 | Bounce rule | Down | 30¢ → 76¢ | trail stop | $2.23 |
| 12-03 04:34 | 🚀 Takeoffs | Down | 78¢ → 83¢ | profit (BTC turned hard, sold before the drop) | $0.05 |
| 12-03 04:21 | Dip buys | Down | 63¢ → 81¢ | profit (rode to 89c, came off the top) | $0.29 |
| 12-03 04:06 | Dip buys | Up | 56¢ → 48¢ | cut (stop) | $-0.36 |
| 12-03 03:40 | Dip buys | Up | 75¢ → 81¢ | profit (rode to 87c, came off the top) | $0.06 |
| 12-03 03:28 | Bounce rule | Up | 30¢ → 7¢ | loser exit | $-1.41 |
| 12-03 02:40 | Dip buys | Down | 70¢ → 86¢ | profit (rode to 93c, came off the top) | $0.27 |
| 12-03 02:35 | 🚀 Takeoffs | Down | 80¢ → 76¢ | stale (3 min, never took off) | $-0.14 |

**Patterns the finder has proven:** Down | BTC 20-60 over + 3m: down 30+ · days of data recorded: 10
