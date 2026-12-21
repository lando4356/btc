#!/bin/bash
set -e
cd "$(dirname "$0")"
if ! command -v python3 >/dev/null 2>&1; then echo "Install Python 3.12 from python.org first."; read -r -p "Press Return."; exit 1; fi
python3 -c 'import sys;sys.exit(not ((3,11)<=sys.version_info[:2]<=(3,13)))' || { echo "Python 3.11–3.13 required.";read -r -p "Press Return.";exit 1; }
V="$PWD/.venv"
if [ ! -x "$V/bin/python" ]; then python3 -m venv "$V"; fi
if [ ! -e "$V/.deps-ok" ] || ! "$V/bin/python" -c 'import river,websockets,numpy,qrcode' >/dev/null 2>&1; then
 "$V/bin/python" -m pip install -r requirements.txt || { echo "Dependency installation failed.";read -r -p "Press Return.";exit 1; }
 touch "$V/.deps-ok"
fi
echo "Phone access enabled on trusted Wi-Fi. The link is private; don't share it publicly."
"$V/bin/python" dashboard.py --phone || { echo "Dashboard stopped. Check error above.";read -r -p "Press Return.";exit 1; }
