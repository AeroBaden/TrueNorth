#!/usr/bin/env bash
# Create or refresh the Capacitor Android project and apply the native layer.
set -euo pipefail

cd "$(dirname "$0")/.."

# A partial android/ folder (for example only resources) cannot build; start over.
if [ ! -f android/gradlew ]; then
  rm -rf android
  npx cap add android
fi

mkdir -p android/app/src/main/java/com/truenorth/app
cp native/*.java android/app/src/main/java/com/truenorth/app/
cp native/AndroidManifest.xml android/app/src/main/AndroidManifest.xml

if [ -d native/res ]; then
  cp -R native/res/. android/app/src/main/res/
fi

npx cap sync android
