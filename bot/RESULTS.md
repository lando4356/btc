# 📄 Paper bot results (fake money)

_Updated Wed, 02 Dec 2026 09:46:26 GMT_

## 🛑 ESCALATE: same failure two runs in a row

Failed again: **Both halves profitable**. Don't keep tweaking strategy settings, fix the layer that owns it (data, fills or code) and log the lesson in PROGRESS.md. The owner decides what happens next.

## 🔍 Evidence checks: DON'T TRUST these results

- ✅ **Live prices**
  - expected: prices change on 8%+ of seconds
  - saw: Kalshi prices changed on 43% of seconds
- ✅ **Data coverage**
  - expected: 80%+ of seconds recorded, 5 or fewer gaps
  - saw: 92% of seconds recorded, 2 gap(s) over 30s
- ✅ **Fills were real**
  - expected: the buy price still there 1-2s later on 85%+ of buys
  - saw: 15 of 17 buys: the price was still there 1-2s later (2 were gone)
- ✅ **Believable win rate**
  - expected: under 80% (real edges here are small)
  - saw: 33% won over 36 trades
- ❌ **Both halves profitable**
  - expected: profit in both the first and second half of trades
  - saw: first half $-14.59, second half $-0.06
  - look at: trades by rule in RESULTS.md: which rule loses in which half
- ⚠️ **Enough trades**
  - expected: 100+ trades
  - saw: 36 of 100


## NOT PROVEN — 36/100 paper trades

**Paper balance:** $15.35 (started $30) · **P&L:** $-14.65 · **12/36 won (33.3%)** · break-even 43.4%

| Rule | Trades | Won | P&L |
|---|---|---|---|
| Dip buys | 9 | 3 | $-3.67 |
| Bounce rule | 19 | 4 | $-9.50 |
| 🚀 Takeoffs | 4 | 3 | $0.58 |
| Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | 3 | 2 | $-0.41 |
| Learned: Down · 3-6m left + 3m: down 30+ + price 81¢+ | 1 | 0 | $-1.65 |

**Wins by hour (Chicago time)**: which hours the rules actually work in (needs lots of trades to mean anything)

| Hour | Trades | Won | P&L |
|---|---|---|---|
| 12 am | 12 | 7 | $-1.32 |
| 1 am | 9 | 2 | $-4.35 |
| 2 am | 4 | 1 | $-4.22 |
| 3 am | 3 | 1 | $0.64 |
| 4 am | 1 | 0 | $0.00 |
| 5 am | 2 | 0 | $-1.40 |
| 3 pm | 1 | 1 | $0.27 |
| 4 pm | 1 | 0 | $-1.78 |
| 5 pm | 1 | 0 | $-0.31 |
| 6 pm | 2 | 0 | $-2.18 |

**Brakes:** stop for the day after losing 10%; sit out 30 min after 3 losses in a row.

**Last 15 trades**

| Closed (UTC) | Rule | Side | Buy → Sell | Why | P&L |
|---|---|---|---|---|---|
| 12-02 09:45 | Bounce rule | Down | 30¢ → 100¢ | settled | $2.8 |
| 12-02 08:28 | Bounce rule | Up | 30¢ → 1¢ | loser exit | $-1.17 |
| 12-02 07:30 | Bounce rule | Down | 17¢ → 0¢ | settled | $-1.36 |
| 12-02 07:18 | Dip buys | Up | 77¢ → 62¢ | cut (stop) | $-0.19 |
| 12-02 07:07 | 🚀 Takeoffs | Down | 68¢ → 86¢ | profit (BTC turned hard, sold before the drop) | $0.3 |
| 12-02 06:15 | Bounce rule | Down | 28¢ → 100¢ | settled | $2.88 |
| 12-01 11:44 | Dip buys | Up | 20¢ → 14¢ | cut (stop) | $-0.49 |
| 12-01 11:13 | Dip buys | Down | 15¢ → 5¢ | cut (stop) | $-0.91 |
| 12-01 10:34 | 🚀 Takeoffs | Up | 70¢ → 74¢ | stale (3 min, never took off) | $0 |
| 12-01 10:00 | Bounce rule | Up | 30¢ → 0¢ | settled | $-1.2 |
| 12-01 09:30 | Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | Down | 95¢ → 0¢ | settled | $-0.96 |
| 12-01 08:30 | Learned: Down · 3-6m left + 3m: down 30+ + price 81¢+ | Down | 81¢ → 0¢ | settled | $-1.65 |
| 12-01 08:15 | Learned: Down · 3-6m left + BTC 60+ under strike + 3m: down 30+ | Down | 81¢ → 100¢ | settled | $0.35 |
| 12-01 07:58 | Bounce rule | Up | 30¢ → 13¢ | loser exit | $-0.89 |
| 12-01 07:28 | Bounce rule | Up | 16¢ → 3¢ | loser exit | $-1.59 |

**Patterns the finder has proven:** none yet · days of data recorded: 7
