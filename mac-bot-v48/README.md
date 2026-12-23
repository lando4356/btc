# Kalshi BTC 15-minute bot, v48: green first

**Fake money only.** Nothing in this folder can send an order to Kalshi. The old brain, its v32 rules and the real-order code were deleted on Dec 22 2026
at the owner's ask (they are in git history).

1. Seven signals lean up or down. Every 5 seconds each is checked against where BTC really went. Only one that beats a coin flip gets a vote.
2. The trusted ones move BTC's price a little, and `src/fair.mjs` turns that into the real chance of Up.
3. A side at least 3c too cheap after the fee opens a **test trade**. That is also the "buying right away" account.
4. Once the test is green after both fees, the **green-first** account buys at that moment's price.
5. Both hold while BTC keeps moving their way, and sell once it gives back $8, at 95c, or 20 seconds before the end.

**Chart reader** (`src/chart.mjs`) is a third account that trades by itself: a big BTC move that Kalshi has not caught up with, at least 4 of 6 tools agreeing,
bought at 10-65c and cashed once a 35%+ win stops moving. Every trade saves what it saw, so winners and fake-outs can be compared.

**Money flow** (`src/flow.mjs`) is a fourth account: when Binance spot buying or selling has been extremely one-sided for 10 minutes, it bets against it once and holds
to the end of the round.

**Blend with AI** (`src/blend.mjs` + `src/watcher.mjs`) is the Kalshi Cockpit's Blend bot, at $10 a bet. Our chance is mixed half and half with Kalshi's price; it buys one 55-93c
side a round that is 2c+ cheap after the fee. A bet moving its way is left alone. Once BTC has run at least 3 normal moves its way, come back 1.5 and is still falling, Clef 2 (Cloudflare
Workers AI, binding `AI`) is asked: hold or sell. No answer means hold. Every sold bet also keeps what holding would have made, so the AI is graded against doing nothing.

The other accounts start with $500, bet $50 a trade (`betDollars`), pay Kalshi's real prices a quarter second late, and pay real fees. The dashboard calls it proven only
after 100 trades, ahead in both halves, by more than luck explains.

- Dashboard: https://kalshi-bot-v48.landomando-2020.workers.dev
- `/api/kalshi`: Kalshi's live price, streamed to the owner's pages. The Kalshi key stays in Cloudflare's secrets and only reads prices.
- Tests: `npm test`. On a computer: `node bot.mjs check`, then `node bot.mjs`.
- Deploy: Cloudflare builds this from GitHub (root folder `mac-bot-v48/cloudflare`). See `cloudflare/README.md`.
