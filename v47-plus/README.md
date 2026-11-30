# v47-PLUS

Your v47.5 radar page and Mac bot, with ONLY the entry/exit decisions upgraded. The price model, charts, strike box
(flip watch), flip learner, scorecard and Kalshi relay are exactly as they were.

## Run it (Mac)
Double-click **START.command** (first time: right-click → Open, if macOS blocks it). That checks GitHub for newer
code, then starts the bot and opens **http://localhost:8787**. Use that URL, not a saved file. Needs Node 18+.

```
cd kalshi-bot-v47-plus
./START.command
```

`node kalshi-bot.mjs check` logs in and shows your balance and the current market without placing anything.
`node update.mjs` only checks/installs code (it never starts the bot, and never touches keys or config).
`node update.mjs --check` only reports whether an update is available.

## Auto-update (you do not have to unzip again)
START.command and the page's **check for updates** / **install update** links download the latest `v47-plus` branch
from the public GitHub repo `lando4356/btc` (zip/tarball URL, no git and no token). Only code files are replaced
(`kalshi-bot.mjs`, `index.html`, `update.mjs`, `START.command`, `tools/`, docs, `config.example.json`, `version.json`).

**Never overwritten:** `config.json` (so paper/real mode cannot flip), `kalshi-key.pem`, `notify.txt`, or the `data/`
folder (live ticks and recordings stay). A copy of the previous code is saved as `code-backup-YYYYMMDD-HHMMSS/`. If the
new files fail `node --check`, the previous files are restored (or never installed). If you are offline, or if the repo
is later made private (GitHub returns 404), the updater prints a short message and starts the current copy. The
dashboard status line shows the installed code version (short commit). After an install from the page, the bot restarts
by itself if you launched it with START.command.

## It starts in PAPER mode
`config.json` has `"mode": "paper"`. In paper mode the page trades a fake $20 "practice bot" (same rules as the Mac bot: $5 max,
10-40c, one bet at a time, sell at 90c, double-up exit, 5-loss stop) and the bot places **no orders and moves no money**.
The page header reads "v47.5 PLUS" and a "PAPER MODE" line shows in the bot status.
Real money needs BOTH `"mode": "real"` and `"confirmRealMoney": "I understand this uses real money"` in config.json. Do not do that
until the paper results are good: the replay (below) did not find a rule that is profitable out of sample.

## What changed (only how it decides to enter and exit)
1. **Chart-lag is the main entry** (buy the side Kalshi still sells 6c+ under what the fast chart says it is worth).
2. **Strike-box / flip-learner reads are on in PAPER**, but only when the **chart-confirmation gate** agrees at that instant:
   momentum over the last 4 s must point the bet's way (toward the strike if you are buying the cross, away if you are already on that
   side), that direction must have held 2.5 s, fewer than 3 strike crosses in the last 3 minutes, and no chart-direction reversal in
   the last 5 s. A skipped box read shows why on the v47-PLUS card and in `trades.log` (`GATE_BLOCK`). Flip stays blocked for real
   money. Thresholds live in `config.json` (`chartMomSec`, `chartHoldSec`, `chartRevSec`, `chartMinMove`, `chopN`, `chopSec`).
3. **Per-type openings (paper, on by default):** the bot scans **takeoff**, **ride**, **swing**, **flip**, **chart-lag**, **turn**, and **pullback** on every tick. Each type has its own `enabled` flag, required boxes (`require`), optional advisory boxes, thresholds, and cash-out rule under `betTypes` in `config.json`. The ready type with the **best edge after fees** fires. Shared safety stays global: 120s warm-up, chop cap, confirmation after a strike cross, edge after fees, one position, and a 60s wait after any cash-out (a detected **turn** can skip that wait, `turnSkipWait`, with a 15s cooldown and a max of 2 turn flips per window). Global sell-at-90c / stop / give-back rules remain the backstop.
   Defaults: **takeoff** needs futures ($10 held 10s) + 1-min momentum, plus the 2.5s chart-hold guard, and cashes out if futures reverse $20 against (held 3s) or momentum flips. **ride** needs chart-shape + momentum + futures, max ask 75¢, and cashes out if the shape breaks or momentum flips. **swing** needs the strike box at 90%+ plus momentum and futures (60s flow is advisory, not blocking), and cashes out if box confidence drops below its floor or crosses against. **flip** needs the flip learner at 85%+ plus momentum, and cashes out if the learner drops under 85% or flips. **chart-lag** (paper) uses the **Bybit chart** (`chartSource: "bybit"`, default in paper) as the fast reference: when Bybit momentum has held per `chartGate` and Kalshi's yes/no ask has not yet repriced (Bybit-implied fair vs the ask, edge after fees ≥ `minEdge`, default 6¢), it bets in Bybit's direction. It cashes out when Kalshi catches up (price converges to that fair) or Bybit reverses. Each entry logs lag size (fair vs ask, in cents) and seconds of lag; the PLUS card and per-type stats show the averages. If Bybit is unreachable or stale, the chart falls back to the multi-exchange composite and the card says so.  Real money keeps `chartSource` on the composite and does not turn this Bybit-lag path on (chart-lag itself remains allowed in real mode with the previous composite rule).
   **turn** (paper only): when 1-min momentum flips and the Bybit chart makes a `chartRevMove`-style turn that has held `chartHoldSec`, with chart-shape and short-horizon momentum agreeing (5s flow is advisory), the bot exits an open paper position if it is on the old side and immediately bets the new side, skipping the 60s rebuy wait. Each turn is classified at entry as **BIG** or **SHORT**. A **BIG** turn is a $40+ (`turnBigMove`) net move over 60–120s that is sustained, not choppy, and has futures + momentum + the chart agreeing. It scales out `bigTurnScalePct` (default 50%) of contracts when profit hits `bigTurnScaleProfitPct` (default +40% on cost) or when price is within `bigTurnNearStrike` (default $20) of the strike while already in profit; 1–2 contract positions cash fully at that trigger (`SCALE_OUT`). The remainder trails with `bigTurnTrailGive` (default 18% of peak profit, never below breakeven after the scale-out), still targets `bigTurnTakeProfitPct` (default +80%, `TP80`), and exits if the turn reverses (chart + momentum + 5s flow) near the strike (`TRAIL_EXIT`). A **SHORT** turn (small, choppy, or signals disagreeing) takes profit at `shortTakeProfitCents` (default 4¢ after fees) or on the first reversal tick, then waits for a sustained one-direction move (net ≥ $20 over 30–60s, retrace ≤ $10, momentum + futures + chart agree) and bets that direction as a **ride**, holding to the top until the trend breaks (5s flow + chart turn) or 90¢+ near expiry. Class, scale-outs, and exit reasons are logged and shown in per-type stats. Real money: `turn` is on the blocked list; skip-wait stays off.
   **Divergence** (paper, `divTurnEnabled`): when futures lead (Bybit linear vs composite, else the existing `lead`) is ≥ $15 (`divFuturesMin`) and 1-min momentum is still small (`divMomMax`, default $5) or the opposite sign, the predicted flip is the futures direction. Heavy buy/sell flow is the confirming vote: `flowConfirm` means 5s buy or sell share ≥ `flowHeavyPct` (default 60%) in that direction (60s ≥ 55% is advisory). **Divergence + flow confirm** is a strong flip: it can fire the turn immediately and skip the 60s wait (and does not wait for 1-min momentum to actually flip, or for a full Bybit chart turn). **Divergence with neutral flow** is weak: it still needs the Bybit chart turn, and opens at half size. **Flow opposing** the predicted flip is a veto (no bet). A strong divergence against an open paper position is an exit. Signals, `flowConfirm`, and whether price actually flipped within 15/30/60s are logged (`DIVERGENCE` / `DIVERGENCE_RESULT`), recorded on ticks (`divergence`, `divState`, `flowConfirm`), shown as hit-rate counters on the card (with vs without flow confirm), and scored by `node tools/reversal-report.mjs`. Real money leaves this path off.
   **Pro chart reader** (paper, always-visible panel): reads Bybit **spot** BTCUSDT as the primary chart (1m/5m/15m/1h/4h candles, volume, and spot trade flow). The linear perp is the futures-lead signal only. If Bybit spot is unreachable, the bot falls back to other spot feeds (Coinbase BTC-USD, then the 11-exchange composite) and labels the active source on the card. A multi-timeframe table (4h, 1h, 30m, 15m, 5m, 1m) shows direction, strength, how long the trend has lasted, the low-to-high swing line, EMA 9/21/50, RSI/MACD, and price vs VWAP/Bollinger/support-resistance, plus a trader-style summary and a locked **verdict at 7:00 left** (ABOVE/BELOW the strike, confidence, reasons, and “unless”). `pattern` (window swing line) and `pro` (the 7-min / live call) are **advisory** votes on every paper type — not required, because the 12-week out-of-sample study did not support a blocking gate vs Kalshi’s mid after fees. Per-type stats show win rate, average win, average loss, expectancy $/bet after fees, payoff ratio, and profit factor, including BIG/SHORT and exit reasons (SCALE_OUT, TP80, TRAIL_EXIT, CASH90, STOP). A type with n≥30 and negative expectancy is flagged **LOSING**; payoff < 1 is also flagged.
   **Win bigger, not tiny cash-outs** (paper): each type has a reward-to-risk floor (`minPayoffRatio`, default 1.0, 1.5 for takeoff/ride/BIG turns). Bets where the planned after-fee win is smaller than the planned loss are skipped (so a ~50¢+ hold-to-settlement contract fails the 1.0 floor). Size scales from 0.5× to 1.0× of the allowed fraction by how many boxes agree, pro-reader confidence, and flow/divergence confirmation, never above `maxBetFraction`. SHORT take-profit must clear `max(6¢, 3¢, 2× fee)` net or the bot holds; the SHORT stop is sized to that same win target so planned payoff stays ≥ 1. No sub-fee cash-outs.
   The PLUS card shows, for each type, which boxes are met or missing, labels every bet with its type, and keeps per-type stats (n, win rate, P&L, average give-back from peak, and chart-lag averages). `trades.log` gets `ENTRY` and `EXIT` lines tagged with the type and exit reason (chart-lag entries include lag cents and seconds). If composite BTC moves **$100+ in 5 minutes** with no bet in that stretch, a `MISSED_MOVE` line records each type's missing boxes at the start and which type was closest. The card also names the active chart source (Bybit vs composite fallback) and keeps live **REVERSAL** / **TREND** counters: a $15-in-10s turn against the last 60s trend or an open paper bet (`chartRevMove`, default 15) logs each signal's state and time since it last changed, plus false-agree / early-warn counts; a sustained $25+ run over 60–180s with retrace ≤ $12 (`trendMinMove`, `trendMaxRetrace`) logs which signals were green. Run `node tools/reversal-report.mjs [data-folder]` on your Mac `data/` (or `../bot/live`) to score recorded ticks the same way, including Kalshi's reaction lag vs Bybit when those columns exist (vs `btc` as a labeled proxy on older files). Real-money rules and the blocked list are unchanged (chart-lag and takeoffs only; ride, turn, pullback, and the Bybit-lag default stay off in real). Old Coinbase-only ticks cannot replay futures, strike-box, flip learner, chart-shape, or Bybit.

In paper, Bybit spot remains the chart for shape, candles, direction and flow, but every distance-to-strike number uses a BRTI-proxy (official BRTI when streamed, otherwise Bybit minus a 1–5 minute rolling-median basis vs Coinbase/Kraken/Bitstamp/Gemini USD). The card shows Bybit, the proxy, the basis, and the proxy gap to the strike. Window results are appended to `data/settle-check.csv` so proxy error can be measured. **Pullback** is a paper dip-buy in a higher-timeframe trend (25–45¢ ask, 1.5 payoff, ≥5 min left, trend-line + structure intact); winners are held with the BIG scale-out / trail and it exits if the line breaks or the pro verdict flips against. A **swing-leg clock** (ATR-scaled zigzag on 1m/5m/15m) shows how long the current up or down swing has lasted vs the last 24h typical duration, an ETA to the turn, and the expected lower-low / higher-high (38/50/62% fib plus the prior extreme). Past p75 duration is advisory only and does not flip a clear ATR or window-line verdict. A pullback that has barely started (under ~30% of typical dip time) is skipped. Pullback uses the 15m/1h trend (not the short 15-min window line — that line often *is* the dip) and needs a 12–50% retrace of the prior zigzag leg with higher-low / lower-high structure intact.

In paper the pro reader also writes a short **trader's note** every window (live, and locked at 7:00 / 4:00 / 2:00 left as CALL_7 / CALL_4 / CALL_2): price vs strike on the BRTI-proxy, ATR range and P(finish above), structure and swing-leg timing, MA5/10/20 on 30m and 1m/5m, flow, what would confirm or cancel, and whether the Kalshi ask still clears the payoff gate, ending in a Lean Up/Down ~60/40 style call. Each locked call is scored against settle in `data/calls.csv` and on the card (hit rate by checkpoint, calibration of stated odds, edge vs Kalshi mid, expectancy). A pair of **I call Up / I call Down** buttons records Landan's own call to `data/manual-calls.csv`, scored the same way next to the bot's.

Also paper-only (blocked for real money): with `oppWhileHolding` (default on) a strong reverse signal — pro verdict flip at `oppMinConf` (70), divergence + heavy flow, swing-leg past p75 plus a trend-line break or lower-low, or the turn detector — can open **one opposite bet** in the same window while already holding. Combined size is capped at `oppMaxTotalFraction` (0.045) and never above `maxBetFraction × 1.5`, sized by conviction, must pass the payoff gate on the BRTI-proxy, with a 20s cooldown. The bot compares sell-the-old-and-buy-the-new vs hold-both (hedge) by net EV after fees, including the locked-profit case when yes+no cost < $1, and logs `OPP_ENTRY` with the choice and signals. Each leg then follows its own exit rule. At ~2–3 min left (`nextWindowLeftSec` 150) a **next-window** direction bet is queued if the chart call extends and the payoff gate still passes when the new window opens. `LEAD_TIME` records how many seconds a signal fired before a $8+ move that way (call time vs move time).

4. **OFF for real money, and off in paper unless confluence holds:** futures-jump and big-move. **Always off:** dips, swings, against-chart, and AI. They lost real money.
5. **Confirmation / chop filter** on every entry: no bet within 5 s after price crosses the strike, none when price crossed it 3+
   times in the last 3 minutes, and a bet on the side price is already on needs price $5+ (or half a "normal move") past the strike.
6. **Fee-aware edge:** model chance minus the ask minus Kalshi's fee must be 3c+ (8c+ when the price is 46-56c, the coin-flip zone).
7. **Warm-up:** no bets for 120 s after the page opens, and a $50+ jump in 3 s is ignored as an exchange joining the index (right after
   opening, the index can jump and make chart-lag think Kalshi is far behind; this happened in testing and cost a fake $2.32).
8. **Exits:** paper chart-lag now cashes out when Kalshi converges to the Bybit-implied fair or Bybit reverses. The global sell-at-90c / stop / give-back rules stay as the backstop (those v47 exits still apply if the type exit does not fire first).
   The page's own paper-account trades hold to settlement (no stops / stale-outs / cash-out-for-cents) unless the bid is 95c+.
   Fast futures cash-out in paper now needs a **$20** move against (`futuresExitMove`, default 20). A $10 trigger was cashing out and immediately re-buying in chop, stacking small losses. After any cash-out, wait **60 seconds** before re-buying (`wait: 60`, already the default).
Every rule can be switched off on the page's "v47-PLUS" card (one checkbox = exactly v47.5 behaviour).

## Old brain (Nov 22 export) — optional, off by default
The page can load the frozen Nov 22, 2026 "Copy brain" export (`old-brain-v22.json` — the same file as `backups/brain-v22-2026-11-22.json`). That file has no keys or tokens. Set `oldBrainFile` to `old-brain-v22.json` in `config.json` and restart; the status line shows "Old brain (Nov 22, frozen)" with its Up/Down probabilities next to the other signals. The weights are not updated. It does **not** trade unless you also set `"oldBrainTrade": true` **and** the bot is in paper mode. Even then it is never sent to Kalshi (real-money `oldbrain` setups are blocked). Leave it off unless you just want to watch it.

What the export actually contains, and the replay of those nets on the 162 + 46 holdout windows, is in `data/old-brain-replay-results.json` (`node tools/old-brain-replay.mjs`). Short version: the ~85% figure in that brain is late-window *direction accuracy* of the settlement box (33/39 = 84.6%), not a bet win rate. The 61 paper auto-trades won 35 (57.4%) at an average entry of 48.6¢, +108.1¢ per 1-contract after fees, over Nov 20–22. The AI nets (3 × 12×27) predict a 60-second +6¢ scalp, not settlement; on later Coinbase ticks they did not show a reliable edge on the holdout. See README-v47.txt for the numbers.

## High-confidence floors (strike 90%, flip learner 85%)
In paper, a strike-box (strike chart) bet now needs the strike-chart reading at **90%+**, and a flip-learner ("big flip") bet needs **85%+**. The trade is also skipped unless that confidence, treated as a win chance, still beats the ask after Kalshi's fee (a 90% read at a 95¢ ask is skipped). Other guards stay (chart agreement, 5s after a cross, chop cap, warmup). Flip stays blocked for real money. Thresholds: `strikeMinConf` and `flipMinConf` in `config.json`.

These floors were tested on the 162 windows plus the 46-window holdout (`tools/high-conf-replay.mjs`). The 90%/85% reading is a chance of *touching* the strike, not of winning settlement. When the strike chart said 90%+, price did tag the line about 81% of the time, but the cheap side only won settlement about 48% of the time, at an average ask of about 48¢ (you need ~50% after fees to break even). So the "90% but 95¢" skip almost never triggers at typical prices, and the rule still bets in most windows. With the same guards the live bot uses (including the chart gate), the 162 were about flat (125 trades, 51.2% wins, +$1.51, $0.01/trade, t=0.03) and the holdout lost (34 trades, 35.3% wins, −$54.71, −$1.61/trade, t=−1.94). This is not a proven edge. Paper only.

## Why box/flip bets fail, and what we tried
`tools/box-fail-diagnosis.mjs` (results in `data/box-fail-diagnosis.json`) looks at the cheap-side box/flip entry on 162 earlier
windows plus a locked 46-window holdout (official Kalshi settlements from Nov 28, 7:45 AM – 7:11 PM America/Chicago, fetched after
the earlier work so they could not be used to pick rules). 16 rules were pre-registered. None were credibly profitable out of
sample, so **no new betting rule was turned on**. Paper mode stays the default; flip stays blocked for real money.

The three main reasons the box/flip cheap-side bets lose:

1. **The box predicts a touch, not a settlement win.** On 24,761 box-fire ticks in the 162 windows, price tagged the strike 53% of
   the time, but the cheap side only won settlement 41.9% of the time, while the ask averaged 39.9¢ (you need about 42% after the
   ~2¢ fee to break even). Hitting the line and then flipping back is a loss if you hold to the close.
2. **Whatever the box knows is already in Kalshi's price — or the model is pointed the wrong way.** Kalshi's mid was a better
   forecast than our model (Brier 0.2367 vs 0.2458). When the model was 8¢+ more bullish than the mid, that side won 25%, not the
   39% the model claimed (the mid was 28%). The slope of (model − mid) vs (outcome − mid) was slightly *negative* on the 162
   (t=−14.5) and slightly positive on the holdout (t=+9.5) — not a stable tradable edge. One trade per window, raw box: 44.4% wins
   and −$0.24/trade on the 162 (t=−0.61), then 32.6% wins and −$1.41/trade on the holdout (t=−2.03).
3. **Fees and betting early make a maybe-flat idea worse, and the next hours were much worse.** Almost every one-per-window entry
   was in the first 5 minutes. Fees were about $1.76 per 10-contract trade; taking fees out of the 162-window loss still leaves it
   negative (−$10.10 vs −$38.27). On the holdout, even with no fees the every-fire edge was −6.3¢ per contract.

A real-money scorecard from the older live bot (Nov 26 12:05 PM – Nov 28 2:28 AM America/Chicago, 113 bets, −$46.05 after fees)
tells the same story at the account level: only "Chart vs Kalshi" was about flat (+$0.79 on 18). Dips, futures jumps, and riding
losers to the end did the damage. There were almost no labeled flip/box-read trades in that log.

Rules tried (walk-forward on the first 81 vs last 81, three rolling folds, then the 46-window holdout): extra edge filters (4/6/8¢),
late-only and early-only, vol-regime splits, cleaner-chop, distance filters, conservative maker rests at the bid for 15s/30s, and
the post-cross "wait 3–5s and $5 past the strike" family that had looked good in an earlier large grid. Two cheap-side filters
were slightly positive on the holdout (edge ≥ 8¢: +$5.37, t=0.31, 11 trades; edge ≥ 6¢ and ≤5 minutes left: +$10.82, t=0.70, 10
trades) — both well inside noise, and not consistent across folds. The post-cross family made money on the 162 and **lost on the
true holdout**. With 16 tests, that is not a green light.

## Live tick recorder (what we need next)
While the Mac page is open, the bot now writes `data/ticks-YYYY-MM-DD.csv` (UTC date in the name) about 5 times a second whenever
the chart or Kalshi book moves: composite and per-exchange prices (Coinbase, Kraken, Bitstamp, Gemini, plus Binance.US / OKX /
Bybit quotes), the fast quote index, Kalshi yes/no bid and ask, and 5s/60s imbalance. Plus ticks also record `bybitPerp`, `bybitSpot`, `bybitChart`, and `chartSrc` (which source was active). The Bybit chart itself is a public WebSocket (`wss://stream.bybit.com/v5/public/linear` and `/spot`, no key). REST kline backfill may be geo-blocked (HTTP 403); the page falls back to the composite and shows that on the card. `data/flow-YYYY-MM-DD.csv` also saves the
page's 2-second money-flow snapshots. Future replays should use those files, not the old Coinbase-only ~1.3 s ticks. The $4.7
Coinbase-vs-BRTI gap used in the replay would have flipped the cheap side on about 8% of near-strike ticks; a recorded multi-exchange
index is the right fix for that.

## Older replays
`tools/chart-confirm-replay.mjs` compares the chart-confirmation gate on the original 162 windows.
`tools/strike-box-confirm.mjs` is the older large grid (rules picked on the first half did not reliably win on the second half).
Re-run the diagnosis with `node tools/box-fail-diagnosis.mjs`.
