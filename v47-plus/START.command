#!/bin/bash
# Double-click on a Mac (or run:  ./START.command).
# Checks GitHub for newer v47-PLUS code (never touches keys, config, or data), then starts the bot in whatever mode config.json says (paper unless you changed it) and opens the page.
cd "$(dirname "$0")"
opened=
while true; do
  node update.mjs || true
  if [ -z "$opened" ]; then
    (
      # Wait until the bot is actually listening. Real-mode login/shard setup can take longer than 3s,
      # and opening Chrome early leaves a stuck ERR_CONNECTION_REFUSED tab.
      for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 53 54 55 56 57 58 59 60; do
        if node -e 'const n=require("net");const s=n.connect({port:8787,host:"127.0.0.1"},()=>{s.end();process.exit(0)});s.on("error",()=>process.exit(1))'; then
          open http://127.0.0.1:8787
          exit 0
        fi
        sleep 0.5
      done
      open http://127.0.0.1:8787
    ) &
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
