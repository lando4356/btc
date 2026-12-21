# Edge 15 | BTC contract research
This version forecasts Kalshi KXBTC15M outcomes. The chart shows a composite spot proxy. Kalshi uses the average of the final 60 seconds of CF Benchmarks BRTI compared with the official opening strike. Official YES/NO results determine the score. The bot has no order path, account login or API keys. It never places a trade.

## Start on Mac and open on iPhone

1. Extract the ZIP on your Mac. Install Python 3.11–3.13 (3.12 recommended) if needed.
2. Right-click **START EDGE15.command** and choose Open. The first launch installs Python dependencies into a private virtual environment using PyPI (internet needed). If the launcher doesn't open, use Terminal in the extracted folder: `bash 'START EDGE15.command'`.
3. Leave the Terminal open and keep the Mac awake. It opens the Mac dashboard and prints a private **IPHONE** URL. If macOS asks to permit incoming connections, allow it only on a trusted private network.
4. Connect your iPhone to the same Wi-Fi. Scan the Terminal QR code with your iPhone camera or open the exact printed iPhone URL in Safari. The address contains a random access token. Do not share that URL or forward the port on your router. On an ordinary trusted home network the browser can receive the live data without mirroring.
5. Optionally use Safari's Share > Add to Home Screen to get a shortcut for the current session. A new launch generates a fresh URL, so update your shortcut when it changes.

If no IP link prints, find the Wi-Fi IPv4 address in System Settings > Wi-Fi > Details > TCP/IP and replace only the 127.0.0.1 in the printed MAC URL. Guest Wi-Fi/device isolation may prohibit access. Do not expose this unencrypted local HTTP dashboard to public networks. For access away from home over cellular, a separately set up authenticated private VPN or HTTPS server would be required; it is not included. No iOS-native Python execution is included. The phone only displays the engine running on the Mac. Closing Safari does not stop the engine; closing the Terminal stops it.

Local-only MAC mode: `.venv/bin/python dashboard.py` (no LAN access). If port 8785 is occupied, stop the old process or run `.venv/bin/python dashboard.py --phone --port 8786`. Do not run multiple engine processes using the same checkpoint.


## Reading the dashboard
The opening estimate uses the published strike and 16 consecutive previous strike changes. Until a valid checkpoint arrives the screen says WAIT. The 1, 5 and 10 minute estimates use the completed minute's Kalshi YES midpoint. LONG means an estimated YES probability of at least 65%, SHORT means at most 35%. These thresholds are illustrative and do not establish any positive expected return. The most recent checkpoint stays on screen with its time label. It is not a continuously refreshed trade recommendation. The chart uses seconds from the local machine. Keep its clock synchronized.

Signals are recorded only within the first 30 seconds after each checkpoint. When entering mid-round, wait for the next checkpoint. A missed checkpoint stays blank. The forecast is paused if the market is missing, expired or not refreshed for 12 seconds. Chart marks require a spot observation. The old model display requires all four public exchange channels to be fresh. If these stall, Kalshi forecasts may still be available. The original alert sound is muted. TradingView Lightweight Charts v5.4.0 is bundled with license and attribution. https://www.tradingview.com/

## Validation and limitations
Kalshi public market and one-minute candlestick data, 1,000 finalized rounds from December 10–21, 2026 UTC. The newest 500 were held out by time. The development block used 350 rounds for training and 150 for selection, excluding labels that had not settled by the next boundary. A regularized logistic correction to midpoint odds using spread and recent quote changes was disabled at each checkpoint because validation Brier loss did not improve. The shipped later estimates therefore equal the market midpoint. The independent opening model fits strike changes on the development period. It scored 245/484 on eligible held-out openings, with 16 skipped due to missing consecutive history. Its Brier loss (0.2512) was slightly worse than a constant 50% (0.2500). There were no high-confidence opening calls.

|Elapsed time|All eligible forecasts correct|65% directional calls correct|
|---|---|---|
|1 minute|309/500|85/124|
|5 minutes|354/500|221/273|
|10 minutes|405/500|352/398|

The rows reuse the same contracts. Later observations have less time remaining. Accuracy includes ties at 50% as YES. Results are historical directional scores, not profitability. No fees, execution delay, actual fills or slippage are simulated. No historical comparison to MultiBot is possible from these files because its original tick-level inputs were not recorded. The live comparison uses a separate fresh copy of MultiBot's original learning model and the sign of each raw score at the observation time, including low confidence estimates, not the locked trade state. Only officially settled paired calls count. No claim of higher accuracy is established.

## Reproduce
After setup, in the extracted directory run:
    .venv/bin/python forecast.py
    .venv/bin/python opening.py
    .venv/bin/python -m unittest -v test_dashboard test_edge

sample.json and strikes.json contain derived features and outcomes with UTC epoch timestamps. results.json and opening.json contain metrics. Models are fixed until deliberately retrained. extract.py fetches a new set of quote features to fresh-sample.json for independent research without changing the bundled dataset. Source endpoints are https://api.elections.kalshi.com/trade-api/v2/markets and /markets/candlesticks. Optional test_browser.py needs Playwright with Chromium installed and uses synthetic data. Test fixtures are never used by the launcher.

Live forecasts and finalized scores are kept in ~/Library/Application Support/Edge15/scores.sqlite. The separate reference model uses shadow.pkl in that folder. Never import untrusted pickle files. Normal closure is Control+C. The app runs only while the Mac stays awake. Tested with local HTTP/WebSocket, synthetic fixtures and desktop and mobile-size Chromium. An active Kalshi market and real candle were retrieved. Continuous exchange operation, actual Safari and physical Mac performance remain unverified.
