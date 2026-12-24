#!/bin/bash
# ZONES · BTC 5m · Kalshi · finplot — double-click to open the window (first time: installs finplot in ~/.one-finplot, about a minute).
# 5-minute candles with the TradingView "Daily Bearish Structure" zones, Kalshi's strike and YES price.
# Always runs the latest file from GitHub (lando4356/btc). Display only.
V="$HOME/.one-finplot"
if [ ! -x "$V/bin/python" ]; then
  echo "First run: setting up finplot (about a minute)…"
  python3 -m venv "$V" || { echo "Python 3 is missing: install it from python.org"; read; exit 1; }
  "$V/bin/pip" install -q --upgrade pip
  "$V/bin/pip" install -q finplot PyQt6 websocket-client requests pandas numpy || { echo "Install failed"; read; exit 1; }
fi
curl -fsSL "https://raw.githubusercontent.com/lando4356/btc/main/one-desktop/zones_finplot.py" -o "$V/zones_finplot.py.new" && mv "$V/zones_finplot.py.new" "$V/zones_finplot.py"
cd "$V" && exec "$V/bin/python" "$V/zones_finplot.py"
