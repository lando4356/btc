# 📄 Paper bot results (fake money)

_Updated Sat, 19 Dec 2026 00:16:10 GMT_

**Rules: ONLY the 15-minute ensemble model, the one-file script** (btc_15m_ensemble.py: LightGBM + Ridge on 30 days of Coinbase candles + live order book, taker flow and Kraken spread). Runs once just after each round starts, with that round's Kalshi Target Price and YES ask; BUY YES / BUY NO = paper bet at Kalshi's real ask ($50 a bet, plus the fee), held to the end; PASS = no bet.

**Paper balance:** $332.58 (started $500) · **Settled bets:** 12 · **Won:** 6 (50%) · **P&L:** $-116.07 · break-even ≈ 60% (avg price paid)

Rounds checked: 23 · passed: 10 · model errors: 0 · open bets: 1

**Before the $500 account** (until 18 Dec 18:36 UTC; $30 balance, 10% a bet): 30 bets · 23 won (77%) · P&L $+30.96 · break-even ≈ 59% (avg price paid)

First half of bets: $-120.63 · second half: $+4.56 ❌ not profitable in both halves

- BUY YES: 5 bets, 3 won, $-24.27
- BUY NO: 7 bets, 3 won, $-91.80

| When (UTC) | Round | Side | Price | Contracts | Model UP % | Result | P&L |
|---|---|---|---|---|---|---|---|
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
| 12-18 19:15 | 26DEC181430 | YES | 71¢ | 70 | 57.5 | lost | $-50.71 |
| 12-18 19:01 | 26DEC181415 | NO | 29¢ | 172 | 41.1 | lost | $-52.36 |
