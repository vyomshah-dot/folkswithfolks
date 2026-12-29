#!/usr/bin/env bash
# Builds Do Bhai for Android: android/app/build/outputs/apk/release/app-release.apk
set -e
cd "$(dirname "$0")"
export ANDROID_HOME=${ANDROID_HOME:-/opt/android-sdk}
rm -rf build/web && mkdir -p build/web
cp -r ../game/{index.html,game.js,audio.js,touch.js,city.js,render3d.js,models3d.js,humans.js,textures3d.js,scans3d.js,kit3d.js,procgen3d.js,physics3d.js,sounds.js,voices.js,manifest.webmanifest,fonts,icons,vendor,assets} build/web/
gradle --no-daemon -q assembleRelease
ls -la app/build/outputs/apk/release/
