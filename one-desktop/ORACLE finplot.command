#!/bin/bash
# KALSHI ORACLE · KXBTC15M · finplot — double-click to open the window (first time: installs finplot in ~/.one-finplot, about a minute).
# Your "Kalshi 15M BTC Oracle" 6-gate confluence engine, exactly as you sent it, on the 144 fps chart.
# Always runs the latest files from GitHub (lando4356/btc). Display only.
V="$HOME/.one-finplot"
if [ ! -x "$V/bin/python" ]; then
  echo "First run: setting up finplot (about a minute)…"
  python3 -m venv "$V" || { echo "Python 3 is missing: install it from python.org"; read; exit 1; }
  "$V/bin/pip" install -q --upgrade pip
  "$V/bin/pip" install -q finplot PyQt6 websocket-client requests pandas numpy || { echo "Install failed"; read; exit 1; }
fi
for f in one_finplot.py oracle_engine.py oracle_finplot.py; do
  curl -fsSL "https://raw.githubusercontent.com/lando4356/btc/main/one-desktop/$f?nocache=$(date +%s)" -o "$V/$f.new" && mv "$V/$f.new" "$V/$f"
done
cd "$V" && exec "$V/bin/python" "$V/oracle_finplot.py"
