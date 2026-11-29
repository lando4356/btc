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
3. **Confluence (paper, on by default):** a bet only fires when **1-minute momentum**, the **futures move**, and the **strike box** all point the same way, plus two optional votes that are on by default.
   Futures must lead at least **$10** (default `futuresMinMove`; he also recalled $20, so it is configurable) in the bet's direction and **hold that for 10 seconds** (`futuresHoldSec`).
   The strike box / flip learner must favor that same side at the existing 90% / 85% floors. The **flow vote** (`flowVote`) requires ~60s buy vs sell flow from the exchange trade feeds to be at least **55%** in that direction (`flowMinPct`: buy share for Up, sell share for Down). The **chart-shape vote** (`chartShapeVote`) builds 1-minute and 5-minute candles from the live composite price and reads trend (higher highs/lows vs lower), position vs the last swing and VWAP, whether the path since the window opened is making progress toward that side of the strike (crosses, range vs net move), and consistency of the last ~3 minutes. The short-horizon 2.5s chart-hold stays as a **separate guard**.
   The v47-PLUS card shows each vote (agree / disagree / no data), a one-line chart reading (for example `chart: uptrend, above VWAP, 1 cross in 3 min, agrees with UP`), and a self-score of whether the shape call matched the next 60s and settlement. Many patterns on this page only worked 23–35% in the 3-day study, so each shape feature is stored on the tick and we keep only what proves itself. Skips go to `trades.log` as `CONFLUENCE_BLOCK`.
   Futures-jump and big-move entries stay off unless confluence holds; they stay blocked for real money, as do dips, swings, against-chart, AI, and flip. Uncheck "Confluence", the flow checkbox, or the chart-shape checkbox, or set `"confluence": false` / `"flowVote": false` / `"chartShapeVote": false` in `config.json`, to turn them off. This could not be replayed on the old Coinbase-only ticks (no futures lead, hold, 60s momentum, or shape features; those files do have `imb5`/`imb60`). The tick recorder now stores `lead`, `futHeld`, `mom60`, `buyPct5`, `buyPct60`, the shape features (`shTrend`, `shVsVwap`, `shNet`, `shEff`, `shDir`, and the rest), the box read, and the short-horizon hold so later files can be scored at $10 vs $20 futures and at other flow or shape thresholds.
4. **OFF for real money, and off in paper unless confluence holds:** futures-jump and big-move. **Always off:** dips, swings, against-chart, and AI. They lost real money.
5. **Confirmation / chop filter** on every entry: no bet within 5 s after price crosses the strike, none when price crossed it 3+
   times in the last 3 minutes, and a bet on the side price is already on needs price $5+ (or half a "normal move") past the strike.
6. **Fee-aware edge:** model chance minus the ask minus Kalshi's fee must be 3c+ (8c+ when the price is 46-56c, the coin-flip zone).
7. **Warm-up:** no bets for 120 s after the page opens, and a $50+ jump in 3 s is ignored as an exchange joining the index (right after
   opening, the index can jump and make chart-lag think Kalshi is far behind; this happened in testing and cost a fake $2.32).
8. **Exits:** the bot's chart-lag bets keep the v47 exits (sell at 90c, double-up exit) because they lost less than holding in the replay.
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
Bybit quotes), the fast quote index, Kalshi yes/no bid and ask, and 5s/60s imbalance. `data/flow-YYYY-MM-DD.csv` also saves the
page's 2-second money-flow snapshots. Future replays should use those files, not the old Coinbase-only ~1.3 s ticks. The $4.7
Coinbase-vs-BRTI gap used in the replay would have flipped the cheap side on about 8% of near-strike ticks; a recorded multi-exchange
index is the right fix for that.

## Older replays
`tools/chart-confirm-replay.mjs` compares the chart-confirmation gate on the original 162 windows.
`tools/strike-box-confirm.mjs` is the older large grid (rules picked on the first half did not reliably win on the second half).
Re-run the diagnosis with `node tools/box-fail-diagnosis.mjs`.
