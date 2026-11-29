# v47-PLUS

Your v47.5 radar page and Mac bot, with ONLY the entry/exit decisions upgraded. The price model, charts, strike box
(flip watch), flip learner, scorecard and Kalshi relay are exactly as they were.

## Run it (Mac)
```
cd kalshi-bot-v47-plus
node kalshi-bot.mjs            # or double-click START.command
```
Then open **http://localhost:8787** (use that, not a saved file). Needs Node 18+. `node kalshi-bot.mjs check` logs in and
shows your balance and the current market without placing anything.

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
3. **OFF:** futures-jump, big-move, dips, swings, against-chart, and AI. They lost real money.
4. **Confirmation / chop filter** on every entry: no bet within 5 s after price crosses the strike, none when price crossed it 3+
   times in the last 3 minutes, and a bet on the side price is already on needs price $5+ (or half a "normal move") past the strike.
5. **Fee-aware edge:** model chance minus the ask minus Kalshi's fee must be 3c+ (8c+ when the price is 46-56c, the coin-flip zone).
6. **Warm-up:** no bets for 120 s after the page opens, and a $50+ jump in 3 s is ignored as an exchange joining the index (right after
   opening, the index can jump and make chart-lag think Kalshi is far behind; this happened in testing and cost a fake $2.32).
7. **Exits:** the bot's chart-lag bets keep the v47 exits (sell at 90c, double-up exit) because they lost less than holding in the replay.
   The page's own paper-account trades hold to settlement (no stops / stale-outs / cash-out-for-cents) unless the bid is 95c+.
Every rule can be switched off on the page's "v47-PLUS" card (one checkbox = exactly v47.5 behaviour).

## What the replay says
`tools/chart-confirm-replay.mjs` (results in `data/chart-confirm-replay-results.json`) compares strike-box / flip-learner entries
with and without the chart-confirmation gate on the same 162 settled windows. The older grid is still in
`tools/strike-box-confirm.mjs`. Short version of the older run: nothing replicated as a reliable money maker; the tick files are
Coinbase only at ~1 tick per 1.3 s (the live page uses a 4-exchange chart at ~5 Hz).
Re-run the chart-gate comparison with `node tools/chart-confirm-replay.mjs` (needs the repo's `bot/live` ticks).
