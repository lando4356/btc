# 📄 Paper bot results (fake money)

_Updated Tue, 01 Dec 2026 22:15:41 GMT_

## 🛑 ESCALATE: same failure two runs in a row

Failed again: **Both halves profitable**. Don't keep tweaking strategy settings, fix the layer that owns it (data, fills or code) and log the lesson in PROGRESS.md. The owner decides what happens next.

## 🔍 Evidence checks: DON'T TRUST these results

- ✅ **Live prices**
  - expected: prices change on 8%+ of seconds
  - saw: Kalshi prices changed on 43% of seconds
- ✅ **Data coverage**
  - expected: 80%+ of seconds recorded, 5 or fewer gaps
  - saw: 92% of seconds recorded, 1 gap(s) over 30s
- ✅ **Fills were real**
  - expected: the buy price still there 1-2s later on 85%+ of buys
  - saw: 13 of 15 buys: the price was still there 1-2s later (2 were gone)
- ✅ **Believable win rate**
  - expected: under 80% (real edges here are small)
  - saw: 30% won over 30 trades
- ❌ **Both halves profitable**
  - expected: profit in both the first and second half of trades
  - saw: first half $-15.86, second half $-2.05
  - look at: trades by rule in RESULTS.md: which rule loses in which half
- ⚠️ **Enough trades**
  - expected: 100+ trades
  - saw: 30 of 100


## NOT PROVEN — 30/100 paper trades

**Paper balance:** $12.09 (started $30) · **P&L:** $-17.91 · **9/30 won (30%)** · break-even 43.8%

| Rule | Trades | Won | P&L |
|---|---|---|---|
| Dip buys | 8 | 3 | $-3.48 |
| Bounce rule | 15 | 2 | $-12.65 |
| 🚀 Takeoffs | 3 | 2 | $0.28 |
| Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | 3 | 2 | $-0.41 |
| Learned: Down · 3-6m left + 3m: down 30+ + price 81¢+ | 1 | 0 | $-1.65 |

**Wins by hour (Chicago time)**: which hours the rules actually work in (needs lots of trades to mean anything)

| Hour | Trades | Won | P&L |
|---|---|---|---|
| 12 am | 11 | 6 | $-4.20 |
| 1 am | 6 | 1 | $-3.10 |
| 2 am | 3 | 1 | $-3.05 |
| 3 am | 2 | 0 | $-2.16 |
| 4 am | 1 | 0 | $0.00 |
| 5 am | 2 | 0 | $-1.40 |
| 3 pm | 1 | 1 | $0.27 |
| 4 pm | 1 | 0 | $-1.78 |
| 5 pm | 1 | 0 | $-0.31 |
| 6 pm | 2 | 0 | $-2.18 |

**Brakes:** stop for the day after losing 10%; sit out 30 min after 3 losses in a row. **Now:** daily stop: down 10% today, done until tomorrow

**Last 15 trades**

| Closed (UTC) | Rule | Side | Buy → Sell | Why | P&L |
|---|---|---|---|---|---|
| 12-01 11:44 | Dip buys | Up | 20¢ → 14¢ | cut (stop) | $-0.49 |
| 12-01 11:13 | Dip buys | Down | 15¢ → 5¢ | cut (stop) | $-0.91 |
| 12-01 10:34 | 🚀 Takeoffs | Up | 70¢ → 74¢ | stale (3 min, never took off) | $0 |
| 12-01 10:00 | Bounce rule | Up | 30¢ → 0¢ | settled | $-1.2 |
| 12-01 09:30 | Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | Down | 95¢ → 0¢ | settled | $-0.96 |
| 12-01 08:30 | Learned: Down · 3-6m left + 3m: down 30+ + price 81¢+ | Down | 81¢ → 0¢ | settled | $-1.65 |
| 12-01 08:15 | Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | Down | 81¢ → 100¢ | settled | $0.35 |
| 12-01 07:58 | Bounce rule | Up | 30¢ → 13¢ | loser exit | $-0.89 |
| 12-01 07:28 | Bounce rule | Up | 16¢ → 3¢ | loser exit | $-1.59 |
| 12-01 07:13 | Bounce rule | Up | 26¢ → 89¢ | trail stop | $3.73 |
| 12-01 06:51 | Dip buys | Up | 78¢ → 85¢ | profit (rode to 89c, came off the top) | $0.09 |
| 12-01 06:45 | Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | Down | 78¢ → 100¢ | settled | $0.2 |
| 12-01 06:29 | Bounce rule | Down | 30¢ → 77¢ | trail stop | $1.83 |
| 11-30 06:44 | Dip buys | Down | 18¢ → 11¢ | cut (stop) | $-0.62 |
| 11-30 06:37 | Dip buys | Down | 52¢ → 59¢ | profit (rode to 63c, came off the top) | $0.06 |

**Patterns the finder has proven:** none yet · days of data recorded: 6
