#!/usr/bin/env bash
# Create or refresh the Capacitor Android project and apply the native layer.
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -d android ]; then
  npx cap add android
fi

mkdir -p android/app/src/main/java/com/truenorth/app
cp native/GnssPlugin.java native/MainActivity.java android/app/src/main/java/com/truenorth/app/
cp native/AndroidManifest.xml android/app/src/main/AndroidManifest.xml

npx cap sync android
