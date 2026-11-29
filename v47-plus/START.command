#!/bin/bash
# Double-click on a Mac (or run:  ./START.command). Starts the v47-PLUS bot in PAPER mode and opens the page.
cd "$(dirname "$0")"
(sleep 3; open http://localhost:8787) &
node kalshi-bot.mjs
