# 📄 Paper bot results (fake money)

_Updated Sat, 19 Dec 2026 04:15:56 GMT_

**Rules: ONLY the 15-minute ensemble model, the one-file script** (btc_15m_ensemble.py: LightGBM + Ridge on 30 days of Coinbase candles + live order book, taker flow and Kraken spread). Runs once just after each round starts, with that round's Kalshi Target Price and YES ask; BUY YES / BUY NO = paper bet at Kalshi's real ask ($50 a bet, plus the fee), held to the end; PASS = no bet.

**Paper balance:** $368.00 (started $500) · **Settled bets:** 22 · **Won:** 12 (55%) · **P&L:** $-132.00 · break-even ≈ 62% (avg price paid)

Rounds checked: 40 · passed: 18 · model errors: 0 · open bets: 0

**Before the $500 account** (until 18 Dec 18:36 UTC; $30 balance, 10% a bet): 30 bets · 23 won (77%) · P&L $+30.96 · break-even ≈ 59% (avg price paid)

First half of bets: $-147.87 · second half: $+15.87 ❌ not profitable in both halves

- BUY YES: 8 bets, 5 won, $-3.79
- BUY NO: 14 bets, 7 won, $-128.21

| When (UTC) | Round | Side | Price | Contracts | Model UP % | Result | P&L |
|---|---|---|---|---|---|---|---|
| 12-19 03:45 | 26DEC182300 | NO | 79¢ | 63 | 45.9 | lost | $-50.51 |
| 12-19 03:30 | 26DEC182245 | YES | 49¢ | 102 | 53.6 | won | $+50.23 |
| 12-19 03:15 | 26DEC182230 | YES | 69¢ | 72 | 50.6 | won | $+21.24 |
| 12-19 02:45 | 26DEC182200 | YES | 59¢ | 84 | 56.9 | lost | $-50.99 |
| 12-19 02:30 | 26DEC182145 | NO | 55¢ | 90 | 31.0 | won | $+38.94 |
| 12-19 02:01 | 26DEC182115 | NO | 65¢ | 76 | 41.3 | lost | $-50.62 |
| 12-19 01:46 | 26DEC182100 | NO | 69¢ | 72 | 39.3 | won | $+21.24 |
| 12-19 01:31 | 26DEC182045 | NO | 58¢ | 86 | 43.7 | lost | $-51.35 |
| 12-19 00:18 | 26DEC181930 | NO | 69¢ | 72 | 42.3 | won | $+21.24 |
| 12-19 00:15 | 26DEC181930 | NO | 58¢ | 86 | 49.4 | won | $+34.65 |
| 12-19 00:01 | 26DEC181915 | YES | 60¢ | 83 | 47.1 | won | $+31.80 |
| 12-18 23:45 | 26DEC181900 | NO | 63¢ | 79 | 24.3 | won | $+27.94 |
| 12-18 23:30 | 26DEC181845 | NO | 72¢ | 69 | 41.0 | lost | $-50.66 |
| 12-18 22:30 | 26DEC181745 | NO | 77¢ | 64 | 46.2 | lost | $-50.08 |
| 12-18 21:45 | 26DEC181700 | YES | 66¢ | 75 | 41.7 | won | $+24.32 |
| 12-18 21:30 | 26DEC181645 | YES | 69¢ | 72 | 57.8 | won | $+21.24 |
| 12-18 21:01 | 26DEC181615 | NO | 54¢ | 92 | 33.1 | won | $+40.72 |
| 12-18 20:31 | 26DEC181545 | NO | 52¢ | 96 | 52.1 | won | $+44.40 |
| 12-18 20:15 | 26DEC181530 | NO | 50¢ | 100 | 29.4 | lost | $-51.76 |
| 12-18 19:30 | 26DEC181445 | YES | 62¢ | 80 | 68.7 | lost | $-50.92 |
