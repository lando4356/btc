# PROGRESS.md: the project's memory (update it whenever something is learned)

## Goal
Find out honestly whether any strategy beats Kalshi's BTC 15-minute markets after fees, on paper first.

## Known (verified)
- Kalshi's market LIST endpoint only refreshes prices about every 28 s. Trading off it creates fake
  edges ("Kalshi is lagging"). The radar page v32 and paper run 1 both used it. (Nov 25)
- On those stale prices: takeoffs 16/16, dip buys 14/15 (run 1, archived). Not trustworthy.
- Nov 20-22 page backup: early sells beat holding (+88c vs +18c on 8 trades). Small sample, stale prices.
- Real money: $30 bankroll went to $0.12 (Nov 24): all-in sizing + losing holds.
- Outside evidence: real edges in these markets are tiny and get competed away
  (npcnpc09 real-money bot; Astanwa pair tape; mlysophia 23,462-market study).

- /takeoff chart trade: the bot buys $10, only the owner sells (PRACTICE SELL button in the top card, Dec 24: it had sold an UP at 55c just before it ran). An unsold trade shows PRACTICE WON / LOST at the bell (estimate). The sell line, the stop and a call the other way only warn. Fake money; not proven that this beats selling at the lines.
- Cockpit: a Cash out button under the Blend bet, pressed by the owner only. It sells the paper bet at Kalshi's live bid with both fees, and that result stays. Blend's rule is unchanged. (Dec 23)

- Polymarket BTC 15-min (Dec 1-15, 1,337 windows of real taker trades + Kraken 5-s prices, engine/backtest.mjs):
  the contract settles on the 60-s Chainlink average before the close vs before the open (matched the real winner 99.3%;
  "last price" only 92.1%). In the last 90 s the market under-prices the side the math favours (model 80-95% won 96.7%, sold at 91c).
  Settlement-aware fair value, buy when a side is 8c+ cheaper than its chance after the fee, sell when the bid catches up, cut at -8c:
  +3 to +5c/share after fees on the 7 unseen days (7-8 of 8 days positive, ~50-100 calls/day, avg price 58c). Finish calls (last 90 s,
  80-97c): +1.3 to +3.5c. Caveats: 8 test days, fills assumed at the next 5-s taker prints, no tap delay. Prove it live on /engine first. (Dec 15)
- Flows do NOT predict direction: a gradient-boosted learner on 20 days of the paper bot's 1-s Kalshi tape (momentum, imbalance, distance,
  vol, time) scored AUC 0.45-0.51 on unseen days for "cheap side flips to 50c+" and "45-52c side reaches 60c+"; every entry/target/cut rule
  (breakouts with flow, dip buys) lost 1-5c after fees on unseen days. The market is calibrated mid-window. (Dec 15)

- Whale calls (/calls): following big Polymarket taker bursts (one side $X+ in a 5-s slice, >3x the other side, 10-90c, 1 min+ left),
  replayed on 14 days of real trades (engine-data, Dec 1-15), entry = next fill within 30 s: $1,500: 282 calls, 63% won at 63c, -0.4c/$1
  after fees; $2,000: 146 calls, 67% at 62c, +4.1c (halves +4.3 / +4.0); $3,000: 67 calls, 76% at 64c, +11c; only the FIRST call per window
  at $2,000: +0.9c. Smaller bursts ($250-1,000) win about what they pay (-1 to -2.5c). Small samples and calls in one window are linked:
  not proven. Shown on /calls with a per-phone scorecard so it can prove itself live. (Dec 16)

- Radar v47.6 (Dec 16): the big UP/DOWN box now says NO CALL below 70% sure. Owner saw "DOWN" calls keep ending Up. On 1,825
  recorded windows (bot/live ticks, Nov 26-Dec 16) Kalshi's own lean was right only 51-59% at 50-60%, 63-68% at 60-70%, 71-78% at 70-80%,
  83-88% at 80-90%, 95-97% at 90%+, and weak DOWN leans were no worse than weak UP leans (no Down bias; 48% of windows ended Up).
  So the "wrong downs" were coin flips shown as calls. Note: a 75%-right call costs about 75c, so accuracy alone isn't profit.

- CANDLE 5 (/candle5, Dec 22): 5-min candle features ALONE lost 0-7c a contract on later rounds. Price vs target / volatility / time does nearly
  all the work; the candle weights are close to zero and the estimate is no better than Kalshi's own price overall (Brier 0.129 vs 0.129).
  Buying only sides 55-93c priced 8c+ under the estimate, held to settle, after fees: fitted rounds Nov 26-Dec 8: 123 buys, 90 won, +2.3c;
  Dec 8-17: 69 buys, 58 won, +11.4c; Dec 17-21 (1-min quotes, 3 scans a round): 6 buys, 5 won. All: 198, 153 won, +5.8c (se 2.9c).
  The 8c / 55-93c limits were picked after seeing several settings, and a 5c limit LOST 6c on Dec 17-21 (21 buys): not proven. (Dec 22)
- The old v48 brain (Nov 28 - Dec 22, live on Cloudflare, fake money): 440 trades, 173 won, $100 -> $49.79 ($28.79 of it fees). 454 rounds, 7 signals tested walk-forward, none beat Kalshi's own
  price. Deleted at the owner's ask; its last state is kept in the bot's storage as `state-old-brain`. Replaced by GREEN FIRST, scored against buying right away. (Dec 22)
- Whole-chart model (27 readings, boosted trees, walk-forward on 1,895 recorded rounds, BTC feed ~1 s late): all bets -7 to -10% each after fees; the picks the model liked -2 to -3% (sell at +20% or 2x), none ahead. Any-green cash-out: won 88%, still -$4.39 per $50. CHART READER runs live on the fast feed to test it without the delay. (Dec 22)
- TURNS on /lock (owner Dec 22 10:49-10:57 PM CT: drop fake bets "when you think the chart is about to turn", see if they go green fast, then buy): replayed on 1,896 Kalshi rounds. Fake bets anywhere: win rate = price paid, loses the fees (32 versions). At a turn: only "stretched 1.5+ ATR past the 1-minute 21 line, coming back, side at 35c or less, bid 5c up within 20 s, held to the end" was up in both halves: 362 buys, paid 24c, won 26%, +$3.53 per $50 +-5.26, best of many tries, so paper only with its own record. Selling those on a 5c drop: -$9.42 each. Also seen: the GitHub paper bot on the TAKEOFF engine went from $500 to $0.79 (31 of 92 won) by 10:46 PM.
- COCKPIT ON LIVE KALSHI PRICES (owner Dec 23 9:34 AM CT: "Put in the live price on it"): `cockpit/engine.py` read Kalshi's market LIST, the address that only refreshes about every 30 s (see Known). Its chart was right, its paper fills were not: Blend showed +$435.21 on 49 trades. The same rule replayed on 1,894 recorded rounds (Nov 26 - Dec 17): +$2 to +$3 a trade with prices held 30 s, -$0.98 (+-1.56) with the live book; at those moments the real ask was 4-6c higher. His own 49 trades, priced at what takers really paid within a second or two of each: 4.1c more on average, higher in 44 of 49, so +$243.77 instead of +$435.21 (37 won = 76%, needs 70% instead of 66%; 49 is too few to tell from luck). Now: the round by name (`/markets/{round}`) for the target, `/markets/{round}/orderbook` every 0.7 s for the prices, shown in a new "Kalshi price, live" box. The score starts over at $0 (rules 3); the old one is kept in the file and shown as "Before live prices". Same day: slim candles, about twice as many (owner 9:39 AM: "smaller candlers would look way better on this"). Check: `python bot/test/cockpit.check.py`.
- PAPER BUYS LIKE REAL POSITIONS (owner Dec 22 10:46 PM CT: "Can those paper buys show up like real buys, Kalshi will turn them green when they are in the money"): posCard() in lock.html, cockpit/index.html and takeoff.html (same function in each): contracts, paid, worth now, green in profit after both fees, red when not. Lock-on keeps its own $50 record on the device; held trades settle on Kalshi's result (/kr). TAKEOFF shows its call as a $50 buy above the paper bot box. Kalshi's demo site runs KXBTC15M with the same strike and close prices (checked once): a demo key would let paper buys show in Kalshi's own app.
- LOCK-ON at /lock (owner Dec 22 10:25 PM CT: "Can you make something look just like Bucko chart but very tech looking"): `radar-v47/lock.html` + `bk.js` (the call rules copied from calls.html). Phone and computer, 1 to 5 minute candles, LONG / SHORT tags with grades, supply / demand, sell and get-out boxes, a scan beam that locks on when it calls, live 11-point meters. Same calls as the cockpit. Calls only, no orders, no Bucko name or logo. Check: `node bot/test/lock.check.mjs`.
- NO CALLS IN THE FIRST MINUTE (owner Dec 22 10:24 PM CT: "Don't call at the start of a round you have to wait a minute"): TAKEOFF (site, its AI box and the Mac app) shows and says no BUY for the first 60 seconds of a round; the engine itself is unchanged. The cockpit's BUY already waits for the first closed 5-minute candle, and its LONG / SHORT tags now wait a minute too.
- FIREWORKS at /fireworks (owner Dec 23 8:40-9:14 AM CT, his words in AGENTS.md). The page's own code on 1,894 recorded rounds (Nov 26 - Dec 17), 2,000 contracts, taker fees both ways, fills one look late: 61 turns and 184 buys at the tip a round. Buy the call, sell on the opposite call: wait 5 s 17 trades a round, 27% made money, -$67 each; 15 s -$64; 30 s 2.6 a round, 39%, -$58 (+-17); 60 s 0.6 a round, 61%, -$32 (+-45). Calls on the winning side: 51 / 53 / 58 / 77%. Holding to the end, or paying at most 30-60c, no better: none of 40 settings is ahead. Longer waits help because they trade less. On the TWAP line a turn is worth about +0.7c a contract before costs, against about 3.5c of fee and gap; on Kalshi's price it is worth nothing. If the buys at the tip were real orders, one contract each: about $7.55 a round. One YES + one NO bought once and left alone: -5c a round (always: they cost over $1 together and pay $1).
- FIREWORKS, HOW TO USE IT (owner Dec 23-24: "Run test till you figure out how to use this engine correctly", "buy at price at 5 ahead and 5 below on each side ... or even plus10 -10", "spot fake volume,liquid,momentum", "Maybe flip learner can help also"). About 6,800 variants on the older 1,325 recorded rounds, then ONE look at the 569 newest, kept locked until then. Nothing pays after fees yet:
  - DATA TRAP: late in a round the recorded Kalshi prices are often stale (bot.mjs fell back to Kalshi's list price): 36% of looks frozen at 60-120 s left, 70% at 30-60 s, 92% in the last 30 s. Every "great" late result was buying prices that weren't there. Jump + 70% volume + sell on the turn looked like +$18 a trade; with no buys in the last 2 minutes it is about 0. Rule: no recorded buy under 120 s left counts. The next round's target = Kalshi's official result (5 to 14 stored results were wrong).
  - THE LOCKED TEST, now used up (these rounds can't judge another rule): fast swing through the target, 5:00-1:00 left, buy the new side, hold. Older rounds: 228 buys, +7.5c +-2.4, all five time blocks ahead, a skeptic could not break it. Locked: 100 buys, -5.4c +-4.5, 70% won at 74c paid. FAIL. Not on the page, don't retry it on these rounds.
  - +-5 / +-10: selling at +-5 or 10 again and again -3.4 to -3.9c; buying once and holding -1 to -3c; resting buys on both sides -3 to -5c even with no fee (the losing side fills, the winning one doesn't).
  - All 225 page settings, buys with 2+ min left: 2 ahead, by $7 and $10 a trade on 208 and 451 trades = luck. Start setting (Jump, 60% volume, sell at the top): 721 buys, 72% made money, -$71 each. Sell on the turn: -$21. Hold: -$11.
  - FAKE MOVES: a +15c jump with 50% or less volume behind it loses 2.3 to 5.7c if followed; with 60%+ it is about break-even. So volume is a "don't buy this" filter, not a profit source. Betting against the weak jumps: about 0.
  - FLIP LEARNER replayed forward on the older rounds (5 s / 60 s volume and momentum; the recordings have no futures or all-exchange volume): "60%+ a flip is coming" right 71%, plain distance / time / volatility math 74%. As a filter, an exit or a bet on the flip: 42 ways, none better than without it.
  - Machine learning on 23 readings: no better than Kalshi's own price.
  - BRTI vs Coinbase: Coinbase's 60 s average misses Kalshi's by $3.51 on a typical round and named the wrong winner in 19 of 1,308, all in rounds ending within $15 of the target.
- FIREWORKS ON THE BOT, WHAT WAS MISSING (owner Dec 24: "When we moved it to the bot everything didn't merge over right"). The files merged exactly as built, but the bot fed the engine worse than the page: (1) volume from 3 exchanges mixed instead of Coinbase alone, no last minute filled in after a restart, and missing trades read as "even"; (2) no liquidations; (3) prices refused after 2 s instead of 5. Coinbase's stream to the bot kept dropping (closed 1006): 3,788 times in the run before the deploy, every few seconds after the 07:29 UTC restart, and 438 of 1,800 seconds from 07:30 to 08:00 had no trade in the last 5 s. The cause of the drops is not known; they stopped being frequent by themselves. Fix: `mac-bot-v48/src/coinbase.mjs` spots skipped trade numbers, reads them from Coinbase's public history, and gives no answer until the minute is whole (25 live samples = Coinbase's own list exactly). OKX liquidations share the OKX socket. Bybit's are still page only (6-connection limit).
  - The round of 07:30-07:45 UTC was bought on that thin volume: sell -$38.59 and +$1.88, hold -$49.70. Don't judge Fireworks on it. Its trades are left in the score.
  - Kalshi closes every Thursday 3-5 AM ET. The bot sat on the last round, wrote it to the recording over and over (from 08:00 UTC Dec 24; drop seconds past a round's close in any replay) and said "too close to the end". Now it says no round is open and records nothing.
- FIREWORKS ON THE V48 BOT (owner Dec 24: "Plug it in on the real money bot and test it there with paper money"). Two more fake-money accounts, `fwSell` (Jump, 60% volume, sell at the top) and `fwHold` (same calls, held to Kalshi's result), $50 a trade at the real book. Decided by the same `radar-v47/fireworks-core.js` as the page. First 12 clean rounds replayed through the bot's code: 5 of 5 (+$35) and 4 of 4 (+$88): far too few, NOT PROVEN. The older rounds had the sell version at -$71 a trade and hold at -$11 (2,000 contracts). Also tried on Dec 24, on the 1,894 older rounds, one buy a round, held:
  - Buying what our math says is 3 / 5 / 8c too cheap: -0.5 / 0.0 / 0.0c a contract (+-1.1). The plus came from late rounds only.
  - Buying against heavy exchange volume (60 / 80%): -1.3 / -3.8c. With it: -2.8 / -0.2c.
  - Clean seconds: BRTI, Kalshi's own buyers, book depth and exchange flow barely lead Kalshi's price (correlation under 0.07 up to 30 s ahead). BRTI math and Kalshi's price are equally accurate. BRTI's 60 s average matched the settling price to $0.24 on a typical round, right winner 15 of 15.
- REAL BRTI + CHART (owner Dec 23-24: "Make me a chart that has this engine with buy sell and I'll test it also", "Use Britt feed. Thats what KALSHI uses", "The api should be able lot get the liq and everything off kalshi"). Kalshi's stream gives BRTI (1/s with its own 60 s average, and the exact settling average in the last minute; plus 5/s), the full order book and every trade with the buyer's side. The v48 bot reads them, sends BRTI to the page (`event: brti`) and records one line a second (`/api/ticks?from=ms`, up to 4 hours, kept 30 days; nothing older than 5 s is ever written). Kalshi has NO public liquidations: its perps API only shows your own. Those stay Bybit / OKX. Merging to main deploys the v48 bot by itself (it did on Dec 24); no step by hand.
- FIREWORKS VOLUME CHECK (owner Dec 23: "You have to back that side with volume and stuff to know it's true", "How does it not help letting you know when a flip is about to happen", "when the chart go sideways or not moving at all"). A call now needs Coinbase takers 60%+ its way over BOTH 5 s and 60 s (60% / 70% / Off under More). Same 1,894 rounds (recorded imb5 / imb60): calls on the winning side 51->53% (wait 5 s), 58->62% (30 s), 77->81% (60 s); sell-on-the-other-call loses less (-$68->-$54, -$56->-$34, -$31->-$14 a trade); holding to the end mostly no better. 4 of 120 settings with volume came out ahead, +$1 to +$15 on 100-730 trades: not proven. As a flip warning: the side behind, at 10-45c, with 70% volume its way, won 34% and cost 35c: the price already has it. Flat stretches: volume picked the breakout side 52-57% of the time, paid about 52c, about 0c after fees. So UP? / DOWN? (volume, plus Bitcoin's last 30 s when it is moving) is words only, never bought.
- Replay trap: a score keyed by a setting that the replay changes mid-round counts only the rounds where the setting ended on that key = look-ahead. It showed +$207 a trade; counted right it was -$33.
- REAL CALLS (owner Dec 22 9:04-9:08 PM CT: "add some buy and sell logic instead of buying every second, actually call it because it's set up for that call", "Always sell before you hit a supply demand line", "wait for it to cross the line before you buy again"): the cockpit no longer buys on price edge. BUY = a closed 5-minute candle with a graded call (the /calls page's Bucko rules, read_chart() is a checked port of BK.run) or a close past a 5-minute zone, 5 and 10 minutes into the round, side at 20-80c. SELL just before the next line, or the stop. After a sell only a crossed line buys again. Replayed on 1,896 real Kalshi rounds, Nov 26 - Dec 17, taker fees both ways: 5-minute calls 119 trades 68% green +$1.76 per $50 (about +-3.3, so not proven); 5-minute line crosses 19 trades 74% green; 1-minute calls, quick scalps off a line (-$5 to -$7 each, 1,595 trades) and calls right at the round's open all lost, so they are left out. TAKEOFF (site + Mac): his engine unchanged, same sell-before-the-line and cross-before-re-buy rules on top. Check: `python bot/test/cockpit.check.py`.
- LIQUIDITY + CANDLES (owner Dec 22 8:32-8:45 PM CT: "Add animation liquidity across chart the one on my computer", "This chart needs candles", "1-5 min candle options"): cockpit has 5s / 1m / 2m / 3m / 4m / 5m candles (5m default, like his Bucko chart) and a moving picture of the orders waiting in Coinbase's book (button to turn it off). The Mac TAKEOFF app has the same liquidity picture, zones, TP / SL, a black background like his TAKEOFF page, and the info box moved off the live candles. His Mac runs it at 120-140 fps: the order book is read in a separate process to keep it there. Coinbase's candle address can return copies 5 minutes old: always add a changing parameter.
- ONE TRADE AT A TIME (owner Dec 22 8:26 PM CT: "Instead of buy no 3 times just now it should of just said hold after the first one and we need the supply and demand lines or we won't know where to sell", then "You didn't fix my takeoff chart I use either"): cockpit, /takeoff and the Mac TAKEOFF app now show BUY, then HOLD, then SELL. Sell line = TP by his Bucko rules, or the edge of a supply / demand zone when one is in the way first, sold once green after fees; get out = SL. Cockpit: one buy a round, plus a third paper account ("Sell at the lines") next to hold-to-the-end. TAKEOFF: his engine is unchanged; repeats show as HOLD, a call the other way = sell + new buy. Chart scale no longer flattens the candles (lines past 2.2x sit at the edge with an arrow). Not proven that selling at the lines beats holding: the two cockpit accounts will show it.
- KALSHI COCKPIT (owner Dec 22 7:18 PM CT, his full spec): `cockpit/engine.py` + `cockpit/index.html`, runs on his Mac by double-clicking `KALSHI Cockpit.command` (pulls the latest from main). No keys, paper trades only. Kraken refuses his PI_XBTUSD, so it uses PF_XBTUSD. Added at his ask ("Anything you see fit to add?"): a "Blend" paper trader (50/50 with Kalshi's price, 2c edge, 55-93c), our-odds vs Kalshi's-price score (needs 300+ checks), settlement on Kalshi's official number (the next round's strike), long-shot warning, voice. Not proven.
- CLAUDE box on /takeoff (owner Dec 22 7:17 PM CT): `radar-v47/takeoff-claude.js` sends everything on the chart to /takeoff/claude (`worker/takeoff-claude.js`) every 20 s, or sooner on a new call / big whale, and shows BUY / HOLD / SELL / WAIT. A BUY only shows when the side costs less than its odds after the fee. Real Claude needs the Cloudflare secret ANTHROPIC_API_KEY; until then Cloudflare's free AI answers and the box says so. Keeps an estimated score. Not proven.
- TAKEOFF finplot (Mac app, owner Dec 22 6:27-6:54 PM CT): TWAP line off the chart; new AI AGENTS box (WHALE / TREND / EXIT, one line each, every 20 s) from the site's /takeoff/agents, which runs Cloudflare's own AI (Gemma 4 26B, no key, capped 6/min and 1,200/day to stay inside the free 10,000 neurons). Commentary only; the engine is unchanged. The Mac app pulls the new file from main on its next launch.
- /takeoff back to the original (owner Dec 22 6:27 PM CT): Polymarket is the default market again (Kalshi stays on the button, saved as `takeoff-mkt2` so an old saved Kalshi pick no longer sticks), the v48 Kalshi stream is off this page, and the 60s TWAP line, its price tag, its gap marker and its box are off the screen ("take twap off of it"). The engine's own TWAP math is untouched.
- THE ENGINES, live test Dec 22 12:55-1:20 PM CT (25 min, ~24 exchanges, tuned on the first half, scored on the second): on the fast lead the strongest fifth was right 87% at 1 s,
  74% at 3 s, 67% at 5 s; order-book front the best engine. The moves are small ($0.50-1.24), Kalshi moved only ~0.7c with them, and a round trip costs ~4c. One session, one mood.
  Grading on the all-exchange average said 91% at 5 s: inflated, slow venues catch up late. First 18 fake trades (right away): 6 won, -2.6c each.
- Green first (paper trade, buy once green after fees) on 1,897 rounds: -3.95c vs -3.90c buying right away (24,345 / 40,839 trades, old 1-s Coinbase data). By the time it is green the
  price has moved, so the real buy pays more. Both are scored live on /engines.
- The old recorder's BTC price runs ~1 s BEHIND Kalshi's (Kalshi has made 73% of a jump a second before the saved BTC shows it), so tests of "fast chart" ideas on bot/live ticks are too harsh.
  Shifting BTC earlier: 2 s = still a loss, 3 s = +2.4c to +6.5c a trade. So about 2 s ahead of Kalshi (1 s to fill) is what quick trades need. (Dec 22)
- Is BTC ahead of Kalshi? (Dec 22, 1,897 rounds, one Coinbase price a second vs the order book, frozen prices dropped): buying when BTC's last 3 s were worth 4-7c more than
  Kalshi had moved: Kalshi then moved +0.1c in 10 s, -3.9c after costs (20,139 times); 12c+: +1.2c, -3.2c (750). A round trip costs about 4c. Not covered: futures leads under 1 s.
- Kalshi without a login: 429 after about 40 order-book reads in 17 s from one address. Once a second is safe; faster needs the logged-in push feed. (Dec 22)
- TAKEOFF 3D (/takeoff3d, Dec 22): 15,459 TAKEOFF-like calls (10 s momentum $1.20/s + 3/10/30-min votes, 32-78c, 20 s apart; no whale data) on 1,832 rounds, frozen
  prices dropped, cents a contract after fees: all -2.5 held, -2.8 at +60/-40. Price 3c+ under CANDLE 5's estimate (2,360 calls): held +0.4, +60/-40 -0.9, watcher +0.8
  (halves +1.1 / +0.5, se 1.1). The other 13,099: -3.0 to -3.3 whatever the exit. Watcher = up 10c+, momentum $1.20/s against, bid not cheap (>= chance - 2c), or bid 95c+.
  About break-even: the gain is in skipping, not a proven profit. An 8c limit did worse (-2.3), so don't tighten it. (Dec 22)
- FROZEN PRICES in bot/live/ticks-*.csv (Dec 22): when a round is nearly decided the order book has no price on one side and the old recorder fell back to
  Kalshi's stale list price for ~10-25 s (5.8% of ticks). It faked a "95% wins at 72c" final-minute strategy. Drop runs of 8 s+ with the same bid and ask
  between 3c and 97c, and jumps back from 94c+/6c-, before any backtest on these files.
- Public strategies on 1,814 rounds with those prices dropped, buy at the ask 2 s after the signal, taker fee, held to settle, cents a contract:
  final-minute average +7.9 (113 trades, all from the first third), RSI 30/70 -0.1, final-minute leader 80-99c -0.2, leader at 8 min -0.6, order flow 75/25 -0.9,
  fade last 15 min -2.1, 1/3/5-min trends 70-90c -2.2, Bollinger bounce -2.4, follow last 15 min -2.9, late favorite 90-97c -3.3, 5-min-left momentum -3.8.
  CANDLE 5's rule after dropping them: 172 buys, 131 won, +5.6c (se 3.2); first half -2.0c, second half +13.3c: not proven. (Dec 22)
- CANDLE 5 strong / weak: 4-5 of {3-min move, 60 s flow, RSI side, Bollinger side, last 15 min} agreeing: 103 buys +9.7c; 0-3: 69 buys -0.5c. Found after
  looking, so it is a label only. Each live call stores its votes. (Dec 22)
- TAKEOFF exits (Dec 22): 1,778 recorded Kalshi rounds, TAKEOFF-LIKE entries (10 s momentum + 3/10/30-min votes, 32-78c; no whale data, so not
  his exact engine), $50 a bet after fees: hold -$2.96, +60/-40 -$4.09, sell at +$10 -$4.26, up $10 then sell if back to even -$4.02, up $10 then
  gives back half -$4.11. 274 of 1,034 stopped-out bets (26%) had been up $10+ first, but locking it in also cuts winners, so no exit helped.
  Entries whose price also fits the target / time left (CANDLE 5's estimate): hold -$0.12, other exits about -$2.40. (Dec 22)
- Coinbase's /candles without start + end is a cached copy up to 5 minutes old; always pass an exact range. (Dec 22)

- TP-SIDE BETS on /takeoff (owner Dec 23): replayed on the 1,894 rounds in `bot/live/` (Nov 26-Dec 17, 1 s Coinbase price, real Kalshi asks 1 s later, fees in). TP within 0.6 x ATR x sqrt(min left):
  86 bets. Older 60% of rounds: 55 bets, TP first 53%, -2.5c a contract (+-4.4). Newer 40%: 31 bets, TP first 32%, -16.6c (+-6.5). Farther limits were no better on the newer rounds. Not a proven edge; built because he asked, fake money only.
- `takeoff3d-src/build.py` stops on main (the voice line it swaps changed on Dec 22), so /takeoff3d is not in step with /takeoff until that swap is fixed.

## Dead ends (don't retry without new evidence)
- All-in / 50% bet sizes: one loss wipes the account.
- Hold every bet to 85c / to settlement: lost to early selling in the page's own data.
- Flip watch / flip gate: 74 of 186 alerts hit (40%); flips 4/8, -63c; gate blocked all trading.
- Resting bids at fixed prices: fill on reversals (pair tape: one-side fills won 8 of 421).
- The bounce rule: 1 of 7 on run 1.
- Most extra indicators (MACD, VWAP, etc.): no better than chance on the page's own scoreboard.
- Lottery tickets: no edge, pure long shots.
- Predicting direction from order flow / momentum / indicators with ML (see above): coin-flip on unseen days.
- LLM "AI agent" traders: lost real money in public tests (Alpha Arena, 31 of 38 accounts); minutes per decision.
- "Bots that made $X" posts on X: none had verifiable results (ads, referral links, own-token promos).

## Failures → where the lesson was filed (fix the class, not the output)

| Failure | Layer | Lesson became |
|---|---|---|
| Fake 16-for-16 wins from stale list prices | Loop | "Live prices" check in `bot/checks.mjs` (run 1 must stay ❌) |
| Bot crashed at every 15-min window switch | Harness | rollover fallback in `bot/bot.mjs` + "Data coverage" check |
| Paper fills at prices that weren't really there | Loop | "Fills were real" check |
| All-in bets wiped the real account | Harness | stake cap (`stakeUsd`, `maxStakePct`) + dead-end line above |
| Retried hold-to-85 / flip gate after they lost | Harness | Dead ends list (this file) |
| Same failure run after run | Loop | 🛑 ESCALATE when one check fails two runs in a row |
| Radar paper account stopped trading for good (v47.1) | Harness | a losing rule was "benched" and a benched rule never traded again, so it could never recover. v47.3: benched only blocks real money; the card says why paper isn't trading |
| Run 2 still on stale list prices: Kalshi renamed the order-book reply key to `orderbook_fp`, the bot only read `orderbook` (Nov 26) | Harness | `bot/book.mjs` reads both + `bot/test/book.test.mjs` runs before every Actions run; run 2 archived |
| Only ~2 paper runs a day: GitHub cron late/skipped, 39% coverage (Nov 26) | Harness | each run starts the next one (`gh workflow run`), cron kept as backup |
| Keys could leak into the repo | Harness | `.gitignore` wall + no login code in the paper bot |
| Paper run started from a stale checkout, began over at $30 and lost its save to a git conflict (Dec 18) | Harness | `paper-bot.yml` pulls the newest results before running; save keeps the run's own files on a clash; lost run rebuilt from its log |
| Cloudflare's build for #80 failed with no reachable log; the site kept the old page (Dec 18) | Harness | check the "Workers Builds: btc" run after every merge and verify the live page, not just the merge; this line's commit redeploys it |

## Next
1. Run the paper bot on live order-book prices; let evidence checks grade it.
2. If takeoff/dip still win over 100+ trades: add settlement-price (CF Benchmarks) reconstruction.
3. Then the real-money bot (v47.2 on the Mac) with real money OFF for a week.

## Never
- Put keys or `config.json` in the repo.
- Go live because paper "looks great": run the checks first.
- 2026-12-19 1 AM CT: ROLLED BACK at the owner's ask ("Roll back everything working by itself"): the APEX box layers added Dec 18 ~10:30 PM-11 PM from Google prompts (PRs #90 two-layer micro+macro gate, #91 EV gate + exits, #92 GlobalOrderFlowAddons, #93 ExecutionSafeguards, #94 BotCoordinator). Why: the box rarely called and confused him; the 4 models inside his Apex files disagree wildly at the same second (Dec 19 00:47: physics YES 1% vs SGD 96% / ARF 100%), so a blend + stacked gates meant nothing; none of it was checked against real results. Kalshi inputs were verified correct (strike exact, order-book prices within 1-2c). APEX = his V2 alone again (PR #88 state). Don't re-add those layers without a scorecard showing they win.
