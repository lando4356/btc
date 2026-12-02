# 📄 Paper bot results (fake money)

_Updated Wed, 02 Dec 2026 15:31:46 GMT_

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
  - saw: 17 of 19 buys: the price was still there 1-2s later (2 were gone)
- ✅ **Believable win rate**
  - expected: under 80% (real edges here are small)
  - saw: 36% won over 45 trades
- ❌ **Both halves profitable**
  - expected: profit in both the first and second half of trades
  - saw: first half $-12.16, second half $-1.29
  - look at: trades by rule in RESULTS.md: which rule loses in which half
- ⚠️ **Enough trades**
  - expected: 100+ trades
  - saw: 45 of 100


## NOT PROVEN — 45/100 paper trades

**Paper balance:** $16.55 (started $30) · **P&L:** $-13.45 · **16/45 won (35.6%)** · break-even 42.2%

| Rule | Trades | Won | P&L |
|---|---|---|---|
| Dip buys | 10 | 3 | $-4.29 |
| Bounce rule | 26 | 7 | $-7.84 |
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
| 3 pm | 1 | 1 | $0.27 |
| 4 pm | 1 | 0 | $-1.78 |
| 5 pm | 1 | 0 | $-0.31 |
| 6 pm | 2 | 0 | $-2.18 |

**Brakes:** stop for the day after losing 10%; sit out 30 min after 3 losses in a row. **Now:** 3 losses in a row: pausing 30 min

**Last 15 trades**

| Closed (UTC) | Rule | Side | Buy → Sell | Why | P&L |
|---|---|---|---|---|---|
| 12-02 15:28 | Bounce rule | Down | 30¢ → 1¢ | loser exit | $-1.75 |
| 12-02 14:28 | Bounce rule | Down | 30¢ → 10¢ | loser exit | $-1.24 |
| 12-02 13:29 | Dip buys | Down | 46¢ → 34¢ | cut (stop) | $-0.62 |
| 12-02 13:28 | Bounce rule | Down | 30¢ → 12¢ | loser exit | $-1.32 |
| 12-02 12:59 | Bounce rule | Down | 30¢ → 78¢ | trail stop | $2.8 |
| 12-02 12:12 | Bounce rule | Up | 29¢ → 85¢ | trail stop | $2.75 |
| 12-02 11:43 | Bounce rule | Up | 30¢ → 69¢ | trail stop | $1.5 |
| 12-02 10:14 | 🚀 Takeoffs | Down | 83¢ → 100¢ | profit (nothing left to squeeze) | $0.16 |
| 12-02 09:58 | Bounce rule | Down | 30¢ → 9¢ | loser exit | $-1.08 |
| 12-02 09:45 | Bounce rule | Down | 30¢ → 100¢ | settled | $2.8 |
| 12-02 08:28 | Bounce rule | Up | 30¢ → 1¢ | loser exit | $-1.17 |
| 12-02 07:30 | Bounce rule | Down | 17¢ → 0¢ | settled | $-1.36 |
| 12-02 07:18 | Dip buys | Up | 77¢ → 62¢ | cut (stop) | $-0.19 |
| 12-02 07:07 | 🚀 Takeoffs | Down | 68¢ → 86¢ | profit (BTC turned hard, sold before the drop) | $0.3 |
| 12-02 06:15 | Bounce rule | Down | 28¢ → 100¢ | settled | $2.88 |

**Patterns the finder has proven:** none yet · days of data recorded: 7
