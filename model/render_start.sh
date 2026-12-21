#!/usr/bin/env bash
# Render start command (render.yaml): the four /model bots side by side, nonstop, each posting to its own box on the site,
# exactly as .github/workflows/model-runner.yml runs them. A bot that stops is started again after 10 s.
# APEX's memory (his engine's ~/kalshi_quant/apex_memory.pkl) lives on the Render disk so a restart doesn't wipe it.
set -u
cd "$(dirname "$0")/.."
mkdir -p /var/data/kalshi_quant
[ -L "$HOME/kalshi_quant" ] || { rm -rf "$HOME/kalshi_quant"; ln -s /var/data/kalshi_quant "$HOME/kalshi_quant"; }
keep() { while true; do python "model/$1"; echo "[render] $1 stopped ($?), starting it again in 10 s" >&2; sleep 10; done; }
keep scan_runner.py &
keep pre_runner.py &
keep apex_runner.py &
keep runner.py &
wait
