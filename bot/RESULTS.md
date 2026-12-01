# 📄 Paper bot results (fake money)

_Updated Tue, 01 Dec 2026 04:59:30 GMT_

## 🔍 Evidence checks: NOT PROVEN yet

- ✅ **Live prices**
  - expected: prices change on 8%+ of seconds
  - saw: Kalshi prices changed on 42% of seconds
- ✅ **Data coverage**
  - expected: 80%+ of seconds recorded, 5 or fewer gaps
  - saw: 92% of seconds recorded, 1 gap(s) over 30s
- ✅ **Fills were real**
  - expected: the buy price still there 1-2s later on 85%+ of buys
  - saw: 6 of 7 buys: the price was still there 1-2s later (1 were gone)
- ⚠️ **Believable win rate**
  - expected: under 80% (real edges here are small)
  - saw: 17 trades so far
- ⚠️ **Both halves profitable**
  - expected: profit in both the first and second half of trades
  - saw: needs 30+ trades (17 so far)
  - look at: trades by rule in RESULTS.md: which rule loses in which half
- ⚠️ **Enough trades**
  - expected: 100+ trades
  - saw: 17 of 100


## NOT PROVEN — 17/100 paper trades

**Paper balance:** $13.58 (started $30) · **P&L:** $-16.42 · **4/17 won (23.5%)** · break-even 39%

| Rule | Trades | Won | P&L |
|---|---|---|---|
| Dip buys | 5 | 2 | $-2.17 |
| Bounce rule | 10 | 0 | $-14.53 |
| 🚀 Takeoffs | 2 | 2 | $0.28 |

**Wins by hour (Chicago time)**: which hours the rules actually work in (needs lots of trades to mean anything)

| Hour | Trades | Won | P&L |
|---|---|---|---|
| 12 am | 8 | 3 | $-6.32 |
| 1 am | 3 | 0 | $-4.35 |
| 2 am | 1 | 0 | $-1.75 |
| 3 pm | 1 | 1 | $0.27 |
| 4 pm | 1 | 0 | $-1.78 |
| 5 pm | 1 | 0 | $-0.31 |
| 6 pm | 2 | 0 | $-2.18 |

**Brakes:** stop for the day after losing 10%; sit out 30 min after 3 losses in a row. **Now:** daily stop: down 10% today, done until tomorrow

**Last 15 trades**

| Closed (UTC) | Rule | Side | Buy → Sell | Why | P&L |
|---|---|---|---|---|---|
| 11-30 06:44 | Dip buys | Down | 18¢ → 11¢ | cut (stop) | $-0.62 |
| 11-30 06:37 | Dip buys | Down | 52¢ → 59¢ | profit (rode to 63c, came off the top) | $0.06 |
| 11-30 06:28 | Bounce rule | Down | 30¢ → 1¢ | loser exit | $-1.46 |
| 11-30 06:17 | 🚀 Takeoffs | Down | 66¢ → 72¢ | profit (rode to 79c, came off the top) | $0.05 |
| 11-30 06:04 | 🚀 Takeoffs | Down | 67¢ → 82¢ | profit (BTC turned hard, sold before the drop) | $0.23 |
| 11-29 07:43 | Bounce rule | Up | 19¢ → 3¢ | loser exit | $-1.3 |
| 11-29 06:13 | Bounce rule | Up | 30¢ → 1¢ | loser exit | $-1.75 |
| 11-28 08:13 | Bounce rule | Up | 30¢ → 1¢ | loser exit | $-1.75 |
| 11-28 07:28 | Bounce rule | Down | 30¢ → 17¢ | loser exit | $-0.84 |
| 11-28 06:11 | Dip buys | Down | 72¢ → 54¢ | cut (stop) | $-0.43 |
| 11-27 07:58 | Bounce rule | Down | 21¢ → 1¢ | loser exit | $-2.21 |
| 11-27 06:30 | Bounce rule | Up | 30¢ → 0¢ | settled | $-2.4 |
| 11-27 00:58 | Dip buys | Up | 47¢ → 21¢ | cut (stop) | $-1.45 |
| 11-27 00:13 | Bounce rule | Up | 28¢ → 22¢ | loser exit | $-0.73 |
| 11-26 23:28 | Bounce rule | Down | 30¢ → 28¢ | loser exit | $-0.31 |

**Patterns the finder has proven:** Down | 3-6m left + BTC 60+ under strike + 3m: down 30+ · Down | 3-6m left + 3m: down 30+ + price 81¢+ · days of data recorded: 6
