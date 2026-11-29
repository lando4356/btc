#!/bin/bash
# Double-click on a Mac (or run:  ./START.command).
# Checks GitHub for newer v47-PLUS code (never touches keys, config, or data), then starts the bot in whatever mode config.json says (paper unless you changed it) and opens the page.
cd "$(dirname "$0")"
opened=
while true; do
  node update.mjs || true
  if [ -z "$opened" ]; then
    (sleep 3; open http://localhost:8787) &
    opened=1
  fi
  node kalshi-bot.mjs
  if [ -f .restart-after-update ]; then
    rm -f .restart-after-update
    echo "Restarting with the new code…"
    continue
  fi
  break
done
