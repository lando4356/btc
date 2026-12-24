# Kalshi BTC 15-minute bot, v48: green first

**Fake money only.** The old brain and its v32 rules were deleted on Dec 22 2026 at the owner's ask (they are in git history). `src/kalshi.mjs` still has the old
order and cash-transfer functions, but nothing calls them (owner, Dec 24: leave them). Do not call them.

1. Seven signals lean up or down. Every 5 seconds each is checked against where BTC really went. Only one that beats a coin flip gets a vote.
2. The trusted ones move BTC's price a little, and `src/fair.mjs` turns that into the real chance of Up.
3. A side at least 3c too cheap after the fee opens a **test trade**. That is also the "buying right away" account.
4. Once the test is green after both fees, the **green-first** account buys at that moment's price.
5. Both hold while BTC keeps moving their way, and sell once it gives back $8, at 95c, or 20 seconds before the end.

**Chart reader** (`src/chart.mjs`) is a third account that trades by itself: a big BTC move that Kalshi has not caught up with, at least 4 of 6 tools agreeing,
bought at 10-65c and cashed once a 35%+ win stops moving. Every trade saves what it saw, so winners and fake-outs can be compared.

**Fireworks** (`src/fireworks.mjs`) is two more accounts, run by the same rules file as the owner's /chart page (`radar-v47/fireworks-core.js`): buy the side that shoots up
15c within 10 seconds with 60%+ of the volume behind it. One sells a green trade when volume turns, the other holds to Kalshi's result. Volume is Coinbase's,
like the page (`src/coinbase.mjs`: trades the stream loses are read from Coinbase's public history, and nothing is bought until the whole last minute is in). $250k+ of OKX
liquidations against a side in the last minute block its buy (the page also has Bybit). A change to the rules file alone may not redeploy this bot.

All accounts start with $500, bet $50 a trade (`betDollars`), pay Kalshi's real prices a quarter second late, and pay real fees. The dashboard calls it proven only
after 100 trades, ahead in both halves, by more than luck explains.

- Dashboard: https://kalshi-bot-v48.landomando-2020.workers.dev
- `/api/kalshi`: Kalshi's live price, streamed to the owner's pages. The Kalshi key stays in Cloudflare's secrets and only reads prices.
- Tests: `npm test`. On a computer: `node bot.mjs check`, then `node bot.mjs`.
- Deploy: Cloudflare builds this from GitHub (root folder `mac-bot-v48/cloudflare`). See `cloudflare/README.md`.
