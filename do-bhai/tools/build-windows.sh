#!/usr/bin/env bash
# Builds DoBhai-v<ver>-Windows.zip: a standalone "Do Bhai.exe" (Electron runtime + the game). Runs on Linux/macOS/WSL.
set -e
VER=${1:-0.3}; EV=33.2.0; HERE=$(cd "$(dirname "$0")/.." && pwd); OUT=${2:-$HERE/dist}
mkdir -p "$OUT" && cd "$OUT" && rm -rf "Do Bhai"
curl -sSL -o e.zip https://github.com/electron/electron/releases/download/v$EV/electron-v$EV-win32-x64.zip
unzip -q e.zip -d "Do Bhai" && rm e.zip && cd "Do Bhai"
mv electron.exe "Do Bhai.exe"; rm -f resources/default_app.asar; mkdir -p resources/app
cp "$HERE/tools/electron-main.js" resources/app/main.js
echo '{"name":"do-bhai","productName":"Do Bhai","version":"'$VER'.0","main":"main.js"}' > resources/app/package.json
mkdir -p resources/app/game && cp -r "$HERE/game/"{index.html,game.js,audio.js,touch.js,city.js,render3d.js,models3d.js,humans.js,textures3d.js,scans3d.js,kit3d.js,procgen3d.js,physics3d.js,sounds.js,voices.js,manifest.webmanifest,fonts,icons,vendor,assets} resources/app/game/
printf 'DO BHAI - The Invisible City (v%s)\r\n\r\nUnzip the whole folder, then double-click "Do Bhai.exe".\r\nIf Windows SmartScreen appears: More info -> Run anyway.\r\n\r\nMenu: arrows + Enter. F11 fullscreen. Gamepads supported.\r\nSingle player: WASD, E interact, Shift sprint, Q swap brother, F wait, G send to work.\r\nCo-op: P1 WASD/E/Shift, P2 Arrows / Slash / Right Shift.\r\n' "$VER" > "README - How to play.txt"
cd .. && rm -f "DoBhai-v$VER-Windows.zip" && zip -qr9 "DoBhai-v$VER-Windows.zip" "Do Bhai" && echo "Built $OUT/DoBhai-v$VER-Windows.zip"
