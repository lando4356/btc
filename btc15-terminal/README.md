# BTC15 — 15-minute Bitcoin research bot

A self-contained Python bot for BTC/USD that forecasts the next aligned UTC 15-minute candle's close relative to the last completed candle. It uses actual historical OHLCV rather than an LLM for price predictions.

## Setup
Install Python 3.10+ and unzip the project. Open a terminal in this folder.
```bash
python -m venv .venv
# macOS/Linux:
source .venv/bin/activate
# Windows PowerShell instead:
# .venv\Scripts\Activate.ps1
pip install -r requirements.txt
python bot.py live
```
Open http://127.0.0.1:8080 in your browser. Initial data retrieval and training take time. The bot runs while the terminal is open. No exchange account, API key, or paid model is required. It never places orders.

## Research design
- Public Coinbase Exchange BTC-USD 15-minute spot candles for standalone live operation; requests internet access on the host. The research dataset is a separate TickerLayer BTCUSD indicative feed, not the same venue.
- Uses only completed candles, price momentum, volatility, trend, volume, candle geometry, RSI-style momentum and time-of-day.
- Regularized logistic and gradient-boosted classifiers, stacked via held-out calibration; gradient-boosted median log-return estimator with empirical residual band.
- 120-day rolling training window, daily refit, expanding chronological three-fold backtest with separate training and calibration, purged boundary rows, majority and flat-price benchmarks.
- High-confidence direction requires at least 60% estimated probability AND validation checks (minimum 100 selected predictions, observed selected accuracy above 50%, overall accuracy greater than majority baseline, Brier better than coin flip). These are screening checks, not proof of statistical significance or profitability.
- Polls every 20–60 seconds, issues one immutable forecast per target candle within two minutes of its start, settles against the matching completed close in SQLite. If inputs are stale, missing, or late, the bot abstains.

## Reproduce the initial backtest
```bash
python bot.py backtest --csv tickerlayer_history.csv --out backtest.json
python -m unittest -v test_bot.py
```
TickerLayer historical BTCUSD: 2026-08-22 through 2026-12-19 UTC, 11,520 bars. Source data is indicative, not exchange-specific. Times in the CSV are bar-start Unix seconds. The packaged snapshot is historical; it does not provide current prices.

Initial results on 5,141 held-out forecasts:
- Direction accuracy 52.34%; prior-majority baseline 52.62%.
- 60% confidence subset: 18/30 correct (60.0%), 0.58% coverage, insufficient sample.
- Brier score 0.24967 vs 0.25 coin-flip baseline.
- Median return estimate MAE 22.75 bps vs flat-price benchmark 22.62 bps.
- Nominal 90% interval actual historical coverage 81.64%.
- Result: **no demonstrated edge; signal gate fails.** No claim of profitability. Accuracy does not account for fees, slippage, or prediction market payout odds.

## Live deployment
Run on your own always-on host, e.g. a small Python VPS. Dashboard binds to localhost; if publishing, add authenticated HTTPS reverse proxy and persistent storage. Ordinary static Cloudflare Pages hosting alone cannot run this Python process. Live Coinbase HTTP connectivity could not be verified in the restricted build environment. The first live run must be checked on your host. TickerLayer connector was used for the offline test, but its in-chat credentials are not exported to this application. No API secrets included.

Future improvements need additional historical market microstructure data (order-book imbalance, aggressive trade flow, futures funding/open interest) timestamped as observed, a fresh untouched holdout, sample-size-aware calibration, and paper results on the specific execution venue. Do not optimize thresholds on the reported holdout then treat it as fresh evidence.

## Futures long/short pressure (v2)

The live terminal now requests five public Bybit BTCUSDT linear perpetual market feeds every 45 seconds: account long/short ratio, open interest history, ticker/funding, top 25 bid/ask levels, and the most recent up to 1,000 trades. Observations are stored separately in SQLite for later testing. If access is unavailable, the futures panel explicitly displays unavailable; the spot forecast continues separately.

The account ratio is the proportion of accounts on each side, not the quantity of all longs and shorts. Every futures contract has both a buyer and seller; an aggressive buy can close a short or open a long. Rising open interest indicates growing outstanding positions, not which side wins. Bid/ask depth is resting liquidity, not executed flow. Recent trade imbalance applies only to the displayed sampled duration, not necessarily the full 15 minutes.

LONG PRESSURE means at least 55% aggressive-buy notional and 55% bid-side depth; SHORT PRESSURE means both at most 45%; all other readings are mixed or insufficient. These are descriptive, unvalidated thresholds, NOT orders or calibrated forecasts. Funding, open interest changes, and accounts are context. They are not included in the existing OHLCV backtest and must be validated on historical time-aligned data before being used to improve the model. Long/short pressure may differ from the direction forecast. Bybit REST is public but regional/network restrictions can apply; first live run must be verified on the host.

## New streaming terminal (v3)

Run `python terminal.py` instead of `python bot.py live`, then open http://127.0.0.1:8080. The previous dashboard remains available via the old command.

The new terminal uses real public WebSocket connections rather than periodic chart polling: Coinbase Exchange ticker for BTC/USD, Bybit V5 linear public trades, order book and ticker, Polymarket RTDS Chainlink oracle price stream, Polymarket CLOB market WebSocket for outcome best bid/ask, and Gamma API for exact current BTC 15-minute event discovery. The server coalesces updates into at most 20 WebSocket frames per second; the browser draws a flat accurate Canvas plot inside a dimensional dark interface. Actual latency depends on venue and network and has not been benchmarked. Local clock countdown is synchronized to server timestamps. The UI adapts to narrower displays, with separate oracle, spot and perp views. The chart fills as genuine ticks arrive.

Market discovery checks the current 15-minute UTC epoch slug and outcome mapping. Official price-to-beat is presented only if supplied as an explicit field in market/event metadata; if absent, the exact boundary Chainlink observation is shown only if captured live, and labeled an unverified observed oracle open. It is never inferred from an exchange price. A simple zero-drift realized-volatility oracle estimate is displayed only with an official strike and at least two minutes of sufficiently sampled oracle data. This is an unvalidated statistical approximation, not a calibrated market prediction. Exchange forecast remains independently labeled. Live flow aggregates actual reported Bybit aggressive trades since connection up to 15 minutes and records the observed coverage. Futures account data, funding, open interest and 1/5-minute price momentum are descriptive until trained/tested. The terminal records timestamped snapshots every 15 seconds in SQLite for future causal training.

External API connectivity could not be confirmed in this network-restricted environment (DNS and HTTP access failed). The local HTML/API/WebSocket endpoints were smoke-tested and the JS parsed successfully; the local Chromium executable was missing so visual browser rendering could not be verified here. No markets or trades are fabricated if feeds fail. Run on a host with access to these public APIs. For public deployment, run as an authenticated service behind HTTPS/WSS; do not expose the development server directly. It does not place orders. Verify market rules/source and price-to-beat against Polymarket before relying on them.

Tests: `python -m unittest -v test_bot.py test_futures.py test_terminal.py`.

## Six-gate confluence (v4)

Incorporates the user's original browser-terminal logic, separately from the unproven machine-learning forecast. Coinbase matches stream captures actual maker side and inverts it into aggressor side; a gap in trade IDs resets the rolling tape. The chart displays a true time-weighted 60-second spot reference and marks transitions into six-gate alignment on the oracle chart. Kraken's public futures ticker is preferred for perp basis innovation (Bybit USDT fallback is explicitly identified). Both long and short conditions are displayed individually with WAIT/PASS/FAIL.

1. Official active market, 45–870 seconds remaining (exclusive).
2. Spot versus genuine 60-second TWAP, >$2 and ≥0.3 basis points in the tested direction.
3. 15-second aggressive spot notional imbalance >28% in direction, with confirming 5-second imbalance; 5/15/30/60s readings captured.
4. Perpetual premium innovation against a rolling prior median, ≥0.3 bp and ≥$3 equivalent; not raw persistent futures premium.
5. Tape velocity ≥6 trades/sec and ≥110% of recent baseline; full warm-up required.
6. Verified official oracle strike, fresh Chainlink price, and direction-aligned distance within a volatility-adaptive buffer capped at $85.

The extra confirmation, thresholds and strike-side restriction are design choices, not backtested optimizations. The original reference used a simple average of trades, not a time-weighted price, and its first post-connect trade was not an authoritative strike. The TWAP displayed here is a Coinbase research reference, not Polymarket's settlement methodology. No trade signal is issued from an unverified observed strike. Six-gate alignment is descriptive and has not been tested against historical microstructure or market settlements. The new terminal requires a Python process; it is not a standalone HTML file because it records observations and runs the existing forecasting model.

Added deterministic tests for long, short, no-strike and stale-feed cases, time weighting and notional OFI. Run `python -m unittest -v test_bot.py test_futures.py test_terminal.py test_confluence.py`.

## GitHub deployment
Cloudflare publishes radar-v47/btc15.html with browser-direct market feeds and the existing /one/market?tf=15 relay. The browser port does not train or run the Python ML model. The historical TickerLayer candle CSV is intentionally not published in this public repository; use the owner's private download for reproducing the offline result. The Python server remains optional and separately runnable.
