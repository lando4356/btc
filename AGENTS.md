# AGENTS.md: start here (for any Claude chat or AI working on this repo)

Owner: lando4356. Project: BTC vs Kalshi 15-minute markets (KXBTC15M). Owner works mostly from an iPhone.
Read `PROGRESS.md` before changing anything: it lists what was tried and must not be repeated.

## Contract (fill this in for every task before touching code)

```
goal:         one sentence
inputs:       which files / data / screenshots
output:       a pull request the owner can merge from his phone
constraints:  paper only; no secrets; don't change files outside the task
done_when:    a check that FAILS before the change and PASSES after it
              (e.g. bot/checks.mjs on bot/archive/run1-stale-quotes must stay ❌)
```

## Map

| What | Where |
|---|---|
| Paper bot (runs on GitHub nonstop, ~5h40m per run, FAKE money): since Dec 18 ~10:15 PM CT ONLY the owner's MACRO-TREND APEX V2 (`kalshi_macro_apex_v2.py`, the same file as the page's APEX box, downloaded via `/model/code?name=apex`, which the paper workflow may now read), owner: "plug in the new script ... only bet under 10 mins ... no bets after 3 mins. Only for the paper bot" -> his call window 30 s-14 min is swapped (exact text, refused if missing) for 3-10 min left in the paper copy only; his own loop runs nonstop (warm-up, 5 feeds, step every 0.15 s); his ONE round call = paper buy at Kalshi's order-book ask ($50 a bet on a fresh $500), his engine is told (his y/n) so his own sell rule runs: his EXECUTE SELL (+20c or the 15M trend broken) = paper sell at the order-book bid (his c), else held to Kalshi's result; never 2 bets in one round, also across runs; his memory kept with actions/cache; state in `bot/v2/` · check: `python3 bot/test/paper-v2.check.py`. Before: his 15-minute ensemble model (`model/paper_ensemble.py`, results in `bot/ensemble/`, shown on the results page as 'before' lines) | `model/paper_v2.py` (the old rule bot `bot/bot.mjs` is retired, kept for history) |
| Trading rules: v32 takeoff + dip | `bot/v32.mjs` |
| Other rules, paper broker, scoreboard | `bot/strategy.mjs` |
| Evidence checks (the loop) | `bot/checks.mjs` |
| Pattern finder (older data in, held-back test) | `bot/finder.mjs`, `bot/features.mjs` |
| Backtester | `bot/backtest.mjs` |
| Results page (written every run) | `bot/RESULTS.md` |
| Live run data | `bot/live/` |
| Old/invalid runs and why | `bot/archive/` |
| The radar page that "was winning" | `radar-v32/` |
| Current radar page (v48.0) + Cloudflare relay: NO CALL under 70% sure (v47.6), 📊 volume from 16 BTC markets (v47.7), options from Deribit + OKX + Bybit (v47.8), 🧮 money-vs-price math (v47.9), 🎯 prediction-market books via `/books` = `worker/books.js` (v48.0); the new cards are display only | `radar-v47/` (upload `index.html` + `_worker.js` only) · check: `node bot/test/books.check.mjs` |
| 15-min call page: calls ONLY on support/resistance breaks + bounces (same rules as tradingview/btc-15min-call.pine), one call at a time with sell/cut + early sell, futures-led price from 8 exchanges, Poly lag meter, bias/SMT/EMA/volume as info only, commentary + buddy + effects, scorecard (display only, no trading) | `radar-v47/call.html` · check: `NODE_PATH="$(npm root -g)" node bot/test/call-page.check.mjs` |
| BTC Calls page: our own chart with the owner's Bucko settings, volume (buy % vs sell %, last 5 min of live trades) + momentum (1m/5m) boxes on the chart (LONG/SHORT on structure breaks + REV on liquidity sweep OR exhaustion, 4 candles apart, 5-candle anti-whipsaw, Bias Alignment off, swing stop at 1.5R, grade /11, chop gate), FVG + demand/supply boxes, 15-min window with price to beat (Coinbase open, or typed in from Polymarket), scorecard split with/against trend, 🐋 whale calls from Polymarket's own bets ($2k+ on one side in 5 s, via `/pm/whales` = `worker/whales.js`; $500+ bets as dots; scored on the phone) (display only, no trading) | `radar-v47/calls.html` (at /calls) · checks: `NODE_PATH="$(npm root -g)" node bot/test/calls-page.check.mjs`, `node bot/test/whales.check.mjs` |
| Bucko Call Tracker: the owner's REAL Bucko AI alerts (TradingView webhook → `/bucko/hook?k=<key>`, key only in the alert, sha-256 in `worker/bucko.js`) logged with the Polymarket Up/Down price at that moment, scored on Polymarket's 15-min result (LONG = Up, SHORT = Down, $1 each, before fees), split by call type / session / price paid; stored as one JSON list in Workers KV (`BUCKO_KV`, see `wrangler.jsonc`; the account's free Durable Object quota is used up, so no DOs) (display only, no trading) | `radar-v47/bucko.html` (at /bucko) + `worker/bucko.js` · check: `NODE_PATH="$(npm root -g)" node bot/test/bucko.check.mjs` |
| Calls Engine: LONG / SHORT / WAIT calls for Polymarket BTC 15-min, with buy-up-to, target (what the side is really worth) and cut; the math prices the real contract (60-s Chainlink average at open and close, part of the close locked in during the last minute) from live Coinbase/Kraken BTC + the Polymarket book; settings from a replay of 14 days of real Polymarket trades (`engine/backtest.mjs`, data from the `engine-data` branch built by `.github/workflows/engine-data.yml`); calls logged at `/engine/call`, scored on Polymarket's result at `/engine/log` (display only, no trading) | `radar-v47/engine.html` (at /engine) + `radar-v47/engine-model.js` + `engine/` · check: `NODE_PATH="$(npm root -g)" node bot/test/engine.check.mjs` |
| Owner's Python model on his phone ("Sweaty Hands"; FOUR bots, each with its own call box: APEX (since Dec 18, box 4, double border) = his MACRO-TREND APEX V2 alone (Dec 19 1 AM CT: the two-layer gate / EV gate / order-flow add-ons / safeguards / BotCoordinator of PRs #90-#94 were rolled back at the owner's ask, see PROGRESS.md); since Dec 18 ~9:30 PM CT his MACRO-TREND APEX V2 all-in-one `kalshi_macro_apex_v2.py` (owner: "Take the other apex out and put this one in"; uploaded as /model/code?name=apex, replacing both earlier files; adds 5h candle warm-up, 1H VWAP + prior-hour high/low guard, Kraken funding/OI (FIX: Kraken's fundingRate is dollars, divided by mark price), session-hour features, +6% edge; same as the first macro file otherwise: 5m/15m trend, +6.5% edge, ONE call per round shown as 🎯 until the next round (the runner keeps it from his own "MACRO CALL" log line, since his screen shows EXECUTE for one step only), sells at +20¢ or when the whole 15M trend breaks; apex_runner.py runs either file). Before that: his first Apex Engine `kalshi_apex_countdown.py` (from a Google chat: physics + SGD + river ARF + Mondrian forest, 3-of-4 vote, +4.5% edge after fee, 5-second countdown, his own sell rules; a strip right above the chart shows his consensus (UP/DOWN % = pApex, 4 squares = votesYes/votesNo, flashes at 4/4; the runner also posts when the votes change, still ≤1 post per 2 s); with 🔔 on the page SPEAKS it, owner's ask Dec 18 (and "Turn beep off": `beep()` is empty, so no box beeps anymore; 🔔 = APEX's voice only): "get ready to buy up… 3, 2, 1… buy up now", "cancel", "get ready to sell… 3, 2, 1… sell now", "hold the bet", via the phone's speechSynthesis), kept off the repo (`/model/code?name=apex`), only the fixes it needed to run (paste-mangled addresses, river's renamed ARFClassifier, Kalshi's `orderbook_fp`, Coinbase's maker-side trade label, order-book size limit, list price only as backup; each marked FIX in his file); `model/apex_runner.py` loads it and runs exactly his loop (his 4 feeds + `step_apex()` 10x a second) minus his Terminal dashboard and keys, posting his numbers + buy countdown to `/model/post?name=apex` on change and every 5 s, at most every 2 s (D1 write budget); his learned memory `~/kalshi_quant/apex_memory.pkl` is kept between runs with actions/cache; the page adds `&after4=`; his y / n / c keys are YES / NO / SOLD buttons, the trade is kept on the phone, and his `evaluate_reversal_exit` sell check + 5-second sell countdown run on the phone (each person has their own trade), clearing at the round change like his; tap the box for his dashboard numbers + event feed; SCALP (since Dec 17, dotted box; replaced his Pre-Kalshi engine the same day, the site still calls the slot `pre`) = his Kalshi KXBTC15M Scalp Engine (Coinbase spot + Kraken Futures websockets + Kalshi's open market from the market list; his paste had broken URLs, Kalshi's old cent fields (now `*_dollars`, read as cents) and was cut off in the NO entry, which was finished as the mirror of YES; nothing else added), kept off the repo (`/model/code?name=pre`), run in the same job by `model/pre_runner.py`, which only relays its alerts (SCALP A BUY YES/NO @¢ + target, then TP / CVD STOP / TIME exit with ¢) right away to `/model/post?name=pre` (in `pre`), plus a running post every 30 s; the page adds `&after3=` to its long-poll (old pages without it aren't woken by those posts); entries are hollow ◇ (no BTC TP/SL boxes: the scalp has its own ¢ target); MODEL = his 15-min model below, SCAN = his terminal scan bot `btc_scan_bot.py`, unchanged, kept off the repo like the model (`/model/code?name=scan`), run next to it in the same job by `model/scan_runner.py`, exactly as he sent it (his latest: 4 exchanges, clock-synced, takeoff + volume-exhaustion rules, DIRECTIONAL calls at its 55% and BOUNCE calls on the beaten-down side at 25-38%, each with its own 2-min cooldown; the box shows CALL or BOUNCE); the runner only passes its readings and calls on, no rules of ours, posting to `/model/post?name=scan`; the page reads both with ONE long-poll `/model/latest?name=both&after=&after2=`; scan calls are hollow ▲▼ on the charts, colored in the box for their 15 minutes then gray; DEMAND/SUPPLY boxes and TP/SL boxes on each call (model's locked bet + scan calls) by the Bucko rules of /calls: ATR 14 on Coinbase 1-minute candles, swings 2/2, last opposite candle before a big break = zone, swing stop 0.2 ATR past, 0.3-3 ATR, target 1.5R;  price to beat = Kalshi KXBTC15M Target Price via `/k`, then Polymarket via `/pm/beat`): his model file, unchanged, NOT in the repo (kept in KV, handed only to the signed runner via `/model/code`) run nonstop on GitHub by `.github/workflows/model-runner.yml` → `model/runner.py`, which posts calls (signed with GitHub's OIDC token, no password) to `/model/post`; page `/model` fits one screen with no scrolling: the latest call as BET UP / BET DOWN / NO BET (no bet: 🔎 keeps looking, the runner posts as soon as a run is a bet by the 55/45 rule, at most 2 extra posts per round; the first bet found stays, 🔒, saved on the phone, until Run now is tapped again (Run now = start over, works any time); gray once its round is over) (bet UP at P(Up) ≥ 55%, DOWN at ≤ 45% by default, changeable under ⓘ, saved per phone) + Run now (`/model/ask`) on top, an aggr.trade-style flow chart (1-second or 5-second candles; since Dec 18 on the owner's AggrTimeSync clock: median of the last 50 exchange-trade-time minus device-clock samples, Coinbase / Kraken futures / Binance / Bybit trades bucketed by their own exchange time; plus his "Kalshi 15m Microstructure Indicator" as the cyan MICRO strip (round timer, 60-second settlement TWAP of Coinbase ticks drawn cyan on 1s / 5s, TWAP vs strike, Kraken futures PF_XBTUSD minus spot lead, tap for the 6-gate panel + Lock Strike Now); its calls come from his AggrSignalEngine, ported as is and run on the page while it's open: Coinbase spot (is_spot) + Kraken futures PF_XBTUSD ticks at exchange time (his PI_XBTUSD is an invalid product at Kraken now), strike = Kalshi's real Target Price for the round from /k (since Dec 18, the owner: "has the right price and stays on it and starts over at a new one"; a mid-round reload had locked it to the price at that moment and it called LONG at 4¢), only until that loads the 60s TWAP at the window's first tick (or Lock Strike Now), LONG / BUY YES at 15s buy% >= 66 + velocity >= 1.6 + TWAP-strike > -15, SHORT / BUY NO mirrored, 25 s cooldown, none in the final 90 s / above 4.5x / out of reach; plus the Kalshi price filter he OK'd (Dec 18): LONG only when Kalshi's YES ask <= 70¢, SHORT only when NO ask <= 70¢ (the owner raised it from Google's 62¢), asks from the live order book via /k every 2 s while the page is visible (public data, no key; never put a Kalshi key on the site), no call when the ask is older than 10 s or not this window's market; Y / N dots on 1s / 5s, log in the tap panel, tabs 1s / 5s / 1m; from the average price of 31 BTC markets (aggr.trade's list; Binance spot via data-stream.binance.vision since stream.binance.com refuses US connections; Binance USDT futures + BitMEX refuse US connections) straight from each exchange's feed, buy/sell $ volume, CVD, liquidations from Binance/Bybit/OKX) or a "1m window" Coinbase chart, the window's price to beat, the model's calls as ▲▼, buy % vs sell % (window, 5 min) and a big-trades list ($50K–$1M threshold); a 1-minute-left alert (Run now turns yellow and flashes with a countdown until tapped; 🔔 adds a beep); details behind ⓘ (aggr.trade itself can't be embedded: its CSP allows framing only on aggr.trade); calls + Run now taps in D1 (`MODEL_DB`, made by wrangler on deploy; the runner posts every run and waits on `/model/ask?after=&wait=` for taps, the page waits on `/model/latest?after=&wait=`, so a tap gets its call in ~5 s; falls back to KV, 2 posts per window + 150 taps/day, if D1 is missing); paid access by Sign in with Whop (`worker/whop-auth.js`, IDs in `worker/whop-config.js`; OAuth + PKCE, no secret; members-only, checked at sign-in, 12-hour signed cookie; off while the IDs are empty) (display only) | `radar-v47/model.html` + `worker/model.js` · checks: `node bot/test/model.check.mjs`, `node bot/test/whop.check.mjs`, `NODE_PATH="$(npm root -g)" node bot/test/model-page.check.mjs` |
| 5M box on /model (owner, Dec 19: "Set it up to do Polymarket 5 min prediction on our chart page"; he picked his MICRO engine, new box): `ENG5` / `engTick5()` = a second copy of his AggrSignalEngine on the same Coinbase spot + Kraken futures ticks, same rules and 70¢ cap, on Polymarket's 5-minute BTC Up/Down rounds (300 s windows); strike = Polymarket's price to beat (crypto-price API, variant=fiveminute, 60-s TWAP) and Up/Down asks from the CLOB book of the Up token (Down = 1 − Up bid), both via the worker's `/pm5` (cached 1.5 s); LONG = BUY UP, SHORT = BUY DOWN; display only; MICRO itself is unchanged. Charts (owner: "Chart has to go with strike!"): both charts draw `ENG5.strike` as a purple dotted line tagged "5M" from the current 5-minute round's start (moves every 5 min), faint purple lines at 5-minute starts, and the 1s/5s chart shows 5M calls as purple-ringed U/D dots; the yellow line stays Kalshi's 15-minute strike | `radar-v47/model.html` + `radar-v47/_worker.js` (/pm5) · check: `NODE_PATH="$(npm root -g)" node bot/test/model-page.check.mjs` |
| TradingView indicator: same calls in Pine, with sell targets/cut-loss lines and buy/sell volume (display + alerts only) | `tradingview/btc-15min-call.pine` (paste into the Pine Editor) |
| Owner's REAL-money Mac bot (runs only on his Mac, never in Actions) | `mac-bot/` (no key or config.json in the repo, ever) |
| Brain backup from Nov 22 + analysis | `backups/` |
| GitHub Action | `.github/workflows/paper-bot.yml` |

## Done when (what "green" means)

A strategy is only considered working when ALL of these hold on the paper bot:
1. `bot/checks.mjs` shows no ❌ (live prices, fills real, data coverage).
2. 100+ paper trades.
3. Profitable after Kalshi fees in BOTH halves of the trades.
4. Then: a week of the real-money bot with real money OFF, matching the paper results.
Anything less is "not proven", however good it looks.

## Tools (few and narrow)

| Tool | Command | Allowed |
|---|---|---|
| Run the paper bot | `node bot/bot.mjs` | yes (paper only) |
| Grade a run | `node bot/checks.mjs` (`DATA_DIR=...`) | yes |
| Backtest | `node bot/backtest.mjs --sweep` | yes |
| Find patterns | `node bot/finder.mjs` | yes |
| Fake data for tests | `node bot/test/fake-data.mjs 200 /tmp/x [--plant]` | yes |
| Real-money trading | (not in this repo) | **no** |

## Walls (not wishes)

- **No real money from GitHub.** The paper bot has no Kalshi login code; keep it that way.
- **No secrets in the repo, ever:** `config.json`, `*.pem`, `.env`, private keys, API keys (`.gitignore` blocks them).
- **Never trust Kalshi's market-list prices** for trading decisions. Use `/markets/{ticker}/orderbook` (or WebSocket).
- Changes go through a pull request; the owner merges from his phone.
- Real-money changes are the owner's call, after the "done when" list is met.

## Gates (priced by how hard it is to undo)

| Change | Undo cost | Gate |
|---|---|---|
| Docs, PROGRESS.md, dashboard look | free | PR, owner merges |
| Paper strategy settings | cheap (paper) | PR + evidence checks must not get worse |
| Evidence checks themselves | risky: could hide problems | PR + run 1 archive must still fail ❌ |
| Anything with real money | **can't undo** | owner only, after "Done when", never from GitHub |

## Who grades

The code that trades never grades itself. `bot/checks.mjs` grades from the raw tick data,
a separate Claude chat reviews PRs, and the owner decides anything with real money.

## Shape: one loop, no graph (on purpose)

run paper bot → write results → evidence checks → (same failure twice → ESCALATE to owner).
Don't split this into multiple agents until traces show a step that actually needs its own worker.
