#!/bin/bash
# SNAPBACK 5m · finplot: double-click to open the window (first time: installs finplot in ~/.one-finplot, about a minute).
# 5-minute Bitcoin candles + the Snapback indicator, 30 fps, live price from aggr.trade's 33 markets.
# Always runs the latest files from GitHub (lando4356/btc). Display only.
V="$HOME/.one-finplot"
if [ ! -x "$V/bin/python" ]; then
  echo "First run: setting up finplot (about a minute)…"
  python3 -m venv "$V" || { echo "Python 3 is missing: install it from python.org"; read; exit 1; }
  "$V/bin/pip" install -q --upgrade pip
  "$V/bin/pip" install -q finplot PyQt6 websocket-client requests pandas numpy || { echo "Install failed"; read; exit 1; }
fi
for f in one-desktop/snapback_finplot.py model/aggr_feeds.py; do
  n="$(basename "$f")"
  curl -fsSL "https://raw.githubusercontent.com/lando4356/btc/main/$f" -o "$V/$n.new" && mv "$V/$n.new" "$V/$n"
done
cd "$V" && exec "$V/bin/python" "$V/snapback_finplot.py"
