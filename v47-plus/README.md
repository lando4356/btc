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
2. **OFF:** futures-jump, big-move, dips, swings, against-chart (flip and AI were already off). They lost real money.
3. **Confirmation / chop filter** on every entry: no bet within 5 s after price crosses the strike, none when price crossed it 3+
   times in the last 3 minutes, and a bet on the side price is already on needs price $5+ (or half a "normal move") past the strike.
4. **Fee-aware edge:** model chance minus the ask minus Kalshi's fee must be 3c+ (8c+ when the price is 46-56c, the coin-flip zone).
5. **Warm-up:** no bets for 120 s after the page opens, and a $50+ jump in 3 s is ignored as an exchange joining the index (right after
   opening, the index can jump and make chart-lag think Kalshi is far behind; this happened in testing and cost a fake $2.32).
6. **Exits:** the bot's chart-lag bets keep the v47 exits (sell at 90c, double-up exit) because they lost less than holding in the replay.
   The page's own paper-account trades hold to settlement (no stops / stale-outs / cash-out-for-cents) unless the bid is 95c+.
Every rule can be switched off on the page's "v47-PLUS" card (one checkbox = exactly v47.5 behaviour).

## What the replay says (tools/strike-box-confirm.mjs, data/strike-box-confirm-results.json)
162 settled windows, 133,963 ticks, rules picked on the first 81 windows and checked on the last 81, 10 contracts, fills one tick late
at the ask, Kalshi taker fee rounded up per order. Read the final report that came with this zip: short version, nothing replicated
as a reliable money maker; chart-lag could only be tested with a Coinbase stand-in for the fast chart.
Re-run it with `node tools/strike-box-confirm.mjs` (needs the repo's bot/live ticks; the v48 branch has the copy it was run on).
