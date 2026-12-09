#!/bin/bash
# saemark for Mac: double-click (first time: right-click > Open). Keep this window open while you use saemark.
cd "$(dirname "$0")"
if [ "$(uname -m)" = "arm64" ]; then NODE="runtime/node-arm64"; else NODE="runtime/node-x64"; fi
echo "Starting saemark..."
exec "./$NODE" server.js
