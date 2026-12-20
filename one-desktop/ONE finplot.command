#!/bin/bash
# ONE · BTC 5m · finplot — double-click to open the window (first time: installs finplot in ~/.one-finplot, about a minute).
# Always runs the latest one_finplot.py from GitHub (lando4356/btc). Display only: no keys, no bets.
V="$HOME/.one-finplot"
if [ ! -x "$V/bin/python" ]; then
  echo "First run: setting up finplot (about a minute)…"
  python3 -m venv "$V" || { echo "Python 3 is missing: install it from python.org"; read; exit 1; }
  "$V/bin/pip" install -q --upgrade pip
  "$V/bin/pip" install -q finplot PyQt6 websocket-client requests pandas numpy || { echo "Install failed"; read; exit 1; }
fi
curl -fsSL "https://raw.githubusercontent.com/lando4356/btc/main/one-desktop/one_finplot.py?nocache=$(date +%s)" -o "$V/one_finplot.py.new" && mv "$V/one_finplot.py.new" "$V/one_finplot.py"
exec "$V/bin/python" "$V/one_finplot.py"
