PER-TYPE OPENINGS (paper, on by default)
The bot scans takeoff, ride, swing, flip, chart-lag, turn, and pullback every tick. Each type has its own required boxes,
thresholds, and cash-out rule (betTypes in config.json). The ready type with the best edge fires.
Defaults: takeoff = futures ($10 held 10s) + 1-min momentum + 2.5s hold, exit if futures reverse $20
against (held 3s) or momentum flips. ride = chart-shape + momentum + futures, max 75c, exit if the
shape breaks or momentum flips. swing = strike box 90%+ + momentum + futures (flow is advisory), exit
if the box drops under its floor or crosses against. flip = flip learner 85%+ + momentum, exit if the
learner drops under 85% or flips. chart-lag (paper) uses the Bybit chart as the fast reference: when
Bybit momentum has held and Kalshi has not yet repriced (fair vs ask, edge after fees >= minEdge), it
bets in Bybit's direction and exits when Kalshi catches up or Bybit reverses. Lag cents and seconds
are logged, shown on the card, and averaged in per-type stats. If Bybit is down, the chart falls back
to the composite and the card says so. Real money keeps the composite chart and does not turn the
Bybit-lag default on.
turn (paper only): when 1-min momentum and the Bybit chart agree the move is
reversing, exit the open paper bet if it is on the old side and immediately
buy the new side (skip the 60s wait; 15s cooldown, max 2 flips per window).
A BIG turn ($40+ sustained, futures+momentum+chart agree, not choppy) scales
out 50% at +40% profit or when within $20 of the strike in profit (full cash
if only 1-2 contracts), trails the rest (give back 18% of peak, never below
breakeven), targets +80%, and exits if it reverses near the strike. A SHORT
turn cashes a small profit (4c after fees) or the first reversal, then waits
for a sustained one-way move and rides it to the top. SCALE_OUT / TRAIL_EXIT
/ TP80 and BIG/SHORT are logged and shown on the card. Divergence (paper): when futures lead is $15+ and 1-min momentum is still under $5
or the other way, the predicted flip is the futures direction. Heavy 5s buy/sell
(60%+) in that direction confirms a strong flip (immediate turn, skip-wait).
Neutral flow is a weak flip (still needs a Bybit chart turn, half size). Flow
against the flip is a veto. Confirmed divergence against an open paper bet is
an exit. Hit rates (with vs without flow confirm, 15/30/60s) show on the card
and in tools/reversal-report.mjs. Off for real money.
Pro chart reader (paper): Bybit SPOT BTCUSDT is the primary chart (klines + trade
flow). Linear perp is futures lead only. Fallback: Coinbase / composite, labeled
on the card. Multi-timeframe table, 7:00-left ABOVE/BELOW verdict, advisory
pattern + pro votes. Expectancy, payoff ratio, and profit factor are on the
per-type card (LOSING if n>=30 and expectancy < 0). Payoff gate (default 1.0,
1.5 for takeoff/ride/BIG) skips bets whose planned win is smaller than the loss
after fees. Conviction sizing 0.5x-1.0x of the allowed fraction. SHORT cash-out
must clear max(6c, 2x fee) net or it holds; stop is sized to that win target.

turn is blocked for
real money. Shared safety (warm-up, chop, edge after fees, one position, 60s wait after a
cash-out) and the global sell-at-90c / stop / give-back rules stay as the backstop.
The PLUS card shows each type's met/missing boxes, the active chart source, labels every bet with its
type, and keeps per-type stats (n, win rate, P&L, avg give-back from peak, chart-lag averages). It also
logs REVERSAL ($15 against in 10s) and TREND ($25+ sustained, retrace <= $12) with each signal's state
and false-agree / early-warn / green-in-trend counters. Run node tools/reversal-report.mjs [data-folder]
on the Mac data/ folder to score ticks the same way, including Kalshi's lag vs Bybit (or vs btc on old
files). trades.log gets ENTRY and EXIT lines with the type, exit reason, and lag fields. A $100+ move
in 5 minutes with no bet logs MISSED_MOVE and the closest type's missing boxes. Real-money rules and
the blocked list are unchanged. Old ticks cannot replay futures, box, learner, shape, or Bybit.

EXITS (paper)
Fast futures cash-out needs a $20 move against (futuresExitMove, default 20). A $10 trigger was cashing
out then immediately re-buying in chop. After any cash-out, wait 60 seconds before re-buying (wait: 60).

OLD BRAIN (optional, off by default)
The Nov 22 "winning brain" export can be loaded for display only: set oldBrainFile to old-brain-v22.json
in config.json (and restart). It will not trade unless you also set oldBrainTrade true in PAPER mode, and
it is never sent to Kalshi. The ~85% number in that file is the settlement box's late-window direction
accuracy (33 of 39 windows, 84.6%), not a bet win rate. The 61 paper auto-trades won 35 (57.4%) at a 48.6¢
average entry, +108.1¢ per contract after fees (Nov 20-22). Rocket+dip were 19 of 22 (86.4%); flip and the
older untyped trades lost. A replay of the frozen AI nets on later windows did not hold up on the holdout.

AUTO-UPDATE
Double-click START.command each time. It pulls the latest code from GitHub (lando4356/btc, v47-plus branch) before
starting the bot. Your config.json, kalshi-key.pem, notify.txt, and data/ folder are never overwritten, so paper/real
mode cannot flip. A backup of the previous code is kept as code-backup-*. If the new code fails a syntax check, it rolls
back. Offline or a later private repo: it starts the copy you already have. The page also has "check for updates".

HIGH-CONFIDENCE FLOORS
Paper strike-box bets now need the strike chart 90%+ sure; flip-learner bets need 85%+ sure, and the ask must
leave positive EV after fees at that confidence (90% at 95¢ is skipped). Flip stays blocked for real money.
A replay of those floors on 162 windows plus a 46-window holdout did not show a reliable profit: the 90%
reading is about touching the strike (~81% touch), not winning settlement (~48% wins at a ~48¢ ask). The
162 were about flat; the holdout lost. It still starts in PAPER mode.

DIAGNOSIS (box/flip cheap-side bets)
A locked walk-forward on 162 windows plus 46 later official settlements did not find a box/flip rule that is credibly
profitable out of sample, so no new betting rule was turned on. The box is often right that price will tag the strike,
but that is not the same as the cheap side winning at settlement, and Kalshi's price already contains (or beats) the
model. The bot now records the live multi-exchange chart and Kalshi book to data/ticks-YYYY-MM-DD.csv for future tests.
It still starts in PAPER mode. Flip stays blocked for real money.

WHAT CHANGED IN v47-PLUS (chart-confirmation gate)
A strike-box / flip-learner bet now only fires when the live chart agrees at that moment: price momentum over the last 4s
points the bet's way, that direction has held 2.5s, fewer than 3 strike crosses in the last 3 minutes, and no chart
reversal in the last 5s. The PLUS card and trades.log show why a box read was skipped (GATE_BLOCK). It still starts in
PAPER mode (no real orders). Flip stays blocked for real money. Thresholds are in config.json.

KALSHI REAL-MONEY BOT — setup on your MacBook
==============================================

KALSHI PRICE NOT SHOWING? (v47.1)
The box now says why, e.g. "Kalshi offline (relay not set up: tap details)". Tap "details" for the full reason.
- On the Mac: open http://localhost:8787 (from the bot), not a saved file. The page uses the bot's own relay.
- On your phone (pages.dev): Cloudflare has to serve the relay too. In your Cloudflare Pages project, upload
  ONLY the "cloudflare-upload" folder from this zip (it has index.html + _worker.js). Nothing else.
  !! NEVER upload the Mac bot folder to Cloudflare: it contains your Kalshi key (kalshi-key.pem). !!
- "relay not set up": the site sent back a web page instead of prices, so _worker.js isn't deployed. Re-upload
  the cloudflare-upload folder.
- "Kalshi refused the relay": Cloudflare reached Kalshi but Kalshi said no (for example 403). Use the Mac
  page (http://localhost:8787) instead; the bot asks Kalshi from your own internet connection.
- "relay unreachable": the URL in the details box is wrong or the site is down. If a saved URL keeps
  failing, the page now switches to its own relay by itself.
- Right at :00/:15/:30/:45 it can drop out for a few seconds while Kalshi opens the next window. Normal.

WHAT CHANGED IN v47 (learns from order flow and the chart, but only what proves itself)
- At 10, 5, 2 and 1 minute left the scorecard now also saves 9 signals: trade flow (60s and 5s), order book,
  futures lead, options flow, the chart brain, 1-minute momentum, big trades and the flip learner.
- Once it has 150 windows (about 1.5 days), after every window it tests each signal on windows it DIDN'T learn
  from (5 separate tests). A signal joins the Up/Down call only if it improves the score in at least 3 of the 5.
  Signals that don't help stay out, and a signal that stops helping drops out again by itself.
- The learned call also corrects the model's own over- or under-confidence and re-weighs Kalshi's price.
- It only replaces the simple v46 blend if it scores better on unseen windows. The scorecard shows which signals
  passed (✅) or failed (✗), and whether the call beats Kalshi, is about even, or loses to it.
- Real-money rules are unchanged from v45/v46 (no flip, AI or hold bets unless you turn hold bets on).

WHAT CHANGED IN v46
- Kalshi's live price is back in the Up/Down call, and the page tunes how much to trust it BY ITSELF:
  after every window it checks which mix of model and Kalshi price would have scored best and uses that
  (one mix each for 10, 5, 2 and 1 minute left). It starts at 40% Kalshi (same as v44) and moves only as
  data proves it, about halfway after 50 windows. The scorecard shows the mix it's using.

WHAT CHANGED IN v45 (accuracy fixes)
- Volatility: now from the last hour of 1-minute moves (refreshed every minute) blended with 10-second moves,
  instead of the larger of a 1-second number and a candle number fetched only once when the page loaded.
- Last minute: removed the floor that made the model ~2x too unsure at 30s left and ~6x at 10s.
- The Up/Down call no longer has the trade-flow / futures / options / order-book /
  flip-learner nudges. Those were never tested; the scorecard will show whether any of them should come back.
- Flip and AI trades are off (paper and real). Real money only goes on dip buys and takeoffs.
- Hold bets are OFF for real money until the scorecard proves the model. To turn them on, add
  "allowHoldBets": true  to config.json.
- NEW scorecard on the main box: at 10, 5, 2 and 1 minute left it saves the model's chance and Kalshi's price,
  then scores both when the window ends (lower = better). When run from the bot on the Mac it checks each
  window against Kalshi's official result. After 100+ windows it says "model better", "about even" or
  "Kalshi better". Tap "Copy scorecard" to send the data for analysis.
- Your saved brain, paper record and settings carry over; nothing to redo.

WHAT IT DOES
The radar page runs on your Mac. The bot makes two kinds of REAL Kalshi trades:
1. Hold bets: when the hold model finds a bet (8c+ edge, price 20-50c, 4-9 min left, AND
   Flip watch + flip learner both 70%+ pointing the same way) it buys and holds to the end.
2. Box trades: every trade the box makes (dip buys, 🚀 takeoffs, AI), the same ones the paper
   account copies. It buys when the box buys (10-85c, 1+ min left) and sells when the box says
   SELL (retries every 3 seconds until it's all sold), or holds to the end like the paper account.

HARD LIMITS (built into the bot, the page can't change them)
- 25% of your Kalshi balance max per bet
- Stops for good if your balance drops under $15 (delete bot-state.json to restart)
- At most 2 buys per 15-minute window, one position open at a time
- Hold bets never in the last 2 minutes, box trades never in the last minute
- Won't pay more than 1c above the price the page saw
- Orders fill right away or cancel; nothing is left sitting on the book

ONE-TIME SETUP
1. Unzip this folder somewhere easy, like your Desktop.
2. Put your Kalshi private key file in this folder and name it  kalshi-key.pem
   (or put its full path in config.json under "privateKeyPath").
3. Open config.json in TextEdit and paste your Kalshi API Key ID where it says
   PASTE-YOUR-KALSHI-API-KEY-ID-HERE. Save.
4. Check Node is installed: open Terminal, type   node -v   and press Enter.
   If it says "command not found", install the LTS version from nodejs.org, then reopen Terminal.

TEST IT (places no orders)
   cd ~/Desktop/kalshi-bot
   node kalshi-bot.mjs check
You should see your real Kalshi balance and the current BTC market.

START IT (real money)
   node kalshi-bot.mjs
Then open  http://localhost:8787  in Chrome on the Mac and leave that tab open and visible.
The box shows "Real money ON" with your Kalshi balance.

MOVE YOUR TRAINED BRAIN OVER (do this once)
On your Mac, open btc-radar-live.pages.dev, tap "Copy brain (backup)".
Then on http://localhost:8787 tap "Paste brain (restore)". Otherwise the flip learner starts fresh.

STOP IT
- Press Ctrl+C in the Terminal window, OR
- Create a file named STOP in this folder (bot refuses every new BUY until you delete it;
  it still sells an open position when the box says SELL, since selling only lowers risk).

RECORDS
trades.log in this folder lists every order sent to Kalshi and what filled.
Your Kalshi app/website is the final word on positions and balance.

PHONE ALERTS
When the bot starts it prints a private name like kbot-1a2b3c... (also saved in notify.txt).
Install the free "ntfy" app on your iPhone, tap +, and subscribe to that exact name.
You'll get a notification for every buy, sell, miss and error, plus an hourly "Bot is running" check-in.

TEST REAL TRADE
On the page, the money line has a "test real trade" link. It buys 1 contract (under $1) and sells it right back,
to prove buying and selling work. Costs a few cents at most.


BRTI-PROXY (paper)
Bybit spot is the chart for shape/direction/candles/flow. Distance-to-strike uses a BRTI-proxy (official BRTI, or Bybit minus a smoothed USD basis vs Coinbase/Kraken/Bitstamp/Gemini). The card shows Bybit, proxy, basis, and proxy gap to strike. Window closes are logged to data/settle-check.csv.

A trader's note (Lean Down ~60/40 style) locks at 7:00, 4:00 and 2:00 left (CALL_7/4/2) and is scored vs settle in data/calls.csv; use the I call Up/Down buttons to log your own calls to data/manual-calls.csv. Paper can open one opposite bet while holding (oppWhileHolding, default on; cap 4.5% of bank, never above maxBetFraction x 1.5) when a strong reverse signal fires, choosing sell-and-reverse vs hold-both by EV, and can queue a next-window bet at ~2-3 min left. Pullback buys the dip in the 15m/1h trend (not the short window line). All of this is paper-only and blocked for real money.

PULLBACK (paper only, blocked for real)
Dip-buy in a higher-timeframe uptrend (mirror for down). Window swing line + 15m/1h alignment, 1m/5m dip that has not broken the line or higher-low structure, depth <= 50% of the prior leg, ATR/time P(finish with the trend) >= 40%, >= 5 min left, 25-45c ask, 1.5 payoff gate. Hold winners as BIG (scale-out/trail). Exit if the trend line breaks or the pro verdict flips against. Will not buy a dip that has barely started.

SWING-LEG CLOCK (paper, advisory)
Zigzag swings on 1m/5m/15m. Shows current leg direction, minutes and size so far, typical duration/size over the last 24h (median/p25/p75), % of typical time used, ETA to the turn, and expected lower-low/higher-high (38/50/62% fib + prior extreme). Past p75 is an advisory "turn is due"; it does not flip a clear ATR or window-line verdict.
