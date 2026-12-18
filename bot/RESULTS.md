# 📄 Paper bot results (fake money)

_Updated Fri, 18 Dec 2026 18:31:03 GMT_

**Rules: ONLY the 15-minute ensemble model, the one-file script** (btc_15m_ensemble.py: LightGBM + Ridge on 30 days of Coinbase candles + live order book, taker flow and Kraken spread). Runs once just after each round starts, with that round's Kalshi Target Price and YES ask; BUY YES / BUY NO = paper bet at Kalshi's real ask (10% of the balance, plus the fee), held to the end; PASS = no bet.

**Paper balance:** $36.99 (started $30) · **Settled bets:** 17 · **Won:** 13 (76%) · **P&L:** $+10.62 · break-even ≈ 62% (avg price paid)

Rounds checked: 26 · passed: 8 · model errors: 0 · open bets: 1

First half of bets: $-0.08 · second half: $+10.70 ❌ not profitable in both halves

- BUY YES: 9 bets, 6 won, $-0.23
- BUY NO: 8 bets, 7 won, $+10.85

| When (UTC) | Round | Side | Price | Contracts | Model UP % | Result | P&L |
|---|---|---|---|---|---|---|---|
| 12-18 18:15 | 26DEC181330 | YES | 66¢ | 5 | 29.5 | won | $+1.62 |
| 12-18 12:01 | 26DEC180715 | YES | 57¢ | 6 | 74.3 | won | $+2.47 |
| 12-18 11:15 | 26DEC180630 | NO | 58¢ | 5 | 43.7 | won | $+2.01 |
| 12-18 11:01 | 26DEC180615 | NO | 52¢ | 5 | 56.7 | won | $+2.31 |
| 12-18 10:45 | 26DEC180600 | YES | 77¢ | 3 | 36.9 | won | $+0.65 |
| 12-18 10:30 | 26DEC180545 | YES | 70¢ | 3 | 67.4 | won | $+0.85 |
| 12-18 10:15 | 26DEC180530 | NO | 52¢ | 5 | 33.1 | won | $+2.31 |
| 12-18 09:30 | 26DEC180445 | YES | 77¢ | 4 | 48.4 | lost | $-3.13 |
| 12-18 09:01 | 26DEC180415 | NO | 58¢ | 4 | 25.9 | won | $+1.61 |
| 12-18 08:45 | 26DEC180400 | YES | 65¢ | 4 | 65.5 | won | $+1.33 |
| 12-18 08:30 | 26DEC180345 | YES | 69¢ | 3 | 57.8 | lost | $-2.12 |
| 12-18 08:15 | 26DEC180330 | NO | 53¢ | 5 | 56.1 | won | $+2.26 |
| 12-18 07:45 | 26DEC180300 | NO | 35¢ | 9 | 53.5 | lost | $-3.30 |
| 12-18 07:15 | 26DEC180230 | NO | 44¢ | 5 | 56.0 | won | $+2.71 |
| 12-18 07:01 | 26DEC180215 | YES | 74¢ | 3 | 63.0 | won | $+0.73 |
| 12-18 06:45 | 26DEC180200 | YES | 64¢ | 4 | 61.9 | lost | $-2.63 |
| 12-18 06:32 | 26DEC180145 | NO | 75¢ | 4 | 44.9 | won | $+0.94 |
