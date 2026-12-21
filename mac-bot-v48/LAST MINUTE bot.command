#!/bin/bash
# Double-click: starts the LAST MINUTE long-shot bot (Kalshi BTC 15-min).
# It asks first: press Enter for PAPER (no real money), or type REAL for real money.
# Stop: close this window or press Ctrl+C. Or make a file named STOP in the v48 folder (no new bets).
cd "$(dirname "$0")/v48" || { echo "v48 folder not found next to this file"; read -r; exit 1; }
clear
node lastminute.mjs ask
echo
echo "Bot stopped. Press Enter to close."
read -r
