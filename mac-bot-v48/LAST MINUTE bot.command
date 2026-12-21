#!/bin/bash
# Legacy filename. EDGE15 only.
cd "$(dirname "$0")" || exit 1
if [ ! -f lastminute.mjs ]; then cd v48 || exit 1; fi
if [ ! -f edge15/signal.mjs ] || ! grep -q 'EDGE15 only' lastminute.mjs; then
  echo 'Incomplete EDGE15 installation. No orders.'
  exit 1
fi
node lastminute.mjs ask
echo 'EDGE15 stopped. Press Enter to close.'
read -r
