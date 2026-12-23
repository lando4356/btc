#!/bin/bash
# KALSHI 15M COCKPIT: double-click to open. First time it sets itself up (about a minute). Always runs the latest files from GitHub. Paper trades only.
V="$HOME/.kalshi-cockpit"; R="https://raw.githubusercontent.com/lando4356/btc/main/cockpit"; mkdir -p "$V"
if [ ! -x "$V/venv/bin/python" ]; then echo "First run: setting up (about a minute)…"; python3 -m venv "$V/venv" || { echo "Python 3 is missing: install it from python.org"; read -r; exit 1; }; fi
"$V/venv/bin/python" -c "import fastapi, uvicorn, aiohttp, certifi, websockets" 2>/dev/null || "$V/venv/bin/pip" install -q fastapi "uvicorn[standard]" aiohttp certifi || { echo "Setup failed. Check the internet and try again."; read -r; exit 1; }
for f in engine.py index.html; do curl -fsSL "$R/$f" -o "$V/$f.new" && mv "$V/$f.new" "$V/$f"; done
echo "Cockpit is running at http://localhost:8000   Close this window to stop it."
cd "$V" && exec "$V/venv/bin/python" engine.py
