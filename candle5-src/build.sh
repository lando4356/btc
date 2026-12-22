#!/bin/sh
# Rebuilds radar-v47/candle5-3d.js. Needs: npm i three@0.170.0 esbuild@0.25.5 in the folder given as $1.
cd "$(dirname "$0")" && NODE_PATH="$1/node_modules" "$1/node_modules/.bin/esbuild" main.js --bundle --minify --format=esm --target=safari16 --legal-comments=inline --outfile=../radar-v47/candle5-3d.js
